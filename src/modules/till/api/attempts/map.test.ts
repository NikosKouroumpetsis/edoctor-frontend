import { describe, expect, it } from 'vitest';
import {
	isTillSaleRunSettled,
	mapTillPaymentPlace,
	mapTillRefundRun,
	mapTillSaleRun,
	readTillSaleRunKind
} from './map';
import type { TillSaleRunView } from './types';

const ATTEMPT = '0199a0d0-0000-7000-8000-0000000000a1';
const CART = '0199a0d0-0000-7000-8000-0000000000d1';
const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000dd';
const STATION = '0199a0d0-0000-7000-8000-0000000000e1';

/**
 * 🔴 D-W62-EF (`w62-b14b` / `w62-b14c`, round B of 115): what the page's answer carried for the old till until 115 — the
 * provider's words and evidence, the TID — and carries no more. Planted below, as a server of before would send it.
 */
const BEFORE_EF = {
	errorMessage: 'Λόγια του παρόχου <script>',
	rawResult: { pan: '4111' },
	deviceContext: { ip: '10.0.0.1' },
	nativeErrorCode: 'E42',
	terminalRef: { tid: 'TID0001' }
};

/** The server's answer (D-W62-C0, `w62-b12` §2; D-W62-DE · EF): the page's closed fields beside the attempt's — synthetic. */
function answer(change: Record<string, unknown> = {}): TillSaleRunView {
	return {
		id: ATTEMPT,
		phase: 'AWAITING_TARGET',
		place: { kind: 'TARGET_DEVICE', id: STATION, name: 'Sunmi V3H ρεσεψιόν', provider: 'viva' },
		method: 'pos',
		amountInCents: 1240,
		series: { name: 'Απόδειξη Παροχής Υπηρεσιών', abbreviation: 'ΑΠΥ', number: 43 },
		itemCount: 2,
		customerName: 'Ελένη Δοκιμή',
		delivery: { method: 'SMS', recipientMasked: '+30 69•• ••• 123', printsOnTarget: false },
		expiresAt: '2026-12-05T13:01:00.000Z',
		serverNow: '2026-12-05T13:00:31.402Z',
		pollIntervalMs: 2000,
		cancellable: true,
		documentId: null,
		cartId: CART,
		// The attempt's own fields, which a doctor's page never reads — none of them is kept.
		status: 'CREATED',
		errorCode: 'PROVIDER_SAID_NO',
		instruction: { token: 'secret' },
		outcome: null,
		...change
	} as unknown as TillSaleRunView;
}

