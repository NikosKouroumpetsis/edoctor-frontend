import type { BackofficeDoctorsAddress } from '$modules/backoffice/lib/paths';

/** The route's data (wave 7.2): what the address shows, from the closed list. */
export type BackofficeDoctorsScreenData = { address: BackofficeDoctorsAddress };

export type BackofficeDoctorsScreenProps = { data: BackofficeDoctorsScreenData };
