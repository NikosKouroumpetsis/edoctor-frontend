import { describe, expect, it } from 'vitest';
import type {
	DoctorCalendarConnectionFacts,
	DoctorProviderCalendarFacts
} from '$modules/doctor-dashboard/api/calendar-sync';
import {
	buildDoctorCalendarReadSave,
	buildDoctorCalendarWriteSave,
	doctorCalendarBanner,
	doctorCalendarCardState,
	doctorCalendarName,
	doctorCalendarNames,
	doctorCalendarNote,
	doctorCalendarSavedReads,
	doctorCalendarSavedWrite,
	doctorCalendarStateLine,
	doctorCalendarWhatCalendar,
	doctorCalendarWhen,
	sameDoctorCalendars
} from '.';

/*
 * Wave 5.3 · screen 92 (D-W53-100.3 … 100.6): the words of «Σύνδεση ημερολογίου» from the server's FACTS. The clock is
 * the prototypes' day (D-W53-08: Saturday 14/11/2026, 12:40 in Athens).
 */
const NOW = Date.parse('2026-11-14T10:40:00.000Z');
const A = 'a'.repeat(32);
const B = 'b'.repeat(32);
const C = 'c'.repeat(32);
const D = 'd'.repeat(32);

function connection(
	overrides: Partial<DoctorCalendarConnectionFacts> = {}
): DoctorCalendarConnectionFacts {
	return {
		provider: 'google',
		connectionStatus: 'CONNECTED',
		syncStatus: 'ACTIVE',
		account: 'e***a@gmail.com',
		readCalendars: [
			{ ref: A, name: 'e***a@gmail.com', isPrimary: true },
			{ ref: B, name: 'Οικογένεια', isPrimary: false }
		],
		writeCalendar: { ref: A, name: 'e***a@gmail.com', isPrimary: true },
		lastSyncAt: '2026-11-14T10:35:00.000Z',
		errorCode: null,
		warningCode: null,
		...overrides
	};
}

const calendar = (
	ref: string,
	flags: Partial<DoctorProviderCalendarFacts> = {}
): DoctorProviderCalendarFacts => ({
	ref,
	name: null,
	isPrimary: false,
	canWrite: true,
	isRead: false,
	isWrite: false,
	...flags
});

describe('a connected card (D-W53-100.4)', () => {
	it('🔴 D-W53-100.4 (`sw.js:787-790`): it stops when the grant ended — as its status or as its error; it syncs while ACTIVE; else it is off (paused, or never turned on)', () => {
		expect(doctorCalendarCardState(connection({ connectionStatus: 'REAUTH_REQUIRED' }))).toBe(
			'stopped'
		);
		expect(doctorCalendarCardState(connection({ errorCode: 'REAUTH_REQUIRED' }))).toBe('stopped');
		expect(doctorCalendarCardState(connection())).toBe('on');
		expect(doctorCalendarCardState(connection({ connectionStatus: 'ERROR' }))).toBe('on');
		for (const syncStatus of ['DISABLED', 'INACTIVE', null] as const) {
			expect(doctorCalendarCardState(connection({ syncStatus })), String(syncStatus)).toBe('off');
		}
	});

	it('🔴 D-W53-100.4: the line — «Συγχρονίζεται · τελευταία φορά σήμερα, 12:35» on Athens’ clock, «Συγχρονίζεται» without a good sync yet, «Σε παύση: …», «Σταμάτησε»', () => {
		expect(doctorCalendarStateLine(connection(), NOW, 'el')).toBe(
			'Συγχρονίζεται · τελευταία φορά σήμερα, 12:35'
		);
		expect(doctorCalendarStateLine(connection({ lastSyncAt: null }), NOW, 'el')).toBe(
			'Συγχρονίζεται'
		);
		expect(doctorCalendarStateLine(connection({ syncStatus: 'DISABLED' }), NOW, 'el')).toBe(
			'Σε παύση: δεν ελέγχουμε τις ώρες σας και δεν γράφουμε νέα ραντεβού.'
		);
		expect(doctorCalendarStateLine(connection({ errorCode: 'REAUTH_REQUIRED' }), NOW, 'el')).toBe(
			'Σταμάτησε'
		);
		expect(doctorCalendarStateLine(connection(), NOW, 'en')).toBe(
			'Syncing · last time today, 12:35'
		);
	});

	it('the last good sync: yesterday «χθες», before it the day, ahead of the clock «σήμερα»; no instant — nothing', () => {
		expect(doctorCalendarWhen('2026-11-13T21:50:00.000Z', NOW, 'el')).toBe('χθες, 23:50');
		expect(doctorCalendarWhen('2026-11-13T22:05:00.000Z', NOW, 'el')).toBe('σήμερα, 00:05');
		expect(doctorCalendarWhen('2026-11-12T08:00:00.000Z', NOW, 'el')).toBe('12 Νοεμβρίου, 10:00');
		expect(doctorCalendarWhen('2026-11-14T12:00:00.000Z', NOW, 'el')).toBe('σήμερα, 14:00');
		expect(doctorCalendarWhen('not an instant', NOW, 'el')).toBe('');
	});

	it('🔴 D-W53-100.4: «Κύριο ημερολόγιο» for the primary (both providers), a name without one «Ημερολόγιο χωρίς όνομα», none «Δεν έχει οριστεί»', () => {
		expect(doctorCalendarName({ ref: A, name: 'e***a@gmail.com', isPrimary: true }, 'el')).toBe(
			'Κύριο ημερολόγιο'
		);
		expect(doctorCalendarName({ ref: A, name: 'Ημερολόγιο', isPrimary: true }, 'el')).toBe(
			'Κύριο ημερολόγιο'
		);
		expect(doctorCalendarName({ ref: B, name: null, isPrimary: false }, 'el')).toBe(
			'Ημερολόγιο χωρίς όνομα'
		);
		expect(doctorCalendarNames(connection().readCalendars, 'el')).toBe(
			'Κύριο ημερολόγιο, Οικογένεια'
		);
		expect(doctorCalendarNames([], 'el')).toBe('Δεν έχει οριστεί');
		expect(doctorCalendarNames([], 'en')).toBe('Not set');
		// U-65.6: a name of the provider stays its words.
		expect(doctorCalendarName({ ref: C, name: '<b>Κλινική</b>', isPrimary: false }, 'el')).toBe(
			'<b>Κλινική</b>'
		);
	});
});