describe('🔴 D-W62-C0 · C7 · CB · mapTillSaleRun (screen 113, card w62-w12)', () => {
	it('D-W62-C7: ONE payment as FACTS — the closed fields alone, the time left at the answer, stamped with the page’s clock', () => {
		expect(mapTillSaleRun(answer(), 1234.5)).toEqual({
			id: ATTEMPT,
			phase: 'awaiting-target',
			place: { kind: 'target-device', id: STATION, name: 'Sunmi V3H ρεσεψιόν', provider: 'viva' },
			method: 'card',
			amountInCents: 1240,
			series: { name: 'Απόδειξη Παροχής Υπηρεσιών', code: 'ΑΠΥ', number: 43 },
			itemCount: 2,
			customerName: 'Ελένη Δοκιμή',
			delivery: { method: 'SMS', recipientMasked: '+30 69•• ••• 123', printsOnTarget: false },
			leftMs: 28_598,
			readAt: 1234.5,
			pollMs: 2000,
			cancellable: true,
			documentId: null,
			cartId: CART,
			// D-W62-D0 (card w62-w13, screen 114): the page's closed fields of how it ended, beside 113's.
			outcome: null,
			startedAt: null,
			serverAt: Date.parse('2026-12-05T13:00:31.402Z'),
			awaitsDecision: false,
			closesAt: null,
			providerSays: null,
			providerCheckedAt: null
		});
	});

	// Rewritten by D-W62-EF (card w62-w14b): the provider's words, evidence and TID are no field of the answer any more —
	// planted as a server of before would send them, the mapper still keeps none.
	it('🔴 U-65.6 · D-W62-CB · EF (negative): the mapper drops everything not on the list — the provider’s words, codes and evidence (planted), the instruction, the attempt’s status', () => {
		const facts = JSON.stringify(mapTillSaleRun(answer(BEFORE_EF), 0));
		for (const word of [
			'PROVIDER_SAID_NO',
			'Λόγια του παρόχου',
			'<script>',
			'4111',
			'10.0.0.1',
			'E42',
			'secret',
			'TID0001',
			'CREATED',
			'status'
		]) {
			expect(facts, word).not.toContain(word);
		}
		// Rewritten by D-W62-D0 (card w62-w13, screen 114): `outcome` is read now — the closed word alone, never the server's.
		expect(JSON.parse(facts).outcome).toBeNull();
	});

	it.each([
		['STARTED', 'started'],
		['AWAITING_TARGET', 'awaiting-target'],
		['AT_PROVIDER', 'at-provider'],
		['ASKING_PROVIDER', 'asking-provider'],
		['APPROVED', 'approved'],
		['DECLINED', 'declined'],
		['CANCELLED', 'cancelled'],
		['FAILED', 'failed'],
		['EXPIRED', 'expired'],
		['UNCERTAIN', 'uncertain'],
		['MANUAL_REVIEW', 'manual-review']
	] as const)('D-W62-C7: phase %s ⇒ %s', (phase, fact) => {
		expect(mapTillSaleRun(answer({ phase }), 0)?.phase).toBe(fact);
	});

	it.each([
		['THIS_DEVICE', 'this-device'],
		['WEBECR', 'webecr'],
		['TARGET_DEVICE', 'target-device']
	] as const)('D-W62-C7: place %s ⇒ %s', (kind, fact) => {
		expect(
			mapTillSaleRun(answer({ place: { kind, id: null, name: null, provider: 'webecr' } }), 0)
				?.place
		).toEqual({ kind: fact, id: null, name: null, provider: 'webecr' });
	});

	it('🔴 D-W62-DE (round B of 115): the place’s id is the server’s (a uuid of the station or the terminal’s record) — never for this device, never anything else (a TID, a word)', () => {
		const placeOf = (place: Record<string, unknown>) => mapTillSaleRun(answer({ place }), 0)?.place;
		expect(placeOf({ kind: 'WEBECR', id: STATION, name: 'Ρεσεψιόν', provider: 'webecr' })?.id).toBe(
			STATION
		);
		expect(placeOf({ kind: 'THIS_DEVICE', id: STATION, name: null, provider: 'viva' })?.id).toBe(
			null
		);
		for (const id of ['TID0001', '12345678', '', 42, null, undefined]) {
			expect(
				placeOf({ kind: 'TARGET_DEVICE', id, name: 'Sunmi', provider: 'viva' })?.id,
				String(id)
			).toBeNull();
		}
	});

	it.each([
		['pos', 'card'],
		['iris', 'iris']
	] as const)('D-W62-C7: method %s ⇒ %s', (method, fact) => {
		expect(mapTillSaleRun(answer({ method }), 0)?.method).toBe(fact);
	});

	const PHASES = [
		'STARTED',
		'AWAITING_TARGET',
		'AT_PROVIDER',
		'ASKING_PROVIDER',
		'APPROVED',
		'DECLINED',
		'CANCELLED',
		'FAILED',
		'EXPIRED',
		'UNCERTAIN',
		'MANUAL_REVIEW'
	];
	const PLACES = ['THIS_DEVICE', 'WEBECR', 'TARGET_DEVICE'];
	const METHODS = ['pos', 'iris'];

	it('D-W62-C7: every phase × place × way of the contract is ONE payment of the page — each read from its own list, the rest as it is', () => {
		const seen = new Set<string>();
		for (const phase of PHASES) {
			for (const kind of PLACES) {
				for (const method of METHODS) {
					const facts = mapTillSaleRun(
						answer({ phase, method, place: { kind, name: 'Χ', provider: 'viva' } }),
						0
					);
					expect(facts, `${phase} ${kind} ${method}`).not.toBeNull();
					seen.add(`${facts?.phase} ${facts?.place.kind} ${facts?.method}`);
					expect(facts?.amountInCents).toBe(1240);
					expect(facts?.cartId).toBe(CART);
				}
			}
		}
		expect(seen.size).toBe(PHASES.length * PLACES.length * METHODS.length);
	});

	it('D-W62-C7 (negative): a phase, a place or a way off the list — or a word every object has — is no payment of the page', () => {
		for (const change of [
			{ phase: 'SENT_TO_NSP' },
			{ phase: 'constructor' },
			{ phase: 'approved' },
			{ phase: null },
			{ place: { kind: 'PRINTER', name: 'x', provider: 'viva' } },
			{ place: { kind: 'toString', name: 'x', provider: 'viva' } },
			{ place: null },
			{ method: 'cash' },
			{ method: 'iris-remote' },
			{ method: '__proto__' },
			{ id: 'x' },
			{ amountInCents: -1 },
			{ amountInCents: 12.5 },
			{ series: { name: null, abbreviation: '', number: 1 } },
			{ series: { name: null, abbreviation: 'ΑΠΥ', number: 0 } }
		]) {
			expect(mapTillSaleRun(answer(change), 0), JSON.stringify(change)).toBeNull();
		}
		expect(mapTillSaleRun(null, 0)).toBeNull();
		expect(mapTillSaleRun([] as unknown as TillSaleRunView, 0)).toBeNull();
	});

	it('🔴 U-169 (negative): a recipient only as the server masked it — a whole mobile or email is never kept; a print has none', () => {
		const whole = (recipientMasked: unknown, method = 'SMS') =>
			mapTillSaleRun(answer({ delivery: { method, recipientMasked, printsOnTarget: false } }), 0)
				?.delivery.recipientMasked;
		expect(whole('6912345678')).toBeNull();
		expect(whole('patient@example.test', 'EMAIL')).toBeNull();
		expect(whole('p•••@exam•••.test', 'EMAIL')).toBe('p•••@exam•••.test');
		expect(whole('+30 69•• ••• 123', 'PRINT')).toBeNull();
		expect(whole(42)).toBeNull();
		expect(
			mapTillSaleRun(answer({ delivery: { method: 'FAX', recipientMasked: null } }), 0)?.delivery
		).toEqual({ method: null, recipientMasked: null, printsOnTarget: false });
	});

	it('D-W62-C7: the time left is `expiresAt − serverNow` of the answer, never the device’s clock; none when no wait runs or a time is not one', () => {
		expect(
			mapTillSaleRun(
				answer({ expiresAt: '2026-12-05T13:04:00.000Z', serverNow: '2026-12-05T13:01:19.000Z' }),
				0
			)?.leftMs
		).toBe(161_000);
		expect(
			mapTillSaleRun(
				answer({ expiresAt: '2026-12-05T13:00:00.000Z', serverNow: '2026-12-05T13:00:05.000Z' }),
				0
			)?.leftMs
		).toBe(-5_000);
		expect(mapTillSaleRun(answer({ expiresAt: null }), 0)?.leftMs).toBeNull();
		expect(mapTillSaleRun(answer({ serverNow: 'yesterday' }), 0)?.leftMs).toBeNull();
	});

	it('D-W62-C2: the server’s pace within 1″ … 60″, else the 2″ of today; a provider off the list is none; the document only once paid', () => {
		expect(mapTillSaleRun(answer({ pollIntervalMs: 5000 }), 0)?.pollMs).toBe(5000);
		for (const pollIntervalMs of [0, 999, 60_001, 2.5, '2000', null]) {
			expect(mapTillSaleRun(answer({ pollIntervalMs }), 0)?.pollMs).toBe(2000);
		}
		expect(
			mapTillSaleRun(answer({ place: { kind: 'WEBECR', name: 'x', provider: 'iris' } }), 0)?.place
				.provider
		).toBe('none');
		expect(mapTillSaleRun(answer({ documentId: DOCUMENT }), 0)?.documentId).toBeNull();
		expect(mapTillSaleRun(answer({ phase: 'APPROVED', documentId: DOCUMENT }), 0)?.documentId).toBe(
			DOCUMENT
		);
		expect(mapTillSaleRun(answer({ cancellable: 'yes' }), 0)?.cancellable).toBe(false);
	});

	it('D-W62-C8: the four phases that run are not settled; every other is', () => {
		expect(
			(['started', 'awaiting-target', 'at-provider', 'asking-provider'] as const).map(
				isTillSaleRunSettled
			)
		).toEqual([false, false, false, false]);
		expect(
			(
				[
					'approved',
					'declined',
					'cancelled',
					'failed',
					'expired',
					'uncertain',
					'manual-review'
				] as const
			).every(isTillSaleRunSettled)
		).toBe(true);
	});
});

