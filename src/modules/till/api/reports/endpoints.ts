import { httpSessionGet } from '$shared/lib/http';
import { mapTillReport } from './map';
import type { TillReport, TillReportQuery, TillReportSummaryView } from './types';

// 🔴 D-W64-81 (screen 137 «Αναφορές»): ONE read per period — the sums of the database, no bound of 92 days.
export const TILL_REPORT_SUMMARY_PATH = '/erp-financial-document/reports/summary';

/**
 * 🔴 D-W64-81 · D-W64-87 (screen 137): one period of the session's own doctor — its two Greek days (both included), its unit,
 * one office of his (or every office) and the period it is compared with, both of its days or none; with the cookies. Only
 * days, a unit and a server id ever go into the address.
 */
export async function getTillReport(
	query: TillReportQuery,
	signal?: AbortSignal
): Promise<TillReport> {
	return mapTillReport(
		await httpSessionGet<TillReportSummaryView>(TILL_REPORT_SUMMARY_PATH, {
			params: {
				from: query.from,
				to: query.to,
				groupBy: query.unit,
				officeId: query.officeId ?? undefined,
				compareFrom: query.compare?.from,
				compareTo: query.compare?.to
			},
			signal
		})
	);
}
