import type {
	DoctorCalendarReturn,
	DoctorCalendarSyncOutcome,
	DoctorPracticeSettingsAddress
} from '$modules/doctor-dashboard/lib/paths';

/**
 * The route's data (D-W53-21): what the address shows, from the closed list; 🔴 D-W53-84 the calendar it was opened
 * from (`?from=calendar`), `null` none; 🔴 D-W53-90 «Ρυθμίσεις κρατήσεων» it was opened from (`?from=booking`); 🔴
 * D-W53-100.3 the return from a provider's consent page to the hub of «Σύνδεση ημερολογίου» (`?code=&provider=`).
 */
export type DoctorPracticeSettingsScreenData = {
	address: DoctorPracticeSettingsAddress;
	calendar?: DoctorCalendarReturn | null;
	/** 🔴 D-W53-90: the hours opened from «Ρυθμίσεις κρατήσεων» (`?from=booking`). */
	fromBooking?: boolean;
	/** 🔴 D-W53-100.3: what the return says (`outcome: null` words out of the closed lists). */
	calendarSyncReturn?: { outcome: DoctorCalendarSyncOutcome | null } | null;
};

export type DoctorPracticeSettingsScreenProps = { data: DoctorPracticeSettingsScreenData };
