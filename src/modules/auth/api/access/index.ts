import { getTenantSlug } from '$shared/config';
import type {
	AccessCompleteRegistrationResult,
	AccessStartResult,
	AccessVerifyResult
} from '$shared/lib/api-client';
import { httpSessionPost } from '$shared/lib/http';
import {
	readOwedSecondStep,
	type SecondStepAnswer,
	type SecondStepChallenge
} from '$modules/auth/api/second-step';
import type {
	AuthIdentifier,
	AuthIdentitySubmission,
	AuthLegalAcceptance
} from '$modules/auth/types';

const ACCESS_PATH = '/auth/access';

/**
 * Sends a code to an address or a number. The answer is the same whether or not an account exists, so nothing may
 * branch on it to learn that an identifier is registered. 🔴 D-W3-39: `?lang=` the page's, so the code's email is
 * written in it (the precedent of the public reads).
 */
export function startAccess(identifier: AuthIdentifier, lang: string): Promise<AccessStartResult> {
	return httpSessionPost<AccessStartResult>(`${ACCESS_PATH}/start`, {
		params: { lang },
		body: { tenantSlug: getTenantSlug(), ...identifier }
	});
}

/** Sends the pending code again (in the page's language, D-W3-39); `429` while the spacing or the hourly cap lasts. */
export function resendAccessCode(
	identifier: AuthIdentifier,
	lang: string
): Promise<AccessStartResult> {
	return httpSessionPost<AccessStartResult>(`${ACCESS_PATH}/resend`, {
		params: { lang },
		body: { tenantSlug: getTenantSlug(), ...identifier }
	});
}

export type AccessVerifyFacts =
	| { outcome: 'signed-in' }
	| { outcome: 'registration-required'; registrationTicket: string | null }
	| { outcome: 'second-step-required'; secondStep: SecondStepChallenge };

/**
 * `signed-in` sets the session cookies; `registration-required` creates nothing and carries a one-use ticket. Wave 7.1:
 * `second-step-required` is a member of the eDoctor team, with a ticket for the second step and no cookies.
 */
export async function verifyAccessCode(
	identifier: AuthIdentifier,
	code: string
): Promise<AccessVerifyFacts> {
	const answer = await httpSessionPost<AccessVerifyResult | SecondStepAnswer>(
		`${ACCESS_PATH}/verify`,
		{ body: { tenantSlug: getTenantSlug(), ...identifier, code, supportsSecondStep: true } }
	);
	const secondStep = readOwedSecondStep(answer);
	if (secondStep) return { outcome: 'second-step-required', secondStep };
	if (answer.outcome === 'signed-in') return { outcome: 'signed-in' };
	return {
		outcome: 'registration-required',
		registrationTicket: 'registrationTicket' in answer ? answer.registrationTicket : null
	};
}

export type AuthRegistrationInput = AuthIdentitySubmission & {
	language: string;
	legalAcceptance: AuthLegalAcceptance;
	registrationTicket: string;
	password?: string;
};

/** Spends the ticket and creates the account, the session cookies on the answer. */
export function completeAccessRegistration(
	input: AuthRegistrationInput
): Promise<AccessCompleteRegistrationResult> {
	return httpSessionPost<AccessCompleteRegistrationResult>(`${ACCESS_PATH}/complete-registration`, {
		body: { tenantSlug: getTenantSlug(), ...input }
	});
}
