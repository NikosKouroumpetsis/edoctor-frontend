import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { m } from '$paraglide/messages.js';
import { createForm } from '$shared/lib/form';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { refreshStaffDoctor } from '$modules/backoffice/api/doctors';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import {
	changeStaffLicense,
	readStaffLicensesFailure,
	STAFF_LICENSE_CATEGORIES,
	staffLicensesQuery,
	type StaffLicensesFacts
} from '$modules/backoffice/api/licenses';
import { staffLastCalendarDay, staffToday } from '$modules/backoffice/lib/format';
import {
	keepStaffAmount,
	staffAmountInCents,
	staffAmountText,
	staffChangeEffects,
	staffChangeUntilError,
	staffLicensesFailureText,
	staffPartState
} from '$modules/backoffice/lib/licenses';
import { canRevoke } from '$modules/backoffice/lib/rights';
import { isStaffReason, STAFF_REASON_MAX_LENGTH } from '$modules/backoffice/lib/team';
import type { LicenseChangeEntry, LicenseChangeValues } from '../types';

/** What one press writes: the licence in force it is about, its last day, the amount when it was touched, and why. */
type ChangePress = {
	doctorId: string;
	id: string;
	until: string;
	cost: number | null;
	reason: string;
};

/**
 * Wave 7.2 · screen 147, «Αλλαγή λήξης» of the licence in force: another last day, another amount, and why — one write.
 * - Whoever may not change a licence asks nothing of the server (`canRevoke`); the refusal itself is the server's.
 * - 🔴 A field the member did not touch IS the licence's own, as the last answer has it: somebody else's change is never
 *   written back, and the amount is sent only when it was touched. That the licence changed meanwhile is said.
 * - The rules speak once «Αποθήκευση» was pressed, then at every change: a day from today on that does not reach the next
 *   licence, a change of something, a reason of 3 characters or more.
 * - `409` ⇒ somebody else was first: read again, what was written stays; a licence no longer in force is «δεν αλλάζει πια».
 * - No answer ⇒ the licence is read again before anything else is written: a change that was kept closes the page as done.
 */
