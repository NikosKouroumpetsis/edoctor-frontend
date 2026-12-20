import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { zonedDay } from '$shared/lib/format';

type Locale = 'el' | 'en';

export type TillLicenceNoteContent = { title: string; lines: string[] };

/**
 * Where the note stands: the till's settings (98–106, «Οι ρυθμίσεις φαίνονται, αλλά δεν αλλάζουν…») or the tab's home (🔴
 * D-W61-B8, screen 96: «Βλέπετε και κατεβάζετε τις αποδείξεις και τις αναφορές σας…», `till.js` `tab` `expired`); 🔴
 * U-245.7 (screen 130, `docs.js` `docsTab` `ro`): «Παραστατικά» — «Βλέπετε, τυπώνετε και κατεβάζετε τα παραστατικά σας…»;
 * 🔴 D-W64-67 (screen 135, `docs.js` `attnPage` `.z-ro`): «Θέλουν προσοχή» — «Βλέπετε τι περιμένει, αλλά διορθώσεις δεν
 * γίνονται μέχρι την ανανέωση…»; 🔴 D-W64-88 (screen 137, `docs.js` `repPage` `ro`): «Αναφορές» — «Βλέπετε και εκτυπώνετε τις
 * αναφορές σας. Νέες αποδείξεις κόβονται μετά την ανανέωση.»; 🔴 D-W64-97 (screen 138, `docs.js` `expPage` `ro`): «Εξαγωγή για
 * τον λογιστή» — «Κατεβάζετε και στέλνετε τα PDF σας κανονικά, και η αυτόματη αποστολή συνεχίζει.».
 */
export type TillLicenceNotePlace =
	| 'settings'
	| 'home'
	| 'documents'
	| 'attention'
	| 'reports'
	| 'export';

const BODIES = {
	settings: m.till_licence_expired_body,
	home: m.till_home_expired_body,
	documents: m.till_documents_expired_body,
	attention: m.till_attention_expired_body,
	reports: m.till_reports_expired_body,
	export: m.till_export_expired_body
} as const;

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
		lines: [BODIES[place]({}, options)]
	};
}
