/**
 * Tests only: the API of screen 92 as `w53-b7` §Β.7 writes it, in memory, for a made-up doctor of the prototype (`sw.js`
 * `CK`): Google Calendar connected and syncing, «e***a@gmail.com», reading «Κύριο ημερολόγιο» and «Οικογένεια», writing to
 * the primary; Microsoft Outlook not connected. Refusals of the module answer `200` with `status: 'error'` and their
 * code; a ref it does not offer, a write outside the reads or to a calendar it may only read answer 422. Made-up refs.
 */

/** Made-up refs of 32 hex (the server's HMAC of a connection and a calendar). */
export const SAMPLE_CALENDAR_REFS = {
	primary: '0123456789abcdef0123456789abcdef',
	family: '11111111111111111111111111111111',
	clinic: '22222222222222222222222222222222',
	holidays: '33333333333333333333333333333333',
	outlook: '44444444444444444444444444444444',
	outlookWork: '55555555555555555555555555555555'
} as const;

type Ref = { ref: string; name: string | null; isPrimary: boolean };
type Calendar = { ref: string; name: string; isPrimary: boolean; canWrite: boolean };
type Connection = {
	provider: 'GOOGLE' | 'MICROSOFT';
	connectionStatus: 'CONNECTED' | 'REAUTH_REQUIRED' | 'ERROR';
	syncStatus: 'ACTIVE' | 'INACTIVE' | 'DISABLED';
	providerAccountEmailMasked: string | null;
	providerAccountLabel: string | null;
	readCalendars: Ref[];
	writeCalendar: Ref | null;
	lastSuccessfulSyncAt: string | null;
	lastErrorCode: string | null;
	lastWarningCode: string | null;
};

/** The Google calendars of the prototype (`sw.js` `CK_CALS.google`): the holidays' calendar may only be read. */
export function sampleGoogleCalendars(): Calendar[] {
	return [
		{ ref: SAMPLE_CALENDAR_REFS.primary, name: 'e***a@gmail.com', isPrimary: true, canWrite: true },
		{ ref: SAMPLE_CALENDAR_REFS.family, name: 'Οικογένεια', isPrimary: false, canWrite: true },
		{ ref: SAMPLE_CALENDAR_REFS.clinic, name: 'Κλινική', isPrimary: false, canWrite: true },
		{
			ref: SAMPLE_CALENDAR_REFS.holidays,
			name: 'Αργίες στην Ελλάδα',
			isPrimary: false,
			canWrite: false
		}
	];
}

/** The Outlook calendars of the prototype (`sw.js` `CK_CALS.microsoft`). */
export function sampleOutlookCalendars(): Calendar[] {
	return [
		{ ref: SAMPLE_CALENDAR_REFS.outlook, name: 'Ημερολόγιο', isPrimary: true, canWrite: true },
		{ ref: SAMPLE_CALENDAR_REFS.outlookWork, name: 'Εργασία', isPrimary: false, canWrite: true }
	];
}

const asRef = (calendar: Calendar): Ref => ({
	ref: calendar.ref,
	name: calendar.name,
	isPrimary: calendar.isPrimary
});

/** The prototype's Google connection (`sw.js:778`): syncing, the primary and «Οικογένεια» read, the primary written to. */
export function sampleGoogleConnection(overrides: Partial<Connection> = {}): Connection {
	const [primary, family] = sampleGoogleCalendars();
	return {
		provider: 'GOOGLE',
		connectionStatus: 'CONNECTED',
		syncStatus: 'ACTIVE',
		providerAccountEmailMasked: 'e***a@gmail.com',
		providerAccountLabel: 'e***a@gmail.com',
		readCalendars: [asRef(primary), asRef(family)],
		writeCalendar: asRef(primary),
		lastSuccessfulSyncAt: '2026-11-14T10:35:00.000Z',
		lastErrorCode: null,
		lastWarningCode: null,
		...overrides
	};
}

