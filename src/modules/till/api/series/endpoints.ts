import {
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost,
	httpSessionPut
} from '$shared/lib/http';
import {
	mapTillSeries,
	mapTillSeriesBootstrapped,
	mapTillSeriesDetail,
	mapTillSeriesList,
	mapTillSeriesNewNames,
	mapTillSeriesTaxes,
	mapTillTaxCatalogue,
	toTillSeriesBootstrapBody,
	toTillSeriesCreateBody,
	toTillSeriesTaxBody,
	toTillSeriesUpdateBody
} from './map';
import type {
	TillSeriesBootstrapView,
	TillSeriesChange,
	TillSeriesDetailFacts,
	TillSeriesDetailView,
	TillSeriesFacts,
	TillSeriesInput,
	TillSeriesListView,
	TillSeriesNewNames,
	TillSeriesNewNamesView,
	TillSeriesStartNumbers,
	TillSeriesTaxInput,
	TillSeriesTaxListView,
	TillSeriesTaxRule,
	TillSeriesView,
	TillTaxCatalogue,
	TillTaxCatalogueView,
	TillTaxCategory
} from './types';

export const TILL_SERIES_PATH = '/erp-document-series/document-series';
/** 🔴 D-W61-65: the server's catalogue of the two taxes (no licence asked). */
export const TILL_TAX_CATALOGUE_PATH = '/erp-document-series/options/series-tax-categories';

/** One series' own address (its server id, escaped: one segment, whatever it holds). */
const seriesPath = (seriesId: string) => `${TILL_SERIES_PATH}/${encodeURIComponent(seriesId)}`;

/** One series' action (`start`, `restore`, `archive`), its own address. */
const actionPath = (seriesId: string, action: 'start' | 'restore' | 'archive') =>
	`${seriesPath(seriesId)}/${action}`;

/**
 * 🔴 D-W61-52: the series of ONE office of the session's own doctor, with the cookies — its active ones, or (`archived`)
 * only its archived ones, the latest archived first. Nothing in the request names a doctor (no `tenantUserId`).
 */
export async function getTillSeries(
	officeId: string,
	archived: boolean,
	signal?: AbortSignal
): Promise<TillSeriesFacts[]> {
	return mapTillSeriesList(
		await httpSessionGet<TillSeriesListView>(TILL_SERIES_PATH, {
			params: { financialBranchId: officeId, ...(archived ? { archived: true } : {}) },
			signal
		})
	);
}

/**
 * 🔴 D-W61-59 (98's dot): which of the given offices of a till have no active series — each office's own list, read
 * together; one that is not answered fails the whole (a dot only on what is known).
 */
export async function getTillSeriesGaps(
	officeIds: readonly string[],
	signal?: AbortSignal
): Promise<string[]> {
	const lists = await Promise.all(
		officeIds.map((officeId) => getTillSeries(officeId, false, signal))
	);
	return officeIds.filter((_, index) => lists[index].length === 0);
}

/**
 * 🔴 D-W61-A3 (screen 97): the active series of several offices of a till at once — each office's own list, read together;
 * one that is not answered fails the whole. Keyed by the office's id (an office named twice is read once).
 */
export async function getTillSeriesOfOffices(
	officeIds: readonly string[],
	signal?: AbortSignal
): Promise<Record<string, TillSeriesFacts[]>> {
	const offices = [...new Set(officeIds)];
	const lists = await Promise.all(
		offices.map((officeId) => getTillSeries(officeId, false, signal))
	);
	return Object.fromEntries(offices.map((officeId, index) => [officeId, lists[index]]));
}

/**
 * 🔴 D-W61-5E «Δημιουργία βασικών σειρών»: `POST …/bootstrap-defaults` (201) for an office with a till — the six basic
 * series it lacks; how many it made. 🔴 D-W61-A0 (screen 97): with «Συνεχίζω την αρίθμηση» the first number of its ΑΠΥ
 * and ΤΠΥ too (a new series starts there, an unused one takes it; one that issued answers 409 `SERIES_LOCKED`).
 */
export async function bootstrapTillSeries(
	officeId: string,
	startNumbers?: TillSeriesStartNumbers
): Promise<number> {
	return mapTillSeriesBootstrapped(
		await httpSessionPost<TillSeriesBootstrapView>(`${TILL_SERIES_PATH}/bootstrap-defaults`, {
			body: toTillSeriesBootstrapBody(officeId, startNumbers)
		})
	);
}

/**
 * 🔴 D-W61-53 · D-W61-5C «Η «Νέα απόδειξη» ανοίγει με»: `POST …/{id}/start` with the body `{}` — the series becomes its
 * office's start series, the flag leaving the other in the same write.
 */
