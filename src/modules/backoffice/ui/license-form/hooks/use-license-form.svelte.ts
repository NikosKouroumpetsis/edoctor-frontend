import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { m } from '$paraglide/messages.js';
import { createForm } from '$shared/lib/form';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { refreshStaffDoctor } from '$modules/backoffice/api/doctors';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import {
	grantStaffLicenses,
	readStaffLicensesFailure,
	staffLicenseQuoteQuery,
	staffLicensesQuery,
	type StaffLicenseCategory
} from '$modules/backoffice/api/licenses';
import { staffToday } from '$modules/backoffice/lib/format';
import {
	keepStaffAmount,
	newStaffLicenseForm,
	STAFF_NOTE_MAX,
	staffAmountInCents,
	staffLicenseCategoriesOf,
	staffLicenseGap,
	staffLicenseIds,
	staffLicensesFailureText,
	staffLicensesSaved,
	staffLicensesSavedWords,
	staffLicenseTotal,
	staffPartState,
	staffUntilError,
	toStaffLicenseItems,
	type StaffLicenseDraft,
	type StaffLicenseFormValues,
	type StaffLicensePress,
	type StaffLicensePreset
} from '$modules/backoffice/lib/licenses';
import type { LicenseQuoteState } from '../types';

/**
 * Wave 7.2 · screen 147, «Νέα άδεια ή ανανέωση» (owner 26/12 Ε1, Ε1β): one licence or both, each with its own length and
 * amount, one length for both until the member says otherwise.
 * - 🔴 The days shown are the SERVER's (`quote`), asked for every choice; «Αποθήκευση» sleeps until they are here, and what
 *   is written is what was quoted: the same choice on the same newest licence.
 * - done ⇒ the answer IS the licences; the card, the lists and the history are read again; the toast; the page closes.
 * - `409` ⇒ somebody else was first: the licences are read again and new days asked for, every choice stays.
 * - 🔴 No answer ⇒ the doctor is read again before anything else is written: a press that WAS kept is said as the success it
 *   is and nothing new is offered; only one that was not kept may be pressed again.
 * - `422` with a day ⇒ which licence already runs until when. Anything else ⇒ its words; what was written stays.
 * - `cover` («Κάλυψη κενού») ⇒ the form opens on «Μέχρι» the day before the next licence, as the first fresh answer has it.
 */
