import { isUuid } from '$shared/lib/ids';
import { staffRoles, type StaffRole } from '$shared/state/session';
import type {
	StaffAccountFacts,
	StaffDeviceBrowser,
	StaffDeviceSystem,
	StaffPhoneSetup,
	StaffSessionFacts
} from './types';

const SYSTEMS = ['IOS', 'IPADOS', 'ANDROID', 'MACOS', 'WINDOWS', 'LINUX'] as const;
const BROWSERS = ['CHROME', 'SAFARI', 'FIREFOX', 'EDGE'] as const;
/** The server lists at most its 50 newest sessions; a longer answer is cut there. */
const SESSIONS_CAP = 50;
const TEXT_CAP = 320;
const CODES_CAP = 8;
const RECOVERY_CODE = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/u;
const BASE32 = /^[A-Z2-7]{16,128}$/u;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

const wordOf = <Word extends string>(words: readonly Word[], value: unknown): Word | 'OTHER' =>
	words.find((word) => word === value) ?? 'OTHER';

/** A text of the server, trimmed and bounded; empty or not a text is none. */
export function readStaffText(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	return value.trim().slice(0, TEXT_CAP) || null;
}

/** An instant the server wrote (ISO), in milliseconds; anything that does not parse is none. */
export function readStaffInstant(value: unknown): number | null {
	const instant = typeof value === 'string' ? Date.parse(value) : NaN;
	return Number.isFinite(instant) ? instant : null;
}

/** One of the team's three roles; a role this build cannot name is none. */
export function readStaffRole(value: unknown): StaffRole | null {
	return staffRoles.find((role) => role === value) ?? null;
}

/** A count of recovery codes left: a whole number from 0 to the eight there are, else none. */
export function readRecoveryCodesLeft(value: unknown): number | null {
	return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= CODES_CAP
		? value
		: null;
}

/**
 * The devices of a member as facts: an entry whose id is not the server's, or told twice, is dropped; a word outside
 * the vocabularies is `OTHER`; at most one is the device asking, and it comes first.
 */
export function mapStaffSessions(entries: unknown): StaffSessionFacts[] {
	const seen = new Set<string>();
	const sessions = (Array.isArray(entries) ? entries : [])
		.slice(0, SESSIONS_CAP)
		.flatMap((entry) => {
			if (!isRecord(entry)) return [];
			const { sessionId } = entry;
			if (typeof sessionId !== 'string' || !isUuid(sessionId) || seen.has(sessionId)) return [];
			seen.add(sessionId);
			return [
				{
					sessionId,
					current: entry.current === true,
					lastActiveAt: readStaffInstant(entry.lastActiveAt),
					system: wordOf<Exclude<StaffDeviceSystem, 'OTHER'>>(SYSTEMS, entry.os),
					browser:
						entry.browser === null || entry.browser === undefined
							? null
							: wordOf<Exclude<StaffDeviceBrowser, 'OTHER'>>(BROWSERS, entry.browser)
				}
			];
		});
	const here = sessions.findIndex((session) => session.current);
	if (here < 0) return sessions;
	return [
		sessions[here],
		...sessions
			.filter((_, index) => index !== here)
			.map((session) => ({ ...session, current: false }))
	];
}

/** The live sessions of my own account (`GET /auth/sessions/me`); `null` for an answer with no list. */
export function mapMyStaffSessions(answer: unknown): StaffSessionFacts[] | null {
	if (!isRecord(answer) || !Array.isArray(answer.sessions)) return null;
	return mapStaffSessions(answer.sessions);
}

/** Who I am in the team; `null` for an answer with no account of the server's. */
export function mapStaffAccount(answer: unknown): StaffAccountFacts | null {
	if (!isRecord(answer)) return null;
	const { tenantUserId } = answer;
	if (typeof tenantUserId !== 'string' || !isUuid(tenantUserId)) return null;
	return {
		tenantUserId,
		role: readStaffRole(answer.role),
		firstName: readStaffText(answer.firstName),
		lastName: readStaffText(answer.lastName),
		maskedEmail: readStaffText(answer.loginEmailMasked),
		secondStepSince: readStaffInstant(answer.secondStepSince),
		recoveryCodesLeft: readRecoveryCodesLeft(answer.recoveryCodesLeft)
	};
}

/** What the new phone scans; `null` when any of the three parts is missing or is not what an authenticator reads. */
export function mapStaffPhoneSetup(answer: unknown): StaffPhoneSetup | null {
	if (!isRecord(answer)) return null;
	const { ticket, secret, otpauthUri } = answer;
	if (typeof ticket !== 'string' || !ticket) return null;
	if (typeof secret !== 'string' || !BASE32.test(secret)) return null;
	if (typeof otpauthUri !== 'string' || !otpauthUri.startsWith('otpauth://totp/')) return null;
	return { ticket, secret, otpauthUri };
}

/** The eight codes of need, shown once; `null` unless all eight are in the server's shape. */
export function mapRecoveryCodes(answer: unknown): string[] | null {
	if (!isRecord(answer) || !Array.isArray(answer.recoveryCodes)) return null;
	const codes = answer.recoveryCodes.filter(
		(code): code is string => typeof code === 'string' && RECOVERY_CODE.test(code)
	);
	return codes.length === CODES_CAP && answer.recoveryCodes.length === CODES_CAP ? codes : null;
}
