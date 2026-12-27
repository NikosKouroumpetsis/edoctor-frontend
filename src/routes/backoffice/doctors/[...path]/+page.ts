import { error } from '@sveltejs/kit';
import { readBackofficeDoctorsAddress } from '$modules/backoffice/lib/paths';
import type { PageLoad } from './$types';

/**
 * Wave 7.2 · screens 145 to 149 (the doctor's `patients/[...path]` precedent): ONE route under the backoffice's frame, a
 * closed list — the doctors at `/backoffice/doctors` (`?view=&q=`), one doctor at `/backoffice/doctors/<id>`, the licences
 * (`/licenses`, `/licenses/new?for=`, `/licenses/<id>/change`) and the SMS (`/sms`, `/sms/new`) under the card; anything
 * else is a 404 (U-65.6). Nothing is read here: the cookies live on the API, so the doctors are the browser's read.
 */
export const load: PageLoad = ({ params, url }) => {
	const address = readBackofficeDoctorsAddress(params.path, url.searchParams);
	if (!address) error(404);
	return { address };
};
