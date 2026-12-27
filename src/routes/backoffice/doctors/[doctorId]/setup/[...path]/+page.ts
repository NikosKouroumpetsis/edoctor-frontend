import { error } from '@sveltejs/kit';
import { isUuid } from '$shared/lib/ids';
import {
	readDoctorBookingReturn,
	readDoctorSetupAddress
} from '$modules/doctor-dashboard/lib/paths';
import type { PageLoad } from './$types';

/**
 * Wave 7.2 · screen 151: the doctor's profile and practice settings opened by the team, at the addresses the doctor has under
 * `/doctor` (`setup/profile/**`, `setup/practice-settings/**`), a closed list without what only the doctor may do; anything
 * else, and an id that is not the server's, is a 404 (U-65.6). Nothing is read here: the cookies live on the API.
 */
export const load: PageLoad = ({ params, url }) => {
	const setup = isUuid(params.doctorId) ? readDoctorSetupAddress(params.path) : null;
	if (!setup) error(404);
	return {
		doctorId: params.doctorId,
		setup,
		fromBooking: readDoctorBookingReturn(url.searchParams)
	};
};
