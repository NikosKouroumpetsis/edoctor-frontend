import { describe, expect, it } from 'vitest';
import { doctorAppointmentFacts } from '$modules/doctor-dashboard/api/appointments/doctor-appointment.sample';
import {
	CALENDAR_BUSY,
	CALENDAR_NOW,
	CALENDAR_OFFICE,
	CALENDAR_OFFICE_TWO,
	calendarDaysFacts
} from '$modules/doctor-dashboard/api/calendar/calendar.sample';
import {
	buildDoctorCalendarCell,
	buildDoctorCalendarColumn,
	buildDoctorCalendarHours,
	buildDoctorCalendarItems,
	doctorCalendarBusyOf,
	doctorCalendarDayTitle,
	doctorCalendarGridMinutes,
	doctorCalendarHoursSummary,
	doctorCalendarInstants,
	doctorCalendarMonthDays,
	doctorCalendarRail,
	doctorCalendarRange,
	doctorCalendarShortDay,
	doctorCalendarSpan,
	doctorCalendarTitle,
	doctorCalendarToday,
	doctorCalendarToneOf,
	doctorCalendarWeekDays,
	doctorCalendarWeekdayHeads,
	isDoctorCalendarDayClosed,
	pickDoctorCalendarOffices,
	shiftDoctorCalendarDay
} from './index';

const facts = new Map(calendarDaysFacts('2026-10-26', '2026-12-06').map((day) => [day.date, day]));
const OFFICES = [
	{ id: CALENDAR_OFFICE, title: 'Λεωφ. Κηφισίας 120', hasHours: true },
	{ id: CALENDAR_OFFICE_TWO, title: 'Πατησίων 45', hasHours: true }
];
const person = (firstName: string, lastName: string) => ({
	id: '0193d000-0000-7000-8000-0000000000e1',
	tenantUserId: null,
	firstName,
	lastName,
	phoneE164: null
});

