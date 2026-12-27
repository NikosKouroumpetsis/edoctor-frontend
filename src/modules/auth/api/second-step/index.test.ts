import { afterEach, describe, expect, it, vi } from 'vitest';
import { readStaffRenewal } from '$shared/storage/staff-session-storage';
import {
	confirmSecondStepSetup,
	readOwedSecondStep,
	readRecoveryCodes,
	readSecondStepChallenge,
	readSecondStepSetup,
	recoverSecondStep,
	verifySecondStep
} from '.';

const TICKET = 'T'.repeat(48);

function answer(data: unknown) {
	const fetchMock = vi.fn(
		async (input: RequestInfo | URL, init?: RequestInit) =>
			new Response(JSON.stringify({ status: 'success', data, input: String(input), init: !!init }))
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

afterEach(() => {
	vi.unstubAllGlobals();
	window.localStorage.clear();
});

describe('modules/auth api/second-step (wave 7.1, screen 140)', () => {
	it('a ticket is read only whole: its shape, a known state and a lifetime of minutes', () => {
		expect(
			readSecondStepChallenge({ ticket: TICKET, state: 'code', expiresInSeconds: 600 })
		).toEqual({ ticket: TICKET, state: 'code', expiresInSeconds: 600 });
		expect(readSecondStepChallenge({ ticket: TICKET, state: 'setup' })?.expiresInSeconds).toBe(900);
		expect(
			readSecondStepChallenge({ ticket: TICKET, state: 'setup', expiresInSeconds: 1e9 })
				?.expiresInSeconds
		).toBe(900);
		for (const broken of [
			null,
			{},
			{ ticket: 'short', state: 'code' },
			{ ticket: `${TICKET}<`, state: 'code' },
			{ ticket: TICKET, state: 'skip' }
		]) {
			expect(readSecondStepChallenge(broken)).toBeNull();
		}
	});

	it('(negative) an answer that owes a second step without a ticket is no sign-in', () => {
		expect(readOwedSecondStep({ outcome: 'signed-in', tenantUser: { id: 'u' } })).toBeNull();
		expect(readOwedSecondStep({ tenantUser: { id: 'u' } })).toBeNull();
		expect(() => readOwedSecondStep({ outcome: 'second-step-required' })).toThrow();
	});

	it('recovery codes and the phone’s key only in the shapes the server writes', () => {
		expect(readRecoveryCodes(['4F7K-2QXM', 'x', 7, 'H9TD-8WRA'])).toEqual([
			'4F7K-2QXM',
			'H9TD-8WRA'
		]);
		expect(readRecoveryCodes(undefined)).toEqual([]);
		const setup = {
			secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
			otpauthUri: 'otpauth://totp/eDoctor:x@example.gr?secret=JBSWY3DPEHPK3PXP&issuer=eDoctor'
		};
		expect(readSecondStepSetup(setup)).toEqual(setup);
		expect(() => readSecondStepSetup({ ...setup, otpauthUri: 'https://evil.example' })).toThrow();
		expect(() => readSecondStepSetup({ ...setup, secret: 'no' })).toThrow();
	});

	it('m1: each answer that signs in leaves WHEN in the browser, an instant alone; a refused one leaves nothing', async () => {
		for (const signIn of [verifySecondStep, recoverSecondStep, confirmSecondStepSetup]) {
			window.localStorage.clear();
			vi.stubGlobal(
				'fetch',
				vi.fn(async () => new Response('{}', { status: 401 }))
			);
			await expect(signIn(TICKET, '123456')).rejects.toMatchObject({ status: 401 });
			expect(window.localStorage).toHaveLength(0);
			answer({ recoveryCodes: [] });
			await signIn(TICKET, '123456');
			expect(Date.now() - (readStaffRenewal(Date.now()) ?? 0)).toBeLessThan(5_000);
			expect(window.localStorage).toHaveLength(1);
			expect(JSON.stringify({ ...window.localStorage })).not.toContain(TICKET);
		}
	});

	it('🔴 the ticket travels in the body alone, never in an address', async () => {
		const fetchMock = answer({ recoveryCodes: ['4F7K-2QXM'] });
		await verifySecondStep(TICKET, '123456');
		await recoverSecondStep(TICKET, '4F7K-2QXM');
		expect(await confirmSecondStepSetup(TICKET, '123456')).toEqual(['4F7K-2QXM']);
		const sent = fetchMock.mock.calls.map(([input, init]) => ({
			path: new URL(String(input)).pathname.replace(/^\/api\/v1/u, ''),
			search: new URL(String(input)).search,
			body: JSON.parse(String(init?.body))
		}));
		expect(sent).toEqual([
			{ path: '/auth/second-step/verify', search: '', body: { ticket: TICKET, code: '123456' } },
			{
				path: '/auth/second-step/recovery',
				search: '',
				body: { ticket: TICKET, recoveryCode: '4F7K-2QXM' }
			},
			{
				path: '/auth/second-step/setup/confirm',
				search: '',
				body: { ticket: TICKET, code: '123456' }
			}
		]);
	});
});
