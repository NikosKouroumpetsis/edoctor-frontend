import { afterEach, describe, expect, it, vi } from 'vitest';
import { getStaffSelf, mapStaffSelf } from '.';

const view = {
	tenantUserId: 'staff-1',
	role: 'SEMI_ADMIN',
	firstName: 'Ελένη',
	lastName: 'Παππά',
	loginEmailMasked: 'e***i@example.gr',
	session: { idleSeconds: 1800, endsAt: '2026-12-26T20:00:00.000Z' }
};

const reply = (status: number, body: unknown = {}) =>
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => new Response(JSON.stringify(body), { status }))
	);

afterEach(() => vi.unstubAllGlobals());

describe('modules/auth api/staff (wave 7.1, screen 140)', () => {
	it('reads who of the team is here: the role, the name, the hidden address, when the session ends', async () => {
		reply(200, { data: view });
		await expect(getStaffSelf()).resolves.toEqual({
			kind: 'staff',
			staff: {
				tenantUserId: 'staff-1',
				role: 'SEMI_ADMIN',
				firstName: 'Ελένη',
				lastName: 'Παππά',
				maskedLoginEmail: 'e***i@example.gr'
			},
			session: { idleSeconds: 1800, endsAt: '2026-12-26T20:00:00.000Z' }
		});
	});

	it('`403` is «not of the team», `404` a server without a team, `401` a session that is over', async () => {
		for (const [status, kind] of [
			[403, 'none'],
			[404, 'none'],
			[401, 'ended']
		] as const) {
			reply(status);
			await expect(getStaffSelf()).resolves.toEqual({ kind });
		}
	});

	it('(negative) an outage answers nothing', async () => {
		reply(503);
		await expect(getStaffSelf()).rejects.toThrow();
		reply(429);
		await expect(getStaffSelf()).rejects.toThrow();
	});

	it('🔴 U-168 (negative): a whole address is no value, an unknown role no member of the team', () => {
		expect(
			mapStaffSelf({ ...view, loginEmailMasked: 'eleni@example.gr' }).staff.maskedLoginEmail
		).toBeNull();
		for (const broken of [null, {}, { ...view, role: 'PATIENT' }, { ...view, tenantUserId: '' }]) {
			expect(() => mapStaffSelf(broken)).toThrow();
		}
		expect(mapStaffSelf({ ...view, session: { endsAt: 'soon' } }).session).toEqual({
			idleSeconds: 1800,
			endsAt: null
		});
	});
});
