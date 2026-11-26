import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { formatClock, readZonedParts, zonedDay } from '$shared/lib/format';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type {
	DoctorCalendarConnectionFacts,
	DoctorCalendarFailure,
	DoctorCalendarRefFacts,
	DoctorCalendarSelection,
	DoctorCalendarStateFacts,
	DoctorCalendarSyncProvider,
	DoctorProviderCalendarFacts
} from '$modules/doctor-dashboard/api/calendar-sync';
import { DOCTOR_CALENDAR_PROVIDER_NAMES } from '$modules/doctor-dashboard/config';
import type { DoctorCalendarSyncOutcome } from '$modules/doctor-dashboard/lib/paths';
import { officeDayOffset } from '$modules/doctor-dashboard/lib/today';

/*
 * Wave 5.3 · screen 92 «Σύνδεση ημερολογίου» (U-238, D-W53-100): the words of the page from the server's FACTS — pure,
 * no runes. The provider's own words never show (U-65.6): only the server's codes, read against closed lists.
 */

type Locale = SupportedLocale;

/** «Google Calendar» / «Microsoft Outlook»: the card's name, the toasts' and the windows' (`sw.js` `CK_NAME`). */
export function doctorCalendarProductName(provider: DoctorCalendarSyncProvider): string {
	return DOCTOR_CALENDAR_PROVIDER_NAMES[provider].product;
}

/** «Google» / «Microsoft»: the company of «στο {Π}» (D-W53-100.3 / 100.5). */
export function doctorCalendarCompanyName(provider: DoctorCalendarSyncProvider): string {
	return DOCTOR_CALENDAR_PROVIDER_NAMES[provider].company;
}

/**
 * How a connected card stands (`sw.js:787-792`): `stopped` — its grant ended (the server's `REAUTH_REQUIRED`, as the
 * grant's status or as its error): «Σταμάτησε», the switch and «Συγχρονισμός τώρα» held; `on` — it syncs; `off` — paused
 * by the doctor, or never turned on (D-W53-98.2: its turning on failed), the switch the way to turn it on.
 */
export type DoctorCalendarCardState = 'stopped' | 'on' | 'off';

export function doctorCalendarCardState(
	connection: DoctorCalendarConnectionFacts
): DoctorCalendarCardState {
	if (
		connection.connectionStatus === 'REAUTH_REQUIRED' ||
		connection.errorCode === 'REAUTH_REQUIRED'
	)
		return 'stopped';
	return connection.syncStatus === 'ACTIVE' ? 'on' : 'off';
}

/**
 * When the last good sync was, on the platform's clock (Athens, U-109): «σήμερα, 12:35», «χθες, 08:10», else «16
 * Νοεμβρίου, 12:35» (an instant a wrong clock puts ahead reads as today). Empty for no instant.
 */
export function doctorCalendarWhen(instant: string, now: number, locale: Locale): string {
	const at = Date.parse(instant);
	const offset = officeDayOffset(instant, now, PLATFORM_TIME_ZONE);
	if (Number.isNaN(at) || offset === null) return '';
	const { hour, minute } = readZonedParts(at, PLATFORM_TIME_ZONE);
	const time = formatClock(hour * 60 + minute) ?? '';
	const options = { locale };
	if (offset >= 0) return m.doctor_calendar_sync_when_today({ time }, options);
	if (offset === -1) return m.doctor_calendar_sync_when_yesterday({ time }, options);
	const date = formatCalendarDay(zonedDay(at, PLATFORM_TIME_ZONE), locale, {
		day: 'numeric',
		month: 'long'
	});
	return m.doctor_calendar_sync_when_date({ date: date ?? '', time }, options);
}

/**
 * 🔴 D-W53-100.4 (`sw.js:790`): the line under a connected card's name — «Σταμάτησε»; «Συγχρονίζεται · τελευταία φορά
 * σήμερα, 12:35» (only «Συγχρονίζεται» while the server names no good sync yet); else «Σε παύση: …».
 */
export function doctorCalendarStateLine(
	connection: DoctorCalendarConnectionFacts,
	now: number,
	locale: Locale
): string {
	const options = { locale };
	const state = doctorCalendarCardState(connection);
	if (state === 'stopped') return m.doctor_calendar_sync_state_stopped({}, options);
	if (state === 'off') return m.doctor_calendar_sync_state_off({}, options);
	const when = connection.lastSyncAt ? doctorCalendarWhen(connection.lastSyncAt, now, locale) : '';
	return when
		? m.doctor_calendar_sync_state_on_when({ when }, options)
		: m.doctor_calendar_sync_state_on({}, options);
}

