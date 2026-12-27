import type { StaffDoctorRow } from '$modules/backoffice/api/doctors';

/** One card of «Αρχική»: how many wait in all, and the first of them (three at most, in the server's order). */
export type StaffSummaryGroup = { count: number; items: StaffDoctorRow[] };

/** Wave 7.1 · screen 141: what waits for the team — the doctors to approve and the licences about to end. */
export type StaffSummary = { waiting: StaffSummaryGroup; expiring: StaffSummaryGroup };
