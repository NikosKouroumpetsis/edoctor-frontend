import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import type { AppointmentReceipt } from '$shared/lib/appointment-receipt';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { zonedDay } from '$shared/lib/format';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';
import { tillHomeClock, tillHomeWayLabel } from '$modules/till/lib/home';
import { tillAmountText } from '$modules/till/lib/items';

/*
 * Wave 6.2 · screen 117 «Απόδειξη από ραντεβού» (D-W62-G7 · G8; `review/wave6/sale.js` `apReceipt` / `apRowBtn`, `117-appt.html`):
 * the words of an appointment's receipt on the doctor's pages (68, 66, 96) — pure, no runes. The receipt itself is the
 * server's (`receipt` beside the appointment); here only which of its three forms shows and what each says.
 */

type Locale = 'el' | 'en';

/** The ways a receipt is paid with, the contract's words (a word of none of them is no way). */
const METHODS: readonly TillPaymentMethod[] = [
	'cash',
	'credit',
	'deposit',
	'web-banking',
	'check',
	'free',
	'pos',
	'iris',
	'iris-remote'
];

/**
 * 🔴 D-W62-G7 (the three forms): «Απόδειξη {ποσό}» to cut it (`none`); «Η απόδειξη είναι ανοιχτή · Συνέχεια» (`open`, its 107);
 * «Απόδειξη {κωδικός} {αριθμός} · {ποσό}» and «Δείτε την απόδειξη» (`issued`, its 115). `title` the block's first line,
 * `line` the one under it (`null` none), `action` the words of the press that cuts it.
 */
export type TillAppointmentReceiptView =
	| { kind: 'none'; title: string; line: string | null; action: string }
	| { kind: 'open'; title: string; line: string | null; cartId: string }
	| { kind: 'issued'; title: string; line: string | null; documentId: string };

/**
 * 🔴 D-W62-G7 (`sale.js:1428`): the line of an issued receipt — its way and «σήμερα {ώρα}», or (another day, 96's precedent)
 * its date and hour; without a way read, only when.
 */
function issuedLine(
	method: string | null,
	issuedAt: string | null,
	day: string,
	locale: Locale
): string | null {
	const options = { locale };
	const way = METHODS.find((entry) => entry === method);
	const word = way ? tillHomeWayLabel(way, locale) : null;
	const at = issuedAt ? Date.parse(issuedAt) : Number.NaN;
	const time = tillHomeClock(issuedAt);
	if (!Number.isFinite(at) || !time) return word;
	const on = zonedDay(at, PLATFORM_TIME_ZONE);
	if (on === day) {
		return word
			? m.payments_appointment_receipt_issued_today({ method: word, time }, options)
			: m.payments_sale_fail_today({ time }, options);
	}
	const date = formatCalendarDay(on, locale, { day: 'numeric', month: 'short' }) ?? '';
	return word
		? m.payments_appointment_receipt_issued_on({ method: word, date, time }, options)
		: `${date} ${time}`;
}

/**
 * 🔴 D-W62-G7 · U-270.1 (screen 68 «Απόδειξη», `sale.js` `apReceipt`): the block of ONE appointment's receipt — to cut it
 * («{υπηρεσίες} · {ποσό}. Ανοίγει με τον ασθενή και την υπηρεσία / τις υπηρεσίες του ραντεβού.», «Απόδειξη {ποσό}»; without
 * a price read, «Απόδειξη»), open («Ξεκίνησε {ώρα} · δεν πληρώθηκε ακόμη.») or issued; `day` is the platform's today.
 */
export function tillAppointmentReceiptView(
	input: {
		receipt: AppointmentReceipt;
		services: readonly string[];
		totalInCents: number | null;
	},
	day: string,
	locale: Locale
): TillAppointmentReceiptView {
	const options = { locale };
	const { receipt } = input;
	if (receipt.state === 'open') {
		const time = tillHomeClock(receipt.startedAt);
		return {
			kind: 'open',
			title: m.payments_appointment_receipt_open_title({}, options),
			line: time ? m.payments_appointment_receipt_open_line({ time }, options) : null,
			cartId: receipt.cartId
		};
	}
	if (receipt.state === 'issued') {
		return {
			kind: 'issued',
			title: m.payments_appointment_receipt_issued_title(
				{
					code: receipt.code,
					number: String(receipt.number),
					amount: tillAmountText(receipt.totalInCents, locale)
				},
				options
			),
			line: issuedLine(receipt.method, receipt.issuedAt, day, locale),
			documentId: receipt.documentId
		};
	}
	const amount = input.totalInCents === null ? null : tillAmountText(input.totalInCents, locale);
	const services = input.services.join(', ');
	const line =
		amount && services
			? input.services.length > 1
				? m.payments_appointment_receipt_line_many({ services, amount }, options)
				: m.payments_appointment_receipt_line_one({ services, amount }, options)
			: null;
	return {
		kind: 'none',
		title: m.payments_appointment_receipt_title({}, options),
		line,
		action: amount
			? m.payments_appointment_receipt_cut({ amount }, options)
			: m.payments_appointment_receipt_title({}, options)
	};
}

/**
 * 🔴 D-W62-G7 (screen 66 «Ολοκληρώθηκαν σήμερα», `sale.js` `apRowBtn`): what a card says in the place of its answers —
 * «Απόδειξη» to cut it, «Συνέχεια απόδειξης» of an open one, the issued one's number and amount (no press).
 */
export function tillAppointmentReceiptRow(
	receipt: AppointmentReceipt,
	locale: Locale
): { kind: AppointmentReceipt['state']; words: string } {
	const options = { locale };
	switch (receipt.state) {
		case 'open':
			return { kind: 'open', words: m.payments_appointment_receipt_resume({}, options) };
		case 'issued':
			return {
				kind: 'issued',
				words: m.payments_appointment_receipt_issued_title(
					{
						code: receipt.code,
						number: String(receipt.number),
						amount: tillAmountText(receipt.totalInCents, locale)
					},
					options
				)
			};
		default:
			return { kind: 'none', words: m.payments_appointment_receipt_title({}, options) };
	}
}
