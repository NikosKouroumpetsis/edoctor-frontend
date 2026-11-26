/**
 * Tests only: the API of screen 93 as `w53-b8` §7 writes it, in memory, for a made-up doctor shaped as the seed's
 * `flagship-doctor-8` (§10.1): an active package 200 / 195 that ends on 31 December 2026 (Athens), an expired one
 * 200 / 194, thirteen lines from September to November (sent, failed, skipped, one SMS of 2 units, one to the doctor
 * himself), and the switches of the prototype with the reminder `[24]`. Made-up ids and masks; the page's clock is the
 * prototypes' Saturday 14/11/2026 12:40 Athens (D-W53-08).
 */

type SampleLine = {
	id: string;
	packageId: string | null;
	subjectType: string;
	subjectId: string;
	templateKey: string;
	recipientMasked: string;
	segments: number;
	unitsCharged: number;
	status: string;
	sentAt: string;
};
type SamplePackage = {
	id: string;
	units: number;
	remainingUnits: number;
	grantedAt: string;
	expiresAt: string | null;
	revokedAt: string | null;
};
type SampleSettings = {
	doctorId: string;
	smsPatientConfirmed: boolean;
	smsPatientRescheduled: boolean;
	smsPatientRejectedOrExpired: boolean;
	smsPatientCanceledByDoctor: boolean;
	smsPatientReminderOffsetsHours: number[];
	smsDoctorNewRequest: boolean;
	smsDoctorLateCancel: boolean;
	reminderOffsetOptionsHours: number[];
	updatedAt: string | null;
};

const DOCTOR = '0193d000-0000-7000-8000-000000000093';
export const SAMPLE_SMS_PACKAGES = {
	active: '0193d000-0000-7000-8000-0000000000a2',
	lapsed: '0193d000-0000-7000-8000-0000000000a1'
} as const;

/** The prototype's switches (`sw.js:836-838` `NT_SMS`): all on but «Απόρριψη ή λήξη αιτήματος», the reminder 24 hours. */
export function sampleSmsSettings(overrides: Partial<SampleSettings> = {}): SampleSettings {
	return {
		doctorId: DOCTOR,
		smsPatientConfirmed: true,
		smsPatientRescheduled: true,
		smsPatientRejectedOrExpired: false,
		smsPatientCanceledByDoctor: true,
		smsPatientReminderOffsetsHours: [24],
		smsDoctorNewRequest: false,
		smsDoctorLateCancel: false,
		reminderOffsetOptionsHours: [3, 24],
		updatedAt: '2026-11-01T10:00:00.000Z',
		...overrides
	};
}

/** The two packages of the seed's doctor 8, newest grant first. */
export function sampleSmsPackages(): SamplePackage[] {
	return [
		{
			id: SAMPLE_SMS_PACKAGES.active,
			units: 200,
			remainingUnits: 195,
			grantedAt: '2026-10-14T09:00:00.000Z',
			expiresAt: '2026-12-31T21:59:00.000Z',
			revokedAt: null
		},
		{
			id: SAMPLE_SMS_PACKAGES.lapsed,
			units: 200,
			remainingUnits: 194,
			grantedAt: '2026-08-05T09:00:00.000Z',
			expiresAt: '2026-10-09T09:00:00.000Z',
			revokedAt: null
		}
	];
}

const line = (
	n: number,
	sentAt: string,
	templateKey: string,
	status: string,
	unitsCharged: number,
	recipientMasked: string,
	packageId: string | null
): SampleLine => ({
	id: `0193d000-0000-7000-8000-0000000001${String(n).padStart(2, '0')}`,
	packageId,
	subjectType: 'APPOINTMENT',
	subjectId: `0193d000-0000-7000-8000-0000000002${String(n).padStart(2, '0')}`,
	templateKey,
	recipientMasked,
	segments: Math.max(unitsCharged, 1),
	unitsCharged,
	status,
	sentAt
});

/** The seed's thirteen lines (`w53-b8` §10.1), newest first, on fixed days before the prototypes' Saturday. */
export function sampleSmsLedger(): SampleLine[] {
	const { active, lapsed } = SAMPLE_SMS_PACKAGES;
	return [
		line(
			13,
			'2026-11-14T08:40:00.000Z',
			'APPOINTMENT_CONFIRMED_PATIENT',
			'SKIPPED',
			0,
			'***31',
			null
		),
		line(
			12,
			'2026-11-14T04:40:00.000Z',
			'APPOINTMENT_REMINDER_PATIENT',
			'SENT',
			1,
			'***80',
			active
		),
		line(
			11,
			'2026-11-13T16:20:00.000Z',
			'APPOINTMENT_CONFIRMED_PATIENT',
			'SENT',
			1,
			'***21',
			active
		),
		line(
			10,
			'2026-11-11T08:00:00.000Z',
			'APPOINTMENT_REMINDER_PATIENT',
			'SENT',
			1,
			'***75',
			active
		),
		line(9, '2026-11-04T09:30:00.000Z', 'APPOINTMENT_REJECTED_PATIENT', 'SENT', 1, '***88', active),
		line(
			8,
			'2026-10-28T15:05:00.000Z',
			'APPOINTMENT_RESCHEDULED_PATIENT',
			'FAILED',
			0,
			'***64',
			active
		),
		line(
			7,
			'2026-10-21T13:45:00.000Z',
			'APPOINTMENT_CONFIRMED_PATIENT',
			'SENT',
			1,
			'***50',
			active
		),
		line(
			6,
			'2026-10-05T10:20:00.000Z',
			'APPOINTMENT_CANCELED_BY_DOCTOR_PATIENT',
			'SENT',
			1,
			'***13',
			lapsed
		),
		line(
			5,
			'2026-09-29T06:00:00.000Z',
			'APPOINTMENT_REMINDER_PATIENT',
			'SKIPPED',
			0,
			'***02',
			null
		),
		line(4, '2026-09-23T08:10:00.000Z', 'APPOINTMENT_REQUESTED_DOCTOR', 'SENT', 1, '***47', lapsed),
		line(
			3,
			'2026-09-16T12:30:00.000Z',
			'APPOINTMENT_RESCHEDULED_PATIENT',
			'SENT',
			2,
			'***31',
			lapsed
		),
		line(2, '2026-09-08T07:00:00.000Z', 'APPOINTMENT_REMINDER_PATIENT', 'SENT', 1, '***80', lapsed),
		line(1, '2026-09-02T09:15:00.000Z', 'APPOINTMENT_CONFIRMED_PATIENT', 'SENT', 1, '***21', lapsed)
	];
}

