import { describe, expect, it } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import {
	SAMPLE_OPEN_END,
	SAMPLE_SCHEDULE_A,
	SAMPLE_VACATION,
	sampleOutside,
	sampleSchedule,
	sampleSchedules,
	sampleVacations
} from './availability.sample';
import { readDoctorAvailabilityFailure } from './failure';
import {
	mapDoctorAvailabilities,
	mapDoctorAvailability,
	mapDoctorOutsideAppointments,
	mapDoctorVacations,
	readDoctorWeekTurnedOn
} from './map';

/*
 * Wave 5.3 · screen 89 (`w53-b4` §8.5, §14.4): the server's answers read field by field (U-65.6) — the schedules with
 * the server's own `openEnded` and «Αλλαγές σε ημερομηνίες» (D-W53-70.2 / 70.6), the vacations, «τι μένει απέξω» and the
 * refusals. Made-up ids and people.
 */
describe('the schedules (D-W53-70.2, D-W53-70.6)', () => {
	it('🔴 D-W53-70.2 · D-W53-70.6: a schedule — its days on Athens’ calendar, the week in order, the server’s own date changes; «χωρίς λήξη» is `openEnded`, never the far date', () => {
		const [first] = mapDoctorAvailabilities(sampleSchedules()) ?? [];
		expect(first).toEqual({
			id: SAMPLE_SCHEDULE_A,
			officeId: SAMPLE_OFFICE_A,
			doctorId: expect.any(String),
			isEnabled: true,
			slotStepMinutes: 30,
			from: '2026-01-01',
			until: null,
			openEnded: true,
			week: {
				monday: [{ start: 540, end: 1020 }],
				tuesday: [{ start: 540, end: 1020 }],
				wednesday: [{ start: 540, end: 1020 }],
				thursday: [{ start: 540, end: 1020 }],
				friday: [{ start: 540, end: 1020 }],
				saturday: [],
				sunday: []
			},
			dateChanges: [
				{ date: '2026-11-28', kind: 'HOURS', ranges: [{ start: 600, end: 780 }] },
				{ date: '2026-12-07', kind: 'CLOSED', ranges: [] }
			]
		});
		expect(JSON.stringify(first)).not.toContain('9999');
	});

	it('🔴 D-W53-70.2: an end of its own is a day of Athens’ calendar (its midnight in summer time)', () => {
		const dated = mapDoctorAvailability(
			sampleSchedule({
				id: SAMPLE_SCHEDULE_A,
				officeId: SAMPLE_OFFICE_A,
				week: {},
				from: '2027-05-31T21:00:00.000Z',
				until: '2027-09-29T21:00:00.000Z'
			})
		);
		expect(dated).toMatchObject({ from: '2027-06-01', until: '2027-09-30', openEnded: false });
		// The far constant without the server's `openEnded` is no end the page shows as «χωρίς λήξη».
		const broken = {
			...sampleSchedules()[0],
			openEnded: false,
			availabilityUntil: SAMPLE_OPEN_END
		};
		expect(mapDoctorAvailability(broken)?.openEnded).toBe(false);
	});

	it('🔴 U-65.6 (negative): ranges out of the day, turned round, of another shape are left out and the rest ordered; a schedule without an id, an office, a step or a first day is none; one office once', () => {
		const schedule = sampleSchedules()[0];
		const odd = {
			...schedule,
			scheduleAvailability: {
				...schedule.scheduleAvailability,
				monday: [
					{ startMinute: 1020, endMinute: 1200, capacity: 1 },
					{ startMinute: 540, endMinute: 600, capacity: 1 },
					{ startMinute: 700, endMinute: 650, capacity: 1 },
					{ startMinute: -5, endMinute: 60, capacity: 1 },
					{ startMinute: 0, endMinute: 1441, capacity: 1 },
					{ startMinute: '60', endMinute: 120, capacity: 1 },
					'<script>'
				]
			},
			dateChanges: [
				{ date: '2026-12-07', kind: 'OPEN', intervals: [] },
				{ date: '7/12/2026', kind: 'CLOSED', intervals: [] },
				{ date: '2026-12-08', kind: 'HOURS', intervals: [] },
				{ date: '2026-12-09', kind: 'CLOSED', intervals: [] }
			]
		};
		const read = mapDoctorAvailability(odd);
		expect(read?.week.monday).toEqual([
			{ start: 540, end: 600 },
			{ start: 1020, end: 1200 }
		]);
		expect(read?.dateChanges).toEqual([{ date: '2026-12-09', kind: 'CLOSED', ranges: [] }]);
		for (const field of ['id', 'officeId', 'doctorId', 'availabilityFrom', 'slotStepMinutes']) {
			expect(mapDoctorAvailability({ ...schedule, [field]: 'x' }), field).toBeNull();
		}
		expect(mapDoctorAvailability(null)).toBeNull();
		expect(mapDoctorAvailabilities({ data: [] })).toBeNull();
		expect(mapDoctorAvailabilities([schedule, { ...schedule, id: SAMPLE_VACATION }])).toHaveLength(
			1
		);
	});

	it('🔴 D-W53-64: `turnedOn` only when the server says `true`', () => {
		expect(readDoctorWeekTurnedOn({ turnedOn: true })).toBe(true);
		expect(readDoctorWeekTurnedOn({ turnedOn: 'true' })).toBe(false);
		expect(readDoctorWeekTurnedOn(null)).toBe(false);
	});
});

