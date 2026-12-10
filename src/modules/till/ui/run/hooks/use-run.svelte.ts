import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import { newUuid } from '$shared/lib/ids';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	cancelTillSaleRun,
	isTillSaleRunMiss,
	isTillSaleRunSettled,
	tillSaleRunQuery
} from '$modules/till/api/attempts';
import { readTillSaleFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	TILL_SALE_RUN_DONE_AFTER_MS,
	TILL_SALE_RUN_MISSES,
	TILL_SALE_RUN_TICK_MS
} from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { tillSaleRunRoute } from '$modules/till/lib/sale-fail';
import { tillSaleRunLeft, tillSaleRunPage } from '$modules/till/lib/sale-run';
import type { TillSaleRunLinks } from '../types';

export type TillSaleRunView = 'loading' | 'failed' | 'ready';

type Press = 'done' | 'skipped' | 'refused';

/**
 * Screen 113 «Κάρτα σε εξέλιξη» (D-W62-C5 … CC): ONE running payment — 🔴 D-W62-C8 read at the server's pace, in the
 * background too, until it is settled, and opening it only reads; three misses in a row say «Χωρίς σύνδεση…» and the page
 * stays; 🔴 D-W62-C7 the count from the server's `expiresAt − serverNow` on the page's monotonic clock; 🔴 D-W62-C9 ONE
 * cancel of a press (the same id again on a lost answer), 112 with its toast, a refusal read again without a word.
 */
