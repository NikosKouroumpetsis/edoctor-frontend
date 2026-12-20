import { afterEach, describe, expect, it, vi } from 'vitest';
import { personalQueryMeta } from '$shared/query';
import { getTillAccountBlock, getTillAccountBlocked } from './endpoints';
import { mapTillAccountBlock, mapTillAccountBlocked } from './map';
import { tillAccountBlockedQuery, tillAccountBlockQuery } from './queries';

/*
 * 🔴 Wave 6.1 · screen 96 (card w61-w11; D-W61-B7, `w61-b11` §4): whether the provider's account is blocked, from the
 * bundle of one office — made-up answers of the contract's shape, ids tied to no doctor.
 */

const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 D-W61-B7 · the provider’s account blocked (wave 6.1, screen 96)', () => {
	it('🔴 D-W61-B7 · U-65.6: `true` only for the server’s own `true`; every other setting of the bundle is dropped', () => {
		const bundle = {
			doctor: { esp: { username: 'e***a@example.gr' }, gsis: null, worldlineDoctor: null },
			office: null,
			health: { aade: 'GREEN', provider: 'RED' },
			account: { blocked: true }
		};
		expect(mapTillAccountBlocked(bundle as never)).toBe(true);
		for (const account of [
			{ blocked: false },
			{ blocked: 'true' },
			{ blocked: 1 },
			null,
			'blocked'
		]) {
			expect(mapTillAccountBlocked({ ...bundle, account } as never), JSON.stringify(account)).toBe(
				false
			);
		}
		expect(mapTillAccountBlocked(null)).toBe(false);
		expect(mapTillAccountBlocked([] as never)).toBe(false);
	});

	it('one office’s bundle, read with the cookies — `GET` alone, nothing in the request names a doctor; the flag alone kept', async () => {
		const fetchMock = vi.fn(
			async () =>
				new Response(
					JSON.stringify({
						status: 'success',
						message: '',
						data: { doctor: {}, office: null, health: null, account: { blocked: true } }
					}),
					{ status: 200 }
				)
		);
		vi.stubGlobal('fetch', fetchMock);
		expect(await getTillAccountBlocked(OFFICE)).toBe(true);
		const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		const address = new URL(url);
		expect(address.pathname.replace(/^\/api\/v1/u, '')).toBe('/erp-financial-settings/bundle');
		expect(Object.fromEntries(address.searchParams)).toEqual({ officeId: OFFICE });
		expect(init.method).toBe('GET');
	});

	it('under the provider’s root (a write of «Σύνδεση με τον πάροχο» reads it again), personal, read again at the front', () => {
		const options = tillAccountBlockedQuery(OFFICE);
		expect(options.queryKey).toEqual(['till', 'provider', 'account', OFFICE]);
		expect(options.meta).toEqual(personalQueryMeta);
		expect(options.refetchOnWindowFocus).toBe('always');
	});
});

describe('🔴 w64-w6c · D-W64-6H · the block of the account with its reason, from the bundle (`w64-b6` §13)', () => {
	const SINCE = '2026-11-14T10:10:00.000Z';
	const bundleOf = (account: unknown) => ({
		doctor: { esp: { username: 'e***a@example.gr' }, gsis: null, worldlineDoctor: null },
		office: null,
		health: { aade: 'GREEN', provider: 'RED' },
		account
	});

	it('🔴 w64-w6c · D-W64-6H (U-309): the server’s reason of the closed list and since when — «no credits» stays «no credits»', () => {
		for (const [code, reason] of [
			['CREDENTIALS', 'credentials'],
			['NO_CREDITS', 'no-credits'],
			['SUBSCRIPTION_LOCKED', 'locked'],
			['OTHER', 'other']
		] as const) {
			expect(
				mapTillAccountBlock(bundleOf({ blocked: true, reason: code, since: SINCE }) as never)
			).toEqual({ reason, since: SINCE });
		}
	});

	it('🔴 w64-w6c · D-W64-6H (negative): a reason off the list or missing is «anything else», a since that is no instant none; no block ⇒ `null`; nothing else kept', () => {
		for (const account of [
			{ blocked: true },
			{ blocked: true, reason: null, since: null },
			{ blocked: true, reason: 'toString', since: 'yesterday' },
			{ blocked: true, reason: 'Not enough credits (00150004)', since: 42 }
		]) {
			expect(mapTillAccountBlock(bundleOf(account) as never), JSON.stringify(account)).toEqual({
				reason: 'other',
				since: null
			});
		}
		for (const account of [
			{ blocked: false, reason: null, since: null },
			{ blocked: 'true', reason: 'NO_CREDITS', since: SINCE },
			null,
			'blocked'
		]) {
			expect(mapTillAccountBlock(bundleOf(account) as never), JSON.stringify(account)).toBeNull();
		}
		expect(mapTillAccountBlock(null)).toBeNull();
		expect(mapTillAccountBlock([] as never)).toBeNull();
		expect(
			Object.keys(
				mapTillAccountBlock(
					bundleOf({ blocked: true, reason: 'NO_CREDITS', since: SINCE, text: 'x' }) as never
				) ?? {}
			)
		).toEqual(['reason', 'since']);
	});

	it('🔴 w64-w6c · D-W64-6H: the bundle of one office, or the doctor’s with no office named — `GET` with the cookies, nothing names a doctor', async () => {
		const fetchMock = vi.fn(
			async () =>
				new Response(
					JSON.stringify({
						status: 'success',
						message: '',
						data: bundleOf({ blocked: true, reason: 'NO_CREDITS', since: SINCE })
					}),
					{ status: 200 }
				)
		);
		vi.stubGlobal('fetch', fetchMock);
		expect(await getTillAccountBlock(null)).toEqual({ reason: 'no-credits', since: SINCE });
		expect(await getTillAccountBlock(OFFICE)).toEqual({ reason: 'no-credits', since: SINCE });
		const [doctor, office] = fetchMock.mock.calls.map(
			(call) => new URL((call as unknown as [string])[0])
		);
		expect(doctor.pathname.replace(/^\/api\/v1/u, '')).toBe('/erp-financial-settings/bundle');
		expect(Object.fromEntries(doctor.searchParams)).toEqual({});
		expect(Object.fromEntries(office.searchParams)).toEqual({ officeId: OFFICE });
		const keys = [tillAccountBlockQuery(null).queryKey, tillAccountBlockQuery(OFFICE).queryKey];
		expect(keys).toEqual([
			['till', 'provider', 'account-block', 'doctor'],
			['till', 'provider', 'account-block', OFFICE]
		]);
		expect(tillAccountBlockQuery(null).meta).toEqual(personalQueryMeta);
	});
});
