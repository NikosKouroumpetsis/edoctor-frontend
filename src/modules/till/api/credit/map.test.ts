import { describe, expect, it } from 'vitest';
import { mapTillCreditIssued, mapTillCreditPreview } from './map';

/*
 * Wave 6.4 · screen 132 «Πιστωτικό» (card w64-w3; D-W64-33): the preview as `w64-b3` §7 answers it — synthetic, ids tied
 * to nobody, masked recipients — read field by field; anything else of an answer is never kept (U-65.6, U-169).
 */

const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const SERIES = id(0x5e);
const STATION = id(0x51);
const ATTEMPT = id(0xa3);

/** «Γ, ΑΠΥ 4 μετρητά» (`w64-b3` §7): allowed, ΠΣΛ-Α 4, cash alone, printed, no notice. */
function view(change: Record<string, unknown> = {}) {
	return {
		allowed: true,
		reason: null,
		kind: 'RETAIL_CREDIT',
		series: { id: SERIES, name: 'Πιστωτικά λιανικής', abbreviation: 'ΠΣΛ-Α', nextNumber: 4 },
		refundMethods: [
			{ method: 'cash', provider: null, place: null, available: true, unavailableReason: null }
		],
		delivery: { defaultMethod: 'PRINT', recipientMasked: null },
		notices: { originalNotTransmitted: false, busySeries: null },
		...change
	};
}
const read = (change: Record<string, unknown> = {}) => mapTillCreditPreview(view(change) as never);