describe('the one note of a card, by the server’s codes only (D-W53-100.5)', () => {
	it('🔴 D-W53-100.5: the grant ended — «Ο συγχρονισμός σταμάτησε»; a write refused — the calendar named; failures of late — «δυσκολεύεται»', () => {
		expect(doctorCalendarNote(connection({ connectionStatus: 'REAUTH_REQUIRED' }), 'el')).toEqual({
			kind: 'stopped',
			title: 'Ο συγχρονισμός σταμάτησε',
			text: 'Η άδεια προς το Google έληξε ή ανακλήθηκε. Συνδεθείτε ξανά· οι ρυθμίσεις σας μένουν.'
		});
		expect(
			doctorCalendarNote(
				connection({
					errorCode: 'CALENDAR_WRITE_FORBIDDEN',
					writeCalendar: { ref: B, name: 'Οικογένεια', isPrimary: false }
				}),
				'el'
			)
		).toEqual({
			kind: 'write-forbidden',
			title: 'Δεν μπορούμε να γράψουμε τα ραντεβού',
			text: 'Το Google δεν μας αφήνει να γράψουμε στο «Οικογένεια». Διαλέξτε άλλο ημερολόγιο.'
		});
		const struggling = {
			kind: 'struggling',
			title: 'Ο συγχρονισμός δυσκολεύεται',
			text: 'Δεν καταφέραμε να συγχρονίσουμε με το Microsoft τις τελευταίες φορές. Θα ξαναδοκιμάσουμε μόνοι μας· μπορείτε και τώρα, με «Συγχρονισμός τώρα».'
		};
		expect(
			doctorCalendarNote(
				connection({ provider: 'microsoft', errorCode: 'CALENDAR_SYNC_REPEATED_FAILURE' }),
				'el'
			)
		).toEqual(struggling);
		expect(
			doctorCalendarNote(
				connection({ provider: 'microsoft', warningCode: 'CALENDAR_SYNC_FAILING' }),
				'el'
			)
		).toEqual(struggling);
	});

	it('D-W53-100.5 (negative): the conflicts and an event moved outside never show; the grant’s end wins over every other note; nothing — no note', () => {
		for (const warningCode of [
			'EXTERNAL_APPOINTMENT_CONFLICT',
			'CONFLICTS_THROTTLED',
			'MIRROR_EVENT_CHANGED_EXTERNALLY'
		] as const) {
			expect(doctorCalendarNote(connection({ warningCode }), 'el'), warningCode).toBeNull();
		}
		expect(doctorCalendarNote(connection(), 'el')).toBeNull();
		expect(
			doctorCalendarNote(
				connection({ connectionStatus: 'REAUTH_REQUIRED', errorCode: 'CALENDAR_WRITE_FORBIDDEN' }),
				'el'
			)?.kind
		).toBe('stopped');
	});
});

