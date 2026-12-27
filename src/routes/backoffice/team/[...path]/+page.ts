import { error } from '@sveltejs/kit';
import { readBackofficeTeamAddress } from '$modules/backoffice/lib/paths';
import type { PageLoad } from './$types';

/**
 * Wave 7.1 · screen 142 «Ομάδα»: ONE route under the backoffice's frame, a closed list — the team, «Νέο μέλος», one member
 * and its role, one invitation, each id the server's; anything else is a 404 (U-65.6). Nothing is read here: the cookies
 * live on the API, so the team is the browser's read.
 */
export const load: PageLoad = ({ params }) => {
	const address = readBackofficeTeamAddress(params.path);
	if (!address) error(404);
	return { address };
};
