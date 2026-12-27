import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import {
	cancelStaffInvitation,
	changeStaffMemberRole,
	forgetStaffInvitation,
	forgetStaffMember,
	inviteStaffMember,
	keepStaffInvitation,
	keepStaffMember,
	mapStaffInvitation,
	mapStaffMemberDetail,
	mapStaffTeam,
	readStaffTeamFailure,
	removeStaffMember,
	resendStaffInvitation,
	resetStaffMemberSecondStep,
	signStaffMemberOut,
	type StaffInvitationFacts,
	type StaffMemberDetailFacts,
	type StaffTeamFacts
} from '.';
import {
	sampleInvitation,
	sampleInvitationId,
	sampleMember,
	sampleMemberId,
	sampleMembers,
	sampleTeamServer
} from './team.sample';

beforeEach(forgetStaffSession);
afterEach(() => vi.unstubAllGlobals());

describe('backoffice::api::team · the answers read field by field (U-65.6)', () => {
	it('the team: every member and invitation, an unknown role as none, instants as moments', () => {
		const team = mapStaffTeam({
			members: [...sampleMembers(), sampleMember(5, { role: 'OWNER', lastSignInAt: 'x' })],
			invitations: [sampleInvitation(1)]
		});
		expect(team?.members).toHaveLength(5);
		expect(team?.members[0]).toEqual({
			tenantUserId: sampleMemberId(1),
			firstName: 'Ελένη',
			lastName: 'Παππά',
			role: 'ADMIN',
			email: 'eleni@example.gr',
			secondStepSince: Date.parse('2026-11-03T09:00:00.000Z'),
			lastSignInAt: Date.parse('2026-12-26T07:12:00.000Z'),
			isMe: true
		});
		expect(team?.members[4]).toMatchObject({ role: null, lastSignInAt: null });
		expect(team?.invitations[0]).toMatchObject({ state: 'PENDING', role: 'SUPPORT' });
	});

	it('(negative) what is no member, no invitation or told twice stays out; an answer with no list is no team', () => {
		const team = mapStaffTeam({
			members: [
				sampleMember(1),
				sampleMember(1),
				sampleMember(2, { tenantUserId: '../x' }),
				null,
				7
			],
			invitations: [sampleInvitation(1, { state: 'ACCEPTED' }), sampleInvitation(2, { email: ' ' })]
		});
		expect(team?.members).toHaveLength(1);
		expect(team?.invitations).toEqual([]);
		for (const answer of [null, [], {}, { members: 'x' }]) expect(mapStaffTeam(answer)).toBeNull();
		expect(mapStaffInvitation(sampleInvitation(1, { invitationId: 'x' }))).toBeNull();
	});

	it('one member whole: this device first, a device told twice once, a word out of the vocabulary as OTHER, a count that is none', () => {
		const [current, other] = sampleMembers()[0].sessions as Record<string, unknown>[];
		const member = mapStaffMemberDetail(
			sampleMember(1, {
				recoveryCodesLeft: 9,
				sessions: [{ ...other, os: 'BEOS' }, current, current, { sessionId: 'x' }]
			})
		);
		expect(member?.recoveryCodesLeft).toBeNull();
		// 🔴 m11: only the server's own `true` says that another account of the person stays.
		expect(member?.keepsAccount).toBe(false);
		expect(mapStaffMemberDetail(sampleMember(1, { keepsAccount: true }))?.keepsAccount).toBe(true);
		expect(mapStaffMemberDetail(sampleMember(1, { keepsAccount: 'yes' }))?.keepsAccount).toBe(
			false
		);
		expect(member?.sessions).toHaveLength(2);
		expect(member?.sessions[0]).toMatchObject({
			current: true,
			system: 'MACOS',
			browser: 'CHROME'
		});
		expect(member?.sessions[1]).toMatchObject({ current: false, system: 'OTHER' });
	});
});