/**
 * 🔴 D-W64-42 · D-W64-4D (card w64-w4, screen 133; `w64-b4` §1 / §8): the page's answer of a card refund — the attempt's own
 * kind (`kind`, SALE / REFUND) and the credit note with the original it cancels (`refund`). `paymentAttempt.kind` once
 * named the instruction's kind; the web never read it so — the instruction's kind (`instruction.kind`, `instructionKind`)
 * never says what the attempt is. Synthetic ids.
 */
describe('🔴 D-W64-42 · D-W64-4D · mapTillRefundRun (screen 133, card w64-w4)', () => {
	const CREDIT = '0199a0d0-0000-7000-8000-0000000000c4';
	const REFUND = {
		creditNote: { id: CREDIT, abbreviation: 'ΠΣΛ-Α', number: 4 },
		original: { id: DOCUMENT, abbreviation: 'ΑΠΥ-Α', number: 128 }
	};
	const refund = (change: Record<string, unknown> = {}) =>
		answer({ kind: 'REFUND', refund: REFUND, cartId: null, ...change });

	it('D-W64-42: a REFUND — 113’s facts of the attempt with the credit note and the original it cancels', () => {
		const sale = mapTillSaleRun(refund(), 7);
		expect(mapTillRefundRun(refund(), 7)).toEqual({
			...sale,
			refund: {
				creditNote: { id: CREDIT, code: 'ΠΣΛ-Α', number: 4 },
				original: { id: DOCUMENT, code: 'ΑΠΥ-Α', number: 128 }
			}
		});
		// The original gone: the refund stays a refund of the page.
		expect(
			mapTillRefundRun(refund({ refund: { ...REFUND, original: null } }), 7)?.refund.original
		).toBeNull();
	});

	it('🔴 D-W64-4D: the attempt’s kind is its own `kind` alone — the instruction’s kind never makes it a refund or a sale', () => {
		expect(readTillSaleRunKind(refund())).toBe('refund');
		expect(readTillSaleRunKind(answer({ kind: 'SALE' }))).toBe('sale');
		expect(
			readTillSaleRunKind(
				answer({
					kind: 'SALE',
					instructionKind: 'deeplink-callback',
					instruction: { kind: 'REFUND' }
				})
			)
		).toBe('sale');
		// The old meaning of `kind` (the instruction's), a void, anything else: no kind of these pages.
		for (const kind of ['deeplink-callback', 'VOID', 'refund', 'constructor', null, 4]) {
			expect(readTillSaleRunKind(answer({ kind })), String(kind)).toBeNull();
		}
		expect(
			mapTillRefundRun(answer({ kind: 'SALE', instructionKind: 'REFUND', refund: REFUND }), 0)
		).toBeNull();
	});

	it('D-W64-42 · U-65.6 (negative): a sale, a void, a refund without its credit note or with one not of the server — no refund of the page; 113’s facts keep no refund field', () => {
		expect(mapTillRefundRun(answer({ kind: 'SALE', refund: REFUND }), 0)).toBeNull();
		expect(mapTillRefundRun(answer({ kind: 'VOID', refund: REFUND }), 0)).toBeNull();
		expect(mapTillRefundRun(refund({ refund: null }), 0)).toBeNull();
		for (const creditNote of [
			{ id: 'x', abbreviation: 'ΠΣΛ-Α', number: 4 },
			{ id: CREDIT, abbreviation: '', number: 4 },
			{ id: CREDIT, abbreviation: 'ΠΣΛ-Α', number: 0 },
			{ id: CREDIT, abbreviation: 'Π'.repeat(51), number: 4 }
		]) {
			expect(mapTillRefundRun(refund({ refund: { ...REFUND, creditNote } }), 0)).toBeNull();
		}
		expect(mapTillRefundRun(refund({ phase: 'NOPE' }), 0)).toBeNull();
		expect(Object.keys(mapTillSaleRun(refund(), 0) ?? {})).not.toContain('refund');
	});
});

