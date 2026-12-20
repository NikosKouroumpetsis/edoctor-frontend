import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { TILL_SALE_RUN_POLL_MS, TILL_SALE_RUN_SLOW_POLL_MS } from '$modules/till/config';
import {
	getTillPaymentPlace,
	getTillRefundRun,
	getTillSaleRun,
	getTillSaleRunOf
} from './endpoints';
import { isTillSaleRunSettled } from './map';
import type { TillSaleRun } from './types';

/** 🔴 D-W62-C8: a read that never reached the server or got no answer of it — no network, the server's own failure. */
export function isTillSaleRunMiss(error: unknown): boolean {
	return !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
}

/**
 * 🔴 D-W62-C8 · C2: when the payment is read again — never once it is settled, once the answer is no payment of the page or
 * after a refusal that is an answer (the session, the licence, not there); every 10″ after a 429 (slower, never broken);
 * else at the server's own pace.
 */
export function tillSaleRunPace(
	run: TillSaleRun | null | undefined,
	error: unknown
): number | false {
	if (run === null || (run && isTillSaleRunSettled(run.phase))) return false;
	if (isFinalTillRefusal(error)) return false;
	if (error instanceof ApiError && error.status === 429) return TILL_SALE_RUN_SLOW_POLL_MS;
	return run?.pollMs ?? TILL_SALE_RUN_POLL_MS;
}

/**
 * 🔴 D-W62-C7 · C8 · CB · U-65.6 (screen 113): ONE running payment, in the browser only, personal (gone at a sign-out), under
 * the sale's root — read again at the server's pace ALSO with the page in the background, until it is settled; a miss is
 * no stop (no retry of its own: the next read is the retry). `onRead` hears each read: answered by the server, or a miss.
 */
export function tillSaleRunQuery(attemptId: string, onRead?: (answered: boolean) => void) {
	return queryOptions({
		queryKey: tillQueryKeys.saleRun(attemptId),
		queryFn: ({ signal }) =>
			getTillSaleRun(attemptId, signal).then(
				(run) => {
					onRead?.(true);
					return run;
				},
				(error: unknown) => {
					if (!signal.aborted) onRead?.(!isTillSaleRunMiss(error));
					throw error;
				}
			),
		refetchInterval: (query) => tillSaleRunPace(query.state.data, query.state.error),
		refetchIntervalInBackground: true,
		refetchOnWindowFocus: 'always',
		staleTime: 0,
		retry: false,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W64-42 · D-W64-48 (screen 133 «Επιστροφή σε εξέλιξη»): ONE card refund, read as 113 reads a payment — in the browser
 * only, personal, at the server's pace in the background too until it is settled, a miss no stop (`onRead` hears each
 * read) — under the documents' root.
 */
export function tillRefundRunQuery(attemptId: string, onRead?: (answered: boolean) => void) {
	return queryOptions({
		queryKey: tillQueryKeys.documentsRefund(attemptId),
		queryFn: ({ signal }) =>
			getTillRefundRun(attemptId, signal).then(
				(run) => {
					onRead?.(true);
					return run;
				},
				(error: unknown) => {
					if (!signal.aborted) onRead?.(!isTillSaleRunMiss(error));
					throw error;
				}
			),
		refetchInterval: (query) => tillSaleRunPace(query.state.data, query.state.error),
		refetchIntervalInBackground: true,
		refetchOnWindowFocus: 'always',
		staleTime: 0,
		retry: false,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W64-7C (screen 136, w64-w7c): where ONE payment's own page is — read once (never again on its own: no timer), fresh
 * for a minute, personal (gone at a sign-out), under the sale's root; 96 / 135 read it for a card's button, 75 at a press.
 */
export function tillPaymentPlaceQuery(attemptId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.salePlace(attemptId),
		queryFn: ({ signal }) => getTillPaymentPlace(attemptId, signal),
		staleTime: 60_000,
		retry: false,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W62-ED (screen 96 «Δείτε την πληρωμή»): the newest payment of ONE document, read on the press alone (fresh, never
 * again on its own), personal (gone at a sign-out), under the sale's root.
 */
export function tillSaleRunOfQuery(documentId: string, officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.saleRunOf(documentId),
		queryFn: ({ signal }) => getTillSaleRunOf(documentId, officeId, signal),
		staleTime: 0,
		retry: false,
		meta: personalQueryMeta
	});
}
