import { describe, expect, it } from 'vitest';
import { mapStaffDoctorRow, type StaffDoctorRow } from '$modules/backoffice/api/doctors';
import { sampleDoctorRow } from '$modules/backoffice/api/doctors/doctors.sample';
import { mapStaffLicense } from '$modules/backoffice/api/licenses';
import { sampleLicense } from '$modules/backoffice/api/licenses/licenses.sample';
import { buildStaffDoctorListRow } from '$modules/backoffice/lib/doctors';
import { staffHistoryChangeRows } from '$modules/backoffice/lib/history';
import { buildStaffLicenseRow } from '$modules/backoffice/lib/licenses';
import {
	staffAmount,
	staffCalendarDay,
	staffClock,
	staffCount,
	staffDay,
	staffDayEnd,
	staffEndsWord,
	staffLastCalendarDay,
	staffLastDay,
	staffLongDay,
	staffShortDay,
	staffShortLastDay,
	staffToday,
	staffWeekday,
	staffWhen
} from '.';

const HOUR = 3_600_000;
const NOW = Date.parse('2026-12-26T13:00:00.000Z');
const at = (instant: string) => Date.parse(instant);
/** `Intl` keeps an amount and its sign together with a space of its own. */
const plain = (text: string | undefined) => text?.replace(/\u00a0/gu, ' ');

describe('backoffice/lib/format · days and hours (D-118: the platform’s clock)', () => {
	it('🔴 a day is the day in Greece, never UTC’s; in English it reads one way', () => {
		expect(staffDay('2027-01-10T22:00:00.000Z', 'el')).toBe('11/1/2027');
		expect(staffDay('2027-01-10T22:00:00.000Z', 'en')).toBe('Jan 11, 2027');
		expect(staffDay(at('2026-12-31T22:30:00.000Z'), 'el')).toBe('1/1/2027');
		expect(staffCalendarDay('2027-01-10', 'el')).toBe('10/1/2027');
		expect(staffToday(at('2027-01-02T22:30:00.000Z'))).toBe('2027-01-03');
	});

	it('🔴 an end is told by the last day it is in force: one at midnight belongs to the day before', () => {
		for (const end of ['2027-01-10T21:59:59.999Z', '2027-01-10T22:00:00.000Z']) {
			expect(staffLastDay(end, 'el'), end).toBe('10/1/2027');
			expect(staffLastCalendarDay(end), end).toBe('2027-01-10');
			expect(staffShortLastDay(end, at('2027-01-02T10:00:00Z'), 'el'), end).toBe('10/1');
			expect(staffEndsWord(end, at('2027-01-03T10:00:00Z'), 'el'), end).toBe('σε 7 ημέρες');
			expect(staffEndsWord(end, at('2027-01-09T10:00:00Z'), 'el'), end).toBe('αύριο');
			expect(staffEndsWord(end, at('2027-01-10T10:00:00Z'), 'el'), end).toBe('σήμερα');
			expect(staffEndsWord(end, at('2027-01-10T22:00:00Z'), 'el'), end).toBeNull();
		}
		expect(staffLastDay('2027-07-10T21:00:00.000Z', 'el')).toBe('10/7/2027');
	});

	it('🔴 a last day ends at the end of that day in Greece, winter, summer and on the days the clocks change', () => {
		expect(staffDayEnd('2027-01-31')).toBe('2027-01-31T21:59:59.999Z');
		expect(staffDayEnd('2027-06-30')).toBe('2027-06-30T20:59:59.999Z');
		expect(staffDayEnd('2027-03-27')).toBe('2027-03-27T21:59:59.999Z');
		expect(staffDayEnd('2027-03-28')).toBe('2027-03-28T20:59:59.999Z');
		expect(staffDayEnd('2027-10-31')).toBe('2027-10-31T21:59:59.999Z');
		expect(staffDayEnd('2027-02-31')).toBeNull();
		for (const day of ['2027-01-31', '2027-03-28', '2027-10-31'])
			expect(staffLastCalendarDay(staffDayEnd(day)), day).toBe(day);
	});

	it('a short day has its year only when it is not this one, a long one names its month', () => {
		expect(staffShortDay('2026-12-23T08:00:00Z', NOW, 'el')).toBe('23/12');
		expect(staffShortDay('2027-01-10T08:00:00Z', NOW, 'el')).toBe('10/1/2027');
		expect(staffLongDay(at('2026-11-02T22:30:00.000Z'), NOW, 'el')).toBe('3 Νοεμβρίου');
		expect(staffLongDay('2025-11-03T07:12:00.000Z', NOW, 'el')).toBe('3 Νοεμβρίου 2025');
		expect(staffWeekday(NOW, 'el')).toBe('Σάββατο 26 Δεκεμβρίου');
	});

	it('a moment: today, yesterday, tomorrow, the day after, else its date', () => {
		const when = (instant: string | number, locale: 'el' | 'en' = 'el') =>
			staffWhen(instant, NOW, locale);
		expect(when('2026-12-26T07:12:00.000Z')).toBe('σήμερα στις 09:12');
		expect(when('2026-12-25T22:30:00.000Z')).toBe('σήμερα στις 00:30');
		expect(when('2026-12-25T15:30:00.000Z')).toBe('χθες στις 17:30');
		expect(when('2026-12-27T14:20:00.000Z')).toBe('αύριο στις 16:20');
		expect(when(NOW + 48 * HOUR)).toBe('μεθαύριο στις 15:00');
		expect(when('2026-11-03T07:12:00.000Z')).toBe('στις 3 Νοεμβρίου, 09:12');
		expect(when('2025-11-03T07:12:00.000Z')).toBe('στις 3 Νοεμβρίου 2025, 09:12');
		expect(when('2026-12-26T07:12:00.000Z', 'en')).toBe('today at 09:12');
		expect(staffClock('2026-06-26T07:12:00.000Z')).toBe('10:12');
	});

	it('(negative) no instant, or a text that is none, is no day and no hour', () => {
		for (const none of [null, 'soon', Number.NaN]) {
			expect(staffDay(none, 'el')).toBe('');
			expect(staffShortDay(none, NOW, 'el')).toBe('');
			expect(staffLastDay(none, 'el')).toBe('');
			expect(staffLastCalendarDay(none)).toBe('');
			expect(staffWeekday(none, 'el')).toBe('');
			expect(staffClock(none)).toBe('');
			expect(staffLongDay(none, NOW, 'el')).toBeNull();
			expect(staffWhen(none, NOW, 'el')).toBeNull();
			expect(staffEndsWord(none, NOW, 'el')).toBeNull();
		}
		expect(staffCalendarDay('2027-02-31', 'el')).toBe('');
	});
});

