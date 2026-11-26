import type { ProfileAddress, ProfileReturn } from '$modules/profile/lib/paths';

/**
 * The route's data (D-W4-51): the «Προφίλ» tab, or a page under it from the closed list; 🔴 D-W53-92 the page
 * «Προσωπικά στοιχεία» was opened from (`?back=`), `null` / absent none.
 */
export type ProfileScreenData = { address: ProfileAddress; back?: ProfileReturn | null };

export type ProfileScreenProps = { data: ProfileScreenData };
