import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { ApiError } from '$shared/lib/http';
import { useHistorySteps } from '$shared/lib/navigation';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillCustomerFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	tillCustomerCardQuery,
	updateTillCustomer,
	type TillCustomerCard,
	type TillCustomerChange
} from '$modules/till/api/traders';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	TILL_CUSTOMER_FIELD_MAX,
	tillCustomerEmailProblem,
	tillCustomerEmailTyped,
	tillCustomerManualChange,
	tillCustomerManualOf,
	tillCustomerManualProblems,
	tillCustomerPhoneProblem,
	tillCustomerPhoneSent,
	tillCustomerPhoneTyped,
	tillCustomerTyped,
	type TillCustomerManualValues
} from '$modules/till/lib/customer';
import type { TillRegistryField } from '$modules/till/api/traders';
import type { TillCustomerLinks, TillCustomerStep } from '../types';
import type { TillCustomerMemory } from './memory.svelte';
import type { TillCustomerState } from './use-customer.svelte';

/**
 * Wave 6.2 · screen 119, the two pages of change of a card (U-102: a page, never a window; `sale.js` `cuSub`, `q-cxsave`):
 * «Επικοινωνία» (the phone, a NEW email for the invoices — the saved one only as its mask —, «Αφαίρεση του email») and
 * 🔴 D-W62-52 «Στοιχεία τιμολογίου» of a business typed by hand (its tax number shown, never changed).
 * - ONE read: the card's (the same as the card's, so nothing is asked twice).
 * - «Αποθήκευση» sends ONLY what changed ⇒ the card one step back, «Αποθηκεύτηκε.» there; nothing changed ⇒ back. Every
 *   problem under its field (at the press, then as it is typed); the server stays the judge (422 / 409 ⇒ the till's words in
 *   a toast, the card read again).
 * - 🔴 U-245.7: an ended licence, an archived business, or (for «Στοιχεία τιμολογίου») one the registry checked has nothing
 *   to change here: the page goes back to its card.
 * - 🔴 U-169: the email typed lives in these runes only and is gone with the page; it never goes to the address or storage.
 */