describe('screen 90 «Ημερολόγιο» · the calendar’s rules (D-W53-81 … 84, card w53-w5)', () => {
	it('D-W53-08 / 83: «today» is the server’s on Athens’ calendar (12:40 of the 14th; 23:30 UTC of the 14th is the 15th)', () => {
		expect(doctorCalendarToday(CALENDAR_NOW)).toBe('2026-11-14');
		expect(doctorCalendarToday(Date.parse('2026-11-14T23:30:00.000Z'))).toBe('2026-11-15');
	});

	it('U-236.1 (`sw.js` `clMonth`): the month’s grid is whole weeks from the Monday of the 1st — six for November 2026, five for December, four for February 2027', () => {
		const november = doctorCalendarMonthDays('2026-11-16');
		expect([november.length, november[0], november.at(-1)]).toEqual([
			42,
			'2026-10-26',
			'2026-12-06'
		]);
		const december = doctorCalendarMonthDays('2026-12-28');
		expect([december.length, december[0], december.at(-1)]).toEqual([
			35,
			'2026-11-30',
			'2027-01-03'
		]);
		const february = doctorCalendarMonthDays('2027-02-10');
		expect([february.length, february[0], february.at(-1)]).toEqual([
			28,
			'2027-02-01',
			'2027-02-28'
		]);
		expect(doctorCalendarWeekDays('2026-11-18')).toEqual([
			'2026-11-16',
			'2026-11-17',
			'2026-11-18',
			'2026-11-19',
			'2026-11-20',
			'2026-11-21',
			'2026-11-22'
		]);
		expect(doctorCalendarRange('day', '2026-11-16')).toEqual({
			firstDay: '2026-11-16',
			lastDay: '2026-11-16',
			days: ['2026-11-16']
		});
		expect(doctorCalendarRange('week', '2026-11-22')).toMatchObject({
			firstDay: '2026-11-16',
			lastDay: '2026-11-22'
		});
	});

	it('D-W53-83: a range’s instants on Athens’ clock — its first midnight, the millisecond before the midnight after it, that midnight (winter, summer, the 25th of October’s 25 hours)', () => {
		expect(doctorCalendarInstants('2026-11-16', '2026-11-22')).toEqual({
			from: '2026-11-15T22:00:00.000Z',
			to: '2026-11-22T21:59:59.999Z',
			until: '2026-11-22T22:00:00.000Z'
		});
		expect(doctorCalendarInstants('2026-10-25', '2026-10-25')).toEqual({
			from: '2026-10-24T21:00:00.000Z',
			to: '2026-10-25T21:59:59.999Z',
			until: '2026-10-25T22:00:00.000Z'
		});
		expect(doctorCalendarInstants('2026-07-01', '2026-07-01').from).toBe(
			'2026-06-30T21:00:00.000Z'
		);
	});

	it('U-236.1 (`cl-prev` / `cl-next`): «‹ ›» — the month before or after (its 1st, across a year), seven days, one day', () => {
		expect(shiftDoctorCalendarDay('month', '2026-11-16', 1)).toBe('2026-12-01');
		expect(shiftDoctorCalendarDay('month', '2026-11-16', -1)).toBe('2026-10-01');
		expect(shiftDoctorCalendarDay('month', '2027-01-31', -1)).toBe('2026-12-01');
		expect(shiftDoctorCalendarDay('month', '2026-12-31', 1)).toBe('2027-01-01');
		expect(shiftDoctorCalendarDay('week', '2026-11-16', 1)).toBe('2026-11-23');
		expect(shiftDoctorCalendarDay('day', '2026-11-30', 1)).toBe('2026-12-01');
	});

	it('U-140: the titles as the prototype writes them — «Νοέμβριος 2026», «16–22 Νοεμβρίου», «30 Νοεμβρίου – 6 Δεκεμβρίου», «Δευτέρα 16 Νοεμβρίου» (and in English, its own order)', () => {
		expect(doctorCalendarTitle('month', '2026-11-16', 'el')).toBe('Νοέμβριος 2026');
		expect(doctorCalendarTitle('month', '2026-11-16', 'en')).toBe('November 2026');
		expect(doctorCalendarTitle('week', '2026-11-18', 'el')).toBe('16–22 Νοεμβρίου');
		expect(doctorCalendarTitle('week', '2026-12-02', 'el')).toBe('30 Νοεμβρίου – 6 Δεκεμβρίου');
		// English writes the range its own way («November 16 – 22», a thin space around the dash).
		expect(doctorCalendarTitle('week', '2026-11-18', 'en')).toMatch(/^November 16\s–\s22$/u);
		expect(doctorCalendarTitle('day', '2026-11-16', 'el')).toBe('Δευτέρα 16 Νοεμβρίου');
		expect(doctorCalendarDayTitle('2026-11-14', '2026-11-14', 'el')).toBe(
			'Σάββατο 14 Νοεμβρίου · σήμερα'
		);
		expect(doctorCalendarDayTitle('2026-11-16', '2026-11-14', 'el')).toBe('Δευτέρα 16 Νοεμβρίου');
		expect(doctorCalendarWeekdayHeads('el')).toEqual([
			'Δευ',
			'Τρί',
			'Τετ',
			'Πέμ',
			'Παρ',
			'Σάβ',
			'Κυρ'
		]);
		expect(doctorCalendarWeekdayHeads('en')[0]).toBe('Mon');
		expect(doctorCalendarShortDay('2026-11-16', 'el')).toBe('Δευ 16');
	});

	it('🔴 D-W53-81 · D-W53-80.1: a day is closed when no office of the read is `OPEN`; a day not read is not', () => {
		expect(isDoctorCalendarDayClosed(facts.get('2026-11-21'))).toBe(true);
		expect(isDoctorCalendarDayClosed(facts.get('2026-11-16'))).toBe(false);
		expect(isDoctorCalendarDayClosed(facts.get('2026-11-28'))).toBe(false);
		expect(isDoctorCalendarDayClosed(undefined)).toBe(false);
	});

	it('🔴 D-W53-81 · U-236.1: a month’s cell — «10:00 Αντωνίου» up to three, «+N ακόμη», «Απασχολημένοι», the dots without a canceled one; today, the day chosen, a day gone, another month', () => {
		const cell = (date: string, selected = '2026-11-16') =>
			buildDoctorCalendarCell({
				date,
				month: '2026-11',
				today: '2026-11-14',
				selected,
				facts: facts.get(date),
				busy: CALENDAR_BUSY,
				locale: 'el'
			});
		expect(cell('2026-11-14')).toMatchObject({
			number: 14,
			today: true,
			selected: false,
			past: false,
			closed: false,
			chips: [
				{ text: '09:00 Ρήγα', state: 'completed' },
				{ text: '10:30 Ζαφειρίου', state: 'confirmed' },
				{ text: '13:00 Πέτρου', state: 'confirmed' }
			],
			more: 2,
			busy: true,
			dots: ['completed', 'confirmed', 'confirmed'],
			label: 'Σάββατο 14 Νοεμβρίου, 5 ραντεβού'
		});
		expect(cell('2026-11-16')).toMatchObject({
			selected: true,
			chips: [{ text: '10:00 Αντωνίου' }, { text: '11:00 Καρρά' }, { text: '12:30' }],
			more: 0,
			busy: true
		});
		expect(cell('2026-11-21')).toMatchObject({
			closed: true,
			chips: [],
			dots: [],
			busy: false,
			label: 'Σάββατο 21 Νοεμβρίου, κλειστά'
		});
		expect(cell('2026-11-09')).toMatchObject({ past: true, today: false });
		expect(cell('2026-12-01')).toMatchObject({ other: true });
	});

	it('🔴 D-W53-81 / 84: a day’s hours for each office — «09:00–17:00», «Κλειστά», «Διακοπές»; the street with two offices of the doctor’s (85.4: even one open); the phone’s week line', () => {
		const monday = buildDoctorCalendarHours({
			facts: facts.get('2026-11-16'),
			offices: OFFICES,
			named: true,
			locale: 'el'
		});
		expect(monday).toEqual([
			{
				officeId: CALENDAR_OFFICE,
				title: 'Λεωφ. Κηφισίας 120',
				text: '09:00–17:00',
				open: true,
				hasHours: true
			},
			{
				officeId: CALENDAR_OFFICE_TWO,
				title: 'Πατησίων 45',
				text: 'Κλειστά',
				open: false,
				hasHours: true
			}
		]);
		expect(doctorCalendarHoursSummary(monday, 'el')).toBe('Λεωφ. Κηφισίας 120: 09:00–17:00');
		const tuesday = buildDoctorCalendarHours({
			facts: facts.get('2026-11-17'),
			offices: OFFICES,
			named: true,
			locale: 'el'
		});
		expect(doctorCalendarHoursSummary(tuesday, 'el')).toBe(
			'Λεωφ. Κηφισίας 120: 09:00–17:00 · Πατησίων 45: 17:00–21:00'
		);
		const sunday = buildDoctorCalendarHours({
			facts: facts.get('2026-11-22'),
			offices: OFFICES.slice(0, 1),
			named: false,
			locale: 'el'
		});
		expect(sunday).toEqual([
			{ officeId: CALENDAR_OFFICE, title: null, text: 'Κλειστά', open: false, hasHours: true }
		]);
		expect(doctorCalendarHoursSummary(sunday, 'el')).toBe('Κλειστά');
		// D-W53-85.4: a doctor of three offices with hours in one — the street still leads its hours; one office, none.
		const alone = (named: boolean) =>
			doctorCalendarHoursSummary(
				buildDoctorCalendarHours({
					facts: facts.get('2026-11-16'),
					offices: OFFICES.slice(0, 1),
					named,
					locale: 'el'
				}),
				'el'
			);
		expect(alone(true)).toBe('Λεωφ. Κηφισίας 120: 09:00–17:00');
		expect(alone(false)).toBe('09:00–17:00');
		const vacation = buildDoctorCalendarHours({
			facts: calendarDaysFacts('2026-12-28', '2026-12-28')[0],
			offices: OFFICES.slice(0, 1),
			named: false,
			locale: 'el'
		});
		expect(vacation[0].text).toBe('Διακοπές');
		expect(
			buildDoctorCalendarHours({ facts: undefined, offices: OFFICES, named: true, locale: 'en' })[0]
				.text
		).toBe('Closed');
	});

	it('🔴 D-W53-85.6 (`sw.js` `clOffices`, `clWhy`): the day shows the office chosen, else each with hours or with an appointment the view reads; «Χωρίς ώρες» for one without hours', () => {
		const THIRD = '0193d000-0000-7000-8000-0000000000f3';
		const offices = [
			OFFICES[0],
			{ ...OFFICES[1], hasHours: false },
			{ id: THIRD, title: 'Ερμού 81', hasHours: false }
		];
		const ids = (list: { id: string }[]) => list.map((office) => office.id);
		expect(ids(pickDoctorCalendarOffices(offices, null, []))).toEqual([CALENDAR_OFFICE]);
		expect(
			ids(
				pickDoctorCalendarOffices(offices, null, [
					{ officeId: CALENDAR_OFFICE_TWO },
					{ officeId: null }
				])
			)
		).toEqual([CALENDAR_OFFICE, CALENDAR_OFFICE_TWO]);
		expect(ids(pickDoctorCalendarOffices(offices, THIRD, []))).toEqual([THIRD]);
		expect(ids(pickDoctorCalendarOffices(offices.slice(1), null, []))).toEqual([]);
		const lines = buildDoctorCalendarHours({
			facts: facts.get('2026-11-16'),
			offices,
			named: true,
			locale: 'el'
		});
		expect(lines.map((line) => [line.text, line.hasHours])).toEqual([
			['09:00–17:00', true],
			['Χωρίς ώρες', false],
			['Χωρίς ώρες', false]
		]);
		// An office without a week may still be open one day («Άλλες ώρες» of 89): the server's day wins.
		expect(
			buildDoctorCalendarHours({
				facts: facts.get('2026-11-17'),
				offices: offices.slice(1, 2),
				named: true,
				locale: 'en'
			})[0]
		).toMatchObject({ text: '17:00–21:00', open: true, hasHours: false });
		expect(
			buildDoctorCalendarHours({
				facts: calendarDaysFacts('2026-12-28', '2026-12-28')[0],
				offices: [{ ...OFFICES[0], hasHours: false }],
				named: false,
				locale: 'en'
			})[0].text
		).toBe('Time off');
		expect(
			buildDoctorCalendarHours({
				facts: facts.get('2026-11-16'),
				offices: offices.slice(2),
				named: false,
				locale: 'en'
			})[0].text
		).toBe('No hours');
	});

	it('🔴 D-W53-76 / 81: the tone of every status — kept dark, a request, done, the five closed struck', () => {
		expect(
			(
				[
					'booked',
					'checked_in',
					'pending',
					'completed',
					'canceled',
					'rejected',
					'expired',
					'no_show',
					'unavailable'
				] as const
			).map(doctorCalendarToneOf)
		).toEqual([
			'confirmed',
			'confirmed',
			'request',
			'completed',
			'canceled',
			'canceled',
			'canceled',
			'canceled',
			'canceled'
		]);
	});

	it('🔴 D-W53-81 · U-236.1: a day’s rows by their hour — each appointment (its pill in the doctor’s words), each busy time without a title; the office only when every office shows', () => {
		const appointments = [
			doctorAppointmentFacts({
				id: 'a2',
				startTime: '2026-11-16T09:00:00.000Z',
				patientSnapshot: person('Ιωάννα', 'Καρρά')
			}),
			doctorAppointmentFacts({
				id: 'a1',
				status: 'pending',
				startTime: '2026-11-16T08:00:00.000Z',
				patientSnapshot: person('Γιώργος', 'Αντωνίου')
			}),
			doctorAppointmentFacts({
				id: 'a3',
				status: 'canceled',
				canceledBy: 'PATIENT',
				startTime: '2026-11-16T15:00:00.000Z',
				patientSnapshot: person('Μάρκος', 'Ηλιόπουλος')
			}),
			doctorAppointmentFacts({ id: 'other-day', startTime: '2026-11-17T09:00:00.000Z' })
		];
		const items = buildDoctorCalendarItems({
			day: '2026-11-16',
			appointments,
			busy: CALENDAR_BUSY,
			showOffice: true,
			locale: 'el'
		});
		expect(items.map((item) => (item.kind === 'appointment' ? item.id : item.line))).toEqual([
			'a1',
			'a2',
			'15:00–16:00 · Google Calendar',
			'a3'
		]);
		expect(items[0]).toMatchObject({
			time: '10:00',
			name: 'Γιώργος Αντωνίου',
			meta: 'Επίσκεψη · 30΄ · Κηφισίας 120',
			tone: 'request',
			pill: { label: 'Αίτημα', tone: 'warning' }
		});
		expect(items[1]).toMatchObject({ tone: 'confirmed', pill: null });
		expect(items[3]).toMatchObject({
			tone: 'canceled',
			pill: { label: 'Ακυρώθηκε από τον ασθενή', tone: 'muted' }
		});
		const one = buildDoctorCalendarItems({
			day: '2026-11-16',
			appointments,
			busy: [],
			showOffice: false,
			locale: 'el'
		});
		expect(one[0]).toMatchObject({ meta: 'Επίσκεψη · 30΄' });
	});

	it('D-W53-75: a busy time is cut to each day it touches — a trip of two days is a whole day and a part of the next', () => {
		const trip = [
			{
				startTime: '2026-11-15T22:00:00.000Z',
				endTime: '2026-11-17T10:00:00.000Z',
				allDay: false,
				provider: 'MICROSOFT' as const
			}
		];
		expect(doctorCalendarBusyOf(trip, '2026-11-16')).toEqual([
			{ start: 0, end: 1440, allDay: true, provider: 'MICROSOFT' }
		]);
		expect(doctorCalendarBusyOf(trip, '2026-11-17')).toEqual([
			{ start: 0, end: 720, allDay: false, provider: 'MICROSOFT' }
		]);
		expect(doctorCalendarBusyOf(trip, '2026-11-18')).toEqual([]);
		const items = buildDoctorCalendarItems({
			day: '2026-11-16',
			appointments: [],
			busy: trip,
			showOffice: false,
			locale: 'el'
		});
		expect(items).toEqual([
			{
				kind: 'busy',
				key: 'busy-2026-11-16-0',
				start: 0,
				time: '',
				line: 'Όλη την ημέρα · Microsoft Outlook'
			}
		]);
	});

	it('🔴 D-W53-81 (`sw.js` `clGrid`): the week’s and the day’s hours are 08:00 – 21:00, widened by whole hours to what falls outside', () => {
		expect(doctorCalendarSpan([])).toEqual({ from: 480, to: 1260 });
		expect(doctorCalendarSpan([{ start: 270, end: 300 }])).toEqual({ from: 240, to: 1260 });
		expect(doctorCalendarSpan([{ start: 1290, end: 1350 }])).toEqual({ from: 480, to: 1380 });
		expect(doctorCalendarRail({ from: 480, to: 600 })).toEqual([
			{ label: '08:00', top: 0 },
			{ label: '09:00', top: 50 },
			{ label: '10:00', top: 100 }
		]);
		const early = doctorAppointmentFacts({ id: 'e', startTime: '2026-11-16T02:30:00.000Z' });
		expect(
			doctorCalendarGridMinutes({ days: ['2026-11-16'], appointments: [early], busy: [] })
		).toEqual([{ start: 270, end: 300 }]);
	});

	it('🔴 D-W53-81 / 83: a column — the open hours over the hatch, the busy times, each block by its hour and length («10:00 Αντωνίου» in the week, the whole name and the service in the day), «now» on today alone', () => {
		const appointments = [
			doctorAppointmentFacts({
				id: 'a1',
				status: 'pending',
				startTime: '2026-11-16T08:00:00.000Z',
				patientSnapshot: person('Γιώργος', 'Αντωνίου')
			})
		];
		const span = { from: 480, to: 1260 };
		const week = buildDoctorCalendarColumn({
			date: '2026-11-16',
			facts: facts.get('2026-11-16'),
			appointments,
			busy: CALENDAR_BUSY,
			span,
			today: '2026-11-14',
			now: CALENDAR_NOW,
			week: true,
			showOffice: true,
			locale: 'el'
		});
		const share = (minute: number) => ((minute - 480) / 780) * 100;
		expect(week.closed).toBe(false);
		expect(week.open).toEqual([{ top: share(540), height: share(1020) - share(540) }]);
		expect(week.busy).toEqual([
			{ key: 'busy-2026-11-16-0', top: share(900), height: share(960) - share(900) }
		]);
		expect(week.blocks).toEqual([
			{
				id: 'a1',
				tone: 'request',
				label: '10:00 Αντωνίου',
				detail: '',
				top: share(600),
				height: share(630) - share(600)
			}
		]);
		expect(week.now).toBeNull();
		const day = buildDoctorCalendarColumn({
			date: '2026-11-14',
			facts: facts.get('2026-11-14'),
			appointments: [
				doctorAppointmentFacts({
					id: 'b1',
					startTime: '2026-11-14T08:30:00.000Z',
					patientSnapshot: person('Δημήτρης', 'Ζαφειρίου')
				})
			],
			busy: [],
			span,
			today: '2026-11-14',
			now: CALENDAR_NOW,
			week: false,
			showOffice: true,
			locale: 'el'
		});
		expect(day.blocks[0]).toMatchObject({
			label: '10:30 Δημήτρης Ζαφειρίου',
			detail: 'Επίσκεψη · Κηφισίας 120'
		});
		expect(day.now).toBeCloseTo(share(760));
		const sunday = buildDoctorCalendarColumn({
			date: '2026-11-22',
			facts: facts.get('2026-11-22'),
			appointments: [],
			busy: [],
			span,
			today: '2026-11-14',
			now: CALENDAR_NOW,
			week: true,
			showOffice: false,
			locale: 'el'
		});
		expect([sunday.closed, sunday.open]).toEqual([true, []]);
	});
});
