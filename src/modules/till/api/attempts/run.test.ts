import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { cancelTillSaleRun, getTillSaleRun, getTillSaleRunOf } from './endpoints';
import { isTillSaleRunMiss, tillSaleRunOfQuery, tillSaleRunPace } from './queries';
import type { TillSaleRun } from './types';

const ATTEMPT = '0199a0d0-0000-7000-8000-0000000000a1';
type Call = { method: string; path: string; body: unknown };

function serve(status: number, data: unknown) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			calls.push({
				method: init?.method ?? 'GET',
				path: url.pathname.replace(/^\/api\/v1/u, ''),
				body: init?.body ? JSON.parse(String(init.body)) : undefined
			});
			return new Response(JSON.stringify({ status: 'success', message: '', data }), { status });
		})
	);
	return calls;
}

const run = (change: Partial<TillSaleRun> = {}): TillSaleRun => ({
	id: ATTEMPT,
	phase: 'at-provider',
	place: { kind: 'webecr', id: null, name: 'Τερματικό ρεσεψιόν', provider: 'webecr' },
	method: 'card',
	amountInCents: 9000,
	series: { name: null, code: 'ΑΠΥ-Α', number: 129 },
	itemCount: 2,
	customerName: null,
	delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: false },
	leftMs: 161_000,
	readAt: 0,
	pollMs: 3_000,
	cancellable: false,
	documentId: null,
	cartId: null,
	outcome: null,
	startedAt: null,
	serverAt: null,
	awaitsDecision: false,
	closesAt: null,
	providerSays: null,
	providerCheckedAt: null,
	...change
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe('🔴 D-W62-C0 · C1 · C8 · the running payment’s calls (screen 113, card w62-w12)', () => {
	it('D-W62-C8: ONE `GET …/payment-attempts/{id}` (escaped), its answer mapped and stamped with the page’s monotonic clock', async () => {
		vi.useFakeTimers({ toFake: ['performance'] });
		vi.advanceTimersByTime(4_321);
		const calls = serve(200, {
			id: ATTEMPT,
			phase: 'STARTED',
			place: { kind: 'WEBECR', name: 'Τερματικό ρεσεψιόν', provider: 'webecr' },
			method: 'pos',
			amountInCents: 9000,
			series: { name: null, abbreviation: 'ΑΠΥ-Α', number: 129 },
			itemCount: 2,
			customerName: null,
			delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: false },
			expiresAt: null,
			serverNow: '2026-12-06T10:00:00.000Z',
			pollIntervalMs: 2000,
			cancellable: false,
			documentId: null,
			cartId: null
		});
		const facts = await getTillSaleRun(ATTEMPT);
		expect(calls).toEqual([
			{
				method: 'GET',
				path: `/erp-financial-document/payment-attempts/${ATTEMPT}`,
				body: undefined
			}
		]);
		expect(facts?.phase).toBe('started');
		expect(facts?.readAt).toBe(4_321);
		await getTillSaleRun('../x');
		expect(calls[1].path).toBe('/erp-financial-document/payment-attempts/..%2Fx');
	});

	it('🔴 D-W62-ED (screen 96 «Δείτε την πληρωμή»): ONE `GET …/payment-attempts` of the document and the office, the newest alone — its id; another document’s, none or a broken answer: none', async () => {
		const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000dd';
		const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
		const urls: string[] = [];
		const answer = (items: unknown) => {
			vi.stubGlobal(
				'fetch',
				vi.fn(async (input: string | URL | Request) => {
					urls.push(String(input));
					return new Response(
						JSON.stringify({ status: 'success', message: '', data: { items, total: 1 } }),
						{ status: 200 }
					);
				})
			);
		};
		const newest = { id: ATTEMPT, erpFinancialDocumentId: DOCUMENT, errorMessage: null };
		answer([
			newest,
			{ id: '0199a0d0-0000-7000-8000-0000000000a0', erpFinancialDocumentId: DOCUMENT }
		]);
		expect(await getTillSaleRunOf(DOCUMENT, OFFICE)).toBe(ATTEMPT);
		const url = new URL(urls[0]);
		expect(url.pathname.replace(/^\/api\/v1/u, '')).toBe(
			'/erp-financial-document/payment-attempts'
		);
		expect(Object.fromEntries(url.searchParams)).toEqual({
			documentId: DOCUMENT,
			officeId: OFFICE,
			limit: '1'
		});
		for (const items of [
			[],
			[{ ...newest, erpFinancialDocumentId: '0199a0d0-0000-7000-8000-0000000000de' }],
			[{ ...newest, id: 'x' }],
			null
		]) {
			answer(items);
			expect(await getTillSaleRunOf(DOCUMENT, OFFICE), JSON.stringify(items)).toBeNull();
		}
		const options = tillSaleRunOfQuery(DOCUMENT, OFFICE);
		expect(options.queryKey).toEqual(['till', 'sale', 'run-of', DOCUMENT]);
		expect(options.meta).toEqual(personalQueryMeta);
	});

	it('D-W62-C1 · C9: «Ακύρωση» is ONE `POST …/cancel` — `user_cancelled_before_launch` with the press’s id, nothing else', async () => {
		const calls = serve(200, { attempt: { id: ATTEMPT } });
		await cancelTillSaleRun(ATTEMPT, 'c1d2e3f4-0000-4000-8000-000000000001');
		expect(calls).toEqual([
			{
				method: 'POST',
				path: `/erp-financial-document/payment-attempts/${ATTEMPT}/cancel`,
				body: {
					reason: 'user_cancelled_before_launch',
					clientResultId: 'c1d2e3f4-0000-4000-8000-000000000001'
				}
			}
		]);
	});

	it('D-W62-C8 · C2: read again at the server’s pace while it runs — every 10″ after a 429, never once settled, unreadable or refused as an answer', () => {
		expect(tillSaleRunPace(run(), null)).toBe(3_000);
		expect(tillSaleRunPace(undefined, null)).toBe(2_000);
		expect(tillSaleRunPace(run(), new ApiError('Too many', 429, '/x'))).toBe(10_000);
		expect(tillSaleRunPace(run(), new ApiError('down', 0, '/x'))).toBe(3_000);
		expect(tillSaleRunPace(run(), new ApiError('server', 503, '/x'))).toBe(3_000);
		for (const phase of ['approved', 'declined', 'cancelled', 'failed', 'uncertain'] as const) {
			expect(tillSaleRunPace(run({ phase }), null), phase).toBe(false);
		}
		expect(tillSaleRunPace(null, null)).toBe(false);
		for (const status of [401, 403, 404]) {
			expect(tillSaleRunPace(run(), new ApiError('no', status, '/x')), String(status)).toBe(false);
		}
	});

	it('D-W62-C8: a miss is a read the server never answered (no network, its own failure); a refusal is an answer', () => {
		expect(isTillSaleRunMiss(new Error('offline'))).toBe(true);
		expect(isTillSaleRunMiss(new ApiError('Network request failed', 0, '/x'))).toBe(true);
		expect(isTillSaleRunMiss(new ApiError('Bad gateway', 502, '/x'))).toBe(true);
		for (const status of [401, 403, 404, 409, 422, 429]) {
			expect(isTillSaleRunMiss(new ApiError('no', status, '/x')), String(status)).toBe(false);
		}
	});
});
