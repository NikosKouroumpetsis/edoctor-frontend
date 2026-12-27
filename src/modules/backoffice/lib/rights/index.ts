import type { StaffRole } from '$shared/state/session';

/** The role of whoever is signed in, as the session knows it: nobody of the team is no role, and no right. */
export type StaffRoleHeld = StaffRole | null | undefined;

/** «Ομάδα», the invitations and the roles: the admin alone (wave 7, the rights of `api-contract.md`). */
export function canManageTeam(role: StaffRoleHeld): boolean {
	return role === 'ADMIN';
}

/** The whole of «Ιστορικό»: admin and semi admin; the support reads one doctor's, inside that doctor's card. */
export function canReadAllHistory(role: StaffRoleHeld): boolean {
	return role === 'ADMIN' || role === 'SEMI_ADMIN';
}

/**
 * What takes something back: an approval, a licence (revoked or changed), an SMS package, and the ban of an account with its
 * lifting — admin and semi admin. A button of these does not exist for the support; the refusal itself is the server's.
 */
export function canRevoke(role: StaffRoleHeld): boolean {
	return role === 'ADMIN' || role === 'SEMI_ADMIN';
}
