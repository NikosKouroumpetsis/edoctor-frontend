import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillExportPreview, getTillExportSends, getTillExportSettings } from './endpoints';
import type { TillExportPeriodQuery } from './types';

const once = (failures: number, error: unknown) => !isFinalTillRefusal(error) && failures < 1;

/** 🔴 D-W64-95: a period's own words — the key of its read (the same period and office, the same answer). */
export function tillExportKey(query: TillExportPeriodQuery): string {
	return JSON.stringify([query.from, query.to, query.officeId]);
}

/**
 * 🔴 D-W64-95 (screen 138 «Τι θα πάρει»): one period in the browser only (a doctor's read, with the cookies), personal (gone
 * at a sign-out), under `documents()` — the issue of any document makes it old; read each time the page asks it, never
 * again in the background or on focus; one more try, never after a refusal that is an answer.
 */
export function tillExportPreviewQuery(query: TillExportPeriodQuery) {
	return queryOptions({
		queryKey: tillQueryKeys.documentsExport(tillExportKey(query)),
		queryFn: ({ signal }) => getTillExportPreview(query, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: once,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W64-92 · U-169: the accountant (masked) and «Κάθε μήνα αυτόματα» — personal, read again after each write. */
export function tillExportSettingsQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.exportSettings(),
		queryFn: ({ signal }) => getTillExportSettings(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: once,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W64-93: «Αποστολές», the newest first — personal, read again after a send or a change of the accountant. */
export function tillExportSendsQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.exportSends(),
		queryFn: ({ signal }) => getTillExportSends(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: once,
		meta: personalQueryMeta
	});
}