/* 🔴 w64-w7c · D-W64-7C (screen 136): where ONE payment's own page is, from the same read as 113. */
describe('🔴 w64-w7c · D-W64-7C · mapTillPaymentPlace', () => {
	const ORIGINAL = '0199a0d0-0000-7000-8000-0000000000c5';
	const NOTE = '0199a0d0-0000-7000-8000-0000000000c6';
	const of = (change: Record<string, unknown>) =>
		mapTillPaymentPlace(answer({ erpFinancialDocumentId: DOCUMENT, kind: 'SALE', ...change }));

	it('🔴 D-W64-7C: a sale — its receipt and the document it is of; one of the history, no receipt (`cartId: null`); a refund — the original it cancels, else its credit note', () => {
		expect(of({})).toEqual({ refund: false, cartId: CART, documentId: DOCUMENT, originalId: null });
		expect(of({ cartId: null, phase: 'MANUAL_REVIEW', outcome: 'MANUAL_REVIEW' })).toEqual({
			refund: false,
			cartId: null,
			documentId: DOCUMENT,
			originalId: null
		});
		const note = { id: NOTE, abbreviation: 'ΠΣΛ-Α', number: 4 };
		const original = { id: ORIGINAL, abbreviation: 'ΑΠΥ-Α', number: 128 };
		expect(of({ kind: 'REFUND', cartId: null, refund: { creditNote: note, original } })).toEqual({
			refund: true,
			cartId: null,
			documentId: DOCUMENT,
			originalId: ORIGINAL
		});
		expect(
			of({ kind: 'REFUND', cartId: null, refund: { creditNote: note, original: null } })?.originalId
		).toBe(NOTE);
	});

	it('D-W64-7C · U-65.6 (negative): no id, a void or another kind is no place; an id that is no server id is none; nothing else of the answer is kept', () => {
		expect(of({ id: null })).toBeNull();
		expect(of({ kind: 'VOID' })).toBeNull();
		expect(of({ kind: undefined })).toBeNull();
		expect(mapTillPaymentPlace(null)).toBeNull();
		expect(of({ cartId: '../carts', erpFinancialDocumentId: '<script>' })).toEqual({
			refund: false,
			cartId: null,
			documentId: null,
			originalId: null
		});
		expect(Object.keys(of({}) ?? {}).sort()).toEqual([
			'cartId',
			'documentId',
			'originalId',
			'refund'
		]);
	});
});
