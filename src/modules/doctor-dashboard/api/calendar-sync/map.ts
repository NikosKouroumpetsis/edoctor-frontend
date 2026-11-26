import type { ApiSessionEnvelope } from '$shared/lib/http';
import {
	DOCTOR_CALENDAR_CONSENT_HOSTS,
	DOCTOR_CALENDAR_READ_LIMIT,
	DOCTOR_CALENDAR_REF_PATTERN
} from '$modules/doctor-dashboard/config';
import type {
	DoctorCalendarActionCode,
	DoctorCalendarConnectionFacts,
	DoctorCalendarConnectionStatus,
	DoctorCalendarErrorCode,
	DoctorCalendarListRefusal,
	DoctorCalendarRefFacts,
	DoctorCalendarSelection,
	DoctorCalendarStart,
	DoctorCalendarStateFacts,
	DoctorCalendarSyncProvider,
	DoctorCalendarSyncStatus,
	DoctorCalendarWarningCode,
	DoctorProviderCalendarFacts,
	DoctorProviderCalendarsAnswer
} from './types';

// Bounds of a broken answer: a name as long as any real one, an address as long as an email may be, more calendars than
// an account has, a consent address longer than a provider writes.
const MAX_NAME = 200;
const MAX_ACCOUNT = 254;
const MAX_CALENDARS = 250;
const MAX_CONSENT_URL = 4096;

const PROVIDERS: Record<string, DoctorCalendarSyncProvider> = {
	GOOGLE: 'google',
	MICROSOFT: 'microsoft'
};
const CONNECTION_STATUSES: readonly DoctorCalendarConnectionStatus[] = [
	'CONNECTED',
	'REAUTH_REQUIRED',
	'ERROR'
];
const SYNC_STATUSES: readonly DoctorCalendarSyncStatus[] = ['ACTIVE', 'INACTIVE', 'DISABLED'];
const ERROR_CODES: readonly DoctorCalendarErrorCode[] = [
	'REAUTH_REQUIRED',
	'CALENDAR_SYNC_REPEATED_FAILURE',
	'CALENDAR_WRITE_FORBIDDEN'
];
const WARNING_CODES: readonly DoctorCalendarWarningCode[] = [
	'EXTERNAL_APPOINTMENT_CONFLICT',
	'MIRROR_EVENT_CHANGED_EXTERNALLY',
	'CONFLICTS_THROTTLED',
	'CALENDAR_SYNC_FAILING'
];
const ACTION_CODES: readonly DoctorCalendarActionCode[] = [
	'CONNECTED',
	'CONSENT_DENIED',
	'STATE_NOT_FOUND',
	'CALENDAR_PROVIDER_NOT_CONFIGURED',
	'EXCHANGE_FAILED',
	'UPDATED',
	'ENABLED',
	'DISABLED',
	'SYNC_ENQUEUED',
	'DISCONNECTED',
	'DOCTOR_NOT_FOUND',
	'CONNECT_REQUIRED',
	'CALENDARS_SELECTION_REQUIRED',
	'REAUTH_REQUIRED',
	'ACTIVE_CONNECTION_NOT_FOUND'
];
const LIST_REFUSALS: Record<string, DoctorCalendarListRefusal> = {
	CONNECT_REQUIRED: 'connect',
	REAUTH_REQUIRED: 'reauth'
};

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
const oneOf = <Word extends string>(words: readonly Word[], value: unknown): Word | null =>
	words.find((word) => word === value) ?? null;
const ref = (value: unknown): string | null =>
	typeof value === 'string' && DOCTOR_CALENDAR_REF_PATTERN.test(value) ? value : null;
/** A word of a closed map, its own keys only (never one an object inherits, `constructor`). */
const keyed = <Value>(map: Record<string, Value>, value: unknown): Value | null =>
	typeof value === 'string' && Object.hasOwn(map, value) ? map[value] : null;

/** Words of the provider or the server, trimmed and bounded (cut at a letter); empty or not words ⇒ `null`. */
function text(value: unknown, most: number): string | null {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	if (!trimmed) return null;
	const letters = Array.from(trimmed);
	return letters.length > most ? letters.slice(0, most).join('') : trimmed;
}

/** An instant the server wrote, as ISO; anything else ⇒ `null`. */
const instant = (value: unknown): string | null =>
	typeof value === 'string' && value.length <= 64 && !Number.isNaN(Date.parse(value))
		? new Date(Date.parse(value)).toISOString()
		: null;

/** 🔴 D-W53-98.1: a calendar a connection keeps — its ref of 32 hex, its name (`null` none), primary; else none. */
function calendar(value: unknown): DoctorCalendarRefFacts | null {
	const row = record(value);
	const id = ref(row?.ref);
	if (!row || !id) return null;
	return { ref: id, name: text(row.name, MAX_NAME), isPrimary: row.isPrimary === true };
}