export function useTillSaleRun(options: {
	locale: () => SupportedLocale;
	cartId: () => string;
	attemptId: () => string;
	links: () => TillSaleRunLinks;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);

	let misses = $state(0);
	const runRead = createQuery(() => ({
		...tillSaleRunQuery(options.attemptId(), (answered) => {
			misses = answered ? 0 : misses + 1;
		}),
		enabled: browser
	}));
	const reads = $derived({
		data: runRead.data,
		error: runRead.error,
		isSuccess: runRead.isSuccess
	});
	const run = $derived(reads.data ?? null);
	const running = $derived(run !== null && !isTillSaleRunSettled(run.phase));

	let now = $state(performance.now());
	$effect(() => {
		if (!running) return;
		now = performance.now();
		const timer = setInterval(() => (now = performance.now()), TILL_SALE_RUN_TICK_MS);
		return () => clearInterval(timer);
	});

	let keepWaiting = $state(false);
	const page = $derived(
		run
			? tillSaleRunPage(
					run,
					{ leftMs: tillSaleRunLeft(run, now), keepWaiting, misses, readOnly },
					options.locale()
				)
			: null
	);

	// 🔴 D-W62-C5 · C3 · CE: a payment of no receipt of this address, not there for the doctor (404, no licence), or an ended licence (as 107 / 112).
	const gone = $derived(
		readOnly ||
			(reads.error instanceof ApiError && [403, 404].includes(reads.error.status)) ||
			(run !== null &&
				run.cartId !== null &&
				run.cartId.toLowerCase() !== options.cartId().toLowerCase())
	);
	const view = $derived.by((): TillSaleRunView => {
		if (run) return 'ready';
		if (reads.isSuccess && reads.data === null) return 'failed';
		const error = reads.error;
		const answered =
			error instanceof ApiError && !isTillSaleRunMiss(error) && ![401, 429].includes(error.status);
		return answered && !gone ? 'failed' : 'loading';
	});

	// A rune (D-W62-EM): the wait for 115 below ends with any leaving of the page.
	let leaving = $state(false);
	/** The page leaves ONCE, in place of itself (the browser's «back» never returns to a payment that ended). */
	function leave(href: string, message?: string) {
		if (leaving) return;
		leaving = true;
		if (message) toasts?.show({ message });
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, { replaceState: true });
	}
	function toTill() {
		leave(options.links().till);
	}
	$effect(() => {
		if (gone) untrack(() => toTill());
	});

	// 🔴 D-W62-DD: ONE rule from the payment's outcome — the doctor's own cancel ⇒ 112 with its toast (on a refresh too);
	// stated «Δεν πληρώθηκε», or the earlier payment of `?from` once its receipt is issued ⇒ the receipt's 112, the
	// terminal released — at once; 🔴 D-W62-CA · EC · EM its receipt issued ⇒ 115 after «Πληρώθηκε · Εκδίδεται η
	// απόδειξη…» (below); anything else stays (113 until the receipt is issued, or 114 when its outcome says so).
	const route = $derived(run ? tillSaleRunRoute(run) : null);
	$effect(() => {
		const links = options.links();
		const words = { locale: options.locale() };
		if (gone || leaving) return;
		if (route === 'pay-cancelled') {
			untrack(() => leave(links.pay, m.payments_sale_run_cancelled({}, words)));
		} else if (route === 'pay-freed' || (route === 'done' && links.fromPay)) {
			untrack(() => leave(links.fromPay ?? links.pay, m.payments_sale_fail_released({}, words)));
		}
	});
	// 🔴 D-W62-EM: the issued receipt's id alone keys the wait — a read meanwhile (a new answer, the same id) is no change.
	const issued = $derived(
		route === 'done' && !options.links().fromPay ? (run?.documentId ?? null) : null
	);
	/**
	 * 🔴 D-W62-EM (`sale.js` `runTick`, the application's `PAYMENTS_SALE_RUN_DONE_AFTER_MS`): issued ⇒ «Πληρώθηκε ·
	 * Εκδίδεται η απόδειξη…» stays 2″, then 115 of it ONCE, in place of 113 («back» never returns to it); the wait ends
	 * with the page — gone, left another way, or unmounted.
	 */
	$effect(() => {
		const documentId = issued;
		if (documentId === null || gone || leaving) return;
		const later = setTimeout(
			() => leave(options.links().done(documentId)),
			TILL_SALE_RUN_DONE_AFTER_MS
		);
		return () => clearTimeout(later);
	});
	let ended: unknown = null;
	$effect(() => {
		const error = reads.error;
		if (!(error instanceof ApiError) || error.status !== 401 || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let busy = $state(false);
	let reservation: string | null = null;
	const canceller = createMutation<void, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (clientResultId) => cancelTillSaleRun(options.attemptId(), clientResultId)
	}));

	/**
	 * 🔴 D-W62-C9: a refused cancel — the session's ends it, a payment not there leaves; an answer that never came keeps the
	 * press's id (the same press again is the same cancel); the server's refusal (it opened meanwhile: 409) is read again and
	 * shows its new phase with no word; too many, the licence or anything else say the till's words.
	 */
	async function refuse(error: unknown) {
		const reason = readTillSaleFailure(error);
		if (!isTillSaleRunMiss(error)) reservation = null;
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'gone') {
			toTill();
			return;
		}
		if (reason !== 'changed' && reason !== 'invalid') {
			toasts?.show({
				message: tillWriteFailureText(
					reason === 'rate-limited' ? 'rate-limited' : 'unknown',
					options.locale()
				)
			});
		}
		await client.invalidateQueries({ queryKey: tillQueryKeys.saleRun(options.attemptId()) });
	}

	/**
	 * 🔴 D-W62-C9 (`sale.js` `q-rcancel`): «Ακύρωση» / «Άλλος τρόπος πληρωμής» — ONE cancel while the server says it takes
	 * one; done ⇒ the receipt opens again at 112 with «Η χρέωση ακυρώθηκε · δεν χρεώθηκε τίποτα».
	 */
	async function cancel(): Promise<Press> {
		const actions = page?.actions ?? [];
		if (busy || leaving || !(actions.includes('cancel') || actions.includes('other'))) {
			return 'skipped';
		}
		busy = true;
		reservation ??= newUuid();
		try {
			await canceller.mutateAsync(reservation);
			reservation = null;
			leaving = true;
			void client.invalidateQueries({ queryKey: tillQueryKeys.saleCart(options.cartId()) });
			void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
			toasts?.show({ message: m.payments_sale_run_cancelled({}, { locale: options.locale() }) });
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(options.links().pay, { replaceState: true });
			return 'done';
		} catch (error) {
			await refuse(error);
			return 'refused';
		} finally {
			busy = false;
		}
	}

	return {
		get view() {
			return view;
		},
		/** 🔴 D-W62-DD: 113 (`run`, `done`) or 114 (`fail`); `null` before the first answer. */
		get route() {
			return route;
		},
		/** The payment's facts as the server last told them (114 builds its own words from them). */
		get run() {
			return run;
		},
		get page() {
			return page;
		},
		get busy() {
			return busy;
		},
		/** 🔴 D-W62-C8: «Χωρίς σύνδεση…» after three misses in a row — before the first answer too. */
		get offline() {
			if (page) return page.offline;
			return misses >= TILL_SALE_RUN_MISSES
				? m.payments_sale_run_offline({}, { locale: options.locale() })
				: null;
		},
		retry() {
			void runRead.refetch();
		},
		leave,
		cancel,
		/** 🔴 D-W62-C9 · CC («Συνέχεια αναμονής»): the page shows «Στάλθηκε» again until the server's own end. */
		keepWaiting() {
			keepWaiting = true;
		}
	};
}

export type TillSaleRunHook = ReturnType<typeof useTillSaleRun>;
