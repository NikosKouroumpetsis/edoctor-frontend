import { afterEach, describe, expect, it, vi } from 'vitest';
import { personalQueryMeta } from '$shared/query';
import { getTillAccountBlocked } from './endpoints';
import { mapTillAccountBlocked } from './map';
import { tillAccountBlockedQuery } from './queries';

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
