import { describe, expect, it } from 'vitest';
import type {
	DoctorAvailabilityFailure,
	DoctorHoursRange
} from '$modules/doctor-dashboard/api/availability';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import { mapDoctorOfficeCards } from '$modules/doctor-dashboard/api/offices';
import {
	addDoctorRange,
	buildDoctorHoursChangeRows,
	buildDoctorOutsideRows,
	doctorDayStartRanges,
	doctorHoursClock,
	doctorHoursDayName,
	doctorHoursDayStart,
	doctorHoursFailureText,
	doctorHoursTimeOptions,
	doctorHoursToday,
	doctorOutsideLead,
	doctorOutsideTitle,
	doctorPeriodText,
	doctorRangesError,
	doctorRangesText,
	doctorStepExample,
	doctorVacationDayCount,
	doctorVacationError,
	doctorVacationSpanText,
	doctorWeekdayName,
	doctorWeekHasHours,
	doctorWeekWith,
	emptyDoctorWeek
} from './index';

/*
 * Wave 5.3 · screen 89 «Ώρες διαθεσιμότητας» (U-235, D-W53-60 … 70): the page's words and builders — no hour of the
 * server is worked out here (D-W53-70.6), the prototype's rules for what the doctor types (`sw.js` `hrRangeErr`,
 * `hr-radd`, `hr-save`). Made-up offices and people.
 */
const r = (start: number, end: number): DoctorHoursRange => ({ start, end });

describe('the hours of a day (U-235.1, D-W53-00)', () => {
	it('🔴 U-235.1: the list of hours — every 5 minutes, 00:00 … 24:00 on the 24-hour clock, 289 of them', () => {
		const times = doctorHoursTimeOptions();
		expect(times).toHaveLength(289);
		expect(times[0]).toEqual({ value: '0', label: '00:00' });
		expect(times[1]).toEqual({ value: '5', label: '00:05' });
		expect(times[156]).toEqual({ value: '780', label: '13:00' });
		expect(times.at(-1)).toEqual({ value: '1440', label: '24:00' });
		expect(times.every((time) => /^(?:[01]\d|2[0-4]):[0-5]\d$/u.test(time.label))).toBe(true);
		expect(doctorHoursClock(1020)).toBe('17:00');
	});

	it('«09:00–13:00, 17:00–20:00»: a day’s ranges in one line', () => {
		expect(doctorRangesText([r(540, 780), r(1020, 1200)])).toBe('09:00–13:00, 17:00–20:00');
		expect(doctorRangesText([])).toBe('');
	});

	it('🔴 U-235.1 (`sw.js` `hrRangeErr`): a start not before its end, or two that overlap, are refused; touching ones are not', () => {
		expect(doctorRangesError([r(540, 780), r(780, 900)])).toBeNull();
		expect(doctorRangesError([r(780, 780)])).toBe('order');
		expect(doctorRangesError([r(900, 600)])).toBe('order');
		expect(doctorRangesError([r(720, 900), r(540, 780)])).toBe('overlap');
	});

	it('`sw.js` `hr-radd`: a range added starts an hour after the last one ends, three hours long, never past 24:00; none at six', () => {
		expect(addDoctorRange([r(540, 1020)])).toEqual([r(540, 1020), r(1080, 1260)]);
		expect(addDoctorRange([r(540, 1380)])).toEqual([r(540, 1380), r(1380, 1440)]);
		expect(addDoctorRange([])).toEqual([r(540, 720)]);
		const six = [0, 1, 2, 3, 4, 5].map((i) => r(i * 120, i * 120 + 60));
		expect(addDoctorRange(six)).toHaveLength(6);
		expect(doctorDayStartRanges([])).toEqual([r(540, 1020)]);
		expect(doctorDayStartRanges([r(900, 960), r(540, 600)])).toEqual([r(540, 600), r(900, 960)]);
	});

	it('🔴 U-235.1 (`sw.js` `commit` of `hrDay`): the day and its copies take the ranges in order, or none when closed; the rest stay', () => {
		const week = doctorWeekWith(emptyDoctorWeek(), ['monday'], [r(540, 1020)]);
		expect(doctorWeekHasHours(week)).toBe(true);
		expect(doctorWeekHasHours(emptyDoctorWeek())).toBe(false);
		const copied = doctorWeekWith(week, ['tuesday', 'sunday'], [r(1020, 1200), r(540, 780)]);
		expect(copied.monday).toEqual([r(540, 1020)]);
		expect(copied.tuesday).toEqual([r(540, 780), r(1020, 1200)]);
		expect(copied.sunday).toEqual([r(540, 780), r(1020, 1200)]);
		expect(doctorWeekWith(copied, ['monday'], null).monday).toEqual([]);
		// The week given is not changed.
		expect(week.tuesday).toEqual([]);
	});

	it('the week’s names in the language, Monday first', () => {
		expect(doctorWeekdayName('monday', 'el')).toBe('Δευτέρα');
		expect(doctorWeekdayName('sunday', 'el')).toBe('Κυριακή');
		expect(doctorWeekdayName('wednesday', 'en')).toBe('Wednesday');
	});
});

