import { error } from '@sveltejs/kit';
import { readDoctorTillSettingsAddress } from '$modules/doctor-dashboard/lib/paths';
import type { PageLoad } from './$types';

/**
 * 🔴 Wave 6.1 · «Ρυθμίσεις ταμείου» (D-W61-2H; the `practice-settings/[...path]` precedent): ONE route under the doctor's
 * frame, a closed list — the list at `/doctor/till-settings`, «Στοιχεία επιχείρησης» (screen 99) at
 * `/doctor/till-settings/business`, «Έδρα και ιατρεία» (screen 100) and 🔴 «Σύνδεση με τον πάροχο» (screen 101) with its two
 * forms (`…/provider[/connection|/registry]`, `readDoctorTillSettingsAddress`), 🔴 «Σειρές παραστατικών» (screen 102,
 * `…/series`; its office rides in the search, read by the screen), 🔴 «Είδη και τιμές» (screen 104, `…/items`) with «Νέο
 * είδος» and one item under it (screen 105, `…/items/new`, `…/items/<id>`) and «Από τις υπηρεσίες μου» (screen 106,
 * `…/items/from-services`), 🔴 «Τρόποι πληρωμής» (screen 120, `…/pay`), «Τερματικά καρτών» (screen 121, `…/terminals`) with
 * its WebECR pages (screen 122, `…/terminals/webecr/new`, `…/webecr/<id>[/activate|/correct]`), 🔴 «Συσκευές και εκτυπωτές»
 * (screen 124, `…/devices`; its office rides in the search too); anything else is a 404
 * (U-65.6). Nothing is read here: the cookies live on the API, so
 * the till's reads are the browser's. Without a licence of the till the frame's gate sends the doctor to his home.
 */
export const load: PageLoad = ({ params }) => {
	const address = readDoctorTillSettingsAddress(params.path);
	if (!address) error(404);
	return { address };
};
