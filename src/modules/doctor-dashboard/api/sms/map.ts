import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';
import { readInstant } from '$shared/lib/instant';
import type {
	DoctorSmsAccountFacts,
	DoctorSmsBalanceFacts,
	DoctorSmsLedgerEntryFacts,
	DoctorSmsLedgerPageFacts,
	DoctorSmsPackageFacts,
	DoctorSmsSettingsFacts,
	DoctorSmsStatus,
	DoctorSmsSwitch,
	DoctorSmsSwitchesChange,
	DoctorSmsSwitchesFacts,
	DoctorSmsTemplateKey
} from './types';

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** 🔴 U-65.6: the switch only when the answer says `true`; anything else is «κλειστό» (no SMS promised). */
export function mapDoctorSmsSettings(
	view: ApiResponseData<'getMyNotificationSettings', 200> | null | undefined
): DoctorSmsSettingsFacts {
	return { confirmed: record(view)?.smsPatientConfirmed === true };
}

// More units than any package holds is no answer of the contract's.
const MAX_UNITS = 10_000_000;
const units = (value: unknown): number | null =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_UNITS
		? value
		: null;

/** The units left as a whole number of 0 or more; a broken answer is `null` (the summary then names no number). */
export function mapDoctorSmsBalance(
	view: ApiResponseData<'getMySmsBalance', 200> | null | undefined
): DoctorSmsBalanceFacts | null {
	const remaining = units(record(view)?.remainingUnits);
	return remaining === null ? null : { remaining };
}

// The contract's words, total over their types: a word the page gains or loses does not compile here.
const SWITCH_FIELDS = {
	confirmed: 'smsPatientConfirmed',
	rescheduled: 'smsPatientRescheduled',
	rejectedOrExpired: 'smsPatientRejectedOrExpired',
	canceledByDoctor: 'smsPatientCanceledByDoctor'
} as const satisfies Record<DoctorSmsSwitch, string>;
export const DOCTOR_SMS_SWITCHES = Object.keys(SWITCH_FIELDS) as DoctorSmsSwitch[];

// A reminder is hours before a visit: a whole number of them, at most a week; the server offers a handful.
const MAX_REMINDER_HOURS = 168;
const MAX_REMINDER_OPTIONS = 12;
const hour = (value: unknown): number | null =>
	typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_REMINDER_HOURS
		? value
		: null;
/** Each hour once, ascending; anything that is no hour is left out. */
const hoursOf = (value: unknown): number[] =>
	[
		...new Set(
			list(value).flatMap((entry) => {
				const read = hour(entry);
				return read === null ? [] : [read];
			})
		)
	].sort((a, b) => a - b);

/**
 * 🔴 D-W53-104.3 · U-65.6 (`w53-b8` §7, D-W53-102.7): the four switches (each on only when the answer says `true`), the
 * hours the server offers (whole hours of a week at most, each once, ascending, a dozen at most) and the reminder's hours
 * — only those among the offered ones: an hour the server does not offer is left out (D-W53-104.3 «αγνοείται»). An answer
 * that is no object is `null` (a failed read).
 */
export function mapDoctorSmsSwitches(view: unknown): DoctorSmsSwitchesFacts | null {
	const read = record(view);
	if (!read) return null;
	const reminderOptions = hoursOf(read.reminderOffsetOptionsHours).slice(0, MAX_REMINDER_OPTIONS);
	return {
		confirmed: read[SWITCH_FIELDS.confirmed] === true,
		rescheduled: read[SWITCH_FIELDS.rescheduled] === true,
		rejectedOrExpired: read[SWITCH_FIELDS.rejectedOrExpired] === true,
		canceledByDoctor: read[SWITCH_FIELDS.canceledByDoctor] === true,
		reminderHours: hoursOf(read.smsPatientReminderOffsetsHours).filter((entry) =>
			reminderOptions.includes(entry)
		),
		reminderOptions
	};
}

/**
 * 🔴 D-W53-104.6 · U-65.6 (mass assignment): the body of ONE press — the one field it names and nothing else; the reminder
 * only as whole hours of a week, each once, ascending (the server keeps them so, and refuses any it does not offer, 422).
 */
export function toDoctorSmsSwitchesBody(
	change: DoctorSmsSwitchesChange
): ApiRequestBody<'updateMyNotificationSettings'> {
	switch (change.field) {
		case 'reminderHours':
			return { smsPatientReminderOffsetsHours: hoursOf(change.hours) };
		case 'confirmed':
			return { smsPatientConfirmed: change.on === true };
		case 'rescheduled':
			return { smsPatientRescheduled: change.on === true };
		case 'rejectedOrExpired':
			return { smsPatientRejectedOrExpired: change.on === true };
		case 'canceledByDoctor':
			return { smsPatientCanceledByDoctor: change.on === true };
	}
}

// An opaque id of the server's (a UUID; a few more letters a page never draws).
const ID = /^[A-Za-z0-9-]{1,64}$/u;
const idOf = (value: unknown): string | null =>
	typeof value === 'string' && ID.test(value) ? value : null;

