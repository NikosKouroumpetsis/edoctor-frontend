import { isUuid } from '$shared/lib/ids';
import type { StaffRegistrationAccount, StaffRegistrationState } from './types';

const STATES: readonly StaffRegistrationState[] = ['no-doctor', 'in-progress', 'completed'];

const idOf = (value: unknown) => (typeof value === 'string' && isUuid(value) ? value : null);

/** The account a lookup found; `null` for an answer that names none, or a state this build does not know. */
export function mapStaffRegistrationAccount(value: unknown): StaffRegistrationAccount | null {
	if (typeof value !== 'object' || value === null) return null;
	const view = value as Record<string, unknown>;
	const tenantUserId = idOf(view.tenantUserId);
	const doctorId = idOf(view.doctorId);
	const state = STATES.find((known) => known === view.state);
	if (!tenantUserId || !state || (state !== 'no-doctor' && !doctorId)) return null;
	const name = typeof view.name === 'string' ? view.name.trim() : '';
	return { tenantUserId, doctorId, state, name: name || null };
}
