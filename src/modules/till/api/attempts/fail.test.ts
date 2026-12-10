import { afterEach, describe, expect, it, vi } from 'vitest';
import { decideTillSaleRun, verifyTillSaleRun } from './endpoints';
import { mapTillSaleRun } from './map';
import type { TillSaleRunView } from './types';

const ATTEMPT = '0199a0d0-0000-7000-8000-0000000000a1';
const CART = '0199a0d0-0000-7000-8000-0000000000d1';
const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000dd';
const KEY =
	'till-decision:0199a0d0-0000-7000-8000-0000000000a1:c1d2e3f4-0000-4000-8000-000000000001';

/** An uncertain WebECR payment as the server answers it (D-W62-D0, `w62-b13` §3) — synthetic. */
function uncertain(change: Record<string, unknown> = {}): TillSaleRunView {
	return {
		id: ATTEMPT,
		phase: 'UNCERTAIN',
		place: { kind: 'WEBECR', name: 'Τερματικό ρεσεψιόν', provider: 'webecr' },
		method: 'pos',
		amountInCents: 9000,
		series: { name: null, abbreviation: 'ΑΠΥ-Α', number: 129 },
		itemCount: 2,
		customerName: 'Σοφία Ρήγα',
		delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: false },
		expiresAt: null,
		serverNow: '2026-12-06T13:20:00.000Z',
		pollIntervalMs: 2000,
		cancellable: false,
		documentId: null,
		cartId: CART,
		outcome: 'UNCERTAIN',
		startedAt: '2026-12-06T13:08:00.000Z',
		awaitsDecision: true,
		decisionDeadlineAt: '2026-12-08T01:08:00.000Z',
		closesAt: null,
		providerSays: 'NO_ANSWER',
		providerCheckedAt: '2026-12-06T13:12:00.000Z',
		// The old till's fields and what a doctor never reads — none of them is kept.
		status: 'UNCERTAIN',
		observation: { nspText: 'Λόγια του παρόχου' },
		terminalRef: { bankTerminalId: 'TID0001' },
		errorMessage: 'Λόγια του παρόχου',
		...change
	} as unknown as TillSaleRunView;
}

type Call = { method: string; path: string; body: unknown; key: string | null };

