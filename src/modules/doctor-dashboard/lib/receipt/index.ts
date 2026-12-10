import type { AppointmentStatus } from '$shared/lib/api-client';
import {
	isAppointmentReceiptShown,
	type AppointmentReceipt
} from '$shared/lib/appointment-receipt';
import type {
	DoctorAppointmentDetailFacts,
	DoctorAppointmentFacts
} from '$modules/doctor-dashboard/api/appointments';

/**
 * 🔴 D-W62-G7 (screen 117): what the doctor's pages hand to the screen's «Απόδειξη» of ONE appointment (the till draws it; a
 * module never imports another, D-W61-03) — its id, its office, its state, the receipt read beside it, the titles of its
 * active services and its final price in cents (`null`: not read on this page), and how its page reads it again.
 */
export type DoctorAppointmentReceiptSlot = {
	id: string;
	officeId: string | null;
	status: AppointmentStatus;
	receipt: AppointmentReceipt;
	services: string[];
	totalInCents: number | null;
	reread: () => void;
};

/** A price in euros (the appointment's final total) in cents; none for no price. */
const centsOf = (amount: number | null) =>
	amount !== null && Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : null;

/**
 * 🔴 D-W62-G7 (screen 68): the slot of the appointment's page — only where the receipt is shown (from «Ήρθε», a completed
 * visit, a doctor with a till; an ended licence never offered a new one), with every active service and the final price.
 */
export function doctorAppointmentReceiptSlot(
	appointment: DoctorAppointmentDetailFacts,
	readOnly: boolean,
	reread: () => void
): DoctorAppointmentReceiptSlot | null {
	const { status, receipt } = appointment;
	if (!receipt || !isAppointmentReceiptShown({ status, receipt, readOnly })) return null;
	return {
		id: appointment.id,
		officeId: appointment.officeId,
		status,
		receipt,
		services: [
			...new Set(appointment.serviceLines.filter((line) => line.isActive).map((line) => line.title))
		],
		totalInCents: centsOf(appointment.totalAmount),
		reread
	};
}

/**
 * 🔴 D-W62-G7 (screen 66 «Ολοκληρώθηκαν σήμερα»): the slot of a card — the same rule; the card's facts keep its first service
 * alone and no price (the row says «Απόδειξη», «Συνέχεια απόδειξης» or the number, never an amount to cut).
 */
export function doctorCardReceiptSlot(
	appointment: DoctorAppointmentFacts,
	readOnly: boolean,
	reread: () => void
): DoctorAppointmentReceiptSlot | null {
	const { status, receipt } = appointment;
	if (!receipt || !isAppointmentReceiptShown({ status, receipt, readOnly })) return null;
	return {
		id: appointment.id,
		officeId: appointment.officeId,
		status,
		receipt,
		services: appointment.service ? [appointment.service.title] : [],
		totalInCents: null,
		reread
	};
}