describe('the message over the cards (D-W53-100.3)', () => {
	it('🔴 D-W53-100.3: each code of the closed list, our words, the provider named', () => {
		expect(doctorCalendarBanner({ code: 'CONNECTED', provider: 'google' }, 'el')).toEqual({
			tone: 'done',
			title: 'Το Google Calendar συνδέθηκε',
			text: 'Από τώρα οι ώρες που είστε απασχολημένοι δεν φαίνονται ελεύθερες, και τα ραντεβού γράφονται στο ημερολόγιό σας.'
		});
		expect(doctorCalendarBanner({ code: 'CONNECTED', provider: 'microsoft' }, 'el').title).toBe(
			'Το Microsoft Outlook συνδέθηκε'
		);
		expect(doctorCalendarBanner({ code: 'CONSENT_DENIED', provider: 'google' }, 'el')).toEqual({
			tone: 'warm',
			title: 'Η σύνδεση δεν έγινε',
			text: 'Δεν δώσατε άδεια στο Google. Δοκιμάστε ξανά όποτε θέλετε.'
		});
		expect(
			doctorCalendarBanner(
				{ code: 'CALENDAR_PROVIDER_NOT_CONFIGURED', provider: 'microsoft' },
				'el'
			).text
		).toBe(
			'Η σύνδεση με το Microsoft δεν είναι διαθέσιμη αυτή τη στιγμή. Δοκιμάστε ξανά αργότερα.'
		);
		expect(doctorCalendarBanner({ code: 'EXCHANGE_FAILED', provider: 'google' }, 'el').text).toBe(
			'Το Google δεν ολοκλήρωσε τη σύνδεση. Δοκιμάστε ξανά.'
		);
	});

	it('«Τι ακριβώς»: the event is moved in «Outlook» when Microsoft alone is connected, else in «Google»', () => {
		expect(doctorCalendarWhatCalendar({ google: connection(), microsoft: null })).toBe('Google');
		expect(
			doctorCalendarWhatCalendar({ google: null, microsoft: connection({ provider: 'microsoft' }) })
		).toBe('Outlook');
		expect(
			doctorCalendarWhatCalendar({
				google: connection(),
				microsoft: connection({ provider: 'microsoft' })
			})
		).toBe('Google');
	});
});

describe('the pages of the choice (D-W53-100.6)', () => {
	const offered = [
		calendar(A, { isPrimary: true, isRead: true, isWrite: true }),
		calendar(B, { isRead: true }),
		calendar(C),
		calendar(D, { canWrite: false })
	];

	it('🔴 D-W53-100.6: what the server keeps — the calendar written to, and the calendars read with it inside', () => {
		expect(doctorCalendarSavedWrite(offered)).toBe(A);
		expect(doctorCalendarSavedReads(offered)).toEqual([A, B]);
		// A calendar the provider no longer lets us write to is no calendar written to.
		const forbidden = [calendar(A, { isWrite: true, canWrite: false, isRead: true }), calendar(B)];
		expect(doctorCalendarSavedWrite(forbidden)).toBeNull();
	});

	it('🔴 D-W53-100.6 «Ποια ημερολόγια ελέγχουμε»: the one written to stays inside whatever is unticked; nothing ticked — «τουλάχιστον ένα»', () => {
		expect(buildDoctorCalendarReadSave(offered, [B, C])).toEqual({
			selection: { readRefs: [A, B, C], writeRef: A },
			problem: null
		});
		expect(buildDoctorCalendarReadSave(offered, [])).toEqual({
			selection: { readRefs: [A], writeRef: A },
			problem: null
		});
		const none = [calendar(A, { isPrimary: true }), calendar(B)];
		expect(buildDoctorCalendarReadSave(none, [])).toEqual({ selection: null, problem: 'none' });
	});

	it('🔴 D-W53-100.6: without a calendar written to, the save names the primary when ticked, else the first ticked we may write to; none — «όπου μπορούμε να γράψουμε»', () => {
		const fresh = [
			calendar(A, { isPrimary: true }),
			calendar(B),
			calendar(C),
			calendar(D, { canWrite: false })
		];
		expect(buildDoctorCalendarReadSave(fresh, [C, A])).toEqual({
			selection: { readRefs: [A, C], writeRef: A },
			problem: null
		});
		expect(buildDoctorCalendarReadSave(fresh, [D, C, B])).toEqual({
			selection: { readRefs: [B, C, D], writeRef: B },
			problem: null
		});
		expect(buildDoctorCalendarReadSave(fresh, [D])).toEqual({
			selection: null,
			problem: 'no-writable'
		});
		// The primary we may only read is never the one written to.
		const readOnlyPrimary = [calendar(A, { isPrimary: true, canWrite: false }), calendar(B)];
		expect(buildDoctorCalendarReadSave(readOnlyPrimary, [A, B]).selection?.writeRef).toBe(B);
	});

	it('🔴 D-W53-100.6 «Πού γράφουμε τα ραντεβού»: only one we may write to; one outside the reads joins them; (negative) one we may only read, an unknown ref or none — nothing to save', () => {
		expect(buildDoctorCalendarWriteSave(offered, C)).toEqual({
			selection: { readRefs: [A, B, C], writeRef: C },
			problem: null
		});
		expect(buildDoctorCalendarWriteSave(offered, B)).toEqual({
			selection: { readRefs: [A, B], writeRef: B },
			problem: null
		});
		for (const write of [D, 'e'.repeat(32), null]) {
			expect(buildDoctorCalendarWriteSave(offered, write), String(write)).toEqual({
				selection: null,
				problem: 'no-writable'
			});
		}
	});

	it('the same calendars whatever their order', () => {
		expect(sameDoctorCalendars([A, B], [B, A])).toBe(true);
		expect(sameDoctorCalendars([A, B], [A])).toBe(false);
		expect(sameDoctorCalendars([A, C], [A, B])).toBe(false);
	});
});
