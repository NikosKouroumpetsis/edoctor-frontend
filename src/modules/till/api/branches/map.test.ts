import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import {
	createTillBranch,
	getTillBranches,
	getTillHeadquarters,
	makeTillSeat,
	relocateTillHeadquarters,
	removeTillBranch,
	updateTillBranch
} from './endpoints';
import {
	mapTillBranch,
	mapTillBranchAdded,
	mapTillBranches,
	mapTillHeadquarters,
	toTillBranchCreateBody,
	toTillBranchUpdateBody
} from './map';
import { tillBranchesQuery, tillHeadquartersQuery } from './queries';

// Made-up offices (ids of the server's shape, tied to no doctor).
const SEAT = '0199c000-0000-7000-8000-000000000101';
const SECOND = '0199c000-0000-7000-8000-000000000102';
const THIRD = '0199c000-0000-7000-8000-000000000103';

const row = (officeId: string, branch: number, extra: Record<string, unknown> = {}) => ({
	id: `0199c000-0000-7000-8000-00000000020${branch}`,
	officeId,
	branch,
	taxOffice: 'ΚΕ.ΦΟ.Δ.Ε. Αττικής',
	isHq: branch === 0,
	telephoneNumber: null,
	others: 'Δεν διαβάζεται',
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z',
	officeOpen: true,
	...extra
});

