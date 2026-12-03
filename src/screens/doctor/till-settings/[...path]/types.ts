import type { DoctorTillSettingsAddress } from '$modules/doctor-dashboard/lib/paths';

/** The route's data (D-W61-2H): what the address shows, from the closed list — the list (`null`) or one section. */
export type DoctorTillSettingsScreenData = { address: DoctorTillSettingsAddress };

export type DoctorTillSettingsScreenProps = { data: DoctorTillSettingsScreenData };
