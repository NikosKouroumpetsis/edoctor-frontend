import type { BackofficeHistoryAddress } from '$modules/backoffice/lib/paths';

/** The route's data (screen 143): what the address shows, from the closed list. */
export type BackofficeHistoryScreenData = { address: BackofficeHistoryAddress };

export type BackofficeHistoryScreenProps = { data: BackofficeHistoryScreenData };