/**
 * 🔴 D-W53-100.4: a calendar's name — the account's primary one «Κύριο ημερολόγιο» (as the prototype, for both
 * providers), one the provider named the name it gave it (a text node, U-65.6), one without «Ημερολόγιο χωρίς όνομα».
 */
export function doctorCalendarName(calendar: DoctorCalendarRefFacts, locale: Locale): string {
	if (calendar.isPrimary) return m.doctor_calendar_sync_primary({}, { locale });
	return calendar.name ?? m.doctor_calendar_sync_unnamed({}, { locale });
}

/** 🔴 D-W53-100.4: the calendars of a row in their order, «, » between them; none — «Δεν έχει οριστεί». */
export function doctorCalendarNames(
	calendars: readonly DoctorCalendarRefFacts[],
	locale: Locale
): string {
	return calendars.length > 0
		? calendars.map((calendar) => doctorCalendarName(calendar, locale)).join(', ')
		: m.doctor_calendar_sync_unset({}, { locale });
}

/** One note in a card: its title, its words and, for two of them, its way on. */
export type DoctorCalendarNote = {
	kind: 'stopped' | 'write-forbidden' | 'struggling';
	title: string;
	text: string;
};

/**
 * 🔴 D-W53-100.5: the ONE note a connected card carries, by the server's codes only — the grant ended (`REAUTH_REQUIRED`:
 * «Ο συγχρονισμός σταμάτησε», with «Σύνδεση ξανά»); the provider refuses to write in the calendar chosen
 * (`CALENDAR_WRITE_FORBIDDEN`, with «Πού γράφουμε τα ραντεβού»); the syncs failed of late (`CALENDAR_SYNC_REPEATED_FAILURE`
 * or the warning `CALENDAR_SYNC_FAILING`). The conflicts and an event moved outside never show here, as in the prototype:
 * a conflict reaches the doctor by email for its appointment (D-34), a moved event is put back by itself.
 */
export function doctorCalendarNote(
	connection: DoctorCalendarConnectionFacts,
	locale: Locale
): DoctorCalendarNote | null {
	const options = { locale };
	const provider = doctorCalendarCompanyName(connection.provider);
	if (doctorCalendarCardState(connection) === 'stopped') {
		return {
			kind: 'stopped',
			title: m.doctor_calendar_sync_stopped_title({}, options),
			text: m.doctor_calendar_sync_stopped_text({ provider }, options)
		};
	}
	if (connection.errorCode === 'CALENDAR_WRITE_FORBIDDEN') {
		const calendar = connection.writeCalendar
			? doctorCalendarName(connection.writeCalendar, locale)
			: m.doctor_calendar_sync_unnamed({}, options);
		return {
			kind: 'write-forbidden',
			title: m.doctor_calendar_sync_forbidden_title({}, options),
			text: m.doctor_calendar_sync_forbidden_text({ provider, calendar }, options)
		};
	}
	if (
		connection.errorCode === 'CALENDAR_SYNC_REPEATED_FAILURE' ||
		connection.warningCode === 'CALENDAR_SYNC_FAILING'
	) {
		return {
			kind: 'struggling',
			title: m.doctor_calendar_sync_struggling_title({}, options),
			text: m.doctor_calendar_sync_struggling_text({ provider }, options)
		};
	}
	return null;
}

/** A message over the cards: `done` (the green of a thing done) or `warm` (a thing that did not happen). */
export type DoctorCalendarBanner = { tone: 'done' | 'warm'; title: string; text: string };

/**
 * 🔴 D-W53-100.3 (`sw.js:808-809`): the message over the cards after a return from the provider (its closed code), or a
 * «Σύνδεση» the server would not start (`CALENDAR_PROVIDER_NOT_CONFIGURED`): ours words, never the provider's.
 */
export function doctorCalendarBanner(
	outcome: DoctorCalendarSyncOutcome,
	locale: Locale
): DoctorCalendarBanner {
	const options = { locale };
	const provider = doctorCalendarCompanyName(outcome.provider);
	const failed = m.doctor_calendar_sync_failed_title({}, options);
	switch (outcome.code) {
		case 'CONNECTED':
			return {
				tone: 'done',
				title: m.doctor_calendar_sync_connected_title(
					{ name: doctorCalendarProductName(outcome.provider) },
					options
				),
				text: m.doctor_calendar_sync_connected_text({}, options)
			};
		case 'CONSENT_DENIED':
			return {
				tone: 'warm',
				title: failed,
				text: m.doctor_calendar_sync_denied_text({ provider }, options)
			};
		case 'CALENDAR_PROVIDER_NOT_CONFIGURED':
			return {
				tone: 'warm',
				title: failed,
				text: m.doctor_calendar_sync_unavailable_text({ provider }, options)
			};
		case 'EXCHANGE_FAILED':
			return {
				tone: 'warm',
				title: failed,
				text: m.doctor_calendar_sync_exchange_text({ provider }, options)
			};
	}
}

