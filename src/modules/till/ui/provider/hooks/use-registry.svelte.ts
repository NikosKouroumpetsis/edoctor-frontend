import { createMutation } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillLiveFailure } from '$modules/till/api/failure';
import {
	createTillRegistry,
	removeTillRegistry,
	updateTillRegistry,
	type TillRegistryFacts
} from '$modules/till/api/registry';
import {
	isTillRegistryReady,
	TILL_REGISTRY_START,
	tillAccountTyped,
	tillLiveFailureText,
	tillRegistryPlan,
	type TillRegistryValues
} from '$modules/till/lib/provider';
import type { TillProviderLinks } from '../types';

/**
 * Wave 6.1 · screen 101 «Κωδικοί μητρώου ΑΑΔΕ» (D-W61-44, 4F, 4G, 4I; `till.js` `pvForm` of `gsis`).
 * - 🔴 U-168 · D-W61-4F: both fields start EMPTY; the stored name is the user name's placeholder, the stored password
 *   «Αποθηκευμένο · …». What is typed lives in this form's runes alone, and the write is a plain call (a TanStack mutation
 *   would keep the password among its variables in the client's cache).
 * - «Έλεγχος και αποθήκευση»: the server tries the pair at the registry first (D-W61-44); refused ⇒ «Το μητρώο της ΑΑΔΕ
 *   δεν δέχτηκε…», does not answer ⇒ «… δεν απαντά …», nothing written either way. Done ⇒ the page of the state,
 *   «Οι κωδικοί μητρώου αποθηκεύτηκαν».
 * - 🔴 U-255 «Διαγραφή κωδικών» (only while codes are stored): the window first, then `DELETE` `{}` ⇒ the page of the
 *   state, «Οι κωδικοί μητρώου διαγράφηκαν».
 */
export function useTillRegistry(options: {
	locale: () => SupportedLocale;
	saved: () => TillRegistryFacts | null;
	readOnly: () => boolean;
	links: () => TillProviderLinks;
	afterWrite: () => Promise<void>;
}) {
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	let values = $state<TillRegistryValues>({ ...TILL_REGISTRY_START });
	let pending = $state(false);
	// A refusal as the page says it (its words; whether the fields wear the error look) — never the api's own union.
	let failure = $state<string | null>(null);
	let refused = $state(false);
	let asked = $state(false);

	const stored = $derived(options.saved() !== null);
	const locked = $derived(options.readOnly() || pending);
	const ready = $derived(!locked && isTillRegistryReady(options.saved(), values));
	const opts = () => ({ locale: options.locale() });

	/** Leave for the page of the state — the form leaves the history. */
	function toState() {
		// The page's address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().provider, { replaceState: true });
	}

	/** A refused write: the session ends; a row changed meanwhile is read again; the rest are words. */
	async function refuse(error: unknown) {
		const reason = readTillLiveFailure(error, 'registry');
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'gone' || reason === 'exists') await options.afterWrite();
		refused = reason === 'refused';
		failure = tillLiveFailureText(
			reason === 'api-pair' ? 'unknown' : reason,
			'registry',
			stored,
			options.locale()
		);
	}

	/** Any typing, a closed form: the words of a refusal go. */
	function clear() {
		failure = null;
		refused = false;
	}

	const remover = createMutation<void, unknown, void>(() => ({
		networkMode: 'always' as const,
		mutationFn: () => removeTillRegistry()
	}));

	return {
		get values() {
			return values;
		},
		get stored() {
			return stored;
		},
		get ready() {
			return ready;
		},
		get pending() {
			return pending;
		},
		get locked() {
			return locked;
		},
		get refused() {
			return refused;
		},
		get failureText() {
			return failure;
		},
		/** «Διαγραφή κωδικών;» is open. */
		get asked() {
			return asked;
		},
		get removing() {
			return remover.isPending;
		},
		type(field: keyof TillRegistryValues, raw: string) {
			if (locked) return;
			values[field] = tillAccountTyped(raw);
			clear();
		},
		cancel() {
			values = { ...TILL_REGISTRY_START };
			clear();
			toState();
		},
		/** 🔴 D-W61-44 · 4F «Έλεγχος και αποθήκευση»: only what was typed (both the first time). */
		async save() {
			if (!ready) return;
			const plan = tillRegistryPlan(options.saved(), values);
			if (!plan) return;
			pending = true;
			clear();
			try {
				if (plan.kind === 'create') await createTillRegistry(plan.input);
				else await updateTillRegistry(plan.change);
			} catch (error) {
				pending = false;
				await refuse(error);
				return;
			}
			values = { ...TILL_REGISTRY_START };
			await options.afterWrite();
			pending = false;
			toasts?.show({ message: m.till_registry_saved({}, opts()) });
			toState();
		},
		/** U-255: the window first; nothing changes before its first button. */
		ask() {
			if (options.readOnly() || !stored) return;
			clear();
			asked = true;
		},
		close() {
			if (remover.isPending) return;
			asked = false;
		},
		/** 🔴 D-W61-4I «Διαγραφή κωδικών»: the window's first button. */
		async remove() {
			if (!asked || remover.isPending || options.readOnly()) return;
			try {
				await remover.mutateAsync();
			} catch (error) {
				asked = false;
				await refuse(error);
				return;
			}
			asked = false;
			values = { ...TILL_REGISTRY_START };
			await options.afterWrite();
			toasts?.show({ message: m.till_registry_deleted({}, opts()) });
			toState();
		}
	};
}

export type TillRegistryForm = ReturnType<typeof useTillRegistry>;