/** One connection field by field; a provider the page does not know, or one disconnected, is none. */
function connection(value: unknown): DoctorCalendarConnectionFacts | null {
	const row = record(value);
	const provider = keyed(PROVIDERS, row?.provider);
	if (!row || !provider || row.connectionStatus === 'DISCONNECTED') return null;
	const reads: DoctorCalendarRefFacts[] = [];
	for (const entry of Array.isArray(row.readCalendars)
		? row.readCalendars.slice(0, DOCTOR_CALENDAR_READ_LIMIT)
		: []) {
		const read = calendar(entry);
		if (read && !reads.some((known) => known.ref === read.ref)) reads.push(read);
	}
	return {
		provider,
		connectionStatus: oneOf(CONNECTION_STATUSES, row.connectionStatus),
		syncStatus: oneOf(SYNC_STATUSES, row.syncStatus),
		// U-169: the account only as the server hides it — the masked email, else its label (masked too when an address).
		account:
			text(row.providerAccountEmailMasked, MAX_ACCOUNT) ??
			text(row.providerAccountLabel, MAX_ACCOUNT),
		readCalendars: reads,
		writeCalendar: calendar(row.writeCalendar),
		lastSyncAt: instant(row.lastSuccessfulSyncAt),
		errorCode: oneOf(ERROR_CODES, row.lastErrorCode),
		warningCode: oneOf(WARNING_CODES, row.lastWarningCode)
	};
}

/**
 * 🔴 U-65.6 · D-W53-100.9 (`w53-b7` §Β.7): the doctor's connections field by field — one per provider (the first the server
 * names), each with its two statuses, its errors and warnings ONLY from the server's closed lists (another word ⇒
 * `null`), its calendars by their opaque refs. An answer without its list of connections is `undefined` (a failed read).
 * Nothing else of the answer leaves `api/` (not the category, not the mode).
 */
export function mapDoctorCalendarState(view: unknown): DoctorCalendarStateFacts | undefined {
	const row = record(view);
	if (!row || !Array.isArray(row.connections)) return undefined;
	const state: DoctorCalendarStateFacts = { google: null, microsoft: null };
	for (const entry of row.connections.slice(0, Object.keys(PROVIDERS).length * 4)) {
		const read = connection(entry);
		if (read && state[read.provider] === null) state[read.provider] = read;
	}
	return state;
}

/**
 * 🔴 D-W53-100.6 · U-65.6: the calendars a provider offers, field by field — each with its ref of 32 hex (one row a ref),
 * its name (`null` none), and its four flags only when the server says `true`. A refusal of the module (`200`, its code
 * in `message`): not connected, its grant ended — the hub says it — or anything else, the provider unavailable now. An
 * answer of another shape is `undefined` (a failed read).
 */
export function mapDoctorProviderCalendars(
	envelope: ApiSessionEnvelope<unknown>
): DoctorProviderCalendarsAnswer | undefined {
	if (envelope.status === 'error') {
		return { calendars: null, refused: keyed(LIST_REFUSALS, envelope.message) ?? 'unavailable' };
	}
	if (!Array.isArray(envelope.data)) return undefined;
	const calendars: DoctorProviderCalendarFacts[] = [];
	for (const entry of envelope.data.slice(0, MAX_CALENDARS)) {
		const row = record(entry);
		const read = calendar(row);
		if (!row || !read || calendars.some((known) => known.ref === read.ref)) continue;
		calendars.push({
			...read,
			canWrite: row.canWrite === true,
			isRead: row.isReadSelected === true,
			isWrite: row.isWriteSelected === true
		});
	}
	return { calendars, refused: null };
}

/**
 * 🔴 D-W53-100.3 · U-65.6: the provider's consent page the whole page leaves for — ONLY an `https` address of the
 * provider's own host (`DOCTOR_CALENDAR_CONSENT_HOSTS`), without a user or a password in it; anything else (a refusal of
 * the module, another host, another scheme, no address) leaves for nothing.
 */
export function mapDoctorCalendarStart(
	envelope: ApiSessionEnvelope<unknown>,
	provider: DoctorCalendarSyncProvider
): DoctorCalendarStart {
	const address = record(envelope.data)?.authorizationUrl;
	if (envelope.status === 'error' || typeof address !== 'string') return { url: null };
	if (address.length > MAX_CONSENT_URL) return { url: null };
	try {
		const url = new URL(address);
		const own =
			url.protocol === 'https:' &&
			url.hostname === DOCTOR_CALENDAR_CONSENT_HOSTS[provider] &&
			url.username === '' &&
			url.password === '';
		return { url: own ? url.href : null };
	} catch {
		return { url: null };
	}
}

/** 🔴 U-65.6: what a write of a connection answered — its code from the server's closed list (`data.code`, else `message`). */
export function mapDoctorCalendarAction(
	envelope: ApiSessionEnvelope<unknown>
): DoctorCalendarActionCode | null {
	return oneOf(ACTION_CODES, record(envelope.data)?.code) ?? oneOf(ACTION_CODES, envelope.message);
}

/**
 * 🔴 D-W53-98.1 · U-65.6: the body of a selection — ONLY refs of 32 hex, each once, at most 50 read, and the one written to;
 * nothing else of a calendar (never a name, never an id). `null` when it is no selection the server would take.
 */
export function toDoctorCalendarSelectionBody(
	selection: DoctorCalendarSelection
): Record<string, unknown> | null {
	const reads = [...new Set(selection.readRefs)].filter((value) => ref(value) !== null);
	const write = ref(selection.writeRef);
	if (
		!write ||
		reads.length === 0 ||
		reads.length > DOCTOR_CALENDAR_READ_LIMIT ||
		!reads.includes(write)
	)
		return null;
	return { readCalendarRefs: reads, writeCalendarRef: write };
}
