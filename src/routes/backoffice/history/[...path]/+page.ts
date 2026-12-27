import { error } from '@sveltejs/kit';
import { readBackofficeHistoryAddress } from '$modules/backoffice/lib/paths';
import type { PageLoad } from './$types';

/**
 * Wave 7.1 · screen 143 «Ιστορικό» (the doctor's `reviews/[...path]` precedent): ONE route under the backoffice's frame, a
 * closed list — the list at `/backoffice/history` (`?kind=&q=`) and one action at `/backoffice/history/<id>`; anything else
 * is a 404 (U-65.6). Nothing is read here: the cookies live on the API, so the history is the browser's read.
 */
export const load: PageLoad = ({ params, url }) => {
	const address = readBackofficeHistoryAddress(params.path, url.searchParams);
	if (!address) error(404);
	return { address };
};