describe('backoffice/lib/format · amounts and counts', () => {
	it('an amount has its cents only when it has them, a count its thousands apart', () => {
		expect(plain(staffAmount(120, 'el'))).toBe('120 €');
		expect(plain(staffAmount(120.5, 'el'))).toBe('120,50 €');
		expect(staffCount(12_000, 'el')).toBe('12.000');
		expect(staffCount(12_000, 'en')).toBe('12,000');
	});
});

describe('🔴 m10: one licence says the same day and the same amount on every page', () => {
	it('an end at midnight in Greece: the list of the doctors, the licences and the history agree', () => {
		const endsAt = '2027-01-10T22:00:00.000Z';
		const row = mapStaffDoctorRow(
			sampleDoctorRow(1, {
				marketplace: { state: 'active', startsAt: '2026-01-10T22:00:00.000Z', endsAt }
			})
		) as StaffDoctorRow;
		expect(buildStaffDoctorListRow(row, { view: 'all', now: NOW, locale: 'el' }).note).toContain(
			'Marketplace έως 10/1/2027'
		);
		const licence = mapStaffLicense(
			sampleLicense(1, 'MARKETPLACE', { endsAt, cost: 120 }),
			'MARKETPLACE'
		);
		const drawn = licence && buildStaffLicenseRow(licence, NOW, 'el');
		expect(drawn?.range).toContain('10/1/2027');
		expect(plain(drawn?.meta)).toContain('120 €');
		const change = staffHistoryChangeRows(
			{
				action: 'LICENSE_CHANGED',
				changes: [
					{ field: 'marketplaceEndsAt', before: null, after: endsAt },
					{ field: 'marketplaceCost', before: null, after: '120' }
				]
			},
			'el'
		);
		expect(change.map(({ after }) => plain(after))).toEqual(['10/1/2027', '120 €']);
	});
});
