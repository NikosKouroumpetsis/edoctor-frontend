/**
 * Tests only: the API of screen 89 as `w53-b4` writes it (§8.5, §14.4), in memory, for a made-up doctor of the
 * prototype (`sw.js` `HR`): «Λεωφ. Κηφισίας 120» with Monday–Friday 09:00–17:00 every 30 minutes, «Άλλες ώρες» on
 * Saturday 28 November and «Κλειστά» on Monday 7 December, «Πατησίων 45» with Tuesday and Thursday 17:00–21:00, and one
 * vacation of both 23 December – 2 January. Made-up people and ids only.
 */
import {
	SAMPLE_DOCTOR_ID,
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOfficeDetail
} from '$modules/doctor-dashboard/api/offices/offices.sample';

export const SAMPLE_SCHEDULE_A = '0193d000-0000-7000-8000-0000000000b1';
export const SAMPLE_SCHEDULE_B = '0193d000-0000-7000-8000-0000000000b2';
export const SAMPLE_VACATION = '0199b053-0000-7000-8000-000000000089';
export const SAMPLE_APPOINTMENT_1 = '0193d000-0000-7000-8000-0000000000c1';
export const SAMPLE_APPOINTMENT_2 = '0193d000-0000-7000-8000-0000000000c2';
/** The far constant of «χωρίς λήξη» (`w53-b4` §14.1): never read as a day. */
export const SAMPLE_OPEN_END = '9999-12-30T00:00:00.000Z';

const WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
type Range = { startMinute: number; endMinute: number };
type Week = Record<string, Range[]>;
type Change = { date: string; kind: 'CLOSED' | 'HOURS'; intervals: Range[] };

const week = (days: string[], ranges: Range[]): Week =>
	Object.fromEntries(WEEK.map((day) => [day, days.includes(day) ? ranges : []]));

/** One schedule as the server answers it (`AvailabilityPageView`). */
export function sampleSchedule(input: {
	id: string;
	officeId: string;
	week: Week;
	isEnabled?: boolean;
	step?: number;
	from?: string;
	until?: string | null;
	dateChanges?: Change[];
}) {
	const until = input.until ?? null;
	return {
		id: input.id,
		doctorId: SAMPLE_DOCTOR_ID,
		officeId: input.officeId,
		timezone: 'Europe/Athens',
		availabilityFrom: input.from ?? '2026-01-01T00:00:00.000Z',
		availabilityUntil: until ?? SAMPLE_OPEN_END,
		openEnded: until === null,
		isEnabled: input.isEnabled ?? true,
		slotStepMinutes: input.step ?? 30,
		confirmationMode: null,
		cancellationCutoffHours: null,
		minBookingNoticeHours: null,
		scheduleAvailabilityId: `${input.id.slice(0, -2)}ff`,
		switchedOffByDoctorAt: null,
		scheduleAvailability: Object.fromEntries(
			WEEK.map((day) => [day, (input.week[day] ?? []).map((range) => ({ ...range, capacity: 1 }))])
		),
		overrides: [],
		dateChanges: input.dateChanges ?? []
	};
}

