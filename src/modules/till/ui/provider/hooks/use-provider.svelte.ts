import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillLiveFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	removeTillProvider,
	tillAccountBlockQuery,
	tillProviderQuery,
	verifyTillProvider,
	type TillProviderFacts
} from '$modules/till/api/provider';
import { tillRegistryQuery } from '$modules/till/api/registry';
import { tillProviderBlockNotice } from '$modules/till/lib/attention';
import { tillLiveFailureText, tillProviderStatus } from '$modules/till/lib/provider';
import type { TillProviderAsked, TillProviderView } from '../types';

/**
 * Wave 6.1 · screen 101 «Σύνδεση με τον πάροχο» (D-W61-42, 4D, 4H, 4I; `till.js` `pvHub`): the section's two reads and
 * what its page of the state does.
 * - Two reads, the provider's account and the registry's codes: masked names and `has…`, never a secret (U-169).
 * - 🔴 D-W61-4H «Έλεγχος σύνδεσης» / «Έλεγχος ξανά» (`verify`, body `{}`): accepted ⇒ «Η σύνδεση δουλεύει» and the card
 *   «συνδεδεμένος»; refused ⇒ the card turns «έπεσε» (read again), no other word; «δεν απαντά» ⇒ its words, nothing
 *   changes. The button shows it works and takes no second press.
 * - 🔴 D-W61-4I · U-255 «Αποσύνδεση παρόχου»: the window first, nothing before its first button, then `DELETE` `{}`.
 * - What a write makes old: the two reads, the till's readiness (the dots of 98) and `onWrite` (the screen: the doctor's).
 * Neither write carries anything of the doctor's but the session: their variables are none (the mutation keeps nothing).
 */
export function useTillProvider(options: {
	locale: () => SupportedLocale;
	readOnly: () => boolean;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const providerRead = createQuery(() => ({ ...tillProviderQuery(), enabled: browser }));
	const registryRead = createQuery(() => ({ ...tillRegistryQuery(), enabled: browser }));
	// 🔴 w64-w6c (D-W64-6H): the provider's block of the doctor's account with its reason (the bundle, no office named).
	const blockRead = createQuery(() => ({ ...tillAccountBlockQuery(null), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const provider = $derived({
		data: providerRead.data,
		isError: providerRead.isError,
		error: providerRead.error
	});
	const registry = $derived({
		data: registryRead.data,
		isError: registryRead.isError,
		error: registryRead.error
	});

	const view = $derived.by((): TillProviderView => {
		const reads = [provider, registry];
		if (reads.every((read) => read.data !== undefined)) return 'ready';
		return reads.some((read) => read.data === undefined && read.isError) ? 'failed' : 'loading';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [provider.error, registry.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	// The clock {πότε} reads from: taken again each time the account is read again.
	const now = $derived.by(() => {
		void provider.data;
		return Date.now();
	});
	const status = $derived(tillProviderStatus(provider.data ?? null, now, options.locale()));
	// 🔴 w64-w6c (D-W64-6H): «Ο πάροχος δεν δέχεται αποδείξεις» and the reason's sentence alone, since when on the server's
	// clock (D-118); `null` while nothing blocks the account (or its read got no answer).
	const blocked = $derived.by(() => {
		const block = blockRead.data ?? null;
		return block
			? tillProviderBlockNotice(block, 'provider', readServerNow(), options.locale())
			: null;
	});

	let asked = $state<TillProviderAsked | null>(null);
	const opts = () => ({ locale: options.locale() });

	/** What a write changed: the two reads and the till's readiness again (read now), then the screen's (the doctor's). */
	async function afterWrite() {
		await Promise.all([
			client.invalidateQueries({ queryKey: tillQueryKeys.provider() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.registry() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.readiness() })
		]);
		options.onWrite?.();
	}

	const checker = createMutation<TillProviderFacts | null, unknown, void>(() => ({
		networkMode: 'always' as const,
		mutationFn: () => verifyTillProvider()
	}));
	const remover = createMutation<void, unknown, void>(() => ({
		networkMode: 'always' as const,
		mutationFn: () => removeTillProvider()
	}));

	return {
		get view() {
			return view;
		},
		/** The provider's account (`null` none), once read. */
		get provider() {
			return provider.data ?? null;
		},
		/** The registry's codes (`null` none), once read. */
		get registry() {
			return registry.data ?? null;
		},
		get status() {
			return status;
		},
		/** 🔴 w64-w6c (D-W64-6H): the notice of a blocked account (`null` none). */
		get blocked() {
			return blocked;
		},
		/** «Έλεγχος σύνδεσης» on its way: the button says so and takes no second press. */
		get checking() {
			return checker.isPending;
		},
		/** The window open over the page, `null` none. */
		get asked() {
			return asked;
		},
		get removing() {
			return remover.isPending;
		},
		afterWrite,
		retry() {
			if (provider.isError) void providerRead.refetch();
			if (registry.isError) void registryRead.refetch();
		},
		/** 🔴 D-W61-4H: the stored details tried at the provider; nothing of them leaves the server. */
		async check() {
			if (checker.isPending || options.readOnly() || !provider.data) return;
			try {
				await checker.mutateAsync();
			} catch (error) {
				const reason = readTillLiveFailure(error, 'provider');
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				// Refused: the server wrote the refusal — the card reads «έπεσε» (no other word); gone: «Χωρίς πάροχο».
				if (reason === 'refused' || reason === 'gone') {
					await afterWrite();
					return;
				}
				// D-W61-4U: as the app, the button's outcome in a toast, failure or not (`till.js:915`).
				toasts?.show({
					message: tillLiveFailureText(
						reason === 'api-pair' ? 'unknown' : reason,
						'provider',
						true,
						options.locale()
					)
				});
				return;
			}
			await afterWrite();
			toasts?.show({ message: m.till_provider_works({}, opts()) });
		},
		/** U-255: the window first; nothing changes before its first button. */
		ask(what: TillProviderAsked) {
			if (options.readOnly()) return;
			asked = what;
		},
		close() {
			if (remover.isPending) return;
			asked = null;
		},
		/** 🔴 D-W61-4I «Αποσύνδεση παρόχου»: the window's first button — `DELETE` `{}`, then «Ο πάροχος αποσυνδέθηκε». */
		async disconnect() {
			if (asked !== 'disconnect' || remover.isPending || options.readOnly()) return;
			try {
				await remover.mutateAsync();
			} catch (error) {
				asked = null;
				const reason = readTillLiveFailure(error, 'provider');
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				await afterWrite();
				if (reason !== 'gone') {
					toasts?.show({
						message: tillLiveFailureText(
							reason === 'refused' || reason === 'down' || reason === 'api-pair'
								? 'unknown'
								: reason,
							'provider',
							true,
							options.locale()
						)
					});
				}
				return;
			}
			asked = null;
			await afterWrite();
			toasts?.show({ message: m.till_provider_disconnected({}, opts()) });
		}
	};
}

export type TillProvider = ReturnType<typeof useTillProvider>;
