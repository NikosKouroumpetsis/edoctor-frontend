import { error } from '@sveltejs/kit';
import { readDoctorTillSaleAddress } from '$modules/doctor-dashboard/lib/paths';
import type { PageLoad } from './$types';

/**
 * 🔴 D-W62-66 · 75 · 84 · A7 · B7 · C5 · U-65.6 (the `till-settings/[...path]` precedent): one route, a closed list — screen
 * 107 at `/doctor/till-sale/<cartId>`, 108 `…/add`, 109 `…/line/<n>`, 111 `…/customer` and `…/customer/new`, 112 `…/pay`,
 * 113 `…/payments/<attemptId>`; 🔴 D-W62-E4: 115 at `/doctor/till-sale/done/<documentId>`.
 * Nothing is read here: the receipt's read is the browser's, with the cookies; the frame's gate keeps out who has no till.
 */
export const load: PageLoad = ({ params }) => {
	const address = readDoctorTillSaleAddress(params.path);
	if (!address) error(404);
	return { address };
};
