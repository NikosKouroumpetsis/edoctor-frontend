import {
	hasDoctorMode,
	type DoctorStandingFacts,
	type DoctorStandingKind
} from '$shared/state/doctor-standing';
import type { DoctorDashboardFacts } from '$modules/doctor-dashboard/api/dashboard';

/**
 * 🔴 U-185.1 · D-W51-16: where the account stands, from the server's own `licensed` (never recomputed): a completed
 * registration without a licence is `pending` (U-183.5, «Η αίτησή σας ελέγχεται»); a licence of the marketplace — an
 * expired one too (U-185.2) — is `doctor`; a licence of the till alone is `payments` (🔴 U-247.1: the doctor mode with the
 * till's pages only, D-W61-1A); anything else `none` (no doctor, a registration in progress or locked).
 */
export function standingKindOf(
	facts: Pick<DoctorDashboardFacts, 'registration' | 'licensed' | 'marketplace'>
): DoctorStandingKind {
	if (facts.registration !== 'COMPLETED') return 'none';
	if (!facts.licensed) return 'pending';
	return facts.marketplace.status === 'NONE' ? 'payments' : 'doctor';
}

/**
 * What every page reads of the answer (`DoctorStanding`): the kind, the notice, the mode in force, the name card — and
 * 🔴 D-W52-47 / D-W52-50 `nameLocked` once the first licence locked the name, as the server said it and whatever the kind
 * (a revoked licence is `pending` here and its name stays locked): «Προσωπικά στοιχεία» (58) reads it. 🔴 D-W61-18: the
 * till's licence of an account with the doctor mode (said only when there is one), what the till's screens read.
 */
export function toDoctorStandingFacts(facts: DoctorDashboardFacts): DoctorStandingFacts {
	const kind = standingKindOf(facts);
	// 🔴 U-247.1 · D-W51-11: the doctor's mode only where it exists (the server says so too; a broken answer never opens it).
	const doctorMode = hasDoctorMode(kind);
	return {
		kind,
		// D-W61-01: «Σήμερα» keeps the marketplace's notice; the till's is said inside the till alone.
		notice: kind === 'doctor' ? facts.notice : null,
		lastMode: doctorMode ? facts.lastMode : 'PATIENT',
		card: doctorMode ? facts.card : null,
		...(doctorMode && facts.payments.status !== 'NONE'
			? { till: { status: facts.payments.status, endsAt: facts.payments.endsAt } }
			: {}),
		// Said only when it holds (the shared facts read its absence as an open name).
		...(facts.nameLocked ? { nameLocked: true } : {})
	};
}