export function useTillCustomerStep(options: {
	locale: () => SupportedLocale;
	traderId: () => string;
	step: () => TillCustomerStep;
	readOnly: () => boolean;
	links: () => TillCustomerLinks;
	memory: () => TillCustomerMemory;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const steps = useHistorySteps('doctorPatient');

	const cardRead = createQuery(() => ({
		...tillCustomerCardQuery(options.traderId()),
		enabled: browser
	}));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const read = $derived({
		data: cardRead.data,
		error: cardRead.error,
		isError: cardRead.isError,
		isSuccess: cardRead.isSuccess
	});
	const card = $derived<TillCustomerCard | null>(read.data ?? null);
	const state = $derived.by((): TillCustomerState => {
		if (read.data) return 'ready';
		if (
			(read.error instanceof ApiError && read.error.status === 404) ||
			(read.isSuccess && read.data === null)
		) {
			return 'missing';
		}
		return read.isError ? 'failed' : 'loading';
	});
	// 🔴 U-245.7 · D-W62-52: what this page may change of the card.
	const open = $derived(
		card !== null &&
			!options.readOnly() &&
			card.archivedAt === null &&
			(options.step() === 'contact' || card.check === 'none')
	);

	let ended: unknown = null;
	$effect(() => {
		const error = read.error;
		if (!(error instanceof ApiError) || error.status !== 401 || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	/** Back to the card: the step it came from, else the card in place. */
	const leave = () => steps.leave(options.links().card(options.traderId()), 1);
	$effect(() => {
		if (card !== null && !open) untrack(leave);
	});

	// What was typed; until then the card's own (the phone, the details), the email always empty («Γράψτε νέο»).
	let phoneTyped = $state<string | null>(null);
	let email = $state('');
	let remove = $state(false);
	let manualTyped = $state<Partial<TillCustomerManualValues>>({});
	let tried = $state(false);

	const phone = $derived(phoneTyped ?? card?.phone ?? '');
	const manual = $derived<TillCustomerManualValues>({
		...(card ? tillCustomerManualOf(card) : tillCustomerManualOf(EMPTY_CARD)),
		...manualTyped
	});
	const country = $derived(card?.country ?? 'GR');
	const phoneProblem = $derived(tried && tillCustomerPhoneProblem(phone, country));
	const emailProblem = $derived(tried && !remove && tillCustomerEmailProblem(email));
	const manualProblems = $derived(
		tried && options.step() === 'edit' ? tillCustomerManualProblems(manual, options.locale()) : {}
	);

	const saver = createMutation<{ id: string; name: string }, unknown, TillCustomerChange>(() => ({
		networkMode: 'always' as const,
		mutationFn: (change) => updateTillCustomer(options.traderId(), change)
	}));
	const sending = $derived(saver.isPending);

	/** 🔴 D-W62-50 · D-W62-57: what «Επικοινωνία» changes — the phone when it changed, a new email or its removal. */
	function contactChange(current: TillCustomerCard): TillCustomerChange | null {
		const change: TillCustomerChange = {};
		const sentPhone = tillCustomerPhoneSent(phone);
		if (sentPhone !== tillCustomerPhoneSent(current.phone ?? '')) change.phone = sentPhone;
		if (remove && current.emailMasked) change.email = null;
		else if (email.trim()) change.email = email.trim().toLowerCase();
		return Object.keys(change).length > 0 ? change : null;
	}

	/** 🔴 D-W62-52: what «Στοιχεία τιμολογίου» changes, in the contract's words of the page (`activity`). */
	function manualChange(current: TillCustomerCard): TillCustomerChange | null {
		const change = tillCustomerManualChange(current, manual);
		if (!change) return null;
		const sent: TillCustomerChange = {};
		if (change.name) sent.name = change.name;
		if (change.address) sent.address = change.address;
		if (change.postalCode) sent.postalCode = change.postalCode;
		if (change.city) sent.city = change.city;
		if (change.taxOffice !== undefined) sent.taxOffice = change.taxOffice;
		if (change.activity !== undefined) sent.activity = change.activity;
		return sent;
	}

	return {
		get state() {
			return state;
		},
		get card() {
			return card;
		},
		/** The page has something to change (else it goes back to its card). */
		get open() {
			return open;
		},
		get phone() {
			return phone;
		},
		get email() {
			return email;
		},
		get remove() {
			return remove;
		},
		get manual() {
			return manual;
		},
		get phoneProblem() {
			return phoneProblem;
		},
		get emailProblem() {
			return emailProblem;
		},
		get manualProblems(): Partial<Record<TillRegistryField, string>> {
			return manualProblems;
		},
		get sending() {
			return sending;
		},
		retry() {
			void cardRead.refetch();
		},
		typePhone(next: string) {
			phoneTyped = tillCustomerPhoneTyped(next);
		},
		typeEmail(next: string) {
			email = tillCustomerEmailTyped(next);
			if (email) remove = false;
		},
		/** «Αφαίρεση του email»: ticked, nothing typed is sent. */
		toggleRemove() {
			remove = !remove;
			if (remove) email = '';
		},
		typeManual(field: TillRegistryField, next: string) {
			manualTyped = {
				...manualTyped,
				[field]: tillCustomerTyped(next, TILL_CUSTOMER_FIELD_MAX[field])
			};
		},
		cancel: leave,
		/** «Αποθήκευση»: the problems first, then ONLY what changed ⇒ the card and «Αποθηκεύτηκε.». */
		async save() {
			const current = card;
			if (!current || !open || saver.isPending) return;
			tried = true;
			const problems =
				options.step() === 'contact'
					? tillCustomerPhoneProblem(phone, country) || (!remove && tillCustomerEmailProblem(email))
					: Object.keys(tillCustomerManualProblems(manual, options.locale())).length > 0;
			if (problems) return;
			const change = options.step() === 'contact' ? contactChange(current) : manualChange(current);
			if (!change) {
				leave();
				return;
			}
			try {
				await saver.mutateAsync(change);
				email = '';
				await client.invalidateQueries({ queryKey: tillQueryKeys.customers() });
				options.memory().save(current.id);
				leave();
			} catch (error) {
				const reason = readTillCustomerFailure(error);
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				if (reason !== 'rate-limited') {
					await client.invalidateQueries({ queryKey: tillQueryKeys.customers() });
				}
				toasts?.show({
					message: tillWriteFailureText(
						reason === 'rate-limited' ? 'rate-limited' : 'unknown',
						options.locale()
					)
				});
			}
		}
	};
}

// The values of a card not read yet (the fields stay empty until it comes).
const EMPTY_CARD: TillCustomerCard = {
	id: '',
	name: '',
	taxTail: '',
	country: 'GR',
	address: null,
	postalCode: null,
	city: null,
	taxOffice: null,
	activity: null,
	phone: null,
	emailMasked: null,
	check: 'none',
	checkedAt: null,
	patientId: null,
	archivedAt: null,
	invoices: {
		count: 0,
		totalCents: 0,
		firstAt: null,
		lastAt: null,
		documents: 0,
		recent: [],
		summary: null
	}
};

export type TillCustomerStepForm = ReturnType<typeof useTillCustomerStep>;
