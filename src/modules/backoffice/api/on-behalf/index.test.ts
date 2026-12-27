import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpSessionGet, httpSessionPost, type OnBehalfCall } from '$shared/lib/http';
import { forgetStaffSession, onStaffSessionEnded } from '$modules/backoffice/api/client';
import { judgeOnBehalfCall, openDoctorAccount } from '.';

/* Wave 7.2 · screens 150, 151 (`api-contract.md` §Η.2): the closed list, and the team's session around it. */

const ID = '0193f000-0000-7000-8000-00000000000a';
const judged = (words: string) => {
	const [method, path] = words.split(' ');
	return judgeOnBehalfCall({ method: method as OnBehalfCall['method'], path });
};

describe('whose a call is while a doctor’s pages are open', () => {
	it.each([
		'GET /doctor/onboarding',
		'POST /doctor/onboarding/start',
		'POST /doctor/onboarding/complete',
		'PUT /doctor/onboarding/notification-email',
		'GET /doctor/me/profile',
		'GET /doctor/activation/readiness',
		'PATCH /doctor/profile/base',
		`DELETE /doctor/profile/images/${ID}`,
		`PATCH /doctor/profile/offices/${ID}/images/${ID}`,
		'PUT /doctor-service/doctor-services/order',
		`PUT /availability/availabilities/${ID}/days/2026-12-31`,
		`POST /availability/availabilities/${ID}/schedule/outside-appointments`,
		'GET /professional/professionals',
		'POST /location/address-search/suggestions'
	])('%s is the doctor’s', (call) => expect(judged(call)).toBe('account'));

	it.each([
		'GET /auth/staff/me',
		`GET /doctor/backoffice/doctors/${ID}`,
		`POST /doctor/activation/${ID}/verification`,
		`GET /license/doctors/${ID}/licenses`,
		'GET /staff-history',
		'GET /notification/backoffice/sms-packages'
	])('%s stays the team’s own', (call) => expect(judged(call)).toBe('own'));

	it.each([
		'POST /doctor/profile/terms/accept',
		'POST /doctor/onboarding/notification-email/verify',
		'POST /doctor/onboarding/notification-email/verification-code',
		'GET /doctor/me/dashboard',
		'GET /doctor/me/licences',
		'GET /calendar-sync/connection',
		'GET /notification/settings/me',
		'PUT /user/me',
		'DELETE /doctor/profile/base',
		`GET /doctor/profile/offices/${ID}/`,
		`GET /doctor/profile/offices/${ID}/../../me/dashboard`,
		'GET /doctor/profile/offices//images'
	])('🔴 %s may not be made', (call) => expect(judged(call)).toBe('refused'));
});

describe('through the team’s session', () => {
	let asked: { call: string; account: string | undefined }[] = [];
	let close = () => {};
	beforeEach(() => {
		asked = [];
		forgetStaffSession();
	});
	afterEach(async () => {
		close();
		await new Promise((done) => setTimeout(done, 5));
		vi.unstubAllGlobals();
	});
	function serve(status: (path: string) => number) {
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url: string, init: RequestInit) => {
				const path = new URL(url).pathname.replace(/^.*\/api\/v1/u, '');
				const headers = init.headers as Record<string, string>;
				asked.push({ call: `${init.method} ${path}`, account: headers['X-Doctor-Account'] });
				return new Response(JSON.stringify({ data: {}, errorCode: 'EC401' }), {
					status: status(path)
				});
			})
		);
	}
	const visit = (onWritten = () => {}) => {
		close = openDoctorAccount({
			tenantUserId: ID,
			busy: () => false,
			onOpen: () => {},
			onWritten
		});
	};

	it('🔴 the one renewal goes first, as the member’s own, and once for calls made together', async () => {
		serve(() => 200);
		visit();
		await Promise.all([httpSessionGet('/doctor/onboarding'), httpSessionGet('/doctor/me/profile')]);
		expect(asked).toEqual([
			{ call: 'GET /auth/staff/me', account: undefined },
			{ call: 'GET /doctor/onboarding', account: ID },
			{ call: 'GET /doctor/me/profile', account: ID }
		]);
	});

	it('a 401 reaches the frame, once', async () => {
		serve((path) => (path === '/auth/staff/me' ? 200 : 401));
		visit();
		const ended = vi.fn();
		const stop = onStaffSessionEnded(ended);
		await expect(httpSessionGet('/doctor/onboarding')).rejects.toMatchObject({ status: 401 });
		expect(ended).toHaveBeenCalledOnce();
		stop();
	});

	it('a search and a question change nothing; a step of the sign-up does', async () => {
		serve(() => 200);
		const onWritten = vi.fn();
		visit(onWritten);
		await httpSessionPost('/location/address-search/suggestions', { body: {} });
		await httpSessionPost('/availability/vacations/outside-appointments', { body: {} });
		expect(onWritten).not.toHaveBeenCalled();
		await httpSessionPost('/doctor/onboarding/basic-info', { body: {} });
		expect(onWritten).toHaveBeenCalledOnce();
	});
});
