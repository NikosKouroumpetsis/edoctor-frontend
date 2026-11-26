import { error } from '@sveltejs/kit';
import { readDoctorCalendarAddress } from '$modules/doctor-dashboard/lib/paths';
import type { PageLoad } from './$types';

/**
 * 🔴 Wave 5.3 · screen 90 «Ημερολόγιο» (D-W53-82 / 84; the `appointments/[...path]` precedent): ONE route under the doctor's
 * frame, a closed list — the calendar at `/doctor/calendar` (`?view=` its view, `?date=` its day, `?office=` its office),
 * one appointment it opened at `/doctor/calendar/<id>` and its step screens, «Νέο ραντεβού» at `/doctor/calendar/new`;
 * anything else is a 404 (U-65.6). Nothing is read here: the cookies live on the API, so the calendar is the browser's
 * read.
 */
export const load: PageLoad = ({ params, url }) => {
	const address = readDoctorCalendarAddress(params.path, url.searchParams);
	if (!address) error(404);
	return { address };
};