/** The prototype's two schedules (`sw.js` `HR.o1`, `HR.o2`). */
export function sampleSchedules() {
	return [
		sampleSchedule({
			id: SAMPLE_SCHEDULE_A,
			officeId: SAMPLE_OFFICE_A,
			week: week(
				['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
				[{ startMinute: 540, endMinute: 1020 }]
			),
			dateChanges: [
				{ date: '2026-11-28', kind: 'HOURS', intervals: [{ startMinute: 600, endMinute: 780 }] },
				{ date: '2026-12-07', kind: 'CLOSED', intervals: [] }
			]
		}),
		sampleSchedule({
			id: SAMPLE_SCHEDULE_B,
			officeId: SAMPLE_OFFICE_B,
			week: week(['tuesday', 'thursday'], [{ startMinute: 1020, endMinute: 1260 }]),
			step: 20
		})
	];
}

/** The prototype's vacation (`sw.js` `HR_VAC`): both offices, 23 December – 2 January. */
export function sampleVacations() {
	return [
		{
			id: SAMPLE_VACATION,
			firstDay: '2026-12-23',
			lastDay: '2027-01-02',
			officeIds: [SAMPLE_OFFICE_A, SAMPLE_OFFICE_B]
		}
	];
}

/** The prototype's two appointments left out by a Wednesday 09:00–13:00 and 17:00–20:00 (`sw.js` `HR_APPTS`). */
export function sampleOutside() {
	return [
		{
			id: SAMPLE_APPOINTMENT_1,
			startTime: '2026-11-25T12:30:00.000Z',
			endTime: '2026-11-25T13:00:00.000Z',
			officeId: SAMPLE_OFFICE_A,
			patientName: 'Μαρία Κωνσταντίνου',
			serviceTitles: ['Επίσκεψη']
		},
		{
			id: SAMPLE_APPOINTMENT_2,
			startTime: '2026-12-02T13:00:00.000Z',
			endTime: '2026-12-02T13:30:00.000Z',
			officeId: SAMPLE_OFFICE_A,
			patientName: 'Γιώργος Παπαδάκης',
			serviceTitles: []
		}
	];
}

type Answer = { status: number; data?: unknown; body?: unknown };
type Call = { method: string; path: string; body: unknown };

/**
 * Tests only: the server of screen 89 — the offices (`offices`: items of `GET /doctor/profile/offices`, each one's page
 * with its `phone`), the schedules, the vacations, «τι μένει απέξω» (`outside`, the same list for the three reads), and
 * the writes as the server keeps them: a week (`turnedOn` when the first hours of an off schedule come), a day, a
 * vacation, a change of the schedule, a new schedule. `refuse` plants the answer of the next call of a kind. Every call
 * is kept (`calls`). `fetch` is handed to `vi.stubGlobal`.
 */
export function sampleHoursServer(start: {
	offices: () => unknown[];
	schedules?: ReturnType<typeof sampleSchedule>[];
	vacations?: ReturnType<typeof sampleVacations>;
	outside?: ReturnType<typeof sampleOutside>;
	phones?: Record<string, string | null>;
}) {
	let schedules = [...(start.schedules ?? sampleSchedules())];
	let vacations = [...(start.vacations ?? sampleVacations())];
	let outside = [...(start.outside ?? [])];
	const calls: Call[] = [];
	const planted: { method: string; ending: string; answer: Answer }[] = [];

	const reply = ({ status, data, body }: Answer) =>
		new Response(
			JSON.stringify(
				body ?? { status: status < 400 ? 'success' : 'error', message: '', data: data ?? null }
			),
			{ status }
		);
	const refusal = (status: number, errorMessage: string): Answer => ({
		status,
		body: { errorCode: `EC${status}`, errorMessage }
	});
	const toWeek = (body: unknown): Week =>
		Object.fromEntries(
			WEEK.map((day) => [
				day,
				((body as Record<string, Range[]>)?.[day] ?? []).map((r) => ({ ...r }))
			])
		);

	function route(method: string, path: string, body: unknown): Answer {
		const office = /^\/doctor\/profile\/offices\/([^/]+)$/u.exec(path);
		if (method === 'GET' && office) {
			const id = office[1];
			const phone = start.phones && id in start.phones ? start.phones[id] : undefined;
			return { status: 200, data: sampleOfficeDetail({ id, phone }) };
		}
		if (method === 'GET' && path === '/doctor/profile/offices') {
			return { status: 200, data: start.offices() };
		}
		if (method === 'GET' && path === '/availability/availabilities') {
			return { status: 200, data: schedules };
		}
		if (method === 'GET' && path === '/availability/vacations') {
			return { status: 200, data: vacations };
		}
		if (method === 'POST' && path.endsWith('/outside-appointments')) {
			return { status: 200, data: outside };
		}
		if (method === 'POST' && path === '/availability/availabilities') {
			const sent = body as { officeId: string; availabilityFrom: string };
			const made = sampleSchedule({
				id: '0193d000-0000-7000-8000-0000000000b9',
				officeId: sent.officeId,
				week: week([], []),
				isEnabled: false,
				from: sent.availabilityFrom
			});
			schedules = [...schedules, made];
			return { status: 201, data: made };
		}
		const one = /^\/availability\/availabilities\/([^/]+)(\/.*)?$/u.exec(path);
		if (one) {
			const index = schedules.findIndex((entry) => entry.id === one[1]);
			if (index < 0)
				return refusal(403, 'Forbidden: availability record is not accessible to this account.');
			const current = schedules[index];
			const rest = one[2] ?? '';
			let next = current;
			let turnedOn = false;
			if (method === 'PUT' && rest === '/schedule') {
				const had = WEEK.some((day) => current.scheduleAvailability[day].length > 0);
				const sent = toWeek(body);
				const has = WEEK.some((day) => sent[day].length > 0);
				turnedOn = !current.isEnabled && !had && has;
				next = {
					...current,
					isEnabled: current.isEnabled || turnedOn,
					scheduleAvailability: sampleSchedule({
						id: current.id,
						officeId: current.officeId,
						week: sent
					}).scheduleAvailability
				};
			} else if (rest.startsWith('/days/')) {
				const date = rest.slice('/days/'.length);
				const others = current.dateChanges.filter((change) => change.date !== date);
				if (method === 'PUT') {
					const sent = body as { kind: 'CLOSED' | 'HOURS'; intervals?: Range[] };
					others.push({ date, kind: sent.kind, intervals: sent.intervals ?? [] });
				}
				next = { ...current, dateChanges: others.sort((a, b) => a.date.localeCompare(b.date)) };
			} else if (method === 'PATCH' && rest === '') {
				const sent = body as Record<string, unknown>;
				next = {
					...current,
					...(sent.isEnabled !== undefined ? { isEnabled: sent.isEnabled as boolean } : {}),
					...(sent.slotStepMinutes !== undefined
						? { slotStepMinutes: sent.slotStepMinutes as number }
						: {}),
					...(sent.availabilityFrom !== undefined
						? { availabilityFrom: sent.availabilityFrom as string }
						: {}),
					...(sent.availabilityUntil !== undefined
						? {
								availabilityUntil: (sent.availabilityUntil as string | null) ?? SAMPLE_OPEN_END,
								openEnded: sent.availabilityUntil === null
							}
						: {})
				};
			}
			schedules = schedules.map((entry, i) => (i === index ? next : entry));
			return { status: 200, data: rest === '/schedule' ? { ...next, turnedOn } : next };
		}
		if (method === 'POST' && path === '/availability/vacations') {
			const sent = body as { firstDay: string; lastDay: string; officeIds?: string[] };
			const made = {
				id: '0199b053-0000-7000-8000-0000000000aa',
				firstDay: sent.firstDay,
				lastDay: sent.lastDay,
				officeIds: sent.officeIds ?? schedules.map((entry) => entry.officeId)
			};
			vacations = [...vacations, made];
			return { status: 201, data: made };
		}
		const vacation = /^\/availability\/vacations\/([^/]+)$/u.exec(path);
		if (method === 'DELETE' && vacation) {
			const found = vacations.find((entry) => entry.id === vacation[1]);
			if (!found) return refusal(403, 'Forbidden: vacation is not accessible to this account.');
			vacations = vacations.filter((entry) => entry.id !== found.id);
			return { status: 200, data: found };
		}
		return refusal(404, 'Resource not found');
	}

	async function fetchStub(input: string | URL | Request, init?: RequestInit): Promise<Response> {
		const url = new URL(input instanceof Request ? input.url : String(input));
		const method = init?.method ?? 'GET';
		const path = url.pathname.replace(/^.*\/api\/v\d+/u, '');
		const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
		calls.push({ method, path, body });
		const index = planted.findIndex(
			(entry) => entry.method === method && path.endsWith(entry.ending)
		);
		if (index >= 0) return reply(planted.splice(index, 1)[0].answer);
		return reply(route(method, path, body));
	}

	return {
		fetch: fetchStub,
		calls,
		schedules: () => schedules,
		vacations: () => vacations,
		/** What «τι μένει απέξω» finds from now on. */
		leaveOut(next: ReturnType<typeof sampleOutside>) {
			outside = [...next];
		},
		/** The next call of `method` whose path ends with `ending` is answered with this refusal. */
		refuse(method: string, ending: string, status: number, errorMessage = 'Refused') {
			planted.push({ method, ending, answer: refusal(status, errorMessage) });
		},
		callsOf: (method: string, ending = '') =>
			calls.filter((call) => call.method === method && call.path.endsWith(ending))
	};
}

export type SampleHoursServer = ReturnType<typeof sampleHoursServer>;
