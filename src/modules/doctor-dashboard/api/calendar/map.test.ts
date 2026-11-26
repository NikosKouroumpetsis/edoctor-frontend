import { afterEach, describe, expect, it, vi } from 'vitest';
import { CALENDAR_BUSY_VIEW, CALENDAR_OFFICE, calendarDaysView } from './calendar.sample';
import { listDoctorBusyWindows, listDoctorCalendarDays } from './endpoints';
import { mapDoctorBusyWindows, mapDoctorCalendarDay, mapDoctorCalendarDays } from './map';

const httpSessionGet = vi.hoisted(() => vi.fn());
vi.mock('$shared/lib/http', () => ({ httpSessionGet }));

afterEach(() => httpSessionGet.mockReset());

const day = (patch: Record<string, unknown> = {}) => ({
	date: '2026-11-16',
	appointments: { confirmed: 2, request: 1, completed: 0, canceled: 1 },
	firstAppointments: [
		{ startTime: '2026-11-16T08:00:00.000Z', lastName: 'Αντωνίου', state: 'request' }
	],
	offices: [
		{ officeId: CALENDAR_OFFICE, state: 'OPEN', intervals: [{ startMinute: 540, endMinute: 1020 }] }
	],
	...patch
});

describe('screen 90 · the calendar’s reads (D-W53-75 / 76 / 83)', () => {
	it('D-W53-76: a day as FACTS — its counts, the first three (the hour, the surname, the state), every office with its hours', () => {
		expect(mapDoctorCalendarDay(day())).toEqual({
			date: '2026-11-16',
			counts: { confirmed: 2, request: 1, completed: 0, canceled: 1 },
			first: [{ startTime: '2026-11-16T08:00:00.000Z', lastName: 'Αντωνίου', state: 'request' }],
			offices: [{ officeId: CALENDAR_OFFICE, state: 'OPEN', ranges: [{ start: 540, end: 1020 }] }]
		});
		expect(mapDoctorCalendarDays(calendarDaysView('2026-10-26', '2026-12-06'))).toHaveLength(42);
	});

	it('U-65.6 (negative): a broken answer keeps nothing it cannot read — a day the calendar lacks, a count that is no whole number, a fourth visit, a state of another word, an office that is no server id or named twice, hours of a closed office', () => {
		expect(mapDoctorCalendarDay(day({ date: '2026-02-31' }))).toBeNull();
		expect(mapDoctorCalendarDay(day({ date: '16-11-2026' }))).toBeNull();
		expect(mapDoctorCalendarDay(null)).toBeNull();
		const read = mapDoctorCalendarDay(
			day({
				appointments: { confirmed: -1, request: 1.5, completed: '3', canceled: 1e9 },
				firstAppointments: [
					{ startTime: 'today', lastName: 'Α', state: 'confirmed' },
					{ startTime: '2026-11-16T08:00:00.000Z', lastName: 'Α', state: 'canceled' },
					{ startTime: '2026-11-16T08:00:00.000Z', lastName: 42, state: 'confirmed' },
					{ startTime: '2026-11-16T09:00:00.000Z', lastName: 'x'.repeat(500), state: 'completed' },
					{ startTime: '2026-11-16T10:00:00.000Z', lastName: 'Δ', state: 'request' }
				],
				offices: [
					{ officeId: 'x', state: 'OPEN', intervals: [] },
					{ officeId: CALENDAR_OFFICE, state: 'Open', intervals: [] },
					{
						officeId: CALENDAR_OFFICE.toUpperCase(),
						state: 'CLOSED',
						intervals: [{ startMinute: 540, endMinute: 600 }]
					},
					{ officeId: CALENDAR_OFFICE, state: 'OPEN', intervals: [] }
				]
			})
		);
		expect(read?.counts).toEqual({ confirmed: 0, request: 0, completed: 0, canceled: 0 });
		expect(read?.first).toEqual([
			{ startTime: '2026-11-16T08:00:00.000Z', lastName: null, state: 'confirmed' }
		]);
		expect(read?.offices).toEqual([{ officeId: CALENDAR_OFFICE, state: 'CLOSED', ranges: [] }]);
		const hours = mapDoctorCalendarDay(
			day({
				offices: [
					{
						officeId: CALENDAR_OFFICE,
						state: 'OPEN',
						intervals: [
							{ startMinute: 600, endMinute: 540 },
							{ startMinute: -5, endMinute: 60 },
							{ startMinute: 60, endMinute: 2000 },
							{ startMinute: 60, endMinute: 120, title: '<b>x</b>' }
						]
					}
				]
			})
		);
		expect(hours?.offices[0].ranges).toEqual([{ start: 60, end: 120 }]);
		expect(mapDoctorCalendarDays(null)).toEqual([]);
		expect(
			mapDoctorCalendarDays([day(), day(), day({ date: '2026-11-17' })] as never)
		).toHaveLength(2);
	});

	it('U-65.6: a day keeps nothing of a person but the surname — no phone, email, first name or id that an answer brings', () => {
		const read = mapDoctorCalendarDay(
			day({
				firstAppointments: [
					{
						startTime: '2026-11-16T08:00:00.000Z',
						lastName: 'Αντωνίου',
						state: 'request',
						firstName: 'Γιώργος',
						phone: '306900000001',
						email: 'x@seed.edoctor.test',
						patientId: CALENDAR_OFFICE
					}
				]
			})
		);
		expect(Object.keys(read?.first[0] ?? {}).sort()).toEqual(['lastName', 'startTime', 'state']);
		expect(JSON.stringify(read)).not.toMatch(/Γιώργος|306900000001|seed\.edoctor/u);
	});

	it('D-W53-75 · U-65.6: the busy times — two instants, the end after the start, the whole day, the provider; nothing else is kept', () => {
		expect(mapDoctorBusyWindows(CALENDAR_BUSY_VIEW)).toEqual([
			{
				startTime: '2026-11-14T17:00:00.000Z',
				endTime: '2026-11-14T18:30:00.000Z',
				allDay: false,
				provider: 'GOOGLE'
			},
			{
				startTime: '2026-11-16T13:00:00.000Z',
				endTime: '2026-11-16T14:00:00.000Z',
				allDay: false,
				provider: 'GOOGLE'
			}
		]);
		const broken = [
			{ startTime: 'x', endTime: '2026-11-16T14:00:00.000Z', isAllDay: false, provider: 'GOOGLE' },
			{
				startTime: '2026-11-16T14:00:00.000Z',
				endTime: '2026-11-16T13:00:00.000Z',
				isAllDay: false,
				provider: 'GOOGLE'
			},
			{
				startTime: '2026-11-16T13:00:00.000Z',
				endTime: '2026-11-16T14:00:00.000Z',
				isAllDay: false,
				provider: 'ICLOUD'
			},
			{
				startTime: '2026-11-16T13:00:00.000Z',
				endTime: '2026-11-17T13:00:00.000Z',
				isAllDay: 'yes',
				provider: 'MICROSOFT',
				title: 'Οδοντίατρος',
				eventId: 'abc',
				accountEmail: 'x@seed.edoctor.test'
			}
		];
		expect(mapDoctorBusyWindows(broken as never)).toEqual([
			{
				startTime: '2026-11-16T13:00:00.000Z',
				endTime: '2026-11-17T13:00:00.000Z',
				allDay: false,
				provider: 'MICROSOFT'
			}
		]);
		expect(mapDoctorBusyWindows(null)).toEqual([]);
	});

	it('D-W53-83: the two reads ask the server’s routes with the range — `firstDay` / `lastDay` (and the office when one is chosen), `from` / `to`', async () => {
		httpSessionGet.mockResolvedValueOnce(calendarDaysView('2026-11-16', '2026-11-22'));
		const days = await listDoctorCalendarDays({
			firstDay: '2026-11-16',
			lastDay: '2026-11-22',
			officeId: null
		});
		expect(days).toHaveLength(7);
		expect(httpSessionGet).toHaveBeenLastCalledWith('/availability/calendar-days', {
			params: { firstDay: '2026-11-16', lastDay: '2026-11-22' },
			signal: undefined
		});
		httpSessionGet.mockResolvedValueOnce([]);
		await listDoctorCalendarDays({
			firstDay: '2026-11-16',
			lastDay: '2026-11-16',
			officeId: CALENDAR_OFFICE
		});
		expect(httpSessionGet).toHaveBeenLastCalledWith('/availability/calendar-days', {
			params: { firstDay: '2026-11-16', lastDay: '2026-11-16', officeId: CALENDAR_OFFICE },
			signal: undefined
		});
		httpSessionGet.mockResolvedValueOnce(CALENDAR_BUSY_VIEW);
		const busy = await listDoctorBusyWindows({
			from: '2026-11-15T22:00:00.000Z',
			to: '2026-11-22T22:00:00.000Z'
		});
		expect(busy).toHaveLength(2);
		expect(httpSessionGet).toHaveBeenLastCalledWith('/calendar-sync/busy-windows', {
			params: { from: '2026-11-15T22:00:00.000Z', to: '2026-11-22T22:00:00.000Z' },
			signal: undefined
		});
	});
});