export async function startTillSeries(seriesId: string): Promise<TillSeriesFacts | null> {
	return mapTillSeries(
		await httpSessionPost<TillSeriesView>(actionPath(seriesId, 'start'), { body: {} })
	);
}

/** 🔴 D-W61-54 · D-W61-5E «Επαναφορά»: `POST …/{id}/restore` with the body `{}` — active again, with no flag of its own. */
export async function restoreTillSeries(seriesId: string): Promise<TillSeriesFacts | null> {
	return mapTillSeries(
		await httpSessionPost<TillSeriesView>(actionPath(seriesId, 'restore'), { body: {} })
	);
}

/**
 * 🔴 D-W61-62 (screen 103): ONE series of the session's own doctor — the list's facts, its counts, and what holds once it
 * leaves (`null`: an answer that is no series). An archived one, another doctor's or none answers 404.
 */
export async function getTillSeriesDetail(
	seriesId: string,
	signal?: AbortSignal
): Promise<TillSeriesDetailFacts | null> {
	return mapTillSeriesDetail(
		await httpSessionGet<TillSeriesDetailView>(seriesPath(seriesId), { signal })
	);
}

/** 🔴 D-W61-61: the next free name of each of the six kinds, for an office of the doctor's with a till (else 404). */
export async function getTillSeriesNewNames(
	officeId: string,
	signal?: AbortSignal
): Promise<TillSeriesNewNames> {
	return mapTillSeriesNewNames(
		await httpSessionGet<TillSeriesNewNamesView>(`${TILL_SERIES_PATH}/new-names`, {
			params: { financialBranchId: officeId },
			signal
		})
	);
}

/** 🔴 D-W61-60 «Δημιουργία σειράς»: `POST` (201) — the new series as `GET …/{id}` shows it. */
export async function createTillSeries(
	input: TillSeriesInput
): Promise<TillSeriesDetailFacts | null> {
	return mapTillSeriesDetail(
		await httpSessionPost<TillSeriesDetailView>(TILL_SERIES_PATH, {
			body: toTillSeriesCreateBody(input)
		})
	);
}

/** 🔴 D-W61-63 «Αποθήκευση»: `PATCH` with ONLY what changed — the series as `GET …/{id}` shows it. */
export async function updateTillSeries(
	seriesId: string,
	change: TillSeriesChange
): Promise<TillSeriesDetailFacts | null> {
	return mapTillSeriesDetail(
		await httpSessionPatch<TillSeriesDetailView>(seriesPath(seriesId), {
			body: toTillSeriesUpdateBody(change)
		})
	);
}

/** 🔴 U-259 · D-W61-64 «Διαγραφή σειράς»: `DELETE` with the body `{}` — a series that issued nothing, gone for good. */
export async function deleteTillSeries(seriesId: string): Promise<void> {
	await httpSessionDelete<unknown>(seriesPath(seriesId), { body: {} });
}

/** 🔴 D-W61-54 · D-W61-6D «Αρχειοθέτηση σειράς»: `POST …/{id}/archive` with the body `{}` (screen 102's server). */
export async function archiveTillSeries(seriesId: string): Promise<void> {
	await httpSessionPost<unknown>(actionPath(seriesId, 'archive'), { body: {} });
}

/** 🔴 D-W61-65: the series' tax rules (an ended licence still reads them). */
export async function getTillSeriesTaxes(
	seriesId: string,
	signal?: AbortSignal
): Promise<TillSeriesTaxRule[]> {
	return mapTillSeriesTaxes(
		await httpSessionGet<TillSeriesTaxListView>(`${seriesPath(seriesId)}/taxes`, { signal })
	);
}

/** 🔴 D-W61-65: ONE tax of the series written whole (`PUT …/taxes/{category}`) — every rule of the series after it. */
export async function putTillSeriesTax(
	seriesId: string,
	category: TillTaxCategory,
	input: TillSeriesTaxInput
): Promise<TillSeriesTaxRule[]> {
	return mapTillSeriesTaxes(
		await httpSessionPut<TillSeriesTaxListView>(`${seriesPath(seriesId)}/taxes/${category}`, {
			body: toTillSeriesTaxBody(input)
		})
	);
}

/** 🔴 D-W61-6E: the server's catalogue of the two taxes, in its order and with its words. */
export async function getTillTaxCatalogue(signal?: AbortSignal): Promise<TillTaxCatalogue> {
	return mapTillTaxCatalogue(
		await httpSessionGet<TillTaxCatalogueView>(TILL_TAX_CATALOGUE_PATH, { signal })
	);
}