/** The prototype's Outlook connection (`sw.js:779`, state `both`). */
export function sampleOutlookConnection(overrides: Partial<Connection> = {}): Connection {
	const [calendar] = sampleOutlookCalendars();
	return {
		provider: 'MICROSOFT',
		connectionStatus: 'CONNECTED',
		syncStatus: 'ACTIVE',
		providerAccountEmailMasked: 'e***a@outlook.com',
		providerAccountLabel: null,
		readCalendars: [asRef(calendar)],
		writeCalendar: asRef(calendar),
		lastSuccessfulSyncAt: '2026-11-14T10:35:00.000Z',
		lastErrorCode: null,
		lastWarningCode: null,
		...overrides
	};
}

type Answer = { status: number; body: unknown };
type Call = { method: string; path: string; body: unknown };
type Provider = 'google' | 'microsoft';

const CODES: Record<string, string> = { google: 'GOOGLE', microsoft: 'MICROSOFT' };
const HOSTS: Record<string, string> = {
	google: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=sample&state=sample',
	microsoft:
		'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=sample&state=sample'
};

/**
 * Tests only: the server of screen 92 — `GET /connection`, `POST …/connect/{provider}/init`, `GET` / `PATCH
 * …/{provider}/calendars`, `POST …/{provider}/enable|disable|sync`, `DELETE …/{provider}`. `refuse` plants the answer
 * of the next call of a kind (a module's code, or a refusal of HTTP); every call is kept.
 */
