import type { BackofficeAccountAddress } from '$modules/backoffice/lib/paths';

/** The route's data (screen 144): what the address shows, from the closed list. */
export type BackofficeAccountScreenData = { address: BackofficeAccountAddress };

export type BackofficeAccountScreenProps = { data: BackofficeAccountScreenData };