export function useLicenseForm(options: {
	doctorId: () => string;
	preset: () => StaffLicensePreset | null;
	cover: () => boolean;
	locale: () => SupportedLocale;
	onDone: () => void;
}) {
	const client = useQueryClient();
	const toasts = getToastsOptional();
	const form = createForm<StaffLicenseFormValues>({
		initialValues: newStaffLicenseForm(untrack(() => options.preset()))
	});
	const today = staffToday(readServerNow());

	let conflict = $state<string | null>(null);
	let failure = $state<string | null>(null);
	let writing = $state(false);
	let done = $state(false);
	/** The licence was already there: what the page says instead of the form. */
	let saved = $state<{ title: string; lines: string[] } | null>(null);
	// The last press nobody answered: nothing more is written before the doctor's licences say what became of it.
	let lost: StaffLicensePress | null = null;

	const query = createQuery(() => ({
		...staffLicensesQuery(options.doctorId()),
		enabled: browser,
		// A form is never changed under the hand that fills it: a newer licence comes with the refusal that names it.
		refetchOnWindowFocus: false,
		refetchOnReconnect: false
	}));
	const read = $derived({
		data: query.data,
		error: query.error,
		isError: query.isError,
		waiting: query.isFetching
	});
	const licenses = $derived(read.data ?? null);
	const values = $derived(form.values);
	const categories = $derived(staffLicenseCategoriesOf(values.target));

	const asked = $derived(
		licenses ? toStaffLicenseItems(values, licenses, today, 'days-only') : null
	);
	const quoteQuery = createQuery(() => ({
		...staffLicenseQuoteQuery(options.doctorId(), asked ?? []),
		enabled: browser && asked !== null && !done && !saved
	}));
	const quote = $derived({
		data: quoteQuery.data,
		error: quoteQuery.error,
		isError: quoteQuery.isError,
		waiting: quoteQuery.isFetching
	});
	const refusal = $derived(
		asked && quote.isError && !quote.waiting ? readStaffLicensesFailure(quote.error) : null
	);
	const quoteState = $derived.by((): LicenseQuoteState => {
		if (!asked) return 'none';
		// Somebody was first: the days of the licence that is no longer the newest are nobody's.
		if ((conflict || refusal?.kind === 'conflict') && read.waiting) return 'loading';
		if (refusal) return refusal.kind === 'session' ? 'loading' : 'failed';
		return quote.data && !quote.waiting ? 'ready' : 'loading';
	});

	const conflictWords = () =>
		m.backoffice_licenses_error_conflict({}, { locale: options.locale() });

	/**
	 * What the doctor's licences say NOW of a press: kept as it was asked (then the page says so and offers nothing new),
	 * overtaken by somebody else, as they were, or not read.
	 */
	async function settle(press: StaffLicensePress): Promise<'saved' | 'moved' | 'same' | 'unread'> {
		const { data, isError } = await query.refetch();
		if (isError || !data) return 'unread';
		if (staffLicensesSaved(data, press)) {
			lost = null;
			saved = staffLicensesSavedWords(press, options.locale());
			void refreshStaffDoctor(client, options.doctorId());
			return 'saved';
		}
		return press.items.every(
			(item) => data[item.category].latestLicenseId === item.basedOnLicenseId
		)
			? 'same'
			: 'moved';
	}

	/** The days were refused because somebody was first: the licences are read again, every choice stays. */
	async function raced() {
		if (lost) {
			const outcome = await settle(lost);
			if (outcome === 'saved') return;
			if (outcome !== 'unread') lost = null;
		} else {
			void query.refetch();
		}
		conflict = conflictWords();
	}
	let seen: unknown = null;
	$effect(() => {
		if (refusal?.kind !== 'conflict' || quote.error === seen) return;
		seen = quote.error;
		untrack(() => void raced());
	});

	// «Κάλυψη κενού»: once, from the first answer that is not the memory's.
	let covered = false;
	$effect(() => {
		if (covered || !licenses || read.waiting) return;
		covered = true;
		untrack(() => {
			const [category, ...others] = categories;
			if (!options.cover() || !category || others.length > 0) return;
			const gap = staffLicenseGap(licenses[category], readServerNow());
			if (gap) setDraft(category, { choice: 'until', until: gap.to });
		});
	});

	const amountErrors = $derived(
		categories.filter((category) => staffAmountInCents(values.drafts[category].cost) === undefined)
	);

	const write = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: (press: StaffLicensePress & { doctorId: string; comment: string | null }) =>
			grantStaffLicenses(press.doctorId, press.items, press.comment),
		onSettled: () => {
			writing = false;
		},
		onSuccess: (answered, { doctorId, items }) => {
			done = true;
			if (answered) client.setQueryData(backofficeQueryKeys.licenses(doctorId), answered);
			void refreshStaffDoctor(client, doctorId);
			const locale = options.locale();
			toasts?.show({
				message:
					items.length > 1
						? m.backoffice_licenses_saved_both({}, { locale })
						: m.backoffice_licenses_saved({}, { locale })
			});
			options.onDone();
		},
		onError: async (error: unknown, press) => {
			const refused = readStaffLicensesFailure(error);
			const locale = options.locale();
			if (refused.kind === 'conflict' || refused.kind === 'unknown') {
				const outcome = await settle(press);
				if (outcome === 'saved') return;
				if (refused.kind === 'conflict' || outcome === 'moved') {
					conflict = conflictWords();
					return;
				}
				lost = press;
				failure =
					outcome === 'same'
						? m.backoffice_licenses_error_not_saved({}, { locale })
						: m.backoffice_licenses_error_unanswered({}, { locale });
				return;
			}
			failure =
				refused.kind === 'gone'
					? m.backoffice_part_missing_title({}, { locale })
					: staffLicensesFailureText(refused, locale);
		}
	}));

	/** Whether the press nobody answered leaves the way open for another: only one that was not kept. */
	async function lostIsClear(): Promise<boolean> {
		if (!lost) return true;
		const outcome = await settle(lost);
		if (outcome === 'unread') {
			failure = m.backoffice_licenses_error_unanswered({}, { locale: options.locale() });
			return false;
		}
		lost = null;
		if (outcome === 'moved') conflict = conflictWords();
		return outcome === 'same';
	}

	/** Something was chosen or written: the last refusal's words go. */
	function changed() {
		conflict = null;
		failure = null;
	}

	/** The change of a licence's draft; with one length for both, the length goes to both, the amount never does. */
	function setDraft(category: StaffLicenseCategory, change: Partial<StaffLicenseDraft>) {
		if (writing) return;
		const drafts = { ...form.values.drafts };
		const { cost, ...term } = change;
		for (const entry of ['MARKETPLACE', 'PAYMENTS'] as const) {
			const mine = entry === category;
			if (!mine && !(form.values.same && form.values.target === 'both')) continue;
			drafts[entry] = {
				...drafts[entry],
				...term,
				...(mine && cost !== undefined ? { cost } : {})
			};
		}
		form.setValue('drafts', drafts);
		changed();
	}

	return {
		get state() {
			return staffPartState(read);
		},
		get licenses() {
			return licenses;
		},
		get values() {
			return values;
		},
		/** The licences chosen, the search first. */
		get categories() {
			return categories;
		},
		get today() {
			return today;
		},
		get quoteState() {
			return quoteState;
		},
		/** The days the server answered for exactly what is chosen. */
		get quote() {
			return quoteState === 'ready' ? (quote.data?.items ?? []) : [];
		},
		/** Why there are no days: which licence already runs, else that they did not come. */
		get quoteFailure() {
			if (!refusal) return null;
			const locale = options.locale();
			if (refusal.kind === 'unknown' || refusal.kind === 'conflict')
				return m.backoffice_license_form_result_failed({}, { locale });
			return refusal.kind === 'gone'
				? m.backoffice_part_missing_title({}, { locale })
				: staffLicensesFailureText(refusal, locale);
		},
		/** A quote that may come if it is asked again (never one refused for what is chosen). */
		get quoteRetryable() {
			return refusal !== null && ['unknown', 'rate-limited', 'conflict'].includes(refusal.kind);
		},
		get total() {
			return staffLicenseTotal(values);
		},
		get conflict() {
			return conflict;
		},
		get failure() {
			return failure;
		},
		get saving() {
			return writing;
		},
		/** «Αποθήκευση» waits for the server's days, and for amounts that are amounts. */
		get ready() {
			return quoteState === 'ready' && amountErrors.length === 0;
		},
		amountError: (category: StaffLicenseCategory) => amountErrors.includes(category),
		/** A day of «μέχρι» that is written and is before today; one not written yet says nothing. */
		untilPast: (category: StaffLicenseCategory) =>
			staffUntilError(values.drafts[category].until, today) === 'past',
		setTarget(target: StaffLicensePreset) {
			if (writing) return;
			form.setValue('target', target);
			if (target === 'both' && form.values.same) this.setSame(true);
			changed();
		},
		/** One length for both: the second takes the first's (or the only one written); apart, each keeps what it has. */
		setSame(same: boolean) {
			if (writing) return;
			form.setValue('same', same);
			if (same) {
				const { MARKETPLACE, PAYMENTS } = form.values.drafts;
				const { choice, until } = MARKETPLACE.choice ? MARKETPLACE : PAYMENTS;
				form.setValue('drafts', {
					MARKETPLACE: { ...MARKETPLACE, choice, until },
					PAYMENTS: { ...PAYMENTS, choice, until }
				});
			}
			changed();
		},
		setTerm(
			category: StaffLicenseCategory,
			change: Pick<Partial<StaffLicenseDraft>, 'choice' | 'until'>
		) {
			setDraft(category, change);
		},
		setCost(category: StaffLicenseCategory, typed: string) {
			setDraft(category, { cost: keepStaffAmount(typed, options.locale()) });
		},
		setComment(typed: string) {
			form.setValue('comment', typed.slice(0, STAFF_NOTE_MAX));
			changed();
		},
		/** What was already there, said instead of the form; `null` while there is a form. */
		get saved() {
			return saved;
		},
		/** One press, one write: both licences or none. */
		async submit() {
			if (writing || done || saved || !this.ready) return;
			writing = true;
			changed();
			const clear = await lostIsClear();
			const items =
				clear && licenses
					? toStaffLicenseItems(form.values, licenses, today, 'with-amounts')
					: null;
			const days = quote.data?.items;
			if (!items || !days || !licenses) {
				writing = false;
				return;
			}
			write.mutate({
				doctorId: options.doctorId(),
				items,
				days,
				known: staffLicenseIds(licenses),
				comment: form.values.comment.trim() || null
			});
		},
		retry() {
			void query.refetch();
		},
		async retryQuote() {
			if (refusal?.kind === 'conflict') await query.refetch();
			void quoteQuery.refetch();
		}
	};
}

export type LicenseForm = ReturnType<typeof useLicenseForm>;