export function useLicenseChange(options: {
	doctorId: () => string;
	licenseId: () => string;
	locale: () => SupportedLocale;
	onDone: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const allowed = $derived(canRevoke(session?.staff?.role));
	const query = createQuery(() => ({
		...staffLicensesQuery(options.doctorId()),
		enabled: browser && allowed,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false
	}));
	const read = $derived({ data: query.data, error: query.error, isError: query.isError });
	const today = staffToday(readServerNow());

	const form = createForm<LicenseChangeValues>({
		initialValues: { until: '', cost: '', reason: '' }
	});
	const touched = $state({ until: false, cost: false });
	let done = $state(false);
	let checked = $state(false);
	let writing = $state(false);
	let failure = $state<string | null>(null);
	// The last press nobody answered: its fate is read before another one leaves.
	let lost: ChangePress | null = null;

	// Which of the two the address names, settled by the first answer: a change by somebody else gives the licence in force
	// another id, and what is written here is then about that one.
	let named = $state<'MARKETPLACE' | 'PAYMENTS' | null>(null);
	const facts = $derived.by(() => {
		const licenses = read.data;
		if (!licenses) return null;
		const category =
			named ??
			STAFF_LICENSE_CATEGORIES.find((entry) => licenses[entry].current?.id === options.licenseId());
		return category && licenses[category].current ? licenses[category] : null;
	});
	const current = $derived(facts?.current ?? null);
	const lastDay = $derived(current ? staffLastCalendarDay(current.endsAt) : '');

	// The licence as the member last saw it: an id alone does not say it, a change of the amount keeps the id.
	const stamp = $derived(current ? [current.id, current.endsAt, current.cost ?? ''].join(' ') : '');
	let looked = $state('');
	$effect(() => {
		if (named || !current) return;
		untrack(() => {
			named = current.category;
			looked = stamp;
		});
	});
	const moved = $derived(named !== null && !done && stamp !== '' && stamp !== looked);

	const values = $derived<LicenseChangeValues>({
		until: touched.until ? form.values.until : lastDay,
		cost: touched.cost
			? form.values.cost
			: staffAmountText(current?.cost ?? null, options.locale()),
		reason: form.values.reason
	});
	const cents = $derived(staffAmountInCents(values.cost));
	const currentCents = $derived(
		current?.cost === null || current === null ? null : Math.round(current.cost * 100)
	);
	const errors = $derived.by(() => {
		if (!facts || !current) return { until: null, cost: null, reason: null };
		const locale = options.locale();
		const messages = { locale };
		const cost =
			cents === undefined
				? m.backoffice_license_form_amount_error({}, messages)
				: touched.cost && cents === null && currentCents !== null
					? m.backoffice_license_change_amount_empty({}, messages)
					: null;
		const same = values.until === lastDay && cents === currentCents;
		return {
			until: staffChangeUntilError(values.until, { today, facts, same }, locale),
			cost,
			reason: isStaffReason(values.reason) ? null : m.backoffice_part_reason_error({}, messages)
		};
	});

	const conflictWords = () =>
		m.backoffice_licenses_error_conflict({}, { locale: options.locale() });

	/** Whether the licence in force already is what a press asked for: its answer was lost, the change was not. */
	function holds(licenses: StaffLicensesFacts, press: ChangePress): boolean {
		const now = named ? licenses[named].current : null;
		return (
			now !== null &&
			staffLastCalendarDay(now.endsAt) === press.until &&
			(press.cost === null || now.cost === press.cost)
		);
	}

	function finish(doctorId: string) {
		done = true;
		lost = null;
		void refreshStaffDoctor(client, doctorId);
		toasts?.show({ message: m.backoffice_licenses_changed({}, { locale: options.locale() }) });
		options.onDone();
	}

	const write = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: (press: ChangePress) =>
			changeStaffLicense(press.id, {
				until: press.until,
				cost: press.cost,
				reason: press.reason
			}),
		onSettled: () => {
			writing = false;
		},
		onSuccess: (answered, { doctorId }) => {
			done = true;
			if (answered) client.setQueryData(backofficeQueryKeys.licenses(doctorId), answered);
			finish(doctorId);
		},
		onError: async (error: unknown, press) => {
			const refused = readStaffLicensesFailure(error);
			const why = staffLicensesFailureText(refused, options.locale());
			if (['conflict', 'gone', 'unknown'].includes(refused.kind)) {
				const { data, isError } = await query.refetch();
				if (data && !isError && holds(data, press)) {
					finish(press.doctorId);
					return;
				}
				if (refused.kind === 'unknown') lost = press;
			}
			failure = why;
		}
	}));

	/** The press nobody answered, read again: kept ⇒ the page closes as done; overtaken or unread ⇒ said, nothing leaves. */
	async function lostIsClear(): Promise<boolean> {
		const press = lost;
		if (!press) return true;
		const { data, isError } = await query.refetch();
		if (!data || isError) {
			failure = m.backoffice_licenses_error_unanswered({}, { locale: options.locale() });
			return false;
		}
		if (holds(data, press)) {
			finish(press.doctorId);
			return false;
		}
		lost = null;
		if (named && data[named].current?.id === press.id) return true;
		failure = conflictWords();
		return false;
	}

	/** The member wrote something: what was said is read, and the licence as it stands now is the one he looks at. */
	function changed() {
		failure = null;
		looked = stamp;
	}

	async function send() {
		writing = true;
		changed();
		if (!(await lostIsClear()) || !current) {
			writing = false;
			return;
		}
		write.mutate({
			doctorId: options.doctorId(),
			id: current.id,
			until: values.until,
			cost: touched.cost && typeof cents === 'number' ? cents / 100 : null,
			reason: values.reason.trim()
		});
	}

	return {
		get state() {
			return allowed ? staffPartState(read) : 'denied';
		},
		/** The licence in force the address names, or that it is not one (any more). */
		get entry(): LicenseChangeEntry {
			// Written: the page keeps its form until it closes, though the licence it changed is now another one.
			return facts || done ? 'form' : 'closed';
		},
		get facts() {
			return facts;
		},
		get current() {
			return current;
		},
		/** What the fields show: what was written, else the licence's own. */
		get values() {
			return values;
		},
		get today() {
			return today;
		},
		/** The rules, once «Αποθήκευση» was pressed. */
		get errors() {
			if (checked) return errors;
			// What is no amount says so at once: the field keeps it only when it was pasted so.
			return { until: null, cost: cents === undefined ? errors.cost : null, reason: null };
		},
		/** What the change does, once its day is one the page can say. */
		get effects() {
			return facts && !errors.until
				? staffChangeEffects(facts, values.until, options.locale())
				: null;
		},
		get failure() {
			return failure;
		},
		/** The licence changed under the open page, and no refusal says it already. */
		get moved() {
			return moved && !failure;
		},
		get saving() {
			return writing;
		},
		setUntil(until: string) {
			if (writing) return;
			form.setValue('until', until);
			touched.until = true;
			changed();
		},
		setCost(typed: string) {
			if (writing) return;
			form.setValue('cost', keepStaffAmount(typed, options.locale()));
			touched.cost = true;
			changed();
		},
		setReason(typed: string) {
			form.setValue('reason', typed.slice(0, STAFF_REASON_MAX_LENGTH));
			changed();
		},
		/** One press, one write; `false`: something is missing, said in its place. */
		submit(): boolean {
			if (writing || done || !current) return true;
			checked = true;
			if (errors.until || errors.cost || errors.reason) return false;
			void send();
			return true;
		},
		retry() {
			void query.refetch();
		}
	};
}

export type LicenseChange = ReturnType<typeof useLicenseChange>;
