import { isUuid } from '$shared/lib/ids';
import { readInstant } from '$shared/lib/instant';
import type {
	StaffSmsLedgerEntryFacts,
	StaffSmsLedgerPageFacts,
	StaffSmsPackageFacts,
	StaffSmsSkipReason,
	StaffSmsStatus,
	StaffSmsTemplate
} from './types';

// More units than any package holds, more packages than a doctor has, a longer page than the server gives: no answer.
const MAX_UNITS = 10_000_000;
const MAX_PACKAGES = 500;
const MAX_PAGE = 100;
const MAX_LINE_UNITS = 20;
const MAX_NAME = 200;
const MAX_NOTE = 500;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

function textOf(value: unknown, max: number): string | null {
	if (typeof value !== 'string') return null;
	return value.trim().slice(0, max) || null;
}

const unitsOf = (value: unknown): number | null =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_UNITS
		? value
		: null;

/** An instant that may be missing: `null` when nothing is written, `undefined` when what is written is no instant. */
const maybeInstant = (value: unknown): string | null | undefined =>
	(value ?? null) === null ? null : (readInstant(value) ?? undefined);

/**
 * U-65.6: one package field by field. An end or a revocation that is no instant makes it no package: read without them
 * it would look endless, and its units would count as the doctor's.
 */
export function mapStaffSmsPackage(view: unknown): StaffSmsPackageFacts | null {
	if (!isRecord(view)) return null;
	const { id } = view;
	const units = unitsOf(view.units);
	const remaining = unitsOf(view.remainingUnits);
	const grantedAt = readInstant(view.grantedAt);
	const expiresAt = maybeInstant(view.expiresAt);
	const revokedAt = maybeInstant(view.revokedAt);
	if (typeof id !== 'string' || !isUuid(id) || !grantedAt) return null;
	if (units === null || remaining === null) return null;
	if (expiresAt === undefined || revokedAt === undefined) return null;
	return {
		id,
		units,
		remaining,
		grantedAt,
		expiresAt,
		revokedAt,
		note: textOf(view.note, MAX_NOTE),
		grantedByName: textOf(view.grantedByName, MAX_NAME),
		revokedByName: textOf(view.revokedByName, MAX_NAME)
	};
}

/**
 * Every package of the doctor, newest first. 🔴 One the page cannot read makes the whole answer `null` (a failed read):
 * the balance is their sum, and a sum with one missing is a wrong number.
 */
export function mapStaffSmsPackages(view: unknown): StaffSmsPackageFacts[] | null {
	if (!Array.isArray(view) || view.length > MAX_PACKAGES) return null;
	const seen = new Set<string>();
	const packages: StaffSmsPackageFacts[] = [];
	for (const entry of view) {
		const read = mapStaffSmsPackage(entry);
		if (!read) return null;
		if (seen.has(read.id)) continue;
		seen.add(read.id);
		packages.push(read);
	}
	return packages.sort((a, b) => Date.parse(b.grantedAt) - Date.parse(a.grantedAt));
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
} as const satisfies Record<StaffSmsTemplate, true>;
const STATUSES = { SENT: true, FAILED: true, SKIPPED: true } as const satisfies Record<
	StaffSmsStatus,
	true
>;
const REASONS = {
	NO_SMS_UNITS: true,
	DOCTOR_PHONE_UNVERIFIED: true,
	RECIPIENT_ADDRESS_MISSING: true,
	SMS_SUBJECT_DAILY_LIMIT: true,
	SMS_PATIENT_DAILY_LIMIT: true,
	RECIPIENT_OPTED_OUT: true,
	REMINDER_EXPIRED: true
} as const satisfies Record<StaffSmsSkipReason, true>;
const wordOf = <Word extends string>(table: Record<Word, true>, value: unknown): Word | null =>
	typeof value === 'string' && Object.hasOwn(table, value) ? (value as Word) : null;

// 🔴 U-169: the recipient only as the server hides it (`***78`): stars and a few digits, nothing else is ever drawn.
const MASK = /^\*{1,8}\d{1,4}$/u;

function mapEntry(view: unknown): StaffSmsLedgerEntryFacts | null {
	if (!isRecord(view)) return null;
	const { id, recipientMasked } = view;
	const status = wordOf(STATUSES, view.status);
	const units = unitsOf(view.unitsCharged);
	const sentAt = readInstant(view.sentAt);
	if (typeof id !== 'string' || !isUuid(id) || !status || !sentAt) return null;
	if (units === null || units > MAX_LINE_UNITS) return null;
	return {
		id,
		template: wordOf(TEMPLATES, view.templateKey),
		recipient:
			typeof recipientMasked === 'string' && MASK.test(recipientMasked) ? recipientMasked : null,
		status,
		// The provider's own words of a failed SMS (`error`) are no reason of the page's: never drawn.
		reason: status === 'SKIPPED' ? wordOf(REASONS, view.error) : null,
		units,
		sentAt
	};
}

// The cursor's own alphabet (base64url): anything else is no cursor to send back.
const CURSOR = /^[A-Za-z0-9_-]{1,512}$/u;

/** One page of the lines, each once and only whole; `null` for an answer with no list. */
export function mapStaffSmsLedgerPage(view: unknown): StaffSmsLedgerPageFacts | null {
	if (!isRecord(view) || !Array.isArray(view.items)) return null;
	const seen = new Set<string>();
	const items = view.items.slice(0, MAX_PAGE).flatMap((entry) => {
		const line = mapEntry(entry);
		if (!line || seen.has(line.id)) return [];
		seen.add(line.id);
		return [line];
	});
	const { nextCursor } = view;
	return {
		items,
		nextCursor: typeof nextCursor === 'string' && CURSOR.test(nextCursor) ? nextCursor : null
	};
}