describe('the days of Athens’ calendar (U-109)', () => {
	it('🔴 U-109 · D-W53-08: today is Athens’ — Saturday 14 November at 23:30 UTC is already Sunday there; a day starts at Athens’ midnight, summer or winter', () => {
		expect(doctorHoursToday(Date.parse('2026-11-14T10:40:00.000Z'))).toBe('2026-11-14');
		expect(doctorHoursToday(Date.parse('2026-11-14T22:30:00.000Z'))).toBe('2026-11-15');
		expect(doctorHoursDayStart('2026-11-14')).toBe('2026-11-13T22:00:00.000Z');
		expect(doctorHoursDayStart('2027-06-01')).toBe('2027-05-31T21:00:00.000Z');
	});

	it('«Πέμπτη 31 Δεκεμβρίου»: a day’s whole name, its first letter capital', () => {
		expect(doctorHoursDayName('2026-12-31', 'el')).toBe('Πέμπτη 31 Δεκεμβρίου');
		expect(doctorHoursDayName('2026-11-28', 'el')).toBe('Σάββατο 28 Νοεμβρίου');
		expect(doctorHoursDayName('2026-12-31', 'en')).toMatch(/^Thursday/u);
	});
});

describe('the vacations (D-W53-60)', () => {
	it('🔴 D-W53-60 (`sw.js` `hr-save` of `hrVac`): both days inside; turned round, over 60 days, no office are refused', () => {
		expect(doctorVacationDayCount('2027-02-15', '2027-02-19')).toBe(5);
		expect(doctorVacationDayCount('2026-11-14', '2026-11-14')).toBe(1);
		expect(doctorVacationDayCount('2026-11-14', '2026-11-13')).toBe(0);
		const ok = { firstDay: '2026-12-01', lastDay: '2027-01-29', officeIds: [SAMPLE_OFFICE_A] };
		expect(doctorVacationError(ok)).toBeNull();
		expect(doctorVacationError({ ...ok, lastDay: '2027-01-30' })).toBe('long');
		expect(doctorVacationError({ ...ok, lastDay: '2026-11-30' })).toBe('order');
		expect(doctorVacationError({ ...ok, officeIds: [] })).toBe('none');
		expect(doctorVacationSpanText('2027-02-15', '2027-02-19', 'el')).toBe(
			'Δευτέρα 15 Φεβρουαρίου – Παρασκευή 19 Φεβρουαρίου · 5 ημέρες'
		);
		expect(doctorVacationSpanText('2027-02-19', '2027-02-15', 'el')).toBe('');
	});
});

describe('«Αλλαγές σε ημερομηνίες» (D-W53-70.6)', () => {
	const dateChanges = [
		{ date: '2026-12-07', kind: 'CLOSED' as const, ranges: [] },
		{ date: '2026-11-28', kind: 'HOURS' as const, ranges: [r(600, 780)] }
	];
	const vacation = (officeIds: string[], lastDay = '2027-01-02') => ({
		id: '0199b053-0000-7000-8000-000000000089',
		firstDay: '2026-12-23',
		lastDay,
		officeIds
	});

	it('🔴 D-W53-70.6 (`sw.js` `exRow`): the server’s dates and the office’s vacations in the order of their first day, each in its words', () => {
		const rows = buildDoctorHoursChangeRows({
			dateChanges,
			vacations: [vacation([SAMPLE_OFFICE_A, SAMPLE_OFFICE_B])],
			officeId: SAMPLE_OFFICE_A,
			officeCount: 2,
			today: '2026-11-14',
			locale: 'el'
		});
		expect(rows.map((row) => [row.title, row.detail])).toEqual([
			['Άλλες ώρες', 'Σάββατο 28 Νοεμβρίου · 10:00–13:00'],
			['Κλειστά', 'Δευτέρα 7 Δεκεμβρίου'],
			['Διακοπές', 'Τετάρτη 23 Δεκεμβρίου – Σάββατο 2 Ιανουαρίου · όλα τα ιατρεία']
		]);
	});

	it('🔴 D-W53-60: «μόνο εδώ» / «N ιατρεία» with two offices or more, nothing with one; another office’s and an ended vacation are not this office’s change', () => {
		const of = (officeIds: string[], officeCount: number, lastDay?: string) =>
			buildDoctorHoursChangeRows({
				dateChanges: [],
				vacations: [vacation(officeIds, lastDay)],
				officeId: SAMPLE_OFFICE_A,
				officeCount,
				today: '2026-11-14',
				locale: 'el'
			}).map((row) => row.detail);
		expect(of([SAMPLE_OFFICE_A], 2)).toEqual([
			'Τετάρτη 23 Δεκεμβρίου – Σάββατο 2 Ιανουαρίου · μόνο εδώ'
		]);
		expect(of([SAMPLE_OFFICE_A, SAMPLE_OFFICE_B], 3)[0]).toMatch(/· 2 ιατρεία$/u);
		expect(of([SAMPLE_OFFICE_A], 1)).toEqual(['Τετάρτη 23 Δεκεμβρίου – Σάββατο 2 Ιανουαρίου']);
		expect(of([SAMPLE_OFFICE_B], 2)).toEqual([]);
		expect(of([SAMPLE_OFFICE_A], 2, '2026-11-13')).toEqual([]);
	});
});

