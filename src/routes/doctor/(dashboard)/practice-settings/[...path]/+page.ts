import { error } from '@sveltejs/kit';
import {
	readDoctorBookingReturn,
	readDoctorCalendarReturn,
	readDoctorCalendarSyncReturn,
	readDoctorPracticeSettingsAddress
} from '$modules/doctor-dashboard/lib/paths';
import type { PageLoad } from './$types';

/**
 * 🔴 Wave 5.3 · «Ρυθμίσεις ιατρείου» (D-W53-02, D-W53-21; the `profile/[...path]` precedent): ONE route under the doctor's
 * frame, a closed list — the settings' list at `/doctor/practice-settings`, «Ιατρεία» (screen 86) at
 * `/doctor/practice-settings/offices` and the three steps of «Νέο ιατρείο» at `…/offices/new`, `…/offices/new/confirm`
 * and `…/offices/new/pin`; 🔴 (screen 89, D-W53-68) «Ώρες διαθεσιμότητας» at `…/hours`, `…/hours/<officeId>` and the
 * pages under them; anything else is a 404 (U-65.6). One route, so the list stays as it is while a section opens
 * beside it, and the steps keep their one memory. Nothing is read here: the cookies live on the API, so the doctor's
 * offices are the browser's read. 🔴 D-W53-84: `?from=calendar` (with the calendar's view, day and office) is the way back
 * of the hours opened from «Ημερολόγιο», and 🔴 D-W53-85.9 `&back=hours` of a page the hub opened; 🔴 (screen 91, D-W53-90)
 * «Ρυθμίσεις κρατήσεων» at `…/booking` and the page of each rule (`…/booking/mode|cancellation|notice|horizon`), and
 * `?from=booking` the way back of the hours its «λείπει» opened; 🔴 (screen 92, D-W53-100.1 / 100.3) «Σύνδεση
 * ημερολογίου» at `…/calendar-sync` and the two pages of each connection (`…/google|microsoft/read|write`), and on the
 * hub the return from the provider's consent page (`?code=&provider=`, closed lists); 🔴 (screen 93, D-W53-104.1)
 * «Ειδοποιήσεις και SMS» at `…/notifications` and its «Ιστορικό SMS» at `…/notifications/history`; 🔴 (screen 94, D-W53-108.1)
 * «Λογαριασμός γιατρού» at `…/account` and its pages `…/account/licences|email|insurance`; anything else is none.
 */
export const load: PageLoad = ({ params, url }) => {
	const address = readDoctorPracticeSettingsAddress(params.path);
	if (!address) error(404);
	// A load without an address of its own (a spec) has no way back to name.
	const calendar = url ? readDoctorCalendarReturn(url.searchParams) : null;
	const fromBooking = url ? readDoctorBookingReturn(url.searchParams) : false;
	const calendarSyncReturn =
		url && address.section === 'calendar-sync' && address.choice === null
			? readDoctorCalendarSyncReturn(url.searchParams)
			: null;
	return {
		address,
		...(calendar ? { calendar } : {}),
		...(fromBooking ? { fromBooking: true as const } : {}),
		...(calendarSyncReturn ? { calendarSyncReturn } : {})
	};
};
