import { staffGet } from '$modules/backoffice/api/client';
import { mapStaffHistoryEntry, mapStaffHistoryPage } from './map';
import type { StaffHistoryEntry, StaffHistoryFilter, StaffHistoryPageFacts } from './types';

const HISTORY_PATH = '/staff-history';

/**
 * One page of what the team did, newest first (`GET /staff-history`): of one kind, of one doctor, of one member, or with
 * the words searched (a member's name or whom the action was about). The support is answered only with a doctor named.
 * `null` for an answer that is no page.
 */
export async function listStaffHistory(
	input: StaffHistoryFilter & { limit: number; cursor?: string },
	signal?: AbortSignal
): Promise<StaffHistoryPageFacts | null> {
	return mapStaffHistoryPage(
		await staffGet<unknown>(HISTORY_PATH, {
			params: {
				kind: input.kind,
				doctorId: input.doctorId,
				actorId: input.actorId,
				q: input.query || undefined,
				cursor: input.cursor,
				limit: input.limit
			},
			signal
		})
	);
}

/** One action by its id (`GET /staff-history/:entryId`); `null` for an answer that is no action. */
export async function getStaffHistoryEntry(
	entryId: string,
	signal?: AbortSignal
): Promise<StaffHistoryEntry | null> {
	return mapStaffHistoryEntry(
		await staffGet<unknown>(`${HISTORY_PATH}/${encodeURIComponent(entryId)}`, { signal })
	);
}
