import { error } from '@sveltejs/kit';
import { readBackofficeAccountAddress } from '$modules/backoffice/lib/paths';
import type { PageLoad } from './$types';

/**
 * Wave 7.1 · screen 144 «Ο λογαριασμός μου»: ONE route under the backoffice's frame, a closed list — the page, and its
 * «Αλλαγή κωδικού», «Νέο κινητό» and «Νέοι κωδικοί»; anything else is a 404 (U-65.6). Nothing is read here: the cookies
 * live on the API, so the account is the browser's read.
 */
export const load: PageLoad = ({ params }) => {
	const address = readBackofficeAccountAddress(params.path);
	if (!address) error(404);
	return { address };
};
