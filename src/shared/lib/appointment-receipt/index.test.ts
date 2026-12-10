import { describe, expect, it } from 'vitest';
import { isAppointmentReceiptShown, readAppointmentReceipt, type AppointmentReceipt } from '.';

const CART = '0199a0d0-0000-7000-8000-000000001170';
const DOCUMENT = '0199a0d0-0000-7000-8000-000000001171';
const ISSUED = {
	id: DOCUMENT,
	abbreviation: 'ΑΠΥ-Α',
	number: 129,
	totalAmountInCents: 6000,
	paymentMethod: 'cash',
	issuedAt: '2026-12-07T07:20:00.000Z'
};

describe('shared/lib/appointment-receipt · the receipt of an appointment, a closed union (D-W62-G5)', () => {
	it('D-W62-G5: NONE · OPEN · ISSUED as the server writes them', () => {
		expect(
			readAppointmentReceipt({ state: 'NONE', cartId: null, startedAt: null, document: null })
		).toEqual({ state: 'none' });
		expect(
			readAppointmentReceipt({
				state: 'OPEN',
				cartId: CART,
				startedAt: '2026-12-07T07:15:00.000Z',
				document: null
			})
		).toEqual({ state: 'open', cartId: CART, startedAt: '2026-12-07T07:15:00.000Z' });
		expect(
			readAppointmentReceipt({ state: 'ISSUED', cartId: null, startedAt: null, document: ISSUED })
		).toEqual({
			state: 'issued',
			documentId: DOCUMENT,
			code: 'ΑΠΥ-Α',
			number: 129,
			totalInCents: 6000,
			method: 'cash',
			issuedAt: '2026-12-07T07:20:00.000Z'
		});
	});

	it('🔴 D-W62-G7: no key at all (a doctor without a till, the patient side) is none read — `null`, never «none»', () => {
		expect(readAppointmentReceipt(undefined)).toBeNull();
		expect(readAppointmentReceipt(null)).toBeNull();
	});

	it('🔴 U-65.6 (negative): an answer that is not whole is nothing — never a receipt made up', () => {
		expect(readAppointmentReceipt({ state: 'OPEN', cartId: 'not-an-id' })).toBeNull();
		expect(readAppointmentReceipt({ state: 'OPEN', cartId: `${CART}/x` })).toBeNull();
		expect(readAppointmentReceipt({ state: 'ISSUED', document: null })).toBeNull();
		expect(
			readAppointmentReceipt({ state: 'ISSUED', document: { ...ISSUED, id: 'javascript:x' } })
		).toBeNull();
		expect(
			readAppointmentReceipt({ state: 'ISSUED', document: { ...ISSUED, number: 0 } })
		).toBeNull();
		expect(
			readAppointmentReceipt({ state: 'ISSUED', document: { ...ISSUED, totalAmountInCents: -1 } })
		).toBeNull();
		expect(
			readAppointmentReceipt({
				state: 'ISSUED',
				document: { ...ISSUED, abbreviation: 'Α'.repeat(51) }
			})
		).toBeNull();
		expect(readAppointmentReceipt({ state: 'PAID' })).toBeNull();
		expect(readAppointmentReceipt('ISSUED')).toBeNull();
		expect(readAppointmentReceipt([{ state: 'NONE' }])).toBeNull();
	});

	it('🔴 D-W62-G7 · U-270.1: shown from «Ήρθε» and on «Ολοκληρώθηκε» only, with a receipt read; never before, never «Δεν ήρθε» / cancelled', () => {
		const none: AppointmentReceipt = { state: 'none' };
		const open: AppointmentReceipt = { state: 'open', cartId: CART, startedAt: null };
		const shown = (status: Parameters<typeof isAppointmentReceiptShown>[0]['status']) =>
			isAppointmentReceiptShown({ status, receipt: none, readOnly: false });
		expect(shown('checked_in')).toBe(true);
		expect(shown('completed')).toBe(true);
		for (const status of [
			'pending',
			'booked',
			'no_show',
			'canceled',
			'rejected',
			'expired',
			'unavailable'
		] as const) {
			expect(shown(status), status).toBe(false);
		}
		expect(isAppointmentReceiptShown({ status: 'completed', receipt: null, readOnly: false })).toBe(
			false
		);
		// 🔴 D-W62-01 · U-245.7: an ended licence sees what exists, is never offered a new one.
		expect(isAppointmentReceiptShown({ status: 'completed', receipt: none, readOnly: true })).toBe(
			false
		);
		expect(isAppointmentReceiptShown({ status: 'completed', receipt: open, readOnly: true })).toBe(
			true
		);
	});

	it('🔴 U-65.6 (negative): a way that is no contract word and a time that is no instant are dropped, the rest kept', () => {
		const read = readAppointmentReceipt({
			state: 'ISSUED',
			document: { ...ISSUED, paymentMethod: '<b>cash</b>', issuedAt: 'today' }
		});
		expect(read).toMatchObject({ state: 'issued', method: null, issuedAt: null });
		expect(readAppointmentReceipt({ state: 'OPEN', cartId: CART, startedAt: '09:15' })).toEqual({
			state: 'open',
			cartId: CART,
			startedAt: null
		});
	});
});
