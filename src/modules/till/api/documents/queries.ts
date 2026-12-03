import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { TILL_HOME_POLL_MS } from '$modules/till/config';
import { getTillAttention, getTillDayTakings, getTillReceipts, getTillUnbilled } from './endpoints';

/**
 * 🔴 D-W61-B6 · U-65.6 (screen 96): every read of the day of one office in the browser only (a doctor's read, with the
 * cookies), personal (gone at a sign-out), under the day's root; again every 60″ while the page shows (never in the
 * background, «Σήμερα»'s D-W51-24) and at once when it comes back to the front; one more try, never after a refusal that
 * is an answer (`401`, `403`, `404`) — nor a clock that keeps asking it.
 */
const day = {
	refetchInterval: (query: { state: { error: unknown } }) =>
		isFinalTillRefusal(query.state.error) ? false : TILL_HOME_POLL_MS,
	refetchIntervalInBackground: false,
	refetchOnWindowFocus: 'always' as const,
	retry: (failures: number, error: unknown) => !isFinalTillRefusal(error) && failures < 1
};

/** «Εισπράξεις σήμερα»: the daily report of `date` (`YYYY-MM-DD`). */
export function tillDayTakingsQuery(officeId: string, date: string) {
	return queryOptions({
		...day,
		queryKey: tillQueryKeys.dayTakings(officeId, date),
		queryFn: ({ signal }) => getTillDayTakings(officeId, date, signal),
		meta: personalQueryMeta
	});
}

/** «Θέλουν προσοχή»: the rejected receipts and the card payments that have not closed. */
export function tillAttentionQuery(officeId: string) {
	return queryOptions({
		...day,
		queryKey: tillQueryKeys.dayAttention(officeId),
		queryFn: ({ signal }) => getTillAttention(officeId, signal),
		meta: personalQueryMeta
	});
}

/** «Τελευταίες αποδείξεις»: of `date`, or (`null`, an ended licence) of any day. */
export function tillReceiptsQuery(officeId: string, date: string | null) {
	return queryOptions({
		...day,
		queryKey: tillQueryKeys.dayReceipts(officeId, date),
		queryFn: ({ signal }) => getTillReceipts(officeId, date, signal),
		meta: personalQueryMeta
	});
}

/** «Ραντεβού χωρίς απόδειξη» (both licences): the completed appointments of `date` that have no receipt. */
export function tillUnbilledQuery(officeId: string, date: string) {
	return queryOptions({
		...day,
		queryKey: tillQueryKeys.dayUnbilled(officeId, date),
		queryFn: ({ signal }) => getTillUnbilled(officeId, date, signal),
		meta: personalQueryMeta
	});
}
