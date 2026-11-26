import type { DoctorCalendarAddress } from '$modules/doctor-dashboard/lib/paths';

/** The route's data (D-W53-82): what the address shows, from the closed list. */
export type DoctorCalendarScreenData = { address: DoctorCalendarAddress };

export type DoctorCalendarScreenProps = { data: DoctorCalendarScreenData };
