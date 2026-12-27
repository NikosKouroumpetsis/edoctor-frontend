import { ApiError } from '$shared/lib/http';
import { staffGet } from '$modules/backoffice/api/client';
import { mapStaffSummary } from './map';
import type { StaffSummary } from './types';

const SUMMARY_PATH = '/doctor/backoffice/summary';

/** `GET /doctor/backoffice/summary` (screen 141); an answer of another shape is a read that failed. */
export async function getStaffSummary(signal?: AbortSignal): Promise<StaffSummary> {
	const summary = mapStaffSummary(await staffGet<unknown>(SUMMARY_PATH, { signal }));
	if (!summary) throw new ApiError('Not a summary', 0, SUMMARY_PATH);
	return summary;
}
