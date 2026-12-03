import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	getTillSeries,
	getTillSeriesDetail,
	getTillSeriesGaps,
	getTillSeriesNewNames,
	getTillSeriesOfOffices,
	getTillSeriesTaxes,
	getTillTaxCatalogue
} from './endpoints';

/**
 * 🔴 D-W61-52 · U-65.6: the series of one office — its active ones, or (`archived`) its archived ones — in the browser only
 * (a doctor's read, with the cookies), personal (gone at a sign-out); read each time its page opens, never by itself while
 * the page is worked on; one more try, never after a refusal that is an answer (`401`, `403`, `404`).
 */
export function tillSeriesQuery(officeId: string, archived: boolean) {
	return queryOptions({
		queryKey: tillQueryKeys.seriesOf(officeId, archived),
		queryFn: ({ signal }) => getTillSeries(officeId, archived, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W61-59 (98's dot): which offices of a till have no series — under `series()` (a write of a series reads it again)
 * and keyed by the offices (a till added or removed in «Έδρα και ιατρεία» asks again); again when the page comes back to
 * the front, as the readiness the other dots read. Personal, gone at a sign-out; a refusal is an answer.
 */
export function tillSeriesGapsQuery(officeIds: readonly string[]) {
	return queryOptions({
		queryKey: tillQueryKeys.seriesGaps(officeIds),
		queryFn: ({ signal }) => getTillSeriesGaps(officeIds, signal),
		refetchOnWindowFocus: 'always',
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W61-A3 (screen 97): the active series of the offices of a till — under `series()` (a write of a series reads it
 * again) and keyed by the offices; read each time the page opens, never by itself while a step is worked on. Personal,
 * gone at a sign-out; a refusal is an answer.
 */
export function tillSeriesOfOfficesQuery(officeIds: readonly string[]) {
	return queryOptions({
		queryKey: tillQueryKeys.seriesOfOffices(officeIds),
		queryFn: ({ signal }) => getTillSeriesOfOffices(officeIds, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W61-62 · U-65.6 (screen 103): ONE series — read each time its page opens, never by itself while the page is worked
 * on (a field typed stays over what was read); personal; one more try, never after a refusal that is an answer (404: the
 * series went).
 */
export function tillSeriesDetailQuery(seriesId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.seriesOne(seriesId),
		queryFn: ({ signal }) => getTillSeriesDetail(seriesId, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W61-61: the next free names of an office (404: no till there), read as the new series' page opens. */
export function tillSeriesNewNamesQuery(officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.seriesNames(officeId),
		queryFn: ({ signal }) => getTillSeriesNewNames(officeId, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W61-65: the tax rules of a series (its two rows of screen 103, its tax's page). */
export function tillSeriesTaxesQuery(seriesId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.seriesTaxes(seriesId),
		queryFn: ({ signal }) => getTillSeriesTaxes(seriesId, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W61-6E: the server's catalogue of the two taxes — the same for every doctor and every page while the tab lives (no
 * write changes it), yet read with the session's cookies and gone at a sign-out as every read of the till.
 */
export function tillTaxCatalogueQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.taxCatalogue(),
		queryFn: ({ signal }) => getTillTaxCatalogue(signal),
		staleTime: Infinity,
		refetchOnWindowFocus: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
