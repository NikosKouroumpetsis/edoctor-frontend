import { staffPost } from '$modules/backoffice/api/client';
import { mapStaffRegistrationAccount } from './map';
import type { StaffRegistrationAccount } from './types';

/**
 * `POST /doctor/backoffice/registrations/lookup`: whose a whole email or mobile is. 🔴 It travels in the body alone, never in
 * an address (a log, the history of the browser). `null` for an answer that names no account.
 */
export async function lookUpStaffRegistration(
	identifier: string
): Promise<StaffRegistrationAccount | null> {
	return mapStaffRegistrationAccount(
		await staffPost<unknown>('/doctor/backoffice/registrations/lookup', { body: { identifier } })
	);
}

/** `POST /doctor/onboarding/start` for the account: its sign-up begins, and its owner hears of it by email. */
export async function startStaffRegistration(tenantUserId: string): Promise<void> {
	await staffPost<unknown>('/doctor/onboarding/start', { body: {}, onBehalfOf: tenantUserId });
}
