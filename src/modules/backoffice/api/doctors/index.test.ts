import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	approveStaffDoctor,
	banStaffDoctorAccount,
	getStaffDoctor,
	listStaffDoctors,
	mapStaffDoctorCard,
	mapStaffDoctorReadiness,
	mapStaffDoctorRow,
	mapStaffDoctorsPage,
	readStaffDoctorWriteFailure,
	unbanStaffDoctorAccount,
	withdrawStaffDoctorApproval
} from '.';
import {
	sampleAccountId,
	sampleBlocker,
	sampleDoctorCard,
	sampleDoctorId,
	sampleDoctorRow,
	sampleLicense,
	sampleReadiness
} from './doctors.sample';

/* Wave 7.2 · the doctors of the backoffice at the wire (`api-contract.md` §Δ, §Ζ). Made-up people and ids only. */

const ID = sampleDoctorId(1);
const ACCOUNT = sampleAccountId(1);

type Call = { method: string; path: string; search: URLSearchParams; body: unknown };
let calls: Call[] = [];

function serve(data: unknown) {
	calls = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string, init: RequestInit = {}) => {
			const url = new URL(String(input));
			if (!url.pathname.endsWith('/auth/staff/me')) {
				calls.push({
					method: init.method ?? 'GET',
					path: url.pathname.replace(/^.*\/api\/v1/u, ''),
					search: url.searchParams,
					body: init.body ? JSON.parse(String(init.body)) : undefined
				});
			}
			return new Response(JSON.stringify({ status: 'success', message: '', data }), {
				status: 200
			});
		})
	);
}

beforeEach(forgetStaffSession);
afterEach(() => vi.unstubAllGlobals());

describe('the calls', () => {
	it('the list: the choice, the words and the page, nothing that was not asked', async () => {
		serve({ items: [], nextCursor: null, counts: {} });
		await listStaffDoctors({ view: 'all', q: '', limit: 20 });
		await listStaffDoctors({ view: 'expiring', q: 'αλε', limit: 20, cursor: 'c2' });
		expect(calls[0].path).toBe('/doctor/backoffice/doctors');
		expect(Object.fromEntries(calls[0].search)).toEqual({ view: 'all', limit: '20' });
		expect(Object.fromEntries(calls[1].search)).toEqual({
			view: 'expiring',
			q: 'αλε',
			limit: '20',
			cursor: 'c2'
		});
	});

	it('the card, the approval and its withdrawal, the ban and its lifting', async () => {
		serve(sampleDoctorCard(1));
		expect((await getStaffDoctor(ID))?.name).toBe('Νίκος Αλεξίου');
		await approveStaffDoctor(ID, '');
		await approveStaffDoctor(ID, 'Έλεγχος άδειας άσκησης');
		await withdrawStaffDoctorApproval(ID, 'Έληξε η ασφάλεια');
		await banStaffDoctorAccount(ACCOUNT, 'Ψεύτικα στοιχεία');
		await unbanStaffDoctorAccount(ACCOUNT, 'Διορθώθηκαν');
		expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toEqual([
			{ method: 'GET', path: `/doctor/backoffice/doctors/${ID}`, body: undefined },
			{ method: 'POST', path: `/doctor/activation/${ID}/verification`, body: {} },
			{
				method: 'POST',
				path: `/doctor/activation/${ID}/verification`,
				body: { verificationNote: 'Έλεγχος άδειας άσκησης' }
			},
			{
				method: 'DELETE',
				path: `/doctor/activation/${ID}/verification`,
				body: { reason: 'Έληξε η ασφάλεια' }
			},
			{
				method: 'PUT',
				path: `/auth/bans/user/${ACCOUNT}`,
				body: { type: 'PERMANENTLY', reason: 'Ψεύτικα στοιχεία' }
			},
			{
				method: 'DELETE',
				path: `/auth/bans/user/${ACCOUNT}`,
				body: { reason: 'Διορθώθηκαν' }
			}
		]);
	});
});

