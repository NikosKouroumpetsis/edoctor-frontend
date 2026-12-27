import type { DoctorSetupAddress } from '$modules/doctor-dashboard/lib/paths';

/** The route's data (wave 7.2, screen 151): the doctor and what the address shows, from the closed list. */
export type BackofficeSetupScreenData = {
	doctorId: string;
	setup: DoctorSetupAddress;
	/** The hours opened from «Ρυθμίσεις κρατήσεων» (`?from=booking`), their way back to it. */
	fromBooking: boolean;
};

export type BackofficeSetupScreenProps = { data: BackofficeSetupScreenData };
