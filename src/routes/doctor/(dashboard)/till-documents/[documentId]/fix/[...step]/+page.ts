import { error } from '@sveltejs/kit';
import { readDoctorTillFixAddress } from '$modules/doctor-dashboard/lib/paths';
import type { PageLoad } from './$types';

/**
 * 🔴 D-W64-5A · U-65.6 (wave 6.4, screen 134 «Διόρθωση απορριφθέντος»): the correction of one refused document at
 * `/doctor/till-documents/<documentId>/fix`, with «Άλλος πελάτης» (`…/fix/customer`) and its «Νέος πελάτης με ΑΦΜ»
 * (`…/fix/customer/new`) — the document's server id and the page against their closed rule, anything else a 404. Nothing is
 * read here: the reads are the browser's, with the cookies; the frame's gate keeps out who has no till.
 */
export const load: PageLoad = ({ params }) => {
	const address = readDoctorTillFixAddress(params.documentId, params.step);
	if (!address) error(404);
	return address;
};