function serve(status: number, data: unknown) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			calls.push({
				method: init?.method ?? 'GET',
				path: url.pathname.replace(/^\/api\/v1/u, ''),
				body: init?.body ? JSON.parse(String(init.body)) : undefined,
				key: new Headers(init?.headers).get('Idempotency-Key')
			});
			return new Response(JSON.stringify({ status: 'success', message: '', data }), { status });
		})
	);
	return calls;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 D-W62-D0 · DD · mapTillSaleRun — how a payment ended (screen 114, card w62-w13)', () => {
	it('D-W62-D0: the outcome, the server’s instants, whether it waits for a statement and the provider’s last word — each from its closed list', () => {
		const facts = mapTillSaleRun(uncertain(), 7);
		expect(facts).toMatchObject({
			phase: 'uncertain',
			outcome: 'uncertain',
			startedAt: Date.parse('2026-12-06T13:08:00.000Z'),
			serverAt: Date.parse('2026-12-06T13:20:00.000Z'),
			awaitsDecision: true,
			closesAt: null,
			providerSays: 'no-answer',
			providerCheckedAt: Date.parse('2026-12-06T13:12:00.000Z'),
			documentId: null,
			cartId: CART
		});
		const words: Record<string, string> = {
			DECLINED: 'declined',
			CANCELLED_AT_TERMINAL: 'cancelled-at-terminal',
			CANCELLED_IN_PROVIDER_APP: 'cancelled-in-provider-app',
			CANCELLED_ON_DEVICE: 'cancelled-on-device',
			CANCELLED_BEFORE_START: 'cancelled-before-start',
			TIMED_OUT: 'timed-out',
			CLOSED_WITHOUT_ANSWER: 'closed-without-answer',
			FAILED: 'failed',
			UNCERTAIN: 'uncertain',
			DECLARED_NOT_PAID: 'declared-not-paid',
			MANUAL_REVIEW: 'manual-review',
			AWAITING_TARGET_ANSWER: 'awaiting-target-answer'
		};
		for (const [outcome, word] of Object.entries(words)) {
			expect(mapTillSaleRun(uncertain({ outcome }), 0)?.outcome, outcome).toBe(word);
		}
		for (const [said, word] of [
			['APPROVED', 'approved'],
			['DECLINED', 'declined'],
			['CANCELLED', 'cancelled'],
			['NO_ANSWER', 'no-answer']
		]) {
			expect(mapTillSaleRun(uncertain({ providerSays: said }), 0)?.providerSays).toBe(word);
		}
	});

	it('🔴 U-65.6 (negative): an outcome off the list is no payment of this page; a provider’s word off the list, a time that is none, are none — never its text', () => {
		for (const outcome of ['ISSUED', 'constructor', '__proto__', 7, { x: 1 }]) {
			expect(mapTillSaleRun(uncertain({ outcome }), 0), String(outcome)).toBeNull();
		}
		expect(
			mapTillSaleRun(uncertain({ providerSays: 'Εγκρίθηκε από τη Viva' }), 0)?.providerSays
		).toBeNull();
		expect(
			mapTillSaleRun(uncertain({ providerCheckedAt: 'πριν λίγο' }), 0)?.providerCheckedAt
		).toBeNull();
		expect(mapTillSaleRun(uncertain({ awaitsDecision: 'yes' }), 0)?.awaitsDecision).toBe(false);
		const facts = JSON.stringify(mapTillSaleRun(uncertain(), 0));
		for (const word of ['Λόγια του παρόχου', 'TID0001', 'decisionDeadlineAt', 'observation']) {
			expect(facts).not.toContain(word);
		}
	});

	it('🔴 D-W62-DD: the document only once the receipt was issued — approved, or stated «Πληρώθηκε» (no outcome); never beside an outcome', () => {
		expect(
			mapTillSaleRun(uncertain({ outcome: null, awaitsDecision: false, documentId: DOCUMENT }), 0)
				?.documentId
		).toBe(DOCUMENT);
		expect(mapTillSaleRun(uncertain({ documentId: DOCUMENT }), 0)?.documentId).toBeNull();
		expect(
			mapTillSaleRun(uncertain({ outcome: 'MANUAL_REVIEW', documentId: DOCUMENT }), 0)?.documentId
		).toBeNull();
	});
});

describe('🔴 D-W62-D2 · D7 · 114’s calls (card w62-w13)', () => {
	it('D-W62-D7: «Δήλωση» is ONE `POST …/decision` — `approve` / `decline` alone, with the press’s key; its answer mapped as the read', async () => {
		const calls = serve(
			200,
			uncertain({ outcome: null, awaitsDecision: false, documentId: DOCUMENT })
		);
		const answer = await decideTillSaleRun(ATTEMPT, 'approve', KEY);
		expect(calls).toEqual([
			{
				method: 'POST',
				path: `/erp-financial-document/payment-attempts/${ATTEMPT}/decision`,
				body: { decision: 'approve' },
				key: KEY
			}
		]);
		expect(answer?.documentId).toBe(DOCUMENT);
		await decideTillSaleRun(ATTEMPT, 'decline', KEY);
		expect(calls[1].body).toEqual({ decision: 'decline' });
	});

	it('D-W62-D7 · D-130: «Ρωτήστε ξανά τον πάροχο» is ONE `POST …/verify` with an empty body and no key — it only asks', async () => {
		const calls = serve(200, uncertain({ providerSays: 'APPROVED' }));
		const answer = await verifyTillSaleRun(ATTEMPT);
		expect(calls).toEqual([
			{
				method: 'POST',
				path: `/erp-financial-document/payment-attempts/${ATTEMPT}/verify`,
				body: {},
				key: null
			}
		]);
		expect(answer?.providerSays).toBe('approved');
		expect(answer?.outcome).toBe('uncertain');
	});
});
