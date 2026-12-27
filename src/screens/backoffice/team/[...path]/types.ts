import type { BackofficeTeamAddress } from '$modules/backoffice/lib/paths';

/** The route's data (screen 142): what the address shows, from the closed list. */
export type BackofficeTeamScreenData = { address: BackofficeTeamAddress };

export type BackofficeTeamScreenProps = { data: BackofficeTeamScreenData };
