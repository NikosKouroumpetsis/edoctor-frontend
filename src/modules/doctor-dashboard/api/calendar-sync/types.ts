import type { ApiResponseData } from '$shared/lib/api-client';

/** `GET /calendar-sync/connection` as the contract writes it (`CalendarConnectionStateView`); it stays in `api/`. */
export type DoctorCalendarStateView = ApiResponseData<'getCalendarConnection', 200>;

/** `GET /calendar-sync/connection/{provider}/calendars` as the contract writes it; it stays in `api/`. */
export type DoctorProviderCalendarsView = ApiResponseData<'listCalendarProviderCalendars', 200>;

/** `POST …/connect/{provider}/init` as the contract answers it (`CalendarConnectInitResult`); it stays in `api/`. */
export type DoctorCalendarInitView = ApiResponseData<'initGoogleCalendarConnect', 200>;

/** Every write of a connection as the contract answers it (`CalendarActionResult`); it stays in `api/`. */
export type DoctorCalendarActionView = ApiResponseData<'enableCalendarSync', 200>;

/** The provider of a connection, as the page's address writes it (D-W53-98: the server's `…/connection/{provider}/…`). */
export type DoctorCalendarSyncProvider = 'google' | 'microsoft';

/** How the grant stands (`CalendarConnectionStatus` without `DISCONNECTED`, which the server never shows, D-W53-98.4). */
export type DoctorCalendarConnectionStatus = 'CONNECTED' | 'REAUTH_REQUIRED' | 'ERROR';

/** Whether it syncs: on, never turned on (or its turning on failed), paused by the doctor. */
export type DoctorCalendarSyncStatus = 'ACTIVE' | 'INACTIVE' | 'DISABLED';

/** 🔴 D-W53-97.1: an error of a connection, only as one of the server's codes — never the provider's words. */
export type DoctorCalendarErrorCode =
	| 'REAUTH_REQUIRED'
	| 'CALENDAR_SYNC_REPEATED_FAILURE'
	| 'CALENDAR_WRITE_FORBIDDEN';

/** 🔴 D-W53-97.1: a warning of a connection, only as one of the server's codes. */
export type DoctorCalendarWarningCode =
	| 'EXTERNAL_APPOINTMENT_CONFLICT'
	| 'MIRROR_EVENT_CHANGED_EXTERNALLY'
	| 'CONFLICTS_THROTTLED'
	| 'CALENDAR_SYNC_FAILING';

/** 🔴 D-W53-98.1: one calendar a connection keeps — its opaque `ref`, the name the provider gave it (`null` none), primary. */
export type DoctorCalendarRefFacts = { ref: string; name: string | null; isPrimary: boolean };

/**
 * FACTS of ONE connection (D-W53-100.9, U-169): the provider, how its grant and its sync stand, the account as the server
 * hides it (the masked email, else the label), the calendars it reads and the one it writes to, its last good sync and
 * its error and warning as codes. Each `null` when the server named none, or a value out of its lists (U-65.6). No id
 * of ours or the provider's, no provider text, no token time.
 */
export type DoctorCalendarConnectionFacts = {
	provider: DoctorCalendarSyncProvider;
	connectionStatus: DoctorCalendarConnectionStatus | null;
	syncStatus: DoctorCalendarSyncStatus | null;
	account: string | null;
	readCalendars: DoctorCalendarRefFacts[];
	writeCalendar: DoctorCalendarRefFacts | null;
	lastSyncAt: string | null;
	errorCode: DoctorCalendarErrorCode | null;
	warningCode: DoctorCalendarWarningCode | null;
};

/** The doctor's connections, one per provider at most (D-W53-98: the server keeps one per doctor and provider). */
export type DoctorCalendarStateFacts = Record<
	DoctorCalendarSyncProvider,
	DoctorCalendarConnectionFacts | null
>;

/** 🔴 D-W53-98.1: one calendar the provider offers, as the pages of the choice list it. */
export type DoctorProviderCalendarFacts = DoctorCalendarRefFacts & {
	canWrite: boolean;
	isRead: boolean;
	isWrite: boolean;
};

/**
 * Why the server would not list the calendars (`200` with its code, `w53-b7` §Β.7): the provider is not set up here, the
 * doctor is not connected to it, its grant ended, or another refusal (no doctor, a word the page does not know).
 */
export type DoctorCalendarListRefusal = 'unavailable' | 'connect' | 'reauth';

/** The calendars of a connection, or why there are none. */
export type DoctorProviderCalendarsAnswer =
	| { calendars: DoctorProviderCalendarFacts[]; refused: null }
	| { calendars: null; refused: DoctorCalendarListRefusal };

/** 🔴 D-W53-97.3: the closed list of what a return from the provider's consent page says (`?code=` of the `302`). */
export type DoctorCalendarReturnCode =
	| 'CONNECTED'
	| 'CONSENT_DENIED'
	| 'CALENDAR_PROVIDER_NOT_CONFIGURED'
	| 'EXCHANGE_FAILED';

/** The closed list of what a write of a connection answers (`CalendarActionResultCode`). */
export type DoctorCalendarActionCode =
	| DoctorCalendarReturnCode
	| 'STATE_NOT_FOUND'
	| 'UPDATED'
	| 'ENABLED'
	| 'DISABLED'
	| 'SYNC_ENQUEUED'
	| 'DISCONNECTED'
	| 'DOCTOR_NOT_FOUND'
	| 'CONNECT_REQUIRED'
	| 'CALENDARS_SELECTION_REQUIRED'
	| 'REAUTH_REQUIRED'
	| 'ACTIVE_CONNECTION_NOT_FOUND';

/**
 * The start of a connection (D-W53-100.3): the provider's consent page to leave for (`https`, the provider's own host),
 * `null` when there is none to leave for — the provider is not set up here, another refusal (no doctor, no right), or an
 * address that is not the provider's.
 */
export type DoctorCalendarStart = { url: string | null };

/** A selection of calendars as the server takes it (D-W53-98.1): the refs read (1–50) and the one written to. */
export type DoctorCalendarSelection = { readRefs: string[]; writeRef: string };

/**
 * Why a call of the page failed outside the module's own answers: the session (401), too many writes (429), a value the
 * server will not take (422: a ref it does not offer, a calendar it may only read), anything else (no right, no network).
 */
export type DoctorCalendarFailure = 'session' | 'rate-limited' | 'invalid' | 'unknown';