describe('the answer, field by field (U-65.6)', () => {
	it('a row as facts; a photo of the API is an address of the API', () => {
		expect(mapStaffDoctorRow(sampleDoctorRow(1, { avatarUrl: '/images/d1.webp' }))).toEqual({
			doctorId: ID,
			tenantUserId: ACCOUNT,
			name: 'Νίκος Αλεξίου',
			specialty: 'Καρδιολόγος',
			city: 'Αθήνα',
			avatarUrl: expect.stringMatching(/^https?:\/\/[^/]+\/images\/d1\.webp$/u),
			approval: 'approved',
			marketplace: {
				state: 'active',
				startsAt: '2026-10-10T21:00:00.000Z',
				endsAt: '2027-10-10T20:59:59.000Z'
			},
			payments: null,
			banned: false,
			registeredAt: '2026-12-03T09:00:00.000Z',
			completedAt: '2026-12-23T09:00:00.000Z'
		});
	});

	it('a word this build does not know is none, never a guess', () => {
		const row = mapStaffDoctorRow(
			sampleDoctorRow(1, {
				approval: 'on-hold',
				marketplace: sampleLicense('paused'),
				payments: { state: 'active' },
				banned: 'yes',
				name: ' '
			})
		);
		expect(row).toMatchObject({
			approval: null,
			marketplace: null,
			payments: null,
			banned: false,
			name: null
		});
	});

	it('a page: only rows that can be opened, each doctor once, counts from zero', () => {
		const page = mapStaffDoctorsPage({
			items: [
				sampleDoctorRow(1),
				sampleDoctorRow(1),
				sampleDoctorRow(2, { doctorId: '../../x' }),
				null,
				sampleDoctorRow(3)
			],
			nextCursor: 'next',
			counts: { waiting: 3, expiring: -1, expired: '2' }
		});
		expect(page.items.map((row) => row.doctorId)).toEqual([ID, sampleDoctorId(3)]);
		expect(page.nextCursor).toBe('next');
		expect(page.counts).toEqual({ waiting: 3, expiring: 0, expired: 0, banned: 0 });
		expect(mapStaffDoctorsPage(null)).toEqual({
			items: [],
			nextCursor: null,
			counts: { waiting: 0, expiring: 0, expired: 0, banned: 0 }
		});
	});

	it('the card: what is no email, mobile, tax number or address of a page is none', () => {
		const card = mapStaffDoctorCard(
			sampleDoctorCard(1, {
				email: 'nikos',
				phone: 'javascript:alert(1)',
				taxNumber: '12345',
				publicSlug: '../admin',
				approvalInfo: null,
				readiness: { blockers: 'none' }
			})
		);
		expect(card).toMatchObject({
			email: null,
			phone: null,
			taxNumber: null,
			publicSlug: null,
			approvalInfo: { at: null, byName: null, note: null },
			readiness: null
		});
		expect(mapStaffDoctorCard({ name: 'Κάποιος' })).toBeNull();
	});

	it('a ban on either side of the card is a ban', () => {
		const ban = { at: '2026-12-20T10:00:00.000Z', reason: 'Ψεύτικα στοιχεία', byName: null };
		expect(mapStaffDoctorCard(sampleDoctorCard(1, { ban }))).toMatchObject({ banned: true, ban });
		expect(mapStaffDoctorCard(sampleDoctorCard(1, { banned: true }))).toMatchObject({
			banned: true,
			ban: null
		});
	});

	it('the readiness: the blockers that say what they block, with the part a sign-up misses', () => {
		const readiness = mapStaffDoctorReadiness(
			sampleReadiness([
				sampleBlocker('OFFICE_MISSING', 'publicVisible'),
				sampleBlocker('ONBOARDING_INCOMPLETE', 'publicVisible', 'professional'),
				sampleBlocker('ONBOARDING_INCOMPLETE', 'publicVisible', 'somethingNew'),
				sampleBlocker('A_NEW_CODE', 'aNewCapability'),
				sampleBlocker('<b>', 'publicVisible')
			])
		);
		expect(readiness?.blockers).toEqual([
			{ code: 'OFFICE_MISSING', capability: 'publicVisible', missing: null },
			{ code: 'ONBOARDING_INCOMPLETE', capability: 'publicVisible', missing: 'professional' },
			{ code: 'ONBOARDING_INCOMPLETE', capability: 'publicVisible', missing: null }
		]);
		expect(readiness?.wants).toEqual({ marketplace: true, payments: false, appointments: true });
	});
});

describe('a refused write', () => {
	it.each([
		[401, 'session'],
		[403, 'forbidden'],
		[404, 'missing'],
		[409, 'conflict'],
		[422, 'invalid'],
		[429, 'rate-limited'],
		[500, 'unknown'],
		[0, 'unknown']
	] as const)('%i ⇒ %s', (status, failure) => {
		expect(readStaffDoctorWriteFailure(new ApiError('x', status, '/x'))).toBe(failure);
	});

	it.each([
		['nobody decides on their own doctor account.', 'own-account'],
		['You cannot ban, change or lift a ban of your own account.', 'own-account'],
		['A member of the backoffice team is removed from the team, not banned.', 'team-member'],
		['Only an ADMIN may modify an account of the backoffice team.', 'team-admin']
	] as const)('🔴 m12: a 403 says whose account it is about — «%s» ⇒ %s', (words, failure) => {
		const refused = (status: number) =>
			readStaffDoctorWriteFailure(new ApiError(`Forbidden: ${words}`, status, '/x', 'EC403'));
		expect(refused(403)).toBe(failure);
		expect(refused(409)).toBe('conflict');
	});

	it('anything that is no answer of the API was decided by nobody', () => {
		expect(readStaffDoctorWriteFailure(new TypeError('x'))).toBe('unknown');
	});
});
