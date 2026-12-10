import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillCustomerFailure, type TillCustomerFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	applyTillCustomerRegistry,
	archiveTillCustomer,
	checkTillCustomerRegistry,
	restoreTillCustomer,
	tillCustomerCardQuery,
	tillPatientLinksQuery,
	updateTillCustomer,
	type TillCustomerCard,
	type TillRegistryCheck
} from '$modules/till/api/traders';
import { tillWriteFailureText } from '$modules/till/lib/business';
import type { TillCustomerLinks } from '../types';
import type { TillCustomerMemory } from './memory.svelte';

/** Where the card stands: its read on its way, one without an answer, a business not the doctor's (404), the card. */
export type TillCustomerState = 'loading' | 'failed' | 'missing' | 'ready';

/**
 * The card's one window at a time (U-255: a window before what changes something; U-102: never a change of details in
 * it): the registry's answer — the same, changed, found for one typed by hand —, «Σύνδεση με ασθενή», «Αποσύνδεση»,
 * «Αρχειοθέτηση».
 */
export type TillCustomerDialog = 'same' | 'changed' | 'found' | 'link' | 'unlink' | 'archive';

/** What the card says in its place after a press (`sale.js` `CUC.saved`, `cuCard` `down`): done, or the registry's no. */
export type TillCustomerNote =
	| { kind: 'done'; message: string }
	| { kind: 'down'; provider: 'registry' | 'vies' }
	| { kind: 'not-found'; provider: 'registry' | 'vies' };

/**
 * Wave 6.2 · screen 119 «Ο πελάτης» (U-288; D-W62-55 … 5F; `sale.js` `cuCard`, `cuSheet`, `q-cx*`): one business's card and
 * what it does.
 * - ONE read: the card (archived too) with its invoices; a business not the doctor's (404) reads «missing».
 * - 🔴 D-W62-52 «Ενημέρωση από το μητρώο / VIES» (checked) and «Έλεγχος στο μητρώο» (typed by hand): the server asks the
 *   registry; the same ⇒ «Τα στοιχεία είναι ίδια» (the check is today's), changed ⇒ the fields and «Ενημέρωση στοιχείων»
 *   (or «Βρέθηκε στο μητρώο» and «Χρήση στοιχείων μητρώου»: the receipt goes back, never a value), not found or no answer
 *   ⇒ its note in the card, nothing written.
 * - 🔴 D-W62-53 / 5D «Σύνδεση με ασθενή» (the screen's patients, those another business has marked and never chosen) and
 *   «Αποσύνδεση» (`null`), each through its window.
 * - 🔴 D-W62-5B «Αρχειοθέτηση πελάτη» (U-255, 105's window) ⇒ the list, «Αρχειοθετήθηκε: {επωνυμία}»; an archived card
 *   «Επαναφορά» (118's) ⇒ «Επανήλθε: {επωνυμία}».
 * - 🔴 U-245.7 · D-W62-01: an ended licence of the till, and an archived business, change nothing (only «Κλήση»).
 * - A refusal never in the server's words: the till's (121 / 118), the session's ends it; every write reads `customers()`
 *   again (the lists, the card, the links).
 */
