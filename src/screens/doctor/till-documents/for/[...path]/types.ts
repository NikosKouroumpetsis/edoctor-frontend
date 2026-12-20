import type { DoctorTillPersonKey } from '$modules/doctor-dashboard/lib/paths';

/**
 * 🔴 D-W64-A8: what the route's load answers — whom the documents are for (a kind and a server id, never a name) and the
 * document the address opens (`null` none), read against their closed rule.
 */
export type DoctorTillPersonScreenData = { person: DoctorTillPersonKey; documentId: string | null };

export type DoctorTillPersonScreenProps = { data: DoctorTillPersonScreenData };
