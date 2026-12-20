import { error } from '@sveltejs/kit';
import { readDoctorTillRefundAddress } from '$modules/doctor-dashboard/lib/paths';
import type { PageLoad } from './$types';

/**
 * 🔴 D-W64-4C · U-65.6 (wave 6.4, screen 133 «Επιστροφή σε εξέλιξη»): one card refund at
 * `/doctor/till-documents/<documentId>/refund/<attemptId>` — the original's and the payment's server ids against their
 * closed rule, anything else a 404. Nothing is read here: the reads are the browser's, with the cookies; the frame's gate
 * keeps out who has no till.
 */
export const load: PageLoad = ({ params }) => {
	const address = readDoctorTillRefundAddress(params.documentId, params.attemptId);
	if (!address) error(404);
	return address;
};