describe('«Ραντεβού»: the step and the period (D-W53-65, D-W53-70.2)', () => {
	it('«Π.χ. 09:00, 09:30, 10:00…» at the step', () => {
		expect(doctorStepExample(30, 'el')).toBe('Π.χ. 09:00, 09:30, 10:00…');
		expect(doctorStepExample(45, 'el')).toBe('Π.χ. 09:00, 09:45, 10:30…');
	});

	it('🔴 D-W53-70.2: only the server’s `openEnded` says «χωρίς λήξη» — from today or before «Από σήμερα», from a day ahead «Από <day>»; an end «<first> – <last>»', () => {
		const today = '2026-11-14';
		expect(doctorPeriodText(null, today, 'el')).toBe('Από σήμερα, χωρίς λήξη');
		expect(
			doctorPeriodText({ from: '2026-01-01', until: null, openEnded: true }, today, 'el')
		).toBe('Από σήμερα, χωρίς λήξη');
		expect(
			doctorPeriodText({ from: '2027-06-01', until: null, openEnded: true }, today, 'el')
		).toBe('Από Τρίτη 1 Ιουνίου, χωρίς λήξη');
		expect(
			doctorPeriodText({ from: '2027-06-01', until: '2027-09-30', openEnded: false }, today, 'el')
		).toBe('Τρίτη 1 Ιουνίου – Πέμπτη 30 Σεπτεμβρίου');
	});
});

describe('the appointments a proposal leaves out (U-235.2, D-W53-62)', () => {
	const offices = mapDoctorOfficeCards(sampleOffices() as never);
	const list = [
		{
			id: '0193d000-0000-7000-8000-0000000000c1',
			startTime: '2026-11-25T12:30:00.000Z',
			officeId: SAMPLE_OFFICE_A,
			patientName: 'Μαρία Κωνσταντίνου',
			serviceTitles: []
		}
	];

	it('🔴 U-235.2 (`sw.js` `hrSheet`): the title and the line by count and kind', () => {
		expect(doctorOutsideTitle('hours', 1, 'el')).toBe('1 ραντεβού είναι έξω από τις νέες ώρες');
		expect(doctorOutsideTitle('hours', 2, 'el')).toBe('2 ραντεβού είναι έξω από τις νέες ώρες');
		expect(doctorOutsideTitle('vacation', 1, 'el')).toBe('1 ραντεβού πέφτει στις διακοπές');
		expect(doctorOutsideTitle('vacation', 3, 'el')).toBe('3 ραντεβού πέφτουν στις διακοπές');
		expect(doctorOutsideLead(1, 'el')).toMatch(/^Μένει κλεισμένο\./u);
		expect(doctorOutsideLead(2, 'el')).toMatch(/^Μένουν κλεισμένα\./u);
	});

	it('🔴 D-W53-62: «Τετάρτη 25 Νοεμβρίου, 14:30» on Athens’ clock and the name; for a vacation with two offices the street too', () => {
		expect(buildDoctorOutsideRows({ list, kind: 'hours', offices, locale: 'el' })).toEqual([
			{ id: list[0].id, when: 'Τετάρτη 25 Νοεμβρίου, 14:30', who: 'Μαρία Κωνσταντίνου' }
		]);
		expect(buildDoctorOutsideRows({ list, kind: 'vacation', offices, locale: 'el' })[0].who).toBe(
			'Μαρία Κωνσταντίνου · Λεωφ. Κηφισίας 120'
		);
	});
});

describe('the refusals in the page’s words (D-W53-63, D-W53-70.5)', () => {
	it('🔴 D-W53-70.5: «Η ημέρα είναι μέσα στις διακοπές σας.»; the others in the screen’s words, else the 5.2 pages’ «Η αλλαγή δεν αποθηκεύτηκε…»', () => {
		const text = (failure: Exclude<DoctorAvailabilityFailure, 'session'>) =>
			doctorHoursFailureText(failure, 'el');
		expect(text('day-in-vacation')).toBe('Η ημέρα είναι μέσα στις διακοπές σας.');
		expect(text('hours-required')).toBe('Βάλτε ώρες σε μία ημέρα τουλάχιστον.');
		expect(text('phone-required')).toBe('Χωρίς τηλέφωνο δεν ανοίγουν οι ώρες.');
		expect(text('too-long')).toBe('Έως 60 ημέρες τη φορά.');
		expect(text('last-before-first')).toBe('Η τελευταία ημέρα πρέπει να είναι μετά την πρώτη.');
		expect(text('date-in-past')).toBe('Η ημερομηνία δεν μπορεί να είναι στο παρελθόν.');
		expect(text('rate-limited')).toBe('Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.');
		for (const failure of ['forbidden', 'limit', 'invalid', 'unknown', 'not-found'] as const) {
			expect(text(failure)).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			);
		}
	});
});
