/**
 * Tests only: the API of screen 91 as `w53-b6` §8.3 writes it, in memory, for a made-up doctor of the prototype (`sw.js`
 * `BK`): «Με έγκριση» · 8 hours · 2 hours · 60 days, online on, and «Πατησίων 45: άμεσα» — two offices with a schedule
 * (`sampleSchedules` of screen 89). The base profile, the schedules (their three rules each), the readiness and the offices;
 * the writes as the server keeps them, with its bounds (1–48, 0–72, 7–180; `null` only per office). Made-up ids only.
 */
import {
	SAMPLE_SCHEDULE_B,
	sampleSchedules
} from '$modules/doctor-dashboard/api/availability/availability.sample';
import {
	SAMPLE_DOCTOR_ID,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';

type Rules = {
	appointmentsEnabled: boolean;
	appointmentConfirmationMode: 'AUTO' | 'MANUAL';
	cancellationCutoffHours: number;
	minBookingNoticeHours: number;
	maxBookingHorizonDays: number;
};
type Schedule = Omit<
	ReturnType<typeof sampleSchedules>[number],
	'confirmationMode' | 'cancellationCutoffHours' | 'minBookingNoticeHours'
> & {
	confirmationMode: 'AUTO' | 'MANUAL' | null;
	cancellationCutoffHours: number | null;
	minBookingNoticeHours: number | null;
};

/** The prototype's doctor (`sw.js` `BK`): on, «Με έγκριση», 8 hours, 2 hours, 60 days. */
export function sampleBookingRules(): Rules {
	return {
		appointmentsEnabled: true,
		appointmentConfirmationMode: 'MANUAL',
		cancellationCutoffHours: 8,
		minBookingNoticeHours: 2,
		maxBookingHorizonDays: 60
	};
}

export type SampleBookingSchedule = Schedule;

/** The prototype's two schedules with «Πατησίων 45: άμεσα» (`sw.js` `BK.per.o2`). */
export function sampleBookingSchedules(): Schedule[] {
	return sampleSchedules().map(
		(schedule): Schedule =>
			schedule.id === SAMPLE_SCHEDULE_B ? { ...schedule, confirmationMode: 'AUTO' } : schedule
	);
}

/** The readiness as the server answers it: the mobile verified or not, and the blockers it names. */
export function sampleBookingReadiness(
	input: { phoneVerified?: boolean; blockers?: string[] } = {}
) {
	return {
		facts: {
			identity: { doctorId: SAMPLE_DOCTOR_ID, tenantUserId: SAMPLE_DOCTOR_ID },
			loginPhone: { verified: input.phoneVerified ?? true },
			appointments: {
				wantsAppointments: true,
				appointmentsEnabled: true,
				enabledAvailabilityExists: true
			}
		},
		capabilities: { schedulingReady: true },
		blockers: (input.blockers ?? []).map((code) => ({
			code,
			capability: 'schedulingReady',
			severity: 'BLOCKING'
		})),
		suggestions: []
	};
}

type Answer = { status: number; data?: unknown; body?: unknown };
type Call = { method: string; path: string; body: unknown };

const within = (value: unknown, min: number, max: number) =>
	typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

/**
 * Tests only: the server of screen 91 — `GET` / `PATCH /doctor/profile/base` (its five booking fields, the switch refused
 * with 403 `DOCTOR_PHONE_UNVERIFIED` without a verified mobile), `GET` / `PATCH /availability/availabilities[/:id]` (the
 * three rules, `null` «Όπως παραπάνω»; another's id 403), `GET /doctor/activation/readiness` and the offices. Values out
 * of the server's bounds answer 422. `refuse` plants the answer of the next call of a kind; every call is kept.
 */
export function sampleBookingServer(
	start: {
		rules?: Rules;
		schedules?: Schedule[];
		offices?: () => unknown[];
		phoneVerified?: boolean;
		blockers?: string[];
	} = {}
) {
	let rules = { ...(start.rules ?? sampleBookingRules()) };
	let schedules = [...(start.schedules ?? sampleBookingSchedules())];
	const offices = start.offices ?? sampleOffices;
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
	const base = () => ({
		doctorId: SAMPLE_DOCTOR_ID,
		website: null,
		facebook: null,
		instagram: null,
		linkedin: null,
		licenseNumber: '12345',
		notificationEmailMasked: 'd***r@example.test',
		...rules
	});

	function route(method: string, path: string, body: unknown): Answer {
		if (method === 'GET' && path === '/doctor/profile/base') return { status: 200, data: base() };
		if (method === 'PATCH' && path === '/doctor/profile/base') {
			const sent = (body ?? {}) as Record<string, unknown>;
			if (sent.appointmentsEnabled === true && start.phoneVerified === false) {
				return refusal(403, 'Forbidden: DOCTOR_PHONE_UNVERIFIED');
			}
			const known = [
				'appointmentsEnabled',
				'appointmentConfirmationMode',
				'cancellationCutoffHours',
				'minBookingNoticeHours',
				'maxBookingHorizonDays'
			];
			if (Object.keys(sent).some((key) => !known.includes(key)))
				return refusal(422, 'Validation failed fields: unknown');
			if ('cancellationCutoffHours' in sent && !within(sent.cancellationCutoffHours, 1, 48))
				return refusal(422, 'Validation Error: cancellationCutoffHours');
			if ('minBookingNoticeHours' in sent && !within(sent.minBookingNoticeHours, 0, 72))
				return refusal(422, 'Validation Error: minBookingNoticeHours');
			if ('maxBookingHorizonDays' in sent && !within(sent.maxBookingHorizonDays, 7, 180))
				return refusal(422, 'Validation Error: maxBookingHorizonDays');
			rules = { ...rules, ...(sent as Partial<Rules>) };
			return { status: 200, data: base() };
		}
		if (method === 'GET' && path === '/availability/availabilities') {
			return { status: 200, data: schedules };
		}
		const one = /^\/availability\/availabilities\/([^/]+)$/u.exec(path);
		if (method === 'PATCH' && one) {
			const index = schedules.findIndex((entry) => entry.id === one[1]);
			if (index < 0)
				return refusal(403, 'Forbidden: availability record is not accessible to this account.');
			const sent = (body ?? {}) as Record<string, unknown>;
			if ('maxBookingHorizonDays' in sent) return refusal(422, 'Validation failed fields: horizon');
			const nullable = (value: unknown, min: number, max: number) =>
				value === null || within(value, min, max);
			if ('cancellationCutoffHours' in sent && !nullable(sent.cancellationCutoffHours, 1, 48))
				return refusal(422, 'Validation Error: cancellationCutoffHours');
			if ('minBookingNoticeHours' in sent && !nullable(sent.minBookingNoticeHours, 0, 72))
				return refusal(422, 'Validation Error: minBookingNoticeHours');
			schedules = schedules.map((entry, i) =>
				i === index ? ({ ...entry, ...sent } as Schedule) : entry
			);
			return { status: 200, data: schedules[index] };
		}
		if (method === 'GET' && path === '/doctor/activation/readiness') {
			return {
				status: 200,
				data: sampleBookingReadiness({
					phoneVerified: start.phoneVerified,
					blockers: start.blockers
				})
			};
		}
		if (method === 'GET' && path === '/doctor/profile/offices') {
			return { status: 200, data: offices() };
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
		rules: () => rules,
		schedules: () => schedules,
		/** The next call of `method` whose path ends with `ending` is answered with this refusal. */
		refuse(method: string, ending: string, status: number, errorMessage = 'Refused') {
			planted.push({ method, ending, answer: refusal(status, errorMessage) });
		},
		callsOf: (method: string, ending = '') =>
			calls.filter((call) => call.method === method && call.path.endsWith(ending))
	};
}

export type SampleBookingServer = ReturnType<typeof sampleBookingServer>;
