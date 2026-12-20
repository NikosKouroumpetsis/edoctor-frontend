import { error } from '@sveltejs/kit';
import { readDoctorTillDocumentAddress } from '$modules/doctor-dashboard/lib/paths';
import type { PageLoad } from './$types';

/**
 * 🔴 D-W64-2E · U-65.6 (wave 6.4, screen 131 «Το παραστατικό»): one document of the till at
 * `/doctor/till-documents/<documentId>` — its server id against the closed rule, anything else a 404. Nothing is read here:
 * the document's read is the browser's, with the cookies; the frame's gate keeps out who has no till.
 */
export const load: PageLoad = ({ params }) => {
	const address = readDoctorTillDocumentAddress(params.documentId);
	if (!address) error(404);
	return address;
};