function answer(status: number, body: unknown) {
	const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const ok = (data: unknown) => ({ status: 'success', message: '', data });
const sent = (fetchMock: ReturnType<typeof vi.fn>) => {
	const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
	return {
		url: new URL(url).pathname.replace(/^\/api\/v1/u, ''),
		method: init.method,
		body: init.body ? JSON.parse(String(init.body)) : undefined
	};
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('the tills of the offices (wave 6.1 · screen 100, D-W61-38)', () => {
	it('🔴 D-W61-38 · U-65.6: one till field by field — the office, its number, its tax office, the seat, its phone; no id, no `others`, no dates', () => {
		expect(mapTillBranch(row(SEAT, 0, { telephoneNumber: '210 692 4410' }))).toEqual({
			officeId: SEAT,
			number: 0,
			taxOffice: 'ΚΕ.ΦΟ.Δ.Ε. Αττικής',
			seat: true,
			phone: '210 692 4410',
			officeOpen: true
		});
		expect(mapTillBranch(row(SECOND, 1, { telephoneNumber: '  ' }))?.phone).toBeNull();
		expect(mapTillBranch(row(SECOND, 1, { officeOpen: false }))?.officeOpen).toBe(false);
		// A row without one (older data): «Λείπει η Δ.Ο.Υ.».
		expect(mapTillBranch(row(SECOND, 1, { taxOffice: '' }))?.taxOffice).toBe('');
	});

	it('U-65.6 (negative): no till without an office of the server’s ids and a whole number 0–9999; a word past its bound is none', () => {
		for (const broken of [
			null,
			[],
			'text',
			row('office-1', 1),
			row(SECOND, -1),
			row(SECOND, 10000),
			row(SECOND, 1.5),
			{ ...row(SECOND, 1), branch: '1' }
		]) {
			expect(mapTillBranch(broken as never), JSON.stringify(broken)).toBeNull();
		}
		expect(mapTillBranch(row(SECOND, 9999))?.number).toBe(9999);
		expect(mapTillBranch(row(SECOND, 1, { taxOffice: 'x'.repeat(256) }))?.taxOffice).toBe('');
		expect(mapTillBranch(row(SECOND, 1, { telephoneNumber: '1'.repeat(33) }))?.phone).toBeNull();
	});

	it('🔴 D-W61-38: the list in the server’s order, each office once, a broken row left out', () => {
		expect(
			mapTillBranches([row(SEAT, 0), row('x', 3), row(SECOND, 1), row(SECOND, 2)] as never).map(
				(branch) => [branch.officeId, branch.number]
			)
		).toEqual([
			[SEAT, 0],
			[SECOND, 1]
		]);
		expect(mapTillBranches(null)).toEqual([]);
		expect(mapTillBranches({} as never)).toEqual([]);
	});

	it('🔴 D-W61-32: «Προσθήκη ταμείου» answers its till and how many series it made (a broken count is 0)', () => {
		expect(mapTillBranchAdded({ ...row(THIRD, 2), createdSeries: 6 } as never)).toEqual({
			branch: expect.objectContaining({ officeId: THIRD, number: 2 }),
			createdSeries: 6
		});
		expect(mapTillBranchAdded({ ...row(THIRD, 2), createdSeries: 0 } as never).createdSeries).toBe(
			0
		);
		for (const count of [-1, 1.5, '6', 1000, null]) {
			expect(
				mapTillBranchAdded({ ...row(THIRD, 2), createdSeries: count } as never).createdSeries
			).toBe(0);
		}
	});

	it('🔴 D-W61-3D: the seat that waits — its till (its office no longer the doctor’s) and the offices that can take it, each once; an open seat offers none', () => {
		const waiting = mapTillHeadquarters({
			headquarters: row('0199c000-0000-7000-8000-000000000199', 0),
			waiting: true,
			candidates: [
				{ officeId: SECOND, address: 'Ερμού 10', city: 'Αθήνα', postalCode: '10563', branch: null },
				{ officeId: SECOND, address: 'Ερμού 10', city: 'Αθήνα', postalCode: '10563', branch: null },
				{ officeId: 'x', address: '', city: '', postalCode: '', branch: null }
			]
		} as never);
		expect(waiting.waiting).toBe(true);
		expect(waiting.seat).toEqual(
			expect.objectContaining({ number: 0, seat: true, officeOpen: false })
		);
		expect(waiting.candidates).toEqual([SECOND]);
		const open = mapTillHeadquarters({
			headquarters: row(SEAT, 0),
			waiting: false,
			candidates: [{ officeId: SECOND }]
		} as never);
		expect(open).toEqual({
			seat: expect.objectContaining({ officeOpen: true }),
			waiting: false,
			candidates: []
		});
		expect(
			mapTillHeadquarters({ headquarters: null, waiting: true, candidates: [] } as never)
		).toEqual({
			seat: null,
			waiting: false,
			candidates: []
		});
	});

	it('🔴 D-W61-32 / 35: the bodies in the contract’s words — the till whole, a change only what it names; never `others`, `isHq` or a `tenantUserId`; an empty phone `null`', () => {
		expect(
			toTillBranchCreateBody({ officeId: THIRD, number: 2, taxOffice: '  Α΄ Πειραιά ', phone: ' ' })
		).toEqual({ officeId: THIRD, branch: 2, taxOffice: 'Α΄ Πειραιά', telephoneNumber: null });
		expect(toTillBranchUpdateBody({ number: 3 })).toEqual({ branch: 3 });
		expect(toTillBranchUpdateBody({ phone: null })).toEqual({ telephoneNumber: null });
		expect(toTillBranchUpdateBody({ taxOffice: ' Β΄ Πειραιά ', phone: '210 1' })).toEqual({
			taxOffice: 'Β΄ Πειραιά',
			telephoneNumber: '210 1'
		});
		expect(toTillBranchUpdateBody({})).toEqual({});
	});

	it('🔴 D-W61-32 … 3D: each write by its method and address — `POST` the till, `PATCH` a change, `PATCH { isHq: true }` the seat, `DELETE` with an empty body, `relocate` the waiting seat', async () => {
		let fetchMock = answer(201, ok({ ...row(THIRD, 2), createdSeries: 6 }));
		expect(
			await createTillBranch({ officeId: THIRD, number: 2, taxOffice: 'Α', phone: null })
		).toEqual({
			branch: expect.objectContaining({ officeId: THIRD }),
			createdSeries: 6
		});
		expect(sent(fetchMock)).toEqual({
			url: '/erp-issuer/branches',
			method: 'POST',
			body: { officeId: THIRD, branch: 2, taxOffice: 'Α', telephoneNumber: null }
		});
		fetchMock = answer(200, ok(row(SECOND, 3)));
		await updateTillBranch(SECOND, { number: 3 });
		expect(sent(fetchMock)).toEqual({
			url: `/erp-issuer/branches/${SECOND}`,
			method: 'PATCH',
			body: { branch: 3 }
		});
		fetchMock = answer(200, ok(row(SECOND, 1, { isHq: true })));
		await makeTillSeat(SECOND);
		expect(sent(fetchMock)).toEqual({
			url: `/erp-issuer/branches/${SECOND}`,
			method: 'PATCH',
			body: { isHq: true }
		});
		fetchMock = answer(200, ok(row(SECOND, 1)));
		await removeTillBranch(SECOND);
		expect(sent(fetchMock)).toEqual({
			url: `/erp-issuer/branches/${SECOND}`,
			method: 'DELETE',
			body: {}
		});
		fetchMock = answer(200, ok(row(SECOND, 0)));
		await relocateTillHeadquarters(SECOND);
		expect(sent(fetchMock)).toEqual({
			url: '/erp-issuer/headquarters/actions/relocate',
			method: 'POST',
			body: { officeId: SECOND }
		});
	});

	it('the two reads: the tills and the seat, with the cookies; a refusal stays a refusal', async () => {
		let fetchMock = answer(200, ok([row(SEAT, 0)]));
		expect((await getTillBranches()).map((branch) => branch.officeId)).toEqual([SEAT]);
		expect(sent(fetchMock).url).toBe('/erp-issuer/branches');
		const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		expect(init.credentials).toBe('include');
		fetchMock = answer(200, ok({ headquarters: null, waiting: false, candidates: [] }));
		expect(await getTillHeadquarters()).toEqual({ seat: null, waiting: false, candidates: [] });
		expect(sent(fetchMock).url).toBe('/erp-issuer/headquarters');
		answer(403, { errorCode: 'EC403', errorMessage: 'Forbidden' });
		await expect(getTillBranches()).rejects.toBeInstanceOf(ApiError);
	});

	it('🔴 D-W61-38 · U-65.6: the reads are personal (gone at a sign-out), under the till’s one root, never asked again after a refusal that is an answer', () => {
		for (const query of [tillBranchesQuery(), tillHeadquartersQuery()]) {
			expect(query.queryKey[0]).toBe('till');
			expect(query.meta).toBe(personalQueryMeta);
			expect(query.refetchOnWindowFocus).toBe(false);
			const retry = query.retry as (failures: number, error: unknown) => boolean;
			for (const status of [401, 403, 404])
				expect(retry(0, new ApiError('x', status, '/erp'))).toBe(false);
			expect(retry(0, new ApiError('x', 503, '/erp'))).toBe(true);
			expect(retry(1, new ApiError('x', 503, '/erp'))).toBe(false);
		}
		expect(tillBranchesQuery().queryKey).toEqual(['till', 'branches']);
		expect(tillHeadquartersQuery().queryKey).toEqual(['till', 'headquarters']);
	});
});
