import { addCalendarDays } from '$shared/lib/calendar-day';
import { mapDoctorBusyWindows, mapDoctorCalendarDays } from './map';
import type {
	DoctorBusyWindowsView,
	DoctorCalendarDayFacts,
	DoctorCalendarDaysView
} from './types';

/*
 * Tests only · screen 90's month as the prototype draws it (`64-switch/sw.js` `CL_A`, `CL_BUSY`): Saturday 14 November
 * 2026, now 12:40 in Athens (D-W53-08). Two made-up offices — «Κηφισίας 120» open Monday to Friday 09:00–17:00 (and on
 * the 14th 09:00–18:30, the 28th 10:00–14:00), «Πατησίων 45» Tuesday and Thursday 17:00–21:00 — made-up surnames.
 */

/** The prototype's «now»: Saturday 14 November 2026, 12:40 Athens (10:40 UTC). */
export const CALENDAR_NOW = Date.parse('2026-11-14T10:40:00.000Z');
export const CALENDAR_OFFICE = '0193d000-0000-7000-8000-0000000000f1';
export const CALENDAR_OFFICE_TWO = '0193d000-0000-7000-8000-0000000000f2';

type DayView = DoctorCalendarDaysView[number];
type Visit = DayView['firstAppointments'][number];

const visit = (startTime: string, lastName: string | null, state: Visit['state']): Visit => ({
	startTime,
	lastName,
	state
});

/** What the server sums on the prototype's busy days; any other day none. */
const VISITS: Record<string, { counts: DayView['appointments']; first: Visit[] }> = {
	'2026-11-14': {
		counts: { confirmed: 3, request: 1, completed: 1, canceled: 1 },
		first: [
			visit('2026-11-14T07:00:00.000Z', 'Ρήγα', 'completed'),
			visit('2026-11-14T08:30:00.000Z', 'Ζαφειρίου', 'confirmed'),
			visit('2026-11-14T11:00:00.000Z', 'Πέτρου', 'confirmed')
		]
	},
	'2026-11-16': {
		counts: { confirmed: 2, request: 1, completed: 0, canceled: 0 },
		first: [
			visit('2026-11-16T08:00:00.000Z', 'Αντωνίου', 'request'),
			visit('2026-11-16T09:00:00.000Z', 'Καρρά', 'confirmed'),
			visit('2026-11-16T10:30:00.000Z', null, 'confirmed')
		]
	},
	'2026-11-20': {
		counts: { confirmed: 1, request: 1, completed: 0, canceled: 0 },
		first: [
			visit('2026-11-20T07:30:00.000Z', 'Κυριακίδης', 'confirmed'),
			visit('2026-11-20T13:00:00.000Z', 'Σωτηρίου', 'request')
		]
	}
};

const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

/** One office on one day as the prototype's week and changes make it. */
function officesOf(day: string): DayView['offices'] {
	const first = (): DayView['offices'][number] => {
		if (day === '2026-11-14') {
			return {
				officeId: CALENDAR_OFFICE,
				state: 'OPEN',
				intervals: [{ startMinute: 540, endMinute: 1110 }]
			};
		}
		if (day === '2026-11-28') {
			return {
				officeId: CALENDAR_OFFICE,
				state: 'OPEN',
				intervals: [{ startMinute: 600, endMinute: 840 }]
			};
		}
		if (day >= '2026-12-23') return { officeId: CALENDAR_OFFICE, state: 'VACATION', intervals: [] };
		return weekday(day) < 5
			? {
					officeId: CALENDAR_OFFICE,
					state: 'OPEN',
					intervals: [{ startMinute: 540, endMinute: 1020 }]
				}
			: { officeId: CALENDAR_OFFICE, state: 'CLOSED', intervals: [] };
	};
	const second: DayView['offices'][number] =
		weekday(day) === 1 || weekday(day) === 3
			? {
					officeId: CALENDAR_OFFICE_TWO,
					state: 'OPEN',
					intervals: [{ startMinute: 1020, endMinute: 1260 }]
				}
			: { officeId: CALENDAR_OFFICE_TWO, state: 'CLOSED', intervals: [] };
	return [first(), second];
}

/** The server's answer for the days `firstDay` … `lastDay`, both inside (`officeId`: that office alone). */
export function calendarDaysView(
	firstDay: string,
	lastDay: string,
	officeId: string | null = null
): DoctorCalendarDaysView {
	const days: DayView[] = [];
	for (let day = firstDay; day <= lastDay; day = addCalendarDays(day, 1) ?? '9999-12-31') {
		const sums = VISITS[day];
		days.push({
			date: day,
			appointments: sums?.counts ?? { confirmed: 0, request: 0, completed: 0, canceled: 0 },
			firstAppointments: sums?.first ?? [],
			offices: officesOf(day).filter((office) => !officeId || office.officeId === officeId)
		});
	}
	return days;
}

/** The same days as the page reads them. */
export function calendarDaysFacts(firstDay: string, lastDay: string): DoctorCalendarDayFacts[] {
	return mapDoctorCalendarDays(calendarDaysView(firstDay, lastDay));
}

/** The prototype's busy times of the connected Google Calendar: the 16th 15:00–16:00, the 14th 19:00–20:30. */
export const CALENDAR_BUSY_VIEW: DoctorBusyWindowsView = [
	{
		startTime: '2026-11-14T17:00:00.000Z',
		endTime: '2026-11-14T18:30:00.000Z',
		isAllDay: false,
		provider: 'GOOGLE'
	},
	{
		startTime: '2026-11-16T13:00:00.000Z',
		endTime: '2026-11-16T14:00:00.000Z',
		isAllDay: false,
		provider: 'GOOGLE'
	}
];

export const CALENDAR_BUSY = mapDoctorBusyWindows(CALENDAR_BUSY_VIEW);
