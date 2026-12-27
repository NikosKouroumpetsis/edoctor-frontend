import { error } from '@sveltejs/kit';
import { isUuid } from '$shared/lib/ids';
import {
	isDoctorOnboardingWalked,
	readDoctorOnboardingScreen
} from '$modules/doctor-onboarding/lib/steps';
import type { PageLoad } from './$types';

/**
 * Wave 7.2 · screen 150: the doctor's sign-up walked by the team, at the same addresses the doctor has under
 * `/doctor/onboarding` (one closed list), but the email's code, which is the doctor's. Anything else, and an id that is not
 * the server's, is a 404 (U-65.6). Nothing is read here: the cookies live on the API.
 */
export const load: PageLoad = ({ params }) => {
	const screen = readDoctorOnboardingScreen(params.step);
	if (!isUuid(params.doctorId) || !screen || !isDoctorOnboardingWalked(screen, 'on-behalf')) {
		error(404);
	}
	return { doctorId: params.doctorId, screen };
};
