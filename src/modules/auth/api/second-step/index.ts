import { httpSessionPost } from '$shared/lib/http';
import { writeStaffRenewal } from '$shared/storage/staff-session-storage';
import { secondStepTicketSeconds } from '$modules/auth/config/staff';

const SECOND_STEP_PATH = '/auth/second-step';

/** What a member of the team still owes after the first proof: a code of the phone, or to connect one. */
export type SecondStepStage = 'code' | 'setup';

/** 🔴 Screen 140: the one-use ticket between the two steps. It lives in memory only: no address, no storage, no log. */
export type SecondStepChallenge = {
	ticket: string;
	state: SecondStepStage;
	expiresInSeconds: number;
};

/** The phone being connected: the key to type by hand and the address its QR carries. */
export type SecondStepSetup = { secret: string; otpauthUri: string };

const TICKET = /^[A-Za-z0-9_-]{20,200}$/u;
const SECRET = /^[A-Z2-7]{16,128}$/u;
const OTPAUTH = /^otpauth:\/\/totp\/\S{1,1000}$/u;
const RECOVERY_CODE = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/u;
const MAX_TICKET_SECONDS = 3600;

const record = (value: unknown): Record<string, unknown> =>
	typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

/** The `secondStep` of an answer, checked: anything but a ticket of a known kind is none. */
export function readSecondStepChallenge(value: unknown): SecondStepChallenge | null {
	const { ticket, state, expiresInSeconds } = record(value);
	if (typeof ticket !== 'string' || !TICKET.test(ticket)) return null;
	if (state !== 'code' && state !== 'setup') return null;
	const known =
		typeof expiresInSeconds === 'number' &&
		expiresInSeconds > 0 &&
		expiresInSeconds <= MAX_TICKET_SECONDS;
	return { ticket, state, expiresInSeconds: known ? expiresInSeconds : secondStepTicketSeconds };
}

/** The answer of a proven first step that owes a second one: no session, no cookies. */
export type SecondStepAnswer = { outcome: 'second-step-required'; secondStep?: unknown };

/** The ticket an answer of the sign-in carries, `null` for a session; one that owes a step without a ticket is no answer. */
export function readOwedSecondStep(answer: unknown): SecondStepChallenge | null {
	const { outcome, secondStep } = record(answer);
	if (outcome !== 'second-step-required') return null;
	const challenge = readSecondStepChallenge(secondStep);
	if (!challenge) throw new Error('Unreadable second step');
	return challenge;
}

/** The recovery codes of an answer, each only in the shape the server writes (`XXXX-XXXX`). */
export function readRecoveryCodes(value: unknown): string[] {
	return Array.isArray(value)
		? value.filter((code): code is string => typeof code === 'string' && RECOVERY_CODE.test(code))
		: [];
}

/** The key and the QR's address of an answer; one the page could not draw is a failed read, never half a screen. */
export function readSecondStepSetup(value: unknown): SecondStepSetup {
	const { secret, otpauthUri } = record(value);
	if (typeof secret !== 'string' || !SECRET.test(secret)) throw new Error('Unreadable setup key');
	if (typeof otpauthUri !== 'string' || !OTPAUTH.test(otpauthUri)) {
		throw new Error('Unreadable setup address');
	}
	return { secret, otpauthUri };
}

/**
 * An answer that set the session's cookies: the browser keeps WHEN, so the backoffice knows from its first call how old they
 * are (`modules/backoffice/api/client`).
 */
const signedIn = () => writeStaffRenewal(Date.now());

/** The 6 digits of the connected phone; the session's cookies are set on the answer. */
export async function verifySecondStep(ticket: string, code: string): Promise<void> {
	await httpSessionPost<unknown>(`${SECOND_STEP_PATH}/verify`, { body: { ticket, code } });
	signedIn();
}

/** One of the recovery codes in place of the phone; it is spent, and the cookies are set on the answer. */
export async function recoverSecondStep(ticket: string, recoveryCode: string): Promise<void> {
	await httpSessionPost<unknown>(`${SECOND_STEP_PATH}/recovery`, {
		body: { ticket, recoveryCode }
	});
	signedIn();
}

/** The phone to connect. The same ticket always answers the same key, so asking again changes nothing. */
export async function startSecondStepSetup(ticket: string): Promise<SecondStepSetup> {
	return readSecondStepSetup(
		await httpSessionPost<unknown>(`${SECOND_STEP_PATH}/setup/start`, { body: { ticket } })
	);
}

/** The first code of the phone connects it and signs in; the recovery codes come this once and never again. */
export async function confirmSecondStepSetup(ticket: string, code: string): Promise<string[]> {
	const answer = await httpSessionPost<unknown>(`${SECOND_STEP_PATH}/setup/confirm`, {
		body: { ticket, code }
	});
	signedIn();
	return readRecoveryCodes(record(answer).recoveryCodes);
}
