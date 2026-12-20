import { error } from '@sveltejs/kit';
import { readDoctorTillPersonAddress } from '$modules/doctor-dashboard/lib/paths';
import type { PageLoad } from './$types';

/**
 * 🔴 D-W64-A8 · U-65.6 (wave 6.4, screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση»): the documents of ONE person at
 * `/doctor/till-documents/for/<kind>/<id>[/<documentId>]` — a kind of the closed list (`account`, `relative`, `record`,
 * `business`) and server ids, anything else a 404 (a name never travels here). Nothing is read here: the reads are the
 * browser's, with the cookies; the frame's gate keeps out who has no till (and the till's licence alone from a patient's).
 */
export const load: PageLoad = ({ params }) => {
	const address = readDoctorTillPersonAddress(params.path);
	if (!address) error(404);
	return address;
};
