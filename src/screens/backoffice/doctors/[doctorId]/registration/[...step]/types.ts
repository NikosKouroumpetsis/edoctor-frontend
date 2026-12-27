import type { DoctorOnboardingScreen } from '$modules/doctor-onboarding/lib/steps';

/** The route's data (wave 7.2, screen 150): the doctor and the page of the sign-up, from the closed list. */
export type BackofficeRegistrationScreenData = {
	doctorId: string;
	screen: DoctorOnboardingScreen;
};

export type BackofficeRegistrationScreenProps = { data: BackofficeRegistrationScreenData };