describe('backoffice::api::team · the calls', () => {
	it('each write is ONE request with the contract’s path and body', async () => {
		const server = sampleTeamServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		const id = sampleMemberId(2);
		await changeStaffMemberRole(id, { role: 'SUPPORT', reason: 'Αλλάζει ομάδα' });
		await resetStaffMemberSecondStep(id, 'Έχασε το κινητό');
		await signStaffMemberOut(id);
		await removeStaffMember(id, 'Έφυγε');
		await inviteStaffMember({
			email: ' Nikos@Example.gr ',
			firstName: ' Νίκος ',
			lastName: 'Δήμου',
			role: 'SUPPORT'
		});
		await resendStaffInvitation(sampleInvitationId(1));
		await cancelStaffInvitation(sampleInvitationId(60));
		expect(server.writes().map(({ method, path, body }) => [method, path, body])).toEqual([
			[
				'PATCH',
				`/auth/staff-team/members/${id}/role`,
				{ role: 'SUPPORT', reason: 'Αλλάζει ομάδα' }
			],
			['POST', `/auth/staff-team/members/${id}/second-step/reset`, { reason: 'Έχασε το κινητό' }],
			['POST', `/auth/staff-team/members/${id}/sign-out`, {}],
			['POST', `/auth/staff-team/members/${id}/remove`, { reason: 'Έφυγε' }],
			[
				'POST',
				'/auth/staff-team/invitations',
				{ email: 'nikos@example.gr', firstName: 'Νίκος', lastName: 'Δήμου', role: 'SUPPORT' }
			],
			['POST', `/auth/staff-team/invitations/${sampleInvitationId(1)}/resend`, {}],
			['POST', `/auth/staff-team/invitations/${sampleInvitationId(60)}/cancel`, {}]
		]);
	});

	it('🔴 U-65.6 (negative): an id that is not the server’s never leaves the page', async () => {
		const fetchSpy = vi.fn();
		vi.stubGlobal('fetch', fetchSpy);
		await expect(removeStaffMember('../bans', 'x')).rejects.toMatchObject({ status: 404 });
		await expect(cancelStaffInvitation('1')).rejects.toMatchObject({ status: 404 });
		expect(fetchSpy).not.toHaveBeenCalled();
	});

	it('why a write was refused, by status and code', () => {
		const refusal = (status: number, code?: string, message = 'Refused') =>
			readStaffTeamFailure(new ApiError(message, status, '/x', code));
		expect(refusal(401, 'EC401')).toBe('session');
		expect(refusal(403, 'EC403')).toBe('forbidden');
		expect(refusal(403, 'USER_LOCKED')).toBe('banned-email');
		expect(refusal(404, 'EC404')).toBe('gone');
		expect(refusal(409, 'EC415')).toBe('taken');
		expect(refusal(409, 'EC409')).toBe('changed');
		expect(refusal(422, 'EC422')).toBe('invalid');
		expect(refusal(422, 'EC422', 'the last ADMIN account cannot lose its ADMIN role.')).toBe(
			'last-admin'
		);
		expect(refusal(429)).toBe('rate-limited');
		expect(refusal(502, 'EC502')).toBe('mail');
		expect(refusal(0)).toBe('unknown');
		expect(readStaffTeamFailure(new Error('x'))).toBe('unknown');
	});
});

describe('backoffice::api::team · the list held follows each write at once', () => {
	const client = new QueryClient();
	const team = () => client.getQueryData<StaffTeamFacts>(backofficeQueryKeys.team());

	it('a role, a removal, a new invitation, one sent again, one cancelled', () => {
		client.setQueryData(
			backofficeQueryKeys.team(),
			mapStaffTeam({ members: sampleMembers(), invitations: [sampleInvitation(1)] })
		);
		keepStaffMember(
			client,
			mapStaffMemberDetail(sampleMember(3, { role: 'ADMIN' })) as StaffMemberDetailFacts
		);
		expect(team()?.members[2].role).toBe('ADMIN');
		expect(client.getQueryData(backofficeQueryKeys.member(sampleMemberId(3)))).toMatchObject({
			role: 'ADMIN'
		});
		forgetStaffMember(client, sampleMemberId(3));
		expect(team()?.members.map((member) => member.tenantUserId)).not.toContain(sampleMemberId(3));
		const fresh = mapStaffInvitation(sampleInvitation(2)) as StaffInvitationFacts;
		keepStaffInvitation(client, fresh);
		const again = mapStaffInvitation(
			sampleInvitation(1, { sentAt: '2026-12-26T13:00:00.000Z' })
		) as StaffInvitationFacts;
		keepStaffInvitation(client, again);
		expect(team()?.invitations).toEqual([fresh, again]);
		forgetStaffInvitation(client, sampleInvitationId(2));
		expect(team()?.invitations).toEqual([again]);
	});
});
