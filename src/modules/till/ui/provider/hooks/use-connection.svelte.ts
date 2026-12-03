import { untrack } from 'svelte';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillLiveFailure } from '$modules/till/api/failure';
import {
	createTillProvider,
	updateTillProvider,
	type TillProviderFacts
} from '$modules/till/api/provider';
import {
	isTillConnectionReady,
	tillAccountTyped,
	tillConnectionPlan,
	tillConnectionStart,
	tillLiveFailureText,
	type TillConnectionValues
} from '$modules/till/lib/provider';
import type { TillProviderLinks } from '../types';

/** The text fields of «Στοιχεία σύνδεσης» (the switch is the other one). */
export type TillConnectionField = Exclude<keyof TillConnectionValues, 'api'>;

/**
 * Wave 6.1 · screen 101 «Στοιχεία σύνδεσης» (D-W61-4F, 4G; `till.js` `pvForm`, `pvValid`, `pvSave`).
 * - 🔴 U-168 · D-W61-4F: every field starts EMPTY (what is stored is a placeholder) and what is typed lives in this form's
 *   runes alone — never the query cache, a storage, the history, a log or an address. The write is a plain call, not a
 *   TanStack mutation: a mutation keeps its variables in the client's cache until it is collected, and the body here holds
 *   the password. A done write empties the fields before the page leaves; a closed form takes them with it.
 * - «Έλεγχος και αποθήκευση» sends ONLY what was typed (the first time the whole account); the server proves it live
 *   before it writes anything. While it checks: «Έλεγχος…», the fields locked.
 * - 🔴 D-W61-4G: refused ⇒ the words under the fields (their second sentence by whether details were stored), the fields
 *   in their error look; «δεν απαντά» ⇒ its words; half an API user ⇒ «Χρειάζονται και τα δύο…» in the error look; any
 *   typing takes the words away. Done ⇒ back to the page of the state, «Ο πάροχος συνδέθηκε».
 * - 🔴 D-W61-A9 (screen 97): the first set-up's third step is this form — «Έλεγχος και συνέχεια» checks and stores the same
 *   way; done, `onDone` takes the place of the toast and of the page of the state (the wizard says it and moves on).
 */
export function useTillConnection(options: {
	locale: () => SupportedLocale;
	saved: () => TillProviderFacts | null;
	readOnly: () => boolean;
	links: () => TillProviderLinks;
	afterWrite: () => Promise<void>;
	onDone?: () => void;
}) {
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	let values = $state<TillConnectionValues>(tillConnectionStart(untrack(options.saved)));
	let pending = $state(false);
	// A refusal as the page says it (its words; whether the fields wear the error look) — never the api's own union.
	let failure = $state<string | null>(null);
	let refused = $state(false);
	let apiPair = $state(false);

	const stored = $derived(options.saved() !== null);
	const locked = $derived(options.readOnly() || pending);
	const ready = $derived(!locked && isTillConnectionReady(options.saved(), values));

	/** Any typing, a closed form: the words of a refusal go. */
	function clear() {
		failure = null;
		refused = false;
		apiPair = false;
	}

	/** Leave for the page of the state — the form leaves the history (its write is done, or it was left). */
	function toState() {
		// The page's address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().provider, { replaceState: true });
	}

	return {
		get values() {
			return values;
		},
		/** Details are stored: the placeholders say so, a refusal keeps them («Τα προηγούμενα μένουν όπως ήταν.»). */
		get stored() {
			return stored;
		},
		/** «Έλεγχος και αποθήκευση» may be pressed (D-W61-4F). */
		get ready() {
			return ready;
		},
		/** The check is on its way: «Έλεγχος…», the fields locked. */
		get pending() {
			return pending;
		},
		/** The fields take nothing: an ended licence, or the check on its way. */
		get locked() {
			return locked;
		},
		/** The provider refused what was typed: the fields in their error look. */
		get refused() {
			return refused;
		},
		/** Half an API user: «Χρειάζονται και τα δύο…» in its error look. */
		get apiPair() {
			return apiPair;
		},
		/** The words under the fields, `null` none. */
		get failureText() {
			return failure;
		},
		/** A field as typed (no control character, 255 at most); any typing takes the words away. */
		type(field: TillConnectionField, raw: string) {
			if (locked) return;
			values[field] = tillAccountTyped(raw);
			clear();
		},
		/** «Έχω και χρήστη API»: closed, its two fields leave the memory too. */
		toggleApi() {
			if (locked) return;
			values = values.api
				? { ...values, api: false, apiAccount: '', apiCode: '' }
				: { ...values, api: true };
			clear();
		},
		/** «Άκυρο»: nothing kept, the page of the state. */
		cancel() {
			values = tillConnectionStart(options.saved());
			clear();
			toState();
		},
		/** 🔴 D-W61-4F · 4G «Έλεγχος και αποθήκευση»: `true` once the provider took what was typed and it is stored. */
		async save(): Promise<boolean> {
			if (!ready) return false;
			const plan = tillConnectionPlan(options.saved(), values);
			if (!plan) return false;
			pending = true;
			clear();
			try {
				if (plan.kind === 'create') await createTillProvider(plan.input);
				else await updateTillProvider(plan.change);
			} catch (error) {
				pending = false;
				const reason = readTillLiveFailure(error, 'provider');
				if (reason === 'session') {
					session?.expire({});
					return false;
				}
				// The row changed meanwhile (gone, or made elsewhere): read it again, the words of a failed save.
				if (reason === 'gone' || reason === 'exists') await options.afterWrite();
				refused = reason === 'refused';
				apiPair = reason === 'api-pair';
				failure =
					reason === 'api-pair'
						? null
						: tillLiveFailureText(reason, 'provider', stored, options.locale());
				return false;
			}
			values = tillConnectionStart(null);
			await options.afterWrite();
			pending = false;
			if (options.onDone) {
				options.onDone();
				return true;
			}
			toasts?.show({ message: m.till_provider_saved({}, { locale: options.locale() }) });
			toState();
			return true;
		}
	};
}

export type TillConnection = ReturnType<typeof useTillConnection>;