function mapPackage(view: unknown): DoctorSmsPackageFacts | null {
	const read = record(view);
	if (!read) return null;
	const id = idOf(read.id);
	const total = units(read.units);
	const remaining = units(read.remainingUnits);
	const grantedAt = readInstant(read.grantedAt);
	// An end or a revocation that is no instant is no fact: the package is left out rather than called endless.
	const expiresAt = read.expiresAt === null ? null : readInstant(read.expiresAt);
	const revokedAt = read.revokedAt === null ? null : readInstant(read.revokedAt);
	if (id === null || total === null || remaining === null || grantedAt === null) return null;
	if (
		(read.expiresAt !== null && expiresAt === null) ||
		(read.revokedAt !== null && revokedAt === null)
	) {
		return null;
	}
	return { id, units: total, remaining, grantedAt, expiresAt, revokedAt };
}

// The server's bound of `packages` (D-W53-102.2), and of the active ones.
const MAX_PACKAGES = 100;
const packagesOf = (value: unknown): DoctorSmsPackageFacts[] => {
	const seen = new Set<string>();
	return list(value)
		.flatMap((entry) => {
			const read = mapPackage(entry);
			if (!read || seen.has(read.id)) return [];
			seen.add(read.id);
			return [read];
		})
		.slice(0, MAX_PACKAGES);
};

/**
 * 🔴 D-W53-104.3 / 104.4 · U-65.6 (`w53-b8` §7, `SmsBalanceView`): the units left, the active packages, every package and
 * this month's SMS and units — whole numbers, instants with their zone, each package once; a package the page cannot say
 * whole is left out; a month's count that is no number reads 0. An answer without the units left is `null` (a failed read:
 * the page never names a balance the server did not say).
 */
export function mapDoctorSmsAccount(view: unknown): DoctorSmsAccountFacts | null {
	const read = record(view);
	const remaining = units(read?.remainingUnits);
	if (!read || remaining === null) return null;
	return {
		remaining,
		active: packagesOf(read.activePackages),
		packages: packagesOf(read.packages),
		sentThisMonth: units(read.sentThisMonth) ?? 0,
		unitsThisMonth: units(read.unitsChargedThisMonth) ?? 0
	};
}

const TEMPLATES = {
	APPOINTMENT_CONFIRMED_PATIENT: true,
	APPOINTMENT_RESCHEDULED_PATIENT: true,
	APPOINTMENT_REJECTED_PATIENT: true,
	APPOINTMENT_EXPIRED_PATIENT: true,
	APPOINTMENT_CANCELED_BY_DOCTOR_PATIENT: true,
	APPOINTMENT_REMINDER_PATIENT: true,
	APPOINTMENT_REQUESTED_DOCTOR: true,
	APPOINTMENT_CANCELED_BY_PATIENT_DOCTOR: true,
	ERP_RECEIPT_PATIENT: true
} as const satisfies Record<DoctorSmsTemplateKey, true>;
const STATUSES = { SENT: true, FAILED: true, SKIPPED: true } as const satisfies Record<
	DoctorSmsStatus,
	true
>;
const wordOf = <Word extends string>(table: Record<Word, true>, value: unknown): Word | null =>
	typeof value === 'string' && Object.hasOwn(table, value) ? (value as Word) : null;

// 🔴 U-169: the recipient as the server keeps it hidden (`***78`): stars and a few digits, nothing else drawn.
const MASK = /^\*{1,8}\d{1,4}$/u;
// A line never costs more units than a long SMS has parts.
const MAX_LINE_UNITS = 20;

function mapEntry(view: unknown): DoctorSmsLedgerEntryFacts | null {
	const read = record(view);
	if (!read) return null;
	const id = idOf(read.id);
	const status = wordOf(STATUSES, read.status);
	const charged = units(read.unitsCharged);
	const sentAt = readInstant(read.sentAt);
	if (id === null || status === null || charged === null || charged > MAX_LINE_UNITS) return null;
	if (sentAt === null) return null;
	return {
		id,
		template: wordOf(TEMPLATES, read.templateKey),
		recipient:
			typeof read.recipientMasked === 'string' && MASK.test(read.recipientMasked)
				? read.recipientMasked
				: null,
		status,
		units: charged,
		sentAt
	};
}

// The server's largest page (`listPageSizeMax`), and the opaque cursor's alphabet (base64url).
const MAX_PAGE = 100;
const CURSOR = /^[A-Za-z0-9_-]{1,512}$/u;

/**
 * 🔴 D-W53-104.4 · U-65.6 · U-169 (`w53-b8` §7, `SmsLedgerPageView`, D-W53-102.1): one page of the history — a line only
 * whole (an id, a status of the closed list, the units, an instant); a kind out of the list is «SMS» (`template: null`),
 * a recipient that is no mask is none; each line once, a hundred at most; the next cursor only in its own alphabet. Never
 * the line's package, subject or parts (the page needs none), never a reason.
 */
export function mapDoctorSmsLedgerPage(view: unknown): DoctorSmsLedgerPageFacts {
	const read = record(view);
	const seen = new Set<string>();
	const items = list(read?.items)
		.flatMap((entry) => {
			const line = mapEntry(entry);
			if (!line || seen.has(line.id)) return [];
			seen.add(line.id);
			return [line];
		})
		.slice(0, MAX_PAGE);
	const cursor = typeof read?.nextCursor === 'string' ? read.nextCursor : '';
	return { items, nextCursor: CURSOR.test(cursor) ? cursor : null };
}
