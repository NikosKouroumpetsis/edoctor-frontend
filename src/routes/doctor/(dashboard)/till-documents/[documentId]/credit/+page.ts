import { error } from '@sveltejs/kit';
import { readDoctorTillDocumentAddress } from '$modules/doctor-dashboard/lib/paths';
import type { PageLoad } from './$types';

/**
 * 🔴 D-W64-38 · U-65.6 (wave 6.4, screen 132 «Πιστωτικό»): the credit note of one document at
 * `/doctor/till-documents/<documentId>/credit` — the document's server id against its closed rule, anything else a 404.
 * Nothing is read here: the reads are the browser's, with the cookies; the frame's gate keeps out who has no till.
 */
export const load: PageLoad = ({ params }) => {
	const address = readDoctorTillDocumentAddress(params.documentId);
	if (!address) error(404);
	return address;
};