describe('the vacations and «τι μένει απέξω» (D-W53-60, D-W53-62)', () => {
	it('🔴 D-W53-60: one group each — its two days and its offices; turned round, of another shape or twice is left out', () => {
		expect(mapDoctorVacations(sampleVacations())).toEqual([
			{
				id: SAMPLE_VACATION,
				firstDay: '2026-12-23',
				lastDay: '2027-01-02',
				officeIds: [SAMPLE_OFFICE_A, SAMPLE_OFFICE_B]
			}
		]);
		const [vacation] = sampleVacations();
		expect(
			mapDoctorVacations([
				vacation,
				vacation,
				{ ...vacation, id: 'x' },
				{ ...vacation, lastDay: '2026-12-01' },
				{ ...vacation, officeIds: ['x', SAMPLE_OFFICE_A, SAMPLE_OFFICE_A] }
			])
		).toHaveLength(1);
		expect(mapDoctorVacations(null)).toBeNull();
	});

	it('🔴 D-W53-62 · U-65.6: an appointment left out — its id, start, office, the name as text, the services; no contact field comes through; one without a start is left out, and one that is told without a name (wave 7.2, the team) still counts', () => {
		const [first, second] = sampleOutside();
		const read = mapDoctorOutsideAppointments([
			second,
			{ ...first, patientPhone: '+306900000000', email: 'x@seed.edoctor.test' },
			{ ...first, id: 'x' },
			{ ...first, startTime: 'soon' }
		]);
		expect(read).toEqual([
			{
				id: first.id,
				startTime: first.startTime,
				officeId: SAMPLE_OFFICE_A,
				patientName: 'Μαρία Κωνσταντίνου',
				serviceTitles: ['Επίσκεψη']
			},
			{
				id: second.id,
				startTime: second.startTime,
				officeId: SAMPLE_OFFICE_A,
				patientName: 'Γιώργος Παπαδάκης',
				serviceTitles: []
			}
		]);
		expect(JSON.stringify(read)).not.toMatch(/6900000000|seed\.edoctor/u);
		expect(mapDoctorOutsideAppointments({})).toBeNull();
		expect(
			mapDoctorOutsideAppointments([{ ...first, patientName: '', serviceTitles: [] }])
		).toEqual([{ ...read?.[0], patientName: '', serviceTitles: [] }]);
	});
});

describe('the refusals (`w53-b4` §8.5)', () => {
	const refusal = (status: number, message: string) =>
		new ApiError(message, status, '/availability');

	it('🔴 D-W53-63 / 70.5: each code of the server, as a whole word at the end of its message; the statuses before them', () => {
		const cases: [number, string, string][] = [
			[409, 'Already exist: AVAILABILITY_DAY_IN_VACATION', 'day-in-vacation'],
			[409, 'Already exist: AVAILABILITY_OVERRIDE_IN_VACATION', 'day-in-vacation'],
			[422, 'Validation Error: AVAILABILITY_HOURS_REQUIRED', 'hours-required'],
			[422, 'Validation Error: OFFICE_PHONE_REQUIRED', 'phone-required'],
			[422, 'Validation Error: AVAILABILITY_DATE_IN_PAST', 'date-in-past'],
			[422, 'Validation Error: AVAILABILITY_VACATION_TOO_LONG', 'too-long'],
			[422, 'Validation Error: AVAILABILITY_VACATION_LAST_BEFORE_FIRST', 'last-before-first'],
			[422, 'Validation Error: AVAILABILITY_SCHEDULE_REQUIRED', 'schedule-required'],
			[409, 'Already exist: AVAILABILITY_OVERRIDE_LIMIT_REACHED', 'limit'],
			[404, 'Resource not found: AVAILABILITY_DAY_NOT_FOUND', 'not-found'],
			[422, 'Validation Error: intervals ranges must not overlap.', 'invalid'],
			[401, 'Unauthorized', 'session'],
			[403, 'Forbidden: availability record is not accessible to this account.', 'forbidden'],
			[429, 'Too many requests', 'rate-limited'],
			[500, 'boom', 'unknown']
		];
		for (const [status, message, reason] of cases) {
			expect(readDoctorAvailabilityFailure(refusal(status, message)), message).toBe(reason);
		}
		// A code inside another word is not the code.
		expect(
			readDoctorAvailabilityFailure(refusal(409, 'Already exist: XAVAILABILITY_DAY_IN_VACATION'))
		).toBe('unknown');
		expect(readDoctorAvailabilityFailure(new Error('x'))).toBe('unknown');
	});
});