describe('🔴 D-W64-33 · «Πιστωτικό»’s preview, read (wave 6.4, card w64-w3)', () => {
	it('🔴 D-W64-33: field by field — allowed, the kind, the series and its next number, the ways (the server’s default first), the default way to the patient, the notices', () => {
		expect(read()).toEqual({
			allowed: true,
			reason: null,
			kind: 'retail',
			series: { code: 'ΠΣΛ-Α', nextNumber: 4 },
			ways: [{ method: 'cash', provider: null, place: null, available: true, unavailable: null }],
			delivery: { method: 'PRINT', recipientMasked: null },
			notices: { notTransmitted: false, busy: null }
		});
		// The card of Viva on the Sunmi, first (`w64-b3` §7); the invoice to the customer's email, masked.
		const card = read({
			kind: 'INVOICE_CREDIT',
			refundMethods: [
				{
					method: 'pos',
					provider: 'viva',
					place: { kind: 'TARGET_DEVICE', id: STATION, name: 'Sunmi V3H', provider: 'viva' },
					available: true,
					unavailableReason: null
				},
				{ method: 'cash', provider: null, place: null, available: true, unavailableReason: null }
			],
			delivery: { defaultMethod: 'EMAIL', recipientMasked: 'l•••@example.test' },
			notices: { originalNotTransmitted: true, busySeries: { attemptId: ATTEMPT } }
		});
		expect(card?.kind).toBe('invoice');
		// Rewritten by D-W64-41 · D-W64-47 (card w64-w4): the place keeps the server's id of its station now — the refund goes
		// there (`payment.targetStationId`).
		expect(card?.ways.map((way) => [way.method, way.provider, way.place, way.available])).toEqual([
			[
				'pos',
				'viva',
				{ kind: 'target-device', id: STATION, name: 'Sunmi V3H', provider: 'viva' },
				true
			],
			['cash', null, null, true]
		]);
		expect(card?.delivery).toEqual({ method: 'EMAIL', recipientMasked: 'l•••@example.test' });
		expect(card?.notices).toEqual({ notTransmitted: true, busy: { attemptId: ATTEMPT } });
	});

	it('🔴 D-W64-33 (`w64-b3` §7 «Nexi», «Δ», «χωρίς σειρά»): a card that takes no refund with why; the ended licence and every refusal by its closed word; no series ⇒ never allowed', () => {
		const nexi = read({
			refundMethods: [
				{ method: 'cash', provider: null, place: null, available: true, unavailableReason: null },
				{
					method: 'pos',
					provider: 'nexi',
					place: null,
					available: false,
					unavailableReason: 'REFUND_PROVIDER_UNSUPPORTED'
				},
				{
					method: 'iris',
					provider: 'epay',
					place: null,
					available: false,
					unavailableReason: 'REFUND_IRIS_VIVA_ONLY'
				}
			]
		});
		expect(nexi?.ways.map((way) => [way.method, way.available, way.unavailable])).toEqual([
			['cash', true, null],
			['pos', false, 'provider-unsupported'],
			['iris', false, 'iris-viva-only']
		]);
		for (const [reason, word] of [
			['LICENCE_NOT_ACTIVE', 'licence-not-active'],
			['NOT_COMPLETED', 'not-completed'],
			['CREDIT_NOTE', 'credit-note'],
			['ALREADY_CREDITED', 'already-credited'],
			['NO_CREDIT_SERIES', 'no-credit-series']
		]) {
			expect(read({ allowed: false, reason })?.reason, reason).toBe(word);
			expect(read({ allowed: false, reason })?.allowed, reason).toBe(false);
		}
		expect(read({ series: null })).toMatchObject({
			allowed: false,
			reason: 'no-credit-series',
			series: null
		});
		expect(
			read({ allowed: false, reason: 'NO_CREDIT_SERIES', series: null, kind: null })?.kind
		).toBeNull();
	});

	it('🔴 U-65.6 · U-169 (negative): a word off a closed list is none, a recipient without its mask never kept, an id that is no uuid none, a way of nobody’s dropped, a list past its bound cut, an answer that is no preview `null`', () => {
		const planted = read({
			allowed: 'true',
			reason: 'constructor',
			kind: 'toString',
			series: { abbreviation: 'Π'.repeat(51), nextNumber: 4 },
			refundMethods: [
				{ method: 'cash', available: true },
				{ method: 'cash', available: true },
				{ method: 'credit', available: true },
				{ method: 'pos', provider: 'acme', place: { kind: 'ELSEWHERE' }, available: 'yes' },
				{ method: 'iris', available: true }
			],
			delivery: { defaultMethod: 'FAX', recipientMasked: '6912345678' },
			notices: { originalNotTransmitted: 'yes', busySeries: { attemptId: '<script>' } }
		});
		expect(planted).toEqual({
			allowed: false,
			reason: 'no-credit-series',
			kind: null,
			series: null,
			ways: [
				{ method: 'cash', provider: null, place: null, available: true, unavailable: null },
				{ method: 'pos', provider: null, place: null, available: false, unavailable: null }
			],
			delivery: { method: 'PRINT', recipientMasked: null },
			notices: { notTransmitted: false, busy: { attemptId: null } }
		});
		expect(read({ series: { abbreviation: 'ΠΣΛ-Α', nextNumber: 0 } })?.series).toBeNull();
		expect(read({ series: { abbreviation: 'ΠΣΛ-Α', nextNumber: 1.5 } })?.series).toBeNull();
		for (const answer of [null, undefined, 'x', 1, []]) {
			expect(mapTillCreditPreview(answer as never), String(answer)).toBeNull();
		}
	});

	// Rewritten by D-W64-47 (card w64-w4): «the credit note's id alone» — and, for a refund to the card, the payment that runs
	// for it (133); a cash one names none.
	it('🔴 D-W64-34 · D-W64-47: the refund’s answer gives the credit note’s id (a uuid) and the id of the card payment that runs for it, else nothing', () => {
		expect(mapTillCreditIssued({ id: id(0xc4), officeId: id(0xb1) } as never)).toEqual({
			documentId: id(0xc4),
			attemptId: null
		});
		expect(
			mapTillCreditIssued({
				id: id(0xc4),
				paymentAttempt: { id: ATTEMPT, status: 'CREATED', kind: 'REFUND', expiresAt: null },
				instruction: null
			} as never)
		).toEqual({ documentId: id(0xc4), attemptId: ATTEMPT });
		expect(
			mapTillCreditIssued({ id: id(0xc4), paymentAttempt: { id: '<script>' } } as never)?.attemptId
		).toBeNull();
		for (const answer of [{ id: 'x' }, {}, null, undefined, { paymentAttempt: { id: ATTEMPT } }]) {
			expect(mapTillCreditIssued(answer as never)).toBeNull();
		}
	});

	it('🔴 D-W64-41 · D-W64-47 · U-65.6: a way’s place keeps the server’s id of a device or a terminal (a uuid alone), none for the device that asked for it', () => {
		const placeOf = (place: Record<string, unknown>) =>
			read({
				refundMethods: [
					{ method: 'pos', provider: 'viva', place, available: true, unavailableReason: null }
				]
			})?.ways[0].place;
		expect(
			placeOf({ kind: 'TARGET_DEVICE', id: STATION, name: 'Sunmi V3H', provider: 'viva' })?.id
		).toBe(STATION);
		expect(placeOf({ kind: 'WEBECR', id: STATION, name: 'Ρεσεψιόν', provider: 'webecr' })?.id).toBe(
			STATION
		);
		expect(
			placeOf({ kind: 'THIS_DEVICE', id: STATION, name: null, provider: 'viva' })?.id
		).toBeNull();
		expect(
			placeOf({ kind: 'TARGET_DEVICE', id: '../x', name: 'x', provider: 'viva' })?.id
		).toBeNull();
	});
});
