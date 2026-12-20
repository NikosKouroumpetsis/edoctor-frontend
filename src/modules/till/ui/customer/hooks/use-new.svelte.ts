import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { useHistorySteps } from '$shared/lib/navigation';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	readTillCustomerFailure,
	readTillCustomerHolder,
	readTillCustomersFailure
} from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	createTillCustomer,
	lookupTillTaxNumber,
	restoreTillCustomer,
	tillCustomerCardQuery,
	tillCustomersOfTaxNumberQuery,
	type TillCustomerCard,
	type TillCustomerNew,
	type TillLookup
} from '$modules/till/api/traders';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	isTillCustomerOfTaxNumber,
	TILL_CUSTOMER_FIELD_MAX,
	tillCustomerManualProblems,
	tillCustomerTaxNumberTyped,
	tillCustomerTaxProblem,
	tillCustomerTaxSearch,
	tillCustomerTyped,
	type TillCustomerManualValues,
	type TillCustomerTaxProblem
} from '$modules/till/lib/customer';
import type { TillRegistryField } from '$modules/till/api/traders';
import type { TillCustomerLinks, TillNewCustomerEnd, TillNewCustomerOutcome } from '../types';

// The server's domestic country: «Ελλάδα» first, the ΑΑΔΕ's registry (`GREEK_COUNTRY_CODE`).
const DOMESTIC = 'GR';

/**
 * Where «Νέος πελάτης» stands (`sale.js` `cuNew` `n.step`): the tax number, the registry found it, the doctor already has it
 * (active or archived), or the details by hand (Greece only: a business of the EU is never stored unchecked).
 */
export type TillNewCustomerStep = 'tax' | 'found' | 'exists' | 'archived' | 'manual';

const NO_DETAILS: TillCustomerManualValues = {
	name: '',
	address: '',
	postalCode: '',
	city: '',
	taxOffice: '',
	activity: ''
};

/**
 * Wave 6.2 · screen 119 «Νέος πελάτης» (D-W62-54, D-W62-5C; 111's flow of the tax number; `sale.js` `cuNew`, `q-cn*`):
 * - «Χώρα» Ελλάδα (the ΑΑΔΕ's registry, nine digits whose last checks the rest) or another state of the EU (VIES, its VAT
 *   number), «Αλλαγή» from the 27; the tax number as typed — or as «Νέος πελάτης με ΑΦΜ …» of the list brought it (never
 *   through the address).
 * - «Αναζήτηση στο μητρώο» ⇒ found ⇒ «Αποθήκευση πελάτη» ⇒ the card and «Ο πελάτης αποθηκεύτηκε.»; not found ⇒ 111's words
 *   under the field; no answer ⇒ «Το μητρώο της ΑΑΔΕ δεν απαντά τώρα» with «Στοιχεία με το χέρι» (Greece only).
 * - 🔴 D-W62-54 · D-W62-5K (α): a tax number the doctor already has — found in his businesses BEFORE the registry is asked
 *   (the application's way), or the server's `409` with its holder on «Αποθήκευση» — «Ο ΑΦΜ είναι ήδη στους πελάτες σας» ⇒
 *   «Άνοιγμα πελάτη», an archived one «Ο ΑΦΜ είναι στους αρχειοθετημένους» ⇒ «Επαναφορά» ⇒ its card. ONLY that note: no
 *   answer of the registry, no «Στοιχεία με το χέρι» beside it.
 * - 🔴 D-W62-5G: for a business of the EU «Αναζήτηση στο μητρώο» asks the real VIES on the test server.
 * - 🔴 U-169 · U-65.6: the tax number lives in these runes only (never the address, never storage); the registry's echo of it
 *   is never read; every refusal in the till's words.
 */
