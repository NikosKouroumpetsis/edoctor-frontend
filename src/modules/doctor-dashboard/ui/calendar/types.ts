import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { DoctorCalendarState } from '$modules/doctor-dashboard/lib/paths';

/**
 * Every address «Ημερολόγιο» leads to, resolved by the screen in the page's language (a module knows no route): the
 * calendar itself with another state, one appointment inside the tab (screen 68), «Νέο ραντεβού» (screen 72, for a day
 * or none), «Ώρες» (screen 89) and «Αλλαγή» of one office's day (89's «Μία ημέρα») — or, for an office without hours,
 * that office's hours (D-W53-85.7) — each with the way back here (on that day).
 */
export type DoctorCalendarLinks = {
	calendar: (state: DoctorCalendarState) => string;
	appointment: (appointmentId: string) => string;
	newAppointment: (date: string | null) => string;
	hours: string;
	day: (officeId: string, date: string) => string;
	office: (officeId: string, date: string) => string;
};

/**
 * Screen 90 «Ημερολόγιο» (D-W53-81 … 84): the page's language, what the address says it shows (the view, the day, the
 * office: `shown`), its addresses, and `onState` — a choice of the page (a view, a day, «‹ ›», «Σήμερα», an office) that the screen
 * writes into the address in place.
 */
export type DoctorCalendarProps = {
	locale: SupportedLocale;
	shown: DoctorCalendarState;
	links: DoctorCalendarLinks;
	onState: (state: DoctorCalendarState) => Promise<void> | void;
};

/** Where the page's reads stand: on their way, without an answer, answered. */
export type DoctorCalendarReadState = 'loading' | 'failed' | 'ready';