type Answer = { status: number; body: unknown };
type Call = { method: string; path: string; query: Record<string, string>; body: unknown };

/**
 * Tests only: the server of screen 93 — `GET` / `PUT /notification/settings/me` (a patch; a reminder hour it does not offer
 * is 422 and nothing is kept), `GET /notification/sms-packages/me` and `…/ledger?limit&cursor` (newest first, an opaque
 * cursor). `refuse` plants the refusal of the next call of a kind; `answer` any body; every call is kept.
 */
export function sampleSmsServer(
	start: {
		settings?: SampleSettings;
		packages?: SamplePackage[];
		ledger?: SampleLine[];
		remainingUnits?: number;
	} = {}
) {
	let settings = start.settings ?? sampleSmsSettings();
	const packages = start.packages ?? sampleSmsPackages();
	const ledger = start.ledger ?? sampleSmsLedger();
	const calls: Call[] = [];
	const planted: { method: string; ending: string; answer: Answer }[] = [];
	const ok = (data: unknown): Answer => ({
		status: 200,
		body: { status: 'success', message: '', data }
	});
	const refusal = (status: number, errorCode = `EC${status}`): Answer => ({
		status,
		body: { status: 'error', errorCode, errorMessage: 'Refused' }
	});
	const active = () =>
		packages.filter(
			(entry) =>
				entry.revokedAt === null &&
				(entry.expiresAt === null ||
					Date.parse(entry.expiresAt) > Date.parse('2026-11-14T10:40:00Z'))
		);

	function route(method: string, path: string, query: Record<string, string>, body: unknown) {
		if (path === '/notification/settings/me' && method === 'GET') return ok(settings);
		if (path === '/notification/settings/me' && method === 'PUT') {
			const sent = (body ?? {}) as Record<string, unknown>;
			const keys = Object.keys(sent);
			const known = Object.keys(sampleSmsSettings()).filter(
				(key) => !['doctorId', 'reminderOffsetOptionsHours', 'updatedAt'].includes(key)
			);
			if (keys.length === 0 || keys.some((key) => !known.includes(key))) return refusal(422);
			const hours = sent.smsPatientReminderOffsetsHours;
			if (
				hours !== undefined &&
				(!Array.isArray(hours) ||
					hours.some(
						(entry) =>
							typeof entry !== 'number' || !settings.reminderOffsetOptionsHours.includes(entry)
					))
			)
				return refusal(422, 'VALIDATION_ERROR');
			settings = {
				...settings,
				...sent,
				...(Array.isArray(hours)
					? {
							smsPatientReminderOffsetsHours: [...new Set(hours as number[])].sort((a, b) => a - b)
						}
					: {})
			} as SampleSettings;
			return ok(settings);
		}
		if (path === '/notification/sms-packages/me' && method === 'GET') {
			const live = active();
			return ok({
				doctorId: DOCTOR,
				remainingUnits:
					start.remainingUnits ?? live.reduce((sum, entry) => sum + entry.remainingUnits, 0),
				activePackages: live,
				packages,
				sentThisMonth: 4,
				unitsChargedThisMonth: 4
			});
		}
		if (path === '/notification/sms-packages/me/ledger' && method === 'GET') {
			const limit = Number(query.limit ?? 20);
			const from = query.cursor ? Number(query.cursor.replace(/^after-/u, '')) : 0;
			const items = ledger.slice(from, from + limit);
			const next = from + limit < ledger.length ? `after-${from + limit}` : null;
			return ok({ items, nextCursor: next, total: ledger.length });
		}
		return refusal(404);
	}

	async function fetchStub(input: string | URL | Request, init?: RequestInit): Promise<Response> {
		const url = new URL(input instanceof Request ? input.url : String(input));
		const method = init?.method ?? 'GET';
		const path = url.pathname.replace(/^.*\/api\/v\d+/u, '');
		const query = Object.fromEntries(url.searchParams);
		const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
		calls.push({ method, path, query, body });
		const index = planted.findIndex(
			(entry) => entry.method === method && path.endsWith(entry.ending)
		);
		const answer =
			index >= 0 ? planted.splice(index, 1)[0].answer : route(method, path, query, body);
		return new Response(JSON.stringify(answer.body), { status: answer.status });
	}

	return {
		fetch: fetchStub,
		calls,
		settings: () => settings,
		/** The next call of `method` whose path ends with `ending` answers a refusal of HTTP. */
		refuse(method: string, ending: string, status: number) {
			planted.push({ method, ending, answer: refusal(status) });
		},
		/** The next call answers whatever data it is given, in the success envelope (a broken or a hostile answer). */
		answer(method: string, ending: string, data: unknown) {
			planted.push({ method, ending, answer: ok(data) });
		},
		callsOf: (method: string, ending = '') =>
			calls.filter((call) => call.method === method && call.path.endsWith(ending))
	};
}

export type SampleSmsServer = ReturnType<typeof sampleSmsServer>;