export function useTillNewCustomer(options: {
	locale: () => SupportedLocale;
	readOnly: () => boolean;
	links: () => TillCustomerLinks;
	prefill: () => string;
	end?: () => TillNewCustomerEnd | null;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const steps = useHistorySteps('doctorPatient');

	let country = $state(DOMESTIC);
	let taxNumber = $state(untrack(() => tillCustomerTaxNumberTyped(options.prefill(), DOMESTIC)));
	let step = $state<TillNewCustomerStep>('tax');
	let tried = $state(false);
	let manualTried = $state(false);
	let notFound = $state(false);
	let down = $state(false);
	let picking = $state(false);
	let manual = $state<TillCustomerManualValues>({ ...NO_DETAILS });
	let holderId = $state<string | null>(null);
	// «Αναζήτηση στο μητρώο» asking the doctor's own businesses first (D-W62-5K (α)).
	let checking = $state(false);
	let keep = $state(true);
	let ending = $state(false);
	const end = $derived(options.end?.() ?? null);

	const holderRead = createQuery(() => ({
		...tillCustomerCardQuery(holderId ?? ''),
		enabled: browser && holderId !== null
	}));
	const holder = $derived<TillCustomerCard | null>(holderRead.data ?? null);

	const looker = createMutation<TillLookup, unknown, [string, string]>(() => ({
		networkMode: 'always' as const,
		mutationFn: ([where, number]) => lookupTillTaxNumber(where, number)
	}));
	const creator = createMutation<{ id: string; name: string }, unknown, TillCustomerNew>(() => ({
		networkMode: 'always' as const,
		mutationFn: (customer) => createTillCustomer(customer)
	}));
	const restorer = createMutation<string | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (traderId) => restoreTillCustomer(traderId)
	}));
	// 🔴 U-29.3: the registry's answer stays the mutation's (never copied into a rune).
	const found = $derived.by(() => {
		const answer = looker.data;
		return answer?.kind === 'found' ? answer : null;
	});

	const taxProblem = $derived<TillCustomerTaxProblem | null>(
		tried ? tillCustomerTaxProblem(taxNumber, country) : null
	);
	const manualProblems = $derived(
		manualTried ? tillCustomerManualProblems(manual, options.locale()) : {}
	);
	const busy = $derived(
		checking || ending || looker.isPending || creator.isPending || restorer.isPending
	);

	// 🔴 D-W62-01: an ended licence makes no new business — its page goes back to the list (a direct address too).
	$effect(() => {
		if (options.readOnly()) untrack(() => steps.leave(end?.backHref ?? options.links().list, 1));
	});

	/** The card of a business, in place of this page («πίσω» never makes it again). */
	function openCard(traderId: string) {
		// The screen's address, already resolved in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().card(traderId), {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	}

	async function refuse(error: unknown) {
		const reason = readTillCustomerFailure(error);
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		toasts?.show({
			message: tillWriteFailureText(
				reason === 'rate-limited' ? 'rate-limited' : 'unknown',
				options.locale()
			)
		});
	}

	/** 🔴 D-W62-54 · D-W62-5K (α): the doctor holds the number already — only that note (nothing of the registry). */
	function holdBy(traderId: string, archived: boolean) {
		holderId = traderId;
		notFound = false;
		down = false;
		step = archived ? 'archived' : 'exists';
	}

	/**
	 * 🔴 D-W62-5K (α): the doctor's business of the typed number, active or archived — `null` for none, or when his list could
	 * not be read (the registry is asked then; the `409` of «Αποθήκευση» stays the authority).
	 */
	async function heldBy(): Promise<{ id: string; archived: boolean } | null> {
		try {
			const held = await client.fetchQuery(
				tillCustomersOfTaxNumberQuery(tillCustomerTaxSearch(taxNumber, country))
			);
			const of = (customer: { taxTail: string }) =>
				isTillCustomerOfTaxNumber(customer, taxNumber, country);
			const active = held.active.find(of);
			if (active) return { id: active.id, archived: false };
			const archived = held.archived.find(of);
			return archived ? { id: archived.id, archived: true } : null;
		} catch {
			return null;
		}
	}

	/**
	 * 🔴 D-W62-AA: the end's answer — the doctor holds the number (its note), the registry's receipt is no longer good (the
	 * number is searched again); done or told, the end said it already.
	 */
	async function finish(asked: () => Promise<TillNewCustomerOutcome>) {
		ending = true;
		const outcome = await asked();
		ending = false;
		if (typeof outcome === 'object') {
			holdBy(outcome.traderId, outcome.archived);
		} else if (outcome === 'expired') {
			step = 'tax';
			looker.reset();
		}
	}

	/** 🔴 D-W62-54: a save the server refused because the doctor holds the tax number already — its holder's page. */
	async function save(customer: TillCustomerNew) {
		try {
			const made = await creator.mutateAsync(customer);
			await client.invalidateQueries({ queryKey: tillQueryKeys.customers() });
			const kept = end;
			if (kept) {
				await finish(() => kept.held(made.id, 'saved'));
				return;
			}
			toasts?.show({ message: m.till_setup_customer_new_saved({}, { locale: options.locale() }) });
			openCard(made.id);
		} catch (error) {
			const held = readTillCustomerHolder(error);
			if (held) {
				holdBy(held.traderId, held.archived);
				return;
			}
			await refuse(error);
		}
	}

	return {
		get country() {
			return country;
		},
		get taxNumber() {
			return taxNumber;
		},
		get step() {
			return step;
		},
		get taxProblem() {
			return taxProblem;
		},
		/** 🔴 D-W62-5C: the registry does not know the number (111's words under the field). */
		get notFound() {
			return notFound;
		},
		/** The registry did not answer («Στοιχεία με το χέρι» for Greece). */
		get down() {
			return down;
		},
		get found() {
			return found;
		},
		get holder() {
			return holder;
		},
		get manual() {
			return manual;
		},
		get manualProblems(): Partial<Record<TillRegistryField, string>> {
			return manualProblems;
		},
		get picking() {
			return picking;
		},
		get busy() {
			return busy;
		},
		/** «Αναζήτηση στο μητρώο» on its way (the doctor's businesses, then the registry). */
		get looking() {
			return checking || looker.isPending;
		},
		get saving() {
			return ending || creator.isPending || restorer.isPending;
		},
		/** 🔴 D-W62-AA (111): «Να μείνει στους πελάτες σας». */
		get keep() {
			return keep;
		},
		toggleKeep() {
			keep = !keep;
		},
		/** 🔴 D-W62-01: an ended licence makes no new business. */
		get readOnly() {
			return options.readOnly();
		},
		pickCountry(open: boolean) {
			picking = open;
		},
		/** «Αλλαγή» of «Χώρα»: another state, the tax number typed again. */
		chooseCountry(next: string) {
			picking = false;
			if (next === country) return;
			country = next;
			taxNumber = '';
			tried = false;
			notFound = false;
			down = false;
		},
		typeTaxNumber(next: string) {
			taxNumber = tillCustomerTaxNumberTyped(next, country);
			notFound = false;
			down = false;
		},
		typeManual(field: TillRegistryField, next: string) {
			manual = { ...manual, [field]: tillCustomerTyped(next, TILL_CUSTOMER_FIELD_MAX[field]) };
		},
		/**
		 * «Αναζήτηση στο μητρώο»: the number checked here first, then 🔴 D-W62-5K (α) the doctor's own businesses (one of his ⇒
		 * only its note, the registry never asked), then the registry — never with a problem.
		 */
		async lookUp() {
			tried = true;
			notFound = false;
			down = false;
			if (options.readOnly() || busy || tillCustomerTaxProblem(taxNumber, country)) return;
			checking = true;
			const held = await heldBy();
			checking = false;
			const ends = end;
			if (held && ends && !held.archived) {
				const traderId = held.id;
				await finish(() => ends.held(traderId, 'held'));
				return;
			}
			if (held) {
				holdBy(held.id, held.archived);
				return;
			}
			try {
				const answer = await looker.mutateAsync([country, taxNumber]);
				if (answer.kind === 'found') step = 'found';
				else if (answer.kind === 'not-found') notFound = true;
				else down = true;
			} catch (error) {
				await refuse(error);
			}
		},
		/** «Στοιχεία με το χέρι» (Greece, the registry out): the form of the details, the tax number as typed. */
		toManual() {
			if (country !== DOMESTIC) return;
			step = 'manual';
		},
		/**
		 * «Αποθήκευση πελάτη» of what the registry found — 🔴 D-W62-AE its receipt alone, never the registry's values; 🔴
		 * D-W62-AA on 111 «Χρήση στην απόδειξη»: the receipt's customer from the same receipt, kept or for this one only.
		 */
		async saveFound() {
			const receiptId = found?.receiptId;
			if (!receiptId || options.readOnly() || busy) return;
			const ends = end;
			if (ends && !ends.keeps) {
				const kept = keep;
				await finish(() => ends.found(receiptId, kept));
				return;
			}
			await save({ country, taxNumber, receiptId });
		},
		/** «Αποθήκευση πελάτη» of the details typed by hand: the four an invoice needs first. */
		async saveManual() {
			manualTried = true;
			if (options.readOnly() || busy) return;
			if (Object.keys(tillCustomerManualProblems(manual, options.locale())).length > 0) return;
			const ends = end;
			if (ends && !keep && !ends.keeps) {
				const details = { ...manual, taxNumber };
				await finish(() => ends.byHand(details));
				return;
			}
			await save({
				country,
				taxNumber,
				name: manual.name.trim(),
				address: manual.address.trim(),
				postalCode: manual.postalCode.trim(),
				city: manual.city.trim(),
				taxOffice: manual.taxOffice.trim() || null,
				activity: manual.activity.trim() || null
			});
		},
		/** «Άνοιγμα πελάτη»: the holder's card — 🔴 D-W62-AA on 111 «Χρήση στην απόδειξη»: the holder on the receipt. */
		openHolder() {
			const traderId = holderId;
			const ends = end;
			if (traderId && ends) void finish(() => ends.held(traderId, 'held'));
			else if (traderId) openCard(traderId);
		},
		/** «Επαναφορά» (118's) of the archived holder ⇒ «Επανήλθε: {επωνυμία}» ⇒ its card. */
		async restoreHolder() {
			const traderId = holderId;
			if (!traderId || options.readOnly() || busy) return;
			try {
				const name = await restorer.mutateAsync(traderId);
				await client.invalidateQueries({ queryKey: tillQueryKeys.customers() });
				const ends = end;
				if (ends) {
					await finish(() => ends.held(traderId, 'restored'));
					return;
				}
				toasts?.show({
					message: m.till_setup_businesses_restored(
						{ name: name ?? holder?.name ?? '' },
						{ locale: options.locale() }
					)
				});
				openCard(traderId);
			} catch (error) {
				const reason = readTillCustomersFailure(error);
				if (reason === 'taken') {
					await client.invalidateQueries({ queryKey: tillQueryKeys.customers() });
					toasts?.show({
						message: m.till_setup_businesses_not_restored({}, { locale: options.locale() })
					});
					return;
				}
				await refuse(error);
			}
		},
		/** «‹» / «Άκυρο»: back where the page was opened from, else the list (111: its «Επιχείρηση»). */
		cancel() {
			steps.leave(end?.backHref ?? options.links().list, 1);
		}
	};
}

export type TillNewCustomer = ReturnType<typeof useTillNewCustomer>;
