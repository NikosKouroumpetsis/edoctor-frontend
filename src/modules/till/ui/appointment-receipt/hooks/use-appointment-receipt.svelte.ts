import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { useTillNewReceipt } from '$modules/till/ui/new-receipt';
import type { TillAppointmentReceiptFacts, TillAppointmentReceiptLinks } from '../types';

/**
 * 🔴 D-W62-G8 · GC (screen 117): «Απόδειξη {ποσό}» of ONE appointment — the till's «Νέα απόδειξη» from the appointment: ONE
 * write ⇒ its 107; the office's other open receipt ⇒ the question «Υπάρχει ανοιχτή απόδειξη» (an empty one replaced without
 * it); the appointment changed under the page (issued meanwhile) ⇒ the page reads it again. Opening the page writes nothing.
 */
export function useTillAppointmentReceipt(options: {
	appointment: () => TillAppointmentReceiptFacts;
	links: () => TillAppointmentReceiptLinks;
	locale: () => SupportedLocale;
}) {
	const toasts = getToastsOptional();
	const receipt = useTillNewReceipt({
		locale: options.locale,
		links: () => ({ cart: options.links().cart, till: null })
	});

	return {
		/** The question «Υπάρχει ανοιχτή απόδειξη» of this press (`TillNewReceiptAsk`). */
		receipt,
		/** The press on its way: its button busy, presses refused. */
		get busy() {
			return receipt.busy;
		},
		/** ONE write ⇒ 107; anything but the question reads the appointment again (its «Απόδειξη» says the server's truth). */
		async cut() {
			const appointment = options.appointment();
			if (!appointment.officeId) {
				toasts?.show({ message: tillWriteFailureText('unknown', options.locale()) });
				return 'refused' as const;
			}
			const outcome = await receipt.startAppointment(appointment.officeId, appointment.id);
			if (outcome !== 'skipped') appointment.reread();
			return outcome;
		}
	};
}

export type TillAppointmentReceipt = ReturnType<typeof useTillAppointmentReceipt>;