export function useTillCustomer(options: {
	locale: () => SupportedLocale;
	traderId: () => string;
	readOnly: () => boolean;
	links: () => TillCustomerLinks;
	memory: () => TillCustomerMemory;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	let dialog = $state<TillCustomerDialog | null>(null);
	let note = $state<TillCustomerNote | null>(null);
	let busy = $state<'check' | 'apply' | 'link' | 'unlink' | 'archive' | 'restore' | null>(null);
	let picked = $state<string | null>(null);
	let pickTried = $state(false);
	let pickTaken = $state(false);

	const cardRead = createQuery(() => ({
		...tillCustomerCardQuery(options.traderId()),
		enabled: browser
	}));
	const linksRead = createQuery(() => ({
		...tillPatientLinksQuery(null),
		enabled: browser && dialog === 'link'
	}));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const read = $derived({
		data: cardRead.data,
		error: cardRead.error,
		isError: cardRead.isError,
		isSuccess: cardRead.isSuccess
	});
	const links = $derived({ data: linksRead.data, error: linksRead.error });

	const card = $derived<TillCustomerCard | null>(read.data ?? null);
	// «σήμερα» of the documents' days: read again with every answer.
	const now = $derived.by(() => {
		void read.data;
		return Date.now();
	});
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
	const archived = $derived(card?.archivedAt !== null && card?.archivedAt !== undefined);
	// 🔴 U-245.7 · D-W62-01: no write with an ended licence; an archived business is read only («Επαναφορά» aside).
	const writable = $derived(!options.readOnly() && card !== null && !archived);
	/** 🔴 D-W62-53: the patients another active business is (never chosen here). */
	const takenIds = $derived(
		(links.data ?? [])
			.filter((link) => link.traderId !== options.traderId())
			.map((link) => link.patientId)
	);

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [read.error, links.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	/** What a write of a business changed: every list of the businesses, the card, the links (all under `customers()`). */
	async function afterWrite() {
		await client.invalidateQueries({ queryKey: tillQueryKeys.customers() });
	}

	/** A refusal in a toast — the session's ends it; too many says only that; anything else reads the card again first. */
	async function refuse(reason: TillCustomerFailure) {
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		const locale = options.locale();
		if (reason === 'rate-limited') {
			toasts?.show({ message: tillWriteFailureText('rate-limited', locale) });
			return;
		}
		await afterWrite();
		toasts?.show({ message: tillWriteFailureText('unknown', locale) });
	}

	const say = (message: string) => (note = { kind: 'done', message });

	const checker = createMutation<TillRegistryCheck | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (traderId) => checkTillCustomerRegistry(traderId)
	}));
	const applier = createMutation<{ id: string; name: string }, unknown, [string, string]>(() => ({
		networkMode: 'always' as const,
		mutationFn: ([traderId, receiptId]) => applyTillCustomerRegistry(traderId, receiptId)
	}));
	const linker = createMutation<{ id: string; name: string }, unknown, [string, string | null]>(
		() => ({
			networkMode: 'always' as const,
			mutationFn: ([traderId, patientId]) => updateTillCustomer(traderId, { patientId })
		})
	);
	const archiver = createMutation<{ id: string; name: string }, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (traderId) => archiveTillCustomer(traderId)
	}));
	const restorer = createMutation<string | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (traderId) => restoreTillCustomer(traderId)
	}));

	// 🔴 U-29.3: the registry's last answer stays the mutation's (never copied into a rune).
	const check = $derived<TillRegistryCheck | null>(checker.data ?? null);

	/** Runs one write at a time (a press while another is on its way does nothing). */
	async function once(kind: NonNullable<typeof busy>, write: () => Promise<void>) {
		if (busy !== null) return;
		busy = kind;
		try {
			await write();
		} finally {
			busy = null;
		}
	}

	return {
		get state() {
			return state;
		},
		get card() {
			return card;
		},
		get now() {
			return now;
		},
		get archived() {
			return archived;
		},
		/** 🔴 U-245.7 · D-W62-01: the card changes something (a live licence, a business not archived). */
		get writable() {
			return writable;
		},
		/** 🔴 D-W62-42: «Επαναφορά» of an archived business (a live licence only). */
		get restorable() {
			return archived && !options.readOnly();
		},
		get dialog() {
			return dialog;
		},
		get note() {
			return note;
		},
		/** 🔴 D-W62-5B: what a page of change saved for this card («Αποθηκεύτηκε.»). */
		get saved() {
			return options.memory().savedOf(options.traderId());
		},
		get check() {
			return check;
		},
		get busy() {
			return busy;
		},
		get picked() {
			return picked;
		},
		/** 🔴 D-W62-5D: «Διαλέξτε έναν ασθενή.» after «Σύνδεση» with none chosen. */
		get pickMissing() {
			return pickTried && picked === null;
		},
		/** 🔴 D-W62-53: the server said the patient is another business's (409) — «Συνδεδεμένος με άλλον πελάτη». */
		get pickTaken() {
			return pickTaken;
		},
		isTaken(patientId: string) {
			return takenIds.includes(patientId);
		},
		retry() {
			void cardRead.refetch();
		},
		/** Opens (or closes, `null`) one window of the card; a new one starts clean. */
		ask(next: TillCustomerDialog | null) {
			if (next === 'link') {
				picked = null;
				pickTried = false;
				pickTaken = false;
			}
			dialog = next;
		},
		pick(patientId: string) {
			if (takenIds.includes(patientId)) return;
			picked = patientId;
			pickTaken = false;
		},
		/**
		 * 🔴 D-W62-52: «Ενημέρωση από το μητρώο / VIES» and «Έλεγχος στο μητρώο» — the server asks; the same ⇒ its window (a
		 * typed one becomes checked: «Τα στοιχεία είναι πλέον από το μητρώο της ΑΑΔΕ.»), changed ⇒ its window, not found or no
		 * answer ⇒ the note in the card. Nothing is written by the page.
		 */
		async checkRegistry() {
			const current = card;
			if (!current || !writable) return;
			await once('check', async () => {
				note = null;
				const provider = current.check === 'vies' ? 'vies' : 'registry';
				try {
					const answer = await checker.mutateAsync(current.id);
					const outcome = answer?.outcome ?? 'unavailable';
					if (outcome === 'same') {
						await afterWrite();
						if (current.check === 'none') {
							say(m.till_setup_customer_registry_used({}, { locale: options.locale() }));
						} else dialog = 'same';
					} else if (outcome === 'changed') {
						dialog = current.check === 'none' ? 'found' : 'changed';
					} else if (outcome === 'not-found') {
						note = { kind: 'not-found', provider };
					} else note = { kind: 'down', provider };
				} catch (error) {
					await refuse(readTillCustomerFailure(error));
				}
			});
		},
		/** 🔴 D-W62-52 «Ενημέρωση στοιχείων» / «Χρήση στοιχείων μητρώου»: the receipt goes back, the server writes its details. */
		async applyRegistry() {
			const current = card;
			const receiptId = check?.receiptId ?? null;
			if (!current || !writable || !receiptId) return;
			const typed = current.check === 'none';
			await once('apply', async () => {
				try {
					await applier.mutateAsync([current.id, receiptId]);
					dialog = null;
					checker.reset();
					await afterWrite();
					say(
						typed
							? m.till_setup_customer_registry_used({}, { locale: options.locale() })
							: m.till_setup_customer_registry_applied({}, { locale: options.locale() })
					);
				} catch (error) {
					dialog = null;
					await refuse(readTillCustomerFailure(error));
				}
			});
		},
		/** 🔴 D-W62-53 / 5D «Σύνδεση»: the chosen patient (`patientId`) ⇒ «Συνδέθηκε με {όνομα}.». */
		async link(name: string | null) {
			const current = card;
			pickTried = true;
			if (!current || !writable || picked === null) return;
			const patientId = picked;
			await once('link', async () => {
				try {
					await linker.mutateAsync([current.id, patientId]);
					dialog = null;
					await afterWrite();
					say(
						m.till_setup_customer_patient_linked(
							{
								name: name ?? m.till_setup_customer_patient_yours({}, { locale: options.locale() })
							},
							{ locale: options.locale() }
						)
					);
				} catch (error) {
					const reason = readTillCustomerFailure(error);
					if (reason === 'taken') {
						// 🔴 D-W62-53: another business took this patient meanwhile — said in the window, the links read again.
						pickTaken = true;
						picked = null;
						await afterWrite();
						return;
					}
					dialog = null;
					await refuse(reason);
				}
			});
		},
		/** 🔴 D-W62-53 «Αποσύνδεση» (its window first): `patientId: null` ⇒ «Η σύνδεση με τον ασθενή καταργήθηκε.». */
		async unlink() {
			const current = card;
			if (!current || !writable) return;
			await once('unlink', async () => {
				try {
					await linker.mutateAsync([current.id, null]);
					dialog = null;
					await afterWrite();
					say(m.till_setup_customer_patient_unlinked({}, { locale: options.locale() }));
				} catch (error) {
					dialog = null;
					await refuse(readTillCustomerFailure(error));
				}
			});
		},
		/** 🔴 D-W62-5B «Αρχειοθέτηση» (U-255, its window first) ⇒ the list and «Αρχειοθετήθηκε: {επωνυμία}». */
		async archive() {
			const current = card;
			if (!current || !writable) return;
			await once('archive', async () => {
				try {
					const done = await archiver.mutateAsync(current.id);
					dialog = null;
					await afterWrite();
					toasts?.show({
						message: m.till_setup_customer_archive_done(
							{ name: done.name },
							{ locale: options.locale() }
						)
					});
					// The screen's address, already resolved in the page's language.
					// eslint-disable-next-line svelte/no-navigation-without-resolve
					void goto(options.links().list, { replaceState: true, noScroll: true, keepFocus: true });
				} catch (error) {
					dialog = null;
					await refuse(readTillCustomerFailure(error));
				}
			});
		},
		/** 🔴 D-W62-42 · D-W62-5C: «Επαναφορά» of an archived business (no window: it destroys nothing) ⇒ «Επανήλθε: …». */
		async restore() {
			const current = card;
			if (!current || !archived || options.readOnly()) return;
			await once('restore', async () => {
				try {
					const name = await restorer.mutateAsync(current.id);
					await afterWrite();
					toasts?.show({
						message: m.till_setup_businesses_restored(
							{ name: name ?? current.name },
							{ locale: options.locale() }
						)
					});
				} catch (error) {
					const reason = readTillCustomerFailure(error);
					if (reason === 'taken') {
						await afterWrite();
						toasts?.show({
							message: m.till_setup_businesses_not_restored({}, { locale: options.locale() })
						});
						return;
					}
					await refuse(reason);
				}
			});
		}
	};
}

export type TillCustomer = ReturnType<typeof useTillCustomer>;
