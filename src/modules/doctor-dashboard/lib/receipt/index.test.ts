import { describe, expect, it, vi } from 'vitest';
import {
	mapDoctorAppointment,
	mapDoctorAppointmentDetail,
	type DoctorAppointmentDetailFacts,
	type DoctorAppointmentFacts
} from '$modules/doctor-dashboard/api/appointments';
import { doctorAppointmentRow } from '$modules/doctor-dashboard/api/appointments/doctor-appointment.sample';
import { doctorAppointmentReceiptSlot, doctorCardReceiptSlot } from '.';

const OFFICE = '0193d000-0000-7000-8000-0000000000f1';
const NONE = { state: 'NONE', cartId: null, startedAt: null, document: null };

function detail(patch: Record<string, unknown> = {}): DoctorAppointmentDetailFacts {
	const facts = mapDoctorAppointmentDetail({
		...doctorAppointmentRow({ status: 'completed', receipt: NONE }),
		officeId: OFFICE,
		finalTotalAmount: 45,
		serviceLines: [
			{ serviceTitleSnapshot: 'Επίσκεψη', isActive: true, lineGrossAmount: 30 },
			{ serviceTitleSnapshot: 'Ηλεκτροκαρδιογράφημα', isActive: true, lineGrossAmount: 15 },
			{ serviceTitleSnapshot: 'Αφαιρέθηκε', isActive: false, lineGrossAmount: 10 }
		],
		...patch
	} as never);
	if (!facts) throw new Error('no facts');
	return facts;
}

function row(patch: Record<string, unknown> = {}): DoctorAppointmentFacts {
	const facts = mapDoctorAppointment(
		doctorAppointmentRow({ status: 'completed', receipt: NONE, ...patch })
	);
	if (!facts) throw new Error('no facts');
	return facts;
}

describe('🔴 D-W62-G7 · the slot of an appointment’s «Απόδειξη» (card w62-w16, screen 117)', () => {
	it('D-W62-G7 (68): the id, the office, the receipt, the active services, the final price in cents, the page’s read again', () => {
		const reread = vi.fn();
		const slot = doctorAppointmentReceiptSlot(detail(), false, reread);
		expect(slot).toMatchObject({
			officeId: OFFICE,
			status: 'completed',
			receipt: { state: 'none' },
			services: ['Επίσκεψη', 'Ηλεκτροκαρδιογράφημα'],
			totalInCents: 4500
		});
		slot?.reread();
		expect(reread).toHaveBeenCalledTimes(1);
	});

	it('🔴 D-W62-G7 · U-270.1 (negative): never before «Ήρθε», never «Δεν ήρθε» / cancelled, never without a till (no receipt read)', () => {
		for (const status of ['pending', 'booked', 'no_show', 'canceled']) {
			expect(
				doctorAppointmentReceiptSlot(detail({ status }), false, () => {}),
				status
			).toBeNull();
			expect(
				doctorCardReceiptSlot(row({ status }), false, () => {}),
				status
			).toBeNull();
		}
		expect(
			doctorAppointmentReceiptSlot(detail({ status: 'checked_in' }), false, () => {})
		).not.toBeNull();
		expect(
			doctorAppointmentReceiptSlot(detail({ receipt: undefined }), false, () => {})
		).toBeNull();
		expect(doctorCardReceiptSlot(row({ receipt: undefined }), false, () => {})).toBeNull();
	});

	it('🔴 D-W62-01 (negative): an ended licence is never offered a new receipt; one open or issued it still reads', () => {
		expect(doctorAppointmentReceiptSlot(detail(), true, () => {})).toBeNull();
		expect(
			doctorCardReceiptSlot(
				row({
					receipt: {
						state: 'OPEN',
						cartId: '0199a0d0-0000-7000-8000-0000000011c1',
						startedAt: null,
						document: null
					}
				}),
				true,
				() => {}
			)
		).toMatchObject({ receipt: { state: 'open' }, totalInCents: null });
	});

	it('D-W62-G7 (66): the card keeps its first service, no price', () => {
		expect(doctorCardReceiptSlot(row(), false, () => {})).toMatchObject({
			receipt: { state: 'none' },
			services: ['Επίσκεψη'],
			totalInCents: null
		});
	});
});
