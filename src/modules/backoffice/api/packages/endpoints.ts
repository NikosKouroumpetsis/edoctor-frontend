import { staffDelete, staffGet, staffPost } from '$modules/backoffice/api/client';
import { mapStaffSmsLedgerPage, mapStaffSmsPackages } from './map';
import type { StaffSmsLedgerPageFacts, StaffSmsPackageFacts } from './types';

const PACKAGES = '/notification/backoffice/sms-packages';
const LEDGER = '/notification/backoffice/ledger';

/** Screen 148: every SMS package of one doctor; `null` for an answer that is not that. */
export async function getStaffSmsPackages(
	doctorId: string,
	signal?: AbortSignal
): Promise<StaffSmsPackageFacts[] | null> {
	return mapStaffSmsPackages(await staffGet<unknown>(PACKAGES, { params: { doctorId }, signal }));
}

/** One page of where the units of one doctor went, newest first; `cursor` the previous page's `nextCursor`. */
export async function listStaffSmsLedger(
	doctorId: string,
	request: { limit: number; cursor?: string },
	signal?: AbortSignal
): Promise<StaffSmsLedgerPageFacts | null> {
	const params = {
		doctorId,
		limit: request.limit,
		...(request.cursor ? { cursor: request.cursor } : {})
	};
	return mapStaffSmsLedgerPage(await staffGet<unknown>(LEDGER, { params, signal }));
}

/**
 * A new package. 🔴 Units are money, so the server takes none without a reservation: `idempotencyKey` is the same for every
 * press of the same package, and a second one answers what the first did. U-65.6: only the fields that were written.
 */
export async function grantStaffSmsPackage(
	doctorId: string,
	grant: { units: number; expiresAt: string | null; note: string | null },
	idempotencyKey: string
): Promise<void> {
	await staffPost<unknown>(PACKAGES, {
		body: {
			doctorId,
			units: grant.units,
			...(grant.expiresAt ? { expiresAt: grant.expiresAt } : {}),
			...(grant.note ? { note: grant.note } : {})
		},
		idempotencyKey
	});
}

/** The package is taken back with what is left in it, with a reason. */
export async function revokeStaffSmsPackage(packageId: string, reason: string): Promise<void> {
	await staffDelete<unknown>(`${PACKAGES}/${encodeURIComponent(packageId)}`, { body: { reason } });
}
