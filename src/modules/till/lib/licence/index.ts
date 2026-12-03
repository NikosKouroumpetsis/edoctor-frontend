import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { zonedDay } from '$shared/lib/format';

type Locale = 'el' | 'en';

export type TillLicenceNoteContent = { title: string; lines: string[] };

/**
 * Where the note stands: the till's settings (98–106, «Οι ρυθμίσεις φαίνονται, αλλά δεν αλλάζουν…») or the tab's home (🔴
 * D-W61-B8, screen 96: «Βλέπετε και κατεβάζετε τις αποδείξεις και τις αναφορές σας…», `till.js` `tab` `expired`).
 */
export type TillLicenceNotePlace = 'settings' | 'home';

/**
 * 🔴 D-W61-2K · D-W61-01 · U-245.7 (`review/wave6/till.js` `tsNote`, `98-settings/shots/m-list-expired.png`): the note at
 * the top of every page of the till while its licence is ended — «Η άδεια ταμείου έληξε στις …» (its last day on the
 * platform's calendar, in the reader's words, the doctor's licence notice's way) and what it means. None without a day the
 * calendar has.
 */
export function tillLicenceNote(
	endsAt: string | null,
	locale: Locale,
	place: TillLicenceNotePlace = 'settings'
): TillLicenceNoteContent | null {
	if (!endsAt) return null;
	const instant = Date.parse(endsAt);
	if (Number.isNaN(instant)) return null;
	const date = formatCalendarDay(zonedDay(instant, PLATFORM_TIME_ZONE), locale, {
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	});
	if (!date) return null;
	const options = { locale };
	return {
		title: m.till_licence_expired_title({ date }, options),
		lines: [
			place === 'home'
				? m.till_home_expired_body({}, options)
				: m.till_licence_expired_body({}, options)
		]
	};
}
