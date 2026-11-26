import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	getDoctorCalendarState,
	listDoctorProviderCalendars,
	mapDoctorCalendarAction,
	mapDoctorCalendarStart,
	mapDoctorCalendarState,
	mapDoctorProviderCalendars,
	runDoctorCalendarCommand,
	saveDoctorCalendarSelection,
	startDoctorCalendarConnection,
	toDoctorCalendarSelectionBody
} from '.';
import {
	SAMPLE_CALENDAR_REFS as REFS,
	sampleCalendarSyncServer,
	sampleGoogleConnection,
	sampleOutlookConnection
} from './calendar-sync.sample';

/*
 * Wave 5.3 · screen 92 (D-W53-100.9, U-65.6, U-169): the answers of `calendar-sync` read field by field against the
 * server's closed lists (`w53-b7` §Β.7) — no id, no provider text, no address the page leaves for but the provider's own.
 */

const envelope = (status: string | null, message: string | null, data: unknown) => ({
	status,
	message,
	data
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('the doctor’s connections (D-W53-100.9)', () => {
	it('🔴 D-W53-97.1 · U-169: each connection field by field — the provider, its two statuses, the account as the server hides it, its calendars by ref, its last good sync, its codes; nothing else of the answer', () => {
		const state = mapDoctorCalendarState({
			calendarCategory: 'GOOGLE',
			activeMode: 'EXTERNAL',
			connections: [
				{
					...sampleGoogleConnection(),
					// What the old answer carried, and the page must never keep (U-169, D-W53-97.1).
					id: '0193d000-0000-7000-8000-000000000092',
					doctorId: '0193d000-0000-7000-8000-000000000001',
					providerAccountId: 'google-account-id',
					providerAccountEmail: 'whole.address@gmail.com',
					lastErrorMessage: 'Provider said: token revoked',
					tokenExpiresAt: '2026-11-20T00:00:00.000Z'
				}
			]
		});
		expect(state).toEqual({
			google: {
				provider: 'google',
				connectionStatus: 'CONNECTED',
				syncStatus: 'ACTIVE',
				account: 'e***a@gmail.com',
				readCalendars: [
					{ ref: REFS.primary, name: 'e***a@gmail.com', isPrimary: true },
					{ ref: REFS.family, name: 'Οικογένεια', isPrimary: false }
				],
				writeCalendar: { ref: REFS.primary, name: 'e***a@gmail.com', isPrimary: true },
				lastSyncAt: '2026-11-14T10:35:00.000Z',
				errorCode: null,
				warningCode: null
			},
			microsoft: null
		});
		const shown = JSON.stringify(state);
		for (const secret of [
			'whole.address',
			'google-account-id',
			'0193d000-0000-7000-8000-000000000092',
			'token revoked',
			'2026-11-20'
		]) {
			expect(shown, secret).not.toContain(secret);
		}
	});

	it('D-W53-97.5: both providers at once, Google first, one each; the label when no masked email; `null` names stay `null`', () => {
		const state = mapDoctorCalendarState({
			connections: [
				sampleOutlookConnection({
					providerAccountEmailMasked: null,
					providerAccountLabel: 'Ιατρείο',
					readCalendars: [{ ref: REFS.outlook, name: null, isPrimary: false }]
				}),
				sampleGoogleConnection(),
				sampleGoogleConnection({ providerAccountEmailMasked: 'x***y@gmail.com' })
			]
		});
		expect(state?.google?.account).toBe('e***a@gmail.com');
		expect(state?.microsoft?.account).toBe('Ιατρείο');
		expect(state?.microsoft?.readCalendars).toEqual([
			{ ref: REFS.outlook, name: null, isPrimary: false }
		]);
	});

	it('U-65.6 (negative): a provider out of the list, `constructor`, a disconnected one, a status, an error or a warning out of the lists, a ref that is no ref, an instant that is none — dropped or `null`', () => {
		const state = mapDoctorCalendarState({
			connections: [
				{ ...sampleGoogleConnection(), provider: 'APPLE' },
				{ ...sampleGoogleConnection(), provider: 'constructor' },
				{ ...sampleGoogleConnection(), provider: 'google' },
				{ ...sampleOutlookConnection(), connectionStatus: 'DISCONNECTED' },
				{
					...sampleGoogleConnection(),
					connectionStatus: 'BROKEN',
					syncStatus: 'ON',
					lastErrorCode: 'Provider said <b>no</b>',
					lastWarningCode: 'SOMETHING',
					lastSuccessfulSyncAt: 'yesterday',
					readCalendars: [
						{ ref: 'not-a-ref', name: 'x', isPrimary: true },
						{ ref: REFS.primary.toUpperCase(), name: 'x', isPrimary: false },
						{ ref: REFS.clinic, name: '<img src=x onerror=alert(1)>', isPrimary: 'yes' },
						{ ref: REFS.clinic, name: 'twice', isPrimary: false },
						'calendar'
					],
					writeCalendar: { ref: 7, name: 'x', isPrimary: true },
					providerAccountEmailMasked: '   ',
					providerAccountLabel: 42
				}
			]
		});
		expect(state?.microsoft).toBeNull();
		expect(state?.google).toEqual({
			provider: 'google',
			connectionStatus: null,
			syncStatus: null,
			account: null,
			// U-65.6: the provider's words are kept as words — the page draws them as text, never as markup.
			readCalendars: [{ ref: REFS.clinic, name: '<img src=x onerror=alert(1)>', isPrimary: false }],
			writeCalendar: null,
			lastSyncAt: null,
			errorCode: null,
			warningCode: null
		});
	});

	it('U-65.6 (negative): a name longer than any real one is cut at a letter; an answer without its list is no state', () => {
		const long = 'Α'.repeat(260);
		const state = mapDoctorCalendarState({
			connections: [
				sampleGoogleConnection({
					readCalendars: [{ ref: REFS.primary, name: long, isPrimary: false }]
				})
			]
		});
		expect(state?.google?.readCalendars[0]?.name).toBe('Α'.repeat(200));
		for (const view of [null, [], 'state', { connections: 'x' }, {}]) {
			expect(mapDoctorCalendarState(view), JSON.stringify(view)).toBeUndefined();
		}
	});

	it('the codes of the closed lists, each kept', () => {
		for (const code of [
			'REAUTH_REQUIRED',
			'CALENDAR_SYNC_REPEATED_FAILURE',
			'CALENDAR_WRITE_FORBIDDEN'
		]) {
			const state = mapDoctorCalendarState({
				connections: [sampleGoogleConnection({ lastErrorCode: code })]
			});
			expect(state?.google?.errorCode).toBe(code);
		}
		for (const code of [
			'EXTERNAL_APPOINTMENT_CONFLICT',
			'MIRROR_EVENT_CHANGED_EXTERNALLY',
			'CONFLICTS_THROTTLED',
			'CALENDAR_SYNC_FAILING'
		]) {
			const state = mapDoctorCalendarState({
				connections: [sampleGoogleConnection({ lastWarningCode: code })]
			});
			expect(state?.google?.warningCode).toBe(code);
		}
	});
});

describe('the calendars a provider offers (D-W53-100.6)', () => {
	it('🔴 D-W53-98.1: each by its opaque ref, its name and its four flags; the module’s refusals by their code', () => {
		expect(
			mapDoctorProviderCalendars(
				envelope('success', 'ok', [
					{
						ref: REFS.primary,
						name: 'e***a@gmail.com',
						isPrimary: true,
						canWrite: true,
						isReadSelected: true,
						isWriteSelected: true,
						calendarId: 'primary-google-id'
					},
					{
						ref: REFS.holidays,
						name: 'Αργίες στην Ελλάδα',
						isPrimary: false,
						canWrite: false,
						isReadSelected: false,
						isWriteSelected: false
					}
				])
			)
		).toEqual({
			calendars: [
				{
					ref: REFS.primary,
					name: 'e***a@gmail.com',
					isPrimary: true,
					canWrite: true,
					isRead: true,
					isWrite: true
				},
				{
					ref: REFS.holidays,
					name: 'Αργίες στην Ελλάδα',
					isPrimary: false,
					canWrite: false,
					isRead: false,
					isWrite: false
				}
			],
			refused: null
		});
		expect(mapDoctorProviderCalendars(envelope('error', 'REAUTH_REQUIRED', []))).toEqual({
			calendars: null,
			refused: 'reauth'
		});
		expect(mapDoctorProviderCalendars(envelope('error', 'CONNECT_REQUIRED', []))).toEqual({
			calendars: null,
			refused: 'connect'
		});
	});

	it('U-65.6 (negative): the provider not set up, no doctor, a word out of the list or `constructor` read as «unavailable»; flags that are not `true`, refs that are none, a ref twice — dropped or `false`; no list, no answer', () => {
		for (const message of [
			'CALENDAR_PROVIDER_NOT_CONFIGURED',
			'DOCTOR_NOT_FOUND',
			'Provider said no',
			'constructor',
			null
		]) {
			expect(mapDoctorProviderCalendars(envelope('error', message, [])), String(message)).toEqual({
				calendars: null,
				refused: 'unavailable'
			});
		}
		expect(
			mapDoctorProviderCalendars(
				envelope('success', 'ok', [
					{ ref: REFS.family, name: '', isPrimary: 1, canWrite: 'true', isReadSelected: 1 },
					{ ref: REFS.family, name: 'twice', isPrimary: false },
					{ ref: 'primary', name: 'Κύριο', isPrimary: true },
					null
				])
			)
		).toEqual({
			calendars: [
				{
					ref: REFS.family,
					name: null,
					isPrimary: false,
					canWrite: false,
					isRead: false,
					isWrite: false
				}
			],
			refused: null
		});
		expect(mapDoctorProviderCalendars(envelope('success', 'ok', null))).toBeUndefined();
		expect(mapDoctorProviderCalendars(envelope(null, null, { calendars: [] }))).toBeUndefined();
	});
});

describe('the start of a connection (D-W53-100.3)', () => {
	it('🔴 D-W53-100.3 · U-65.6: the whole page leaves ONLY for the provider’s own consent page over `https`', () => {
		expect(
			mapDoctorCalendarStart(
				envelope('success', 'ok', {
					provider: 'GOOGLE',
					authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=a&state=b',
					state: 'b'
				}),
				'google'
			)
		).toEqual({ url: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=a&state=b' });
		expect(
			mapDoctorCalendarStart(
				envelope('success', 'ok', {
					authorizationUrl:
						'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=a'
				}),
				'microsoft'
			).url
		).toBe('https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=a');
	});

	it('U-65.6 (negative): another scheme, another host or a look-alike, a user in it, the other provider’s host, no address, a refusal of the module, an address too long — nothing to leave for', () => {
		for (const authorizationUrl of [
			'http://accounts.google.com/o/oauth2/v2/auth',
			'javascript:alert(1)',
			'https://accounts.google.com.evil.example/auth',
			'https://evil.example/?accounts.google.com',
			'https://user:pass@accounts.google.com/auth',
			'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
			'//accounts.google.com/auth',
			'/doctor',
			`https://accounts.google.com/${'a'.repeat(4100)}`,
			42
		]) {
			expect(
				mapDoctorCalendarStart(envelope('success', 'ok', { authorizationUrl }), 'google'),
				String(authorizationUrl).slice(0, 60)
			).toEqual({ url: null });
		}
		expect(
			mapDoctorCalendarStart(envelope('error', 'CALENDAR_PROVIDER_NOT_CONFIGURED', null), 'google')
		).toEqual({ url: null });
		expect(
			mapDoctorCalendarStart(
				envelope('error', 'FORBIDDEN', {
					authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth'
				}),
				'google'
			)
		).toEqual({ url: null });
	});
});

describe('the answer of a write and the body of a selection', () => {
	it('the code of the closed list, from `data.code` else `message`; another word — `null`', () => {
		expect(mapDoctorCalendarAction(envelope('success', 'x', { code: 'ENABLED' }))).toBe('ENABLED');
		expect(mapDoctorCalendarAction(envelope('error', 'CALENDARS_SELECTION_REQUIRED', null))).toBe(
			'CALENDARS_SELECTION_REQUIRED'
		);
		expect(
			mapDoctorCalendarAction(envelope('error', 'Provider said no', { code: 'NOPE' }))
		).toBeNull();
		expect(mapDoctorCalendarAction(envelope(null, null, undefined))).toBeNull();
	});

	it('🔴 D-W53-98.1 · U-65.6: ONLY refs of 32 hex, each once, the one written to among them — never a name, never an id', () => {
		expect(
			toDoctorCalendarSelectionBody({
				readRefs: [REFS.primary, REFS.family, REFS.primary],
				writeRef: REFS.primary
			})
		).toEqual({ readCalendarRefs: [REFS.primary, REFS.family], writeCalendarRef: REFS.primary });
		for (const selection of [
			{ readRefs: [], writeRef: REFS.primary },
			{ readRefs: [REFS.family], writeRef: REFS.primary },
			{ readRefs: ['primary'], writeRef: 'primary' },
			{ readRefs: [REFS.primary], writeRef: '<script>' },
			{
				readRefs: Array.from({ length: 51 }, (_, index) => index.toString(16).padStart(32, '0')),
				writeRef: '0'.repeat(32)
			}
		]) {
			expect(
				toDoctorCalendarSelectionBody(selection),
				JSON.stringify(selection).slice(0, 80)
			).toBeNull();
		}
	});
});

describe('the calls (`w53-b7` §Β.7): paths, methods and bodies', () => {
	it('every call names the provider in its address, sends only what the server takes, and reads the module’s answers', async () => {
		const server = sampleCalendarSyncServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		expect((await getDoctorCalendarState())?.google?.syncStatus).toBe('ACTIVE');
		expect(
			await startDoctorCalendarConnection(
				'google',
				'http://localhost:5173/doctor/practice-settings/calendar-sync'
			)
		).toEqual({
			url: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=sample&state=sample'
		});
		expect((await listDoctorProviderCalendars('google'))?.calendars).toHaveLength(4);
		expect(
			await saveDoctorCalendarSelection('google', {
				readRefs: [REFS.primary, REFS.clinic],
				writeRef: REFS.clinic
			})
		).toBe('UPDATED');
		expect(await runDoctorCalendarCommand('google', 'disable')).toBe('DISABLED');
		expect(await runDoctorCalendarCommand('google', 'enable')).toBe('ENABLED');
		expect(await runDoctorCalendarCommand('google', 'sync')).toBe('SYNC_ENQUEUED');
		expect(await runDoctorCalendarCommand('google', 'disconnect')).toBe('DISCONNECTED');
		expect(server.calls.map((call) => [call.method, call.path, call.body])).toEqual([
			['GET', '/calendar-sync/connection', undefined],
			[
				'POST',
				'/calendar-sync/connection/connect/google/init',
				{ redirectUrl: 'http://localhost:5173/doctor/practice-settings/calendar-sync' }
			],
			['GET', '/calendar-sync/connection/google/calendars', undefined],
			[
				'PATCH',
				'/calendar-sync/connection/google/calendars',
				{ readCalendarRefs: [REFS.primary, REFS.clinic], writeCalendarRef: REFS.clinic }
			],
			['POST', '/calendar-sync/connection/google/disable', {}],
			['POST', '/calendar-sync/connection/google/enable', {}],
			['POST', '/calendar-sync/connection/google/sync', {}],
			['DELETE', '/calendar-sync/connection/google', undefined]
		]);
	});

	it('(negative) a selection the server would refuse never travels; a refusal of HTTP is an error with its status', async () => {
		const server = sampleCalendarSyncServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		await expect(
			saveDoctorCalendarSelection('google', { readRefs: [REFS.family], writeRef: REFS.primary })
		).rejects.toMatchObject({ status: 422 });
		expect(server.callsOf('PATCH')).toHaveLength(0);
		server.refuse('POST', '/enable', 429, 'TOO_MANY_REQUESTS');
		await expect(runDoctorCalendarCommand('google', 'enable')).rejects.toMatchObject({
			status: 429
		});
	});
});