/**
 * «Τι ακριβώς» (`sw.js:820`): the calendar an event is moved in — «Outlook» when Microsoft alone is connected, else
 * «Google».
 */
export function doctorCalendarWhatCalendar(state: DoctorCalendarStateFacts): string {
	const provider: DoctorCalendarSyncProvider =
		state.microsoft && !state.google ? 'microsoft' : 'google';
	return DOCTOR_CALENDAR_PROVIDER_NAMES[provider].calendar;
}

/** The words of a failure of a call outside the module's own answers: the shared bound's words, else «not saved». */
export function doctorCalendarFailureText(
	failure: Exclude<DoctorCalendarFailure, 'session'>,
	locale: Locale
): string {
	return failure === 'rate-limited'
		? m.doctor_reason_rate_limited({}, { locale })
		: m.doctor_my_specializations_error_failed({}, { locale });
}

/** 🔴 D-W53-100.6: the calendar written to now — the server's, only while the provider still lets us write there. */
export function doctorCalendarSavedWrite(
	calendars: readonly DoctorProviderCalendarFacts[]
): string | null {
	return calendars.find((calendar) => calendar.isWrite && calendar.canWrite)?.ref ?? null;
}

/** 🔴 D-W53-100.6: the calendars read now — the server's, and the one written to (the server keeps it inside, D-34). */
export function doctorCalendarSavedReads(
	calendars: readonly DoctorProviderCalendarFacts[]
): string[] {
	const write = doctorCalendarSavedWrite(calendars);
	return calendars
		.filter((calendar) => calendar.isRead || calendar.ref === write)
		.map((calendar) => calendar.ref);
}

/** What a page of the choice would send, or why it cannot: nothing read, or nothing read we may write to. */
export type DoctorCalendarSave =
	| { selection: DoctorCalendarSelection; problem: null }
	| { selection: null; problem: 'none' | 'no-writable' };

/**
 * 🔴 D-W53-100.6 · «Ποια ημερολόγια ελέγχουμε»: the calendars ticked (in the provider's order), the one written to always
 * among them (locked, D-34). Without one written to yet, the save names one: the primary when it is ticked and we may
 * write there, else the first ticked we may write to; none — «Διαλέξτε τουλάχιστον ένα ημερολόγιο όπου μπορούμε να
 * γράψουμε.». Nothing ticked — «Διαλέξτε τουλάχιστον ένα ημερολόγιο.».
 */
export function buildDoctorCalendarReadSave(
	calendars: readonly DoctorProviderCalendarFacts[],
	ticked: readonly string[]
): DoctorCalendarSave {
	const kept = doctorCalendarSavedWrite(calendars);
	const reads = calendars.filter(
		(calendar) => ticked.includes(calendar.ref) || calendar.ref === kept
	);
	if (reads.length === 0) return { selection: null, problem: 'none' };
	const write =
		kept ??
		(
			reads.find((calendar) => calendar.isPrimary && calendar.canWrite) ??
			reads.find((calendar) => calendar.canWrite)
		)?.ref ??
		null;
	if (!write) return { selection: null, problem: 'no-writable' };
	return {
		selection: { readRefs: reads.map((calendar) => calendar.ref), writeRef: write },
		problem: null
	};
}

/**
 * 🔴 D-W53-100.6 · «Πού γράφουμε τα ραντεβού»: ONE calendar we may write to; the calendars read stay as the server keeps
 * them, and one written to outside them joins them with the save (the server keeps the one written to inside, D-34).
 */
export function buildDoctorCalendarWriteSave(
	calendars: readonly DoctorProviderCalendarFacts[],
	write: string | null
): DoctorCalendarSave {
	const chosen = calendars.find((calendar) => calendar.ref === write && calendar.canWrite);
	if (!chosen) return { selection: null, problem: 'no-writable' };
	const reads = calendars
		.filter((calendar) => calendar.isRead || calendar.ref === chosen.ref)
		.map((calendar) => calendar.ref);
	return { selection: { readRefs: reads, writeRef: chosen.ref }, problem: null };
}

/** Whether two lists of refs hold the same calendars, whatever their order. */
export function sameDoctorCalendars(left: readonly string[], right: readonly string[]): boolean {
	return left.length === right.length && left.every((ref) => right.includes(ref));
}
