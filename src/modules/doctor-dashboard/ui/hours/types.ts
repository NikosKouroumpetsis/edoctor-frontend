import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type {
	DoctorAvailabilityChange,
	DoctorDayProposal,
	DoctorHoursRange,
	DoctorVacationProposal,
	DoctorWeek,
	DoctorWeekday
} from '$modules/doctor-dashboard/api/availability';
import type { DoctorHoursPage } from '$modules/doctor-dashboard/lib/paths';

/** Every address «Ώρες διαθεσιμότητας» leads to, resolved by the page that holds it in the page's language. */
export type DoctorHoursLinks = {
	/** «‹» below 950: «Ρυθμίσεις ιατρείου». */
	settings: string;
	/** One office's hours (the box «Ιατρείο» changes it). */
	hub: (officeId: string) => string;
	/** A page under one office's hours (U-102: a page of its own). */
	page: (officeId: string, page: DoctorHoursPage) => string;
	/** Screen 68: one appointment left out, for «Αλλαγή ώρας» or «Ακύρωση»; `null` for the team, which has no such page. */
	appointment: ((appointmentId: string) => string) | null;
	/** «Βάλτε τηλέφωνο στο ιατρείο»: screen 87's «Πώς θα σας βρουν» of the office. */
	officePhone: (officeId: string) => string;
	/** 🔴 D-W53-84: a page opened from elsewhere (the calendar's «Αλλαγή»): its «‹» leads there, not to the hours. */
	back?: string;
};

/**
 * «Ώρες διαθεσιμότητας» (screen 89, D-W53-67 / 68): the page's language, the office its address names (`null` the main
 * one), the page under it that is open (`null` the hours themselves) and its addresses; its facts are the browser's own
 * reads. `onHub` leaves a page for the office's hours (`replace` after a save: the page leaves the history), `onPick` opens
 * another office's hours, `onGone` when the address names no office of the doctor's, `onWrite` what a write makes old
 * outside the module (the public page in the same tab).
 */
export type DoctorHoursProps = {
	locale: SupportedLocale;
	officeId: string | null;
	page: DoctorHoursPage | null;
	links: DoctorHoursLinks;
	onHub: (officeId: string, replace: boolean) => void;
	onPick: (officeId: string) => void;
	onGone: () => void;
	onWrite?: () => void;
};

/** Where the page's reads stand: on their way, without an answer, answered, or an office that is not the doctor's. */
export type DoctorHoursState = 'loading' | 'failed' | 'ready' | 'gone';

/**
 * One write of the hours (U-235.1): a week, one date (with the date it replaces when it moved), its deletion, a vacation
 * (with the one it replaces), its deletion, or a change of the schedule (the switch, the step, the period).
 */
export type DoctorHoursWrite =
	| { kind: 'week'; week: DoctorWeek }
	| { kind: 'day'; date: string; proposal: DoctorDayProposal; previous: string | null }
	| { kind: 'delete-day'; date: string }
	| { kind: 'vacation'; proposal: DoctorVacationProposal; previous: string | null }
	| { kind: 'delete-vacation'; id: string }
	| { kind: 'change'; change: DoctorAvailabilityChange };

/** The day page's own state until «Αποθήκευση» (`sw.js` `hrDay`): open or closed, its ranges, the days that copy them. */
export type DoctorHoursDayDraft = {
	open: boolean;
	ranges: DoctorHoursRange[];
	copy: DoctorWeekday[];
	showCopy: boolean;
};

/** «Μία ημέρα»'s own state (`sw.js` `hrEx`): the date, closed all day or other hours, and those hours. */
export type DoctorHoursDateDraft = { date: string; open: boolean; ranges: DoctorHoursRange[] };

/** «Διακοπές»'s own state (`sw.js` `hrVac`): the first and the last day, the offices it closes. */
export type DoctorHoursVacationDraft = { firstDay: string; lastDay: string; officeIds: string[] };

/** «Περίοδος»'s own state (`sw.js` `hrPer`): the first day, whether it ends, the last day. */
export type DoctorHoursPeriodDraft = { from: string; end: boolean; to: string };