export function sampleCalendarSyncServer(
	start: {
		google?: Connection | null;
		microsoft?: Connection | null;
		calendars?: Partial<Record<Provider, Calendar[]>>;
		configured?: boolean;
	} = {}
) {
	const connections: Record<Provider, Connection | null> = {
		google: start.google === undefined ? sampleGoogleConnection() : start.google,
		microsoft: start.microsoft ?? null
	};
	const calendars: Record<Provider, Calendar[]> = {
		google: start.calendars?.google ?? sampleGoogleCalendars(),
		microsoft: start.calendars?.microsoft ?? sampleOutlookCalendars()
	};
	const configured = start.configured ?? true;
	const calls: Call[] = [];
	const planted: { method: string; ending: string; answer: Answer }[] = [];

	const envelope = (status: 'success' | 'error', message: string, data: unknown): Answer => ({
		status: 200,
		body: { status, message, data }
	});
	const action = (code: string, provider: Provider, ok = true) =>
		envelope(ok ? 'success' : 'error', code, { code, connection: connections[provider] });
	const refusal = (status: number, errorCode: string, errorMessage = 'Refused'): Answer => ({
		status,
		body: { errorCode, errorMessage }
	});
	const state = () => ({
		calendarCategory: connections.google ? 'GOOGLE' : connections.microsoft ? 'MICROSOFT' : 'NONE',
		activeMode: Object.values(connections).some((entry) => entry?.syncStatus === 'ACTIVE')
			? 'EXTERNAL'
			: 'NONE',
		connections: [connections.google, connections.microsoft].filter(Boolean)
	});

	function route(method: string, path: string, body: unknown): Answer {
		if (method === 'GET' && path === '/calendar-sync/connection')
			return envelope('success', 'Calendar connection state loaded', state());
		const init = /^\/calendar-sync\/connection\/connect\/(google|microsoft)\/init$/u.exec(path);
		if (method === 'POST' && init) {
			const provider = init[1] as Provider;
			if (!configured) return envelope('error', 'CALENDAR_PROVIDER_NOT_CONFIGURED', null);
			return envelope('success', 'Calendar connect started', {
				provider: CODES[provider],
				authorizationUrl: HOSTS[provider],
				state: 'sample-state'
			});
		}
		const one =
			/^\/calendar-sync\/connection\/([^/]+)(?:\/(calendars|enable|disable|sync))?$/u.exec(path);
		if (!one) return refusal(404, 'NOT_FOUND', 'Resource not found');
		if (one[1] !== 'google' && one[1] !== 'microsoft')
			return refusal(404, 'NOT_FOUND', 'Calendar provider not found.');
		const provider = one[1] as Provider;
		const connection = connections[provider];
		const reauth = connection?.connectionStatus === 'REAUTH_REQUIRED';
		if (one[2] === 'calendars' && method === 'GET') {
			if (!configured) return envelope('error', 'CALENDAR_PROVIDER_NOT_CONFIGURED', []);
			if (!connection) return envelope('error', 'CONNECT_REQUIRED', []);
			if (reauth) return envelope('error', 'REAUTH_REQUIRED', []);
			const read = connection.readCalendars.map((entry) => entry.ref);
			return envelope(
				'success',
				'Calendars loaded',
				calendars[provider].map((calendar) => ({
					...calendar,
					isReadSelected: read.includes(calendar.ref),
					isWriteSelected: connection.writeCalendar?.ref === calendar.ref
				}))
			);
		}
		if (one[2] === 'calendars' && method === 'PATCH') {
			if (!connection) return action('CONNECT_REQUIRED', provider, false);
			if (reauth) return action('REAUTH_REQUIRED', provider, false);
			const sent = (body ?? {}) as { readCalendarRefs?: unknown; writeCalendarRef?: unknown };
			const offered = calendars[provider];
			const reads = Array.isArray(sent.readCalendarRefs) ? (sent.readCalendarRefs as string[]) : [];
			const write = offered.find((calendar) => calendar.ref === sent.writeCalendarRef);
			if (
				reads.length === 0 ||
				reads.length > 50 ||
				reads.some((ref) => !offered.some((calendar) => calendar.ref === ref)) ||
				!write ||
				!reads.includes(write.ref) ||
				!write.canWrite
			)
				return refusal(422, 'VALIDATION_ERROR', 'Validation failed');
			connections[provider] = {
				...connection,
				readCalendars: offered.filter((calendar) => reads.includes(calendar.ref)).map(asRef),
				writeCalendar: asRef(write),
				lastErrorCode:
					connection.lastErrorCode === 'CALENDAR_WRITE_FORBIDDEN' ? null : connection.lastErrorCode
			};
			return action('UPDATED', provider);
		}
		if (method === 'POST' && one[2] === 'enable') {
			if (!connection) return action('CONNECT_REQUIRED', provider, false);
			if (reauth) return action('REAUTH_REQUIRED', provider, false);
			if (!connection.writeCalendar) return action('CALENDARS_SELECTION_REQUIRED', provider, false);
			connections[provider] = { ...connection, syncStatus: 'ACTIVE' };
			return action('ENABLED', provider);
		}
		if (method === 'POST' && one[2] === 'disable') {
			if (!connection || connection.syncStatus !== 'ACTIVE')
				return action('ACTIVE_CONNECTION_NOT_FOUND', provider, false);
			connections[provider] = { ...connection, syncStatus: 'DISABLED' };
			return action('DISABLED', provider);
		}
		if (method === 'POST' && one[2] === 'sync') {
			if (!connection || connection.syncStatus !== 'ACTIVE')
				return action('ACTIVE_CONNECTION_NOT_FOUND', provider, false);
			return action('SYNC_ENQUEUED', provider);
		}
		if (method === 'DELETE' && one[2] === undefined) {
			if (!connection) return action('CONNECT_REQUIRED', provider, false);
			connections[provider] = null;
			return envelope('success', 'DISCONNECTED', { code: 'DISCONNECTED', connection: null });
		}
		return refusal(404, 'NOT_FOUND', 'Resource not found');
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
		const answer = index >= 0 ? planted.splice(index, 1)[0].answer : route(method, path, body);
		return new Response(JSON.stringify(answer.body), { status: answer.status });
	}

	return {
		fetch: fetchStub,
		calls,
		connections: () => connections,
		/** The next call of `method` whose path ends with `ending` answers the module's refusal `code` (`200`). */
		refuseWith(method: string, ending: string, code: string, data: unknown = null) {
			planted.push({ method, ending, answer: envelope('error', code, data) });
		},
		/** The next call of `method` whose path ends with `ending` answers a refusal of HTTP. */
		refuse(method: string, ending: string, status: number, errorCode = `EC${status}`) {
			planted.push({ method, ending, answer: refusal(status, errorCode) });
		},
		/** The next call answers whatever body it is given (a broken or a hostile answer). */
		answer(method: string, ending: string, body: unknown, status = 200) {
			planted.push({ method, ending, answer: { status, body } });
		},
		callsOf: (method: string, ending = '') =>
			calls.filter((call) => call.method === method && call.path.endsWith(ending))
	};
}

export type SampleCalendarSyncServer = ReturnType<typeof sampleCalendarSyncServer>;
