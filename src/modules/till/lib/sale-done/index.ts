import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { zonedDay } from '$shared/lib/format';
import { qrVersionFor } from '$shared/lib/qr';
import type { TillSaleAgain, TillSaleFollowUp } from '$modules/till/api/delivery';
import type { TillSaleIssued, TillSaleRejection } from '$modules/till/api/issued';
import { tillHomeClock, tillHomeWayLabel, tillHomeWhen } from '$modules/till/lib/home';
import { tillAmountText } from '$modules/till/lib/items';
import { tillPayMethodLabel, tillPaymentProviderName } from '$modules/till/lib/pay-methods';
import { tillSaleCountText } from '$modules/till/lib/sale';
import type { TillSaleChoiceRow } from '$modules/till/lib/sale-customer';
import {
	tillSaleDeliveryRefusalText,
	tillSalePayEmail,
	tillSalePayMobile
} from '$modules/till/lib/sale-pay';

/*
 * Wave 6.2 · screen 115 «Εκδόθηκε» (D-W62-E4 … E8, EH; `review/wave6/sale.js:452-518` `donePage`, `doneSheet`): the page's
 * rules — pure, no runes. What the server answers is read by `api/issued` and `api/delivery`; here only its words.
 */

type Locale = 'el' | 'en';

/** What a row's button does: the browser's print (D-W62-E9) or «Ξανά» on a send that failed (D-W62-E7). */
export type TillSaleDoneRowAction = 'print' | 'again';

/** One of the two rows (`sale.js` `.q-drows`): its key on the left, its title, a muted line, a button under them. */
export type TillSaleDoneRow = {
	id: 'aade' | 'patient';
	label: string;
	title: string;
	line: string | null;
	action: TillSaleDoneRowAction | null;
};

/** The page in words (D-W62-E5), every word from the table; nothing of the answer beyond the receipt's facts. */
export type TillSaleDonePage = {
	rejected: boolean;
	eyebrow: string;
	title: string;
	lead: string | null;
	amount: string;
	number: string;
	summary: string;
	change: { given: string; change: string } | null;
	qr: string | null;
	rows: TillSaleDoneRow[];
	sendAgain: boolean;
	moving: boolean;
};

/** The page beside the receipt's facts: «Δόθηκαν» as 112 left it in the page's memory (D-W62-B9), else none. */
export type TillSaleDoneContext = { givenInCents: number | null };

const isoOf = (at: number) => new Date(at).toISOString();

/** The platform's day of the server's now (D-118), else of the instant itself. */
const serverDayOf = (issued: TillSaleIssued, at: number) =>
	zonedDay(issued.serverAt ?? at, PLATFORM_TIME_ZONE);

/**
 * 🔴 D-W62-E5 · D-W62-CF (`sale.js:483` `pay`): the way it was paid — the 120's word for every way, and for a card or an
 * IRIS where: «WebECR» at a terminal, «{συσκευή} · {πάροχος}» on a device of the office, the web's «Στην εφαρμογή ·
 * {πάροχος}» for the application's own device; the way alone when the server names no place.
 */
export function tillSaleDoneMethod(
	paidWith: TillSaleIssued['paidWith'],
	locale: Locale
): string | null {
	if (!paidWith) return null;
	const options = { locale };
	const { method, place } = paidWith;
	if (method === 'free') return tillHomeWayLabel(method, locale);
	const word = tillPayMethodLabel(method, locale);
	if ((method !== 'pos' && method !== 'iris') || !place) return word;
	const provider = tillPaymentProviderName(place.provider);
	const where =
		place.kind === 'webecr'
			? tillPaymentProviderName('webecr')
			: place.kind === 'this-device'
				? m.payments_sale_run_where_app({ provider }, options)
				: place.name
					? m.payments_sale_pay_where_device({ device: place.name, provider }, options)
					: provider;
	return [word, where].filter(Boolean).join(' · ');
}

/**
 * 🔴 D-W62-E5 (precedent 96 `tillHomeWhen`): «Σήμερα 15:08 · {τρόπος}» on the server's day, «{ημερομηνία} 15:08 · {τρόπος}»
 * on an earlier one; the way alone without a time of issue.
 */
function leadOf(issued: TillSaleIssued, locale: Locale): string | null {
	const options = { locale };
	const method = tillSaleDoneMethod(issued.paidWith, locale) ?? '';
	if (issued.issuedAt === null) return method || null;
	const iso = isoOf(issued.issuedAt);
	const time = tillHomeClock(iso);
	const day = serverDayOf(issued, issued.issuedAt);
	if (zonedDay(issued.issuedAt, PLATFORM_TIME_ZONE) === day) {
		return m.payments_sale_done_lead_today({ time, method }, options).replace(/ · $/u, '');
	}
	const date = tillHomeWhen(iso, day, locale);
	return m.payments_sale_done_lead_day({ date, time, method }, options).replace(/ · $/u, '');
}

/** 🔴 D-W62-E0 (U-65.6): the provider's refusal in our words — one sentence per reason of the closed list. */
function reasonOf(rejection: TillSaleRejection | null, locale: Locale): string | null {
	const options = { locale };
	switch (rejection) {
		case 'invalid-data':
			return m.payments_sale_done_aade_reason_invalid_data({}, options);
		case 'totals-mismatch':
			return m.payments_sale_done_aade_reason_totals_mismatch({}, options);
		case 'card-payment-missing':
			return m.payments_sale_done_aade_reason_card_payment_missing({}, options);
		case 'card-amount-mismatch':
			return m.payments_sale_done_aade_reason_card_amount_mismatch({}, options);
		case 'card-payment-unexpected':
			return m.payments_sale_done_aade_reason_card_payment_unexpected({}, options);
		case 'card-payment-invalid':
			return m.payments_sale_done_aade_reason_card_payment_invalid({}, options);
		case 'aade-refused':
			return m.payments_sale_done_aade_reason_aade_refused({}, options);
		default:
			return null;
	}
}

/**
 * 🔴 D-W62-E5 · EH (`sale.js:472-478` `aade`): the row «ΑΑΔΕ» — transmitted with its MARK, on its way, deferred, held for the
 * card's confirmation, refused with our reason when it is a known one; NONE for a series without myDATA or a document that
 * is no receipt (`NOT_TRANSMITTED` / `NOT_ISSUED` have no words).
 */
function aadeRowOf(issued: TillSaleIssued, locale: Locale): TillSaleDoneRow | null {
	const options = { locale };
	const row = (title: string, line: string | null): TillSaleDoneRow => ({
		id: 'aade',
		label: m.payments_sale_done_aade_label({}, options),
		title,
		line,
		action: null
	});
	const { state, mark, rejection } = issued.transmission;
	switch (state) {
		case 'transmitted':
			return row(
				m.payments_sale_done_aade_sent({}, options),
				mark ? m.payments_sale_done_aade_mark({ mark }, options) : null
			);
		case 'transmitting':
			return row(
				m.payments_sale_done_aade_sending({}, options),
				m.payments_sale_done_aade_sending_body({}, options)
			);
		case 'deferred':
			return row(
				m.payments_sale_done_aade_deferred({}, options),
				m.payments_sale_done_aade_deferred_body({}, options)
			);
		case 'awaiting-card':
			return row(
				m.payments_sale_done_aade_claimed({}, options),
				m.payments_sale_done_aade_claimed_body({}, options)
			);
		case 'rejected':
			return row(m.payments_sale_done_aade_rejected({}, options), reasonOf(rejection, locale));
		default:
			return null;
	}
}

/** «Στάλθηκε 15:08» (the server's day) or its date (an earlier one), with «· μένουν {ν} SMS» only for a count above 0. */
function sentOf(issued: TillSaleIssued, sms: boolean, locale: Locale): string | null {
	const at = issued.delivery?.doneAt ?? null;
	if (at === null) return null;
	const options = { locale };
	const time = tillHomeWhen(isoOf(at), serverDayOf(issued, at), locale);
	const units = issued.smsUnits ?? 0;
	return sms && units > 0
		? m.payments_sale_done_patient_sent_left(
				{ time, count: new Intl.NumberFormat(locale).format(units) },
				options
			)
		: m.payments_sale_done_patient_sent({ time }, options);
}

/**
 * 🔴 D-W62-E7 (`sale.js:486-492` `del`): the row «Στον ασθενή» from the latest send — printed on a printer or on a device of
 * the office by its name in «», «Τυπώνεται…» while it prints; on the web a print nobody named (or none, or one that failed)
 * is the browser's own: «Εκτύπωση από τον browser» with «Εκτύπωση». An SMS or email to the recipient the server masked: sent
 * (with the SMS left), waiting for the transmission, leaving shortly, retried by the server, or not sent with «Ξανά».
 */
function patientRowOf(issued: TillSaleIssued, locale: Locale): TillSaleDoneRow {
	const options = { locale };
	const row = (
		title: string,
		line: string | null,
		action: TillSaleDoneRowAction | null = null
	): TillSaleDoneRow => ({
		id: 'patient',
		label: m.payments_sale_done_patient_label({}, options),
		title,
		line,
		action
	});
	const browserPrint = row(
		m.payments_sale_done_patient_browser({}, options),
		m.payments_sale_done_patient_browser_body({}, options),
		'print'
	);
	const delivery = issued.delivery;
	if (!delivery) return browserPrint;
	if (delivery.method === 'PRINT') {
		if (delivery.status === 'pending' || delivery.status === 'retrying') {
			return row(m.payments_sale_done_patient_printing({}, options), null);
		}
		const { printerName, stationName } = delivery;
		if (delivery.status !== 'done' || (!printerName && !stationName)) return browserPrint;
		const note =
			issued.transmission.state === 'deferred'
				? m.payments_sale_done_patient_deferred_note({}, options)
				: null;
		return row(
			printerName
				? m.payments_sale_done_patient_printer({ name: printerName }, options)
				: m.payments_sale_done_patient_device({ device: stationName ?? '' }, options),
			note
		);
	}
	const sms = delivery.method === 'SMS';
	const to = delivery.recipientMasked;
	const way = sms
		? m.payments_delivery_method_sms({}, options)
		: m.payments_delivery_method_email({}, options);
	const head = !to
		? way
		: sms
			? m.payments_sale_done_patient_sms({ mobile: to }, options)
			: m.payments_sale_done_patient_email({ email: to }, options);
	switch (delivery.status) {
		case 'done':
			return row(head, sentOf(issued, sms, locale));
		case 'awaiting-transmission':
			return row(head, m.payments_sale_done_patient_awaits({}, options));
		case 'pending':
			return row(head, m.payments_sale_done_patient_soon({}, options));
		case 'retrying':
			return row(head, m.payments_sale_done_patient_retrying({}, options));
		default: {
			const failed = !to
				? way
				: sms
					? m.payments_sale_done_patient_sms_failed({ mobile: to }, options)
					: m.payments_sale_done_patient_email_failed({ email: to }, options);
			return row(failed, m.payments_sale_done_patient_failed_body({}, options), 'again');
		}
	}
}

/**
 * 🔴 D-W62-B9 · E5 (`sale.js:484` `change`): «Δόθηκαν · Ρέστα» only for cash, from the page's memory of 112 alone, and only
 * when what was given covers the amount.
 */
function changeOf(
	issued: TillSaleIssued,
	givenInCents: number | null,
	locale: Locale
): TillSaleDonePage['change'] {
	if (issued.paidWith?.method !== 'cash' || givenInCents === null || givenInCents <= 0) return null;
	if (givenInCents < issued.amountInCents) return null;
	const options = { locale };
	return {
		given: m.payments_sale_done_given({ amount: tillAmountText(givenInCents, locale) }, options),
		change: m.payments_sale_pay_given_change(
			{ amount: tillAmountText(givenInCents - issued.amountInCents, locale) },
			options
		)
	};
}

/**
 * 🔴 D-W62-E5 … E7 · EH (screen 115 «Εκδόθηκε», `sale.js` `donePage`): ONE issued receipt as its page in words — the series,
 * «Εκδόθηκε» with «Σήμερα {ώρα} · {τρόπος}» (or «Η απόδειξη θέλει διόρθωση» with its sentence, when the provider refused
 * it), the card (amount, the number bold, «{ν} είδη · {πελάτης}», «Δόθηκαν · Ρέστα», the QR only once transmitted and only
 * when it fits a symbol), the rows «ΑΑΔΕ» and «Στον ασθενή», «Στείλτε ξανά» (never for a refused one) and whether the
 * server still moves something (it reads again).
 */
export function tillSaleDonePage(
	issued: TillSaleIssued,
	context: TillSaleDoneContext,
	locale: Locale
): TillSaleDonePage {
	const options = { locale };
	const rejected = issued.transmission.state === 'rejected';
	const { name, code, number } = issued.series;
	const qr = issued.transmission.qrUrl;
	const aade = aadeRowOf(issued, locale);
	return {
		rejected,
		eyebrow: name ?? code,
		title: rejected
			? m.payments_sale_done_rejected_title({}, options)
			: m.payments_sale_done_title({}, options),
		lead: rejected
			? m.payments_sale_done_rejected_lead({ code, number }, options)
			: leadOf(issued, locale),
		amount: tillAmountText(issued.amountInCents, locale),
		number: `${code} ${number}`,
		summary: `${tillSaleCountText(issued.itemCount, locale)} · ${
			issued.customerName ?? m.payments_customer_type_citizen({}, options)
		}`,
		change: changeOf(issued, context.givenInCents, locale),
		qr: qr && qrVersionFor(qr) !== null ? qr : null,
		rows: [...(aade ? [aade] : []), patientRowOf(issued, locale)],
		sendAgain: !rejected,
		moving: issued.pollMs !== null
	};
}

/**
 * «Στείλτε ξανά» as the doctor leaves it: the way picked (none yet), what was typed, whether «Αποστολή» was pressed, and
 * whether the server refused the recipient typed (until it is typed again).
 */
export type TillSaleDoneAgainDraft = {
	way: 'PRINT' | 'SMS' | 'EMAIL' | null;
	phone: string;
	email: string;
	tried: boolean;
	refused: boolean;
};

export const TILL_SALE_DONE_AGAIN_EMPTY: TillSaleDoneAgainDraft = {
	way: null,
	phone: '',
	email: '',
	tried: false,
	refused: false
};

/** The window in words (D-W62-E8): its rows, the field of a recipient typed now, «Διαλέξτε πώς.», its button's word. */
export type TillSaleDoneAgainView = {
	rows: (TillSaleChoiceRow & { off: boolean })[];
	field: { kind: 'sms' | 'email'; error: string | null } | null;
	choose: string | null;
	action: string;
};

/** The recipient the receipt kept, ONLY as the server masked it (U-169): the SMS's for a named customer, the email's. */
function keptOf(issued: TillSaleIssued, followUp: TillSaleFollowUp) {
	return {
		sms: followUp.phoneMasked !== null && issued.customerName !== null,
		email: followUp.emailMasked !== null
	};
}

/**
 * 🔴 D-W62-E8 · E9 · EH (`sale.js:507-518` `doneSheet`): «Στείλτε ξανά» — three rows one under the other: «Εκτύπωση» «Από τον
 * browser.» (the browser's print, D-W62-E9), «SMS» (off before the transmission with «Μόλις διαβιβαστεί η
 * απόδειξη.», or with the server's reason; else the kept mobile masked — «του» for a business, «της/του» for a patient, the
 * 112's words — or «Σε κινητό που γράφετε.»), «Email» (the kept email masked, or «Σε email που γράφετε.»); a field only for
 * a recipient typed now, its error once «Αποστολή» was pressed; «Διαλέξτε πώς.» for a press with no way.
 */
export function tillSaleDoneAgain(
	issued: TillSaleIssued,
	followUp: TillSaleFollowUp,
	draft: TillSaleDoneAgainDraft,
	locale: Locale
): TillSaleDoneAgainView {
	const options = { locale };
	const kept = keptOf(issued, followUp);
	const off = offOf(issued, followUp);
	const way = wayOf(draft, off);
	return {
		rows: [
			{
				id: 'PRINT',
				name: m.payments_sale_pay_delivery_print({}, options),
				line: m.payments_sale_done_sheet_browser({}, options),
				chosen: way === 'PRINT',
				off: off.print
			},
			{
				id: 'SMS',
				name: m.payments_delivery_method_sms({}, options),
				line: smsLineOf(issued, followUp, off.sms, locale),
				chosen: way === 'SMS',
				off: off.sms
			},
			{
				id: 'EMAIL',
				name: m.payments_delivery_method_email({}, options),
				line: emailLineOf(followUp, off.email, locale),
				chosen: way === 'EMAIL',
				off: off.email
			}
		],
		field: fieldOf(way, kept, draft, locale),
		choose: draft.tried && way === null ? m.payments_sale_done_sheet_pick({}, options) : null,
		action:
			way === 'PRINT'
				? m.payments_sale_pay_delivery_print({}, options)
				: m.payments_sale_done_sheet_send({}, options)
	};
}

/**
 * Which ways are off now: never the browser's print (D-W62-E9, no server); the SMS before the transmission (it carries the
 * receipt's link) or when the server refuses it; the email when the server refuses it.
 */
function offOf(issued: TillSaleIssued, followUp: TillSaleFollowUp) {
	return {
		print: false,
		sms: issued.transmission.state !== 'transmitted' || !followUp.sms.allowed,
		email: !followUp.email.allowed
	};
}

/** The way the window has: the one picked, unless it is off now (a refusal of the server meanwhile) — then none. */
function wayOf(
	draft: TillSaleDoneAgainDraft,
	off: ReturnType<typeof offOf>
): TillSaleDoneAgainDraft['way'] {
	if (draft.way === 'PRINT' && off.print) return null;
	if (draft.way === 'SMS' && off.sms) return null;
	if (draft.way === 'EMAIL' && off.email) return null;
	return draft.way;
}

/**
 * The SMS row's line: «Μόλις διαβιβαστεί η απόδειξη.» before the transmission; the server's reason when it refuses; the kept
 * mobile masked («του» for a business, the 112's «της/του» for a patient: the server names no gender); else a typed one.
 */
function smsLineOf(
	issued: TillSaleIssued,
	followUp: TillSaleFollowUp,
	off: boolean,
	locale: Locale
): string | null {
	const options = { locale };
	const refusal = followUp.sms.refusal;
	if (issued.transmission.state !== 'transmitted' || refusal === 'RECEIPT_NOT_TRANSMITTED') {
		return m.payments_sale_done_sheet_sms_waits({}, options);
	}
	if (off) return refusal ? tillSaleDeliveryRefusalText(refusal, locale) : null;
	if (!keptOf(issued, followUp).sms) return m.payments_sale_done_sheet_sms_typed({}, options);
	const to = { name: issued.customerName ?? '', mobile: followUp.phoneMasked ?? '' };
	return issued.business
		? m.payments_sale_done_sheet_sms_to_business(to, options)
		: m.payments_sale_pay_delivery_sms_to_plain(to, options);
}

/** The email row's line: the server's reason when it refuses; the kept email masked; else a typed one. */
function emailLineOf(followUp: TillSaleFollowUp, off: boolean, locale: Locale): string | null {
	const options = { locale };
	const refusal = followUp.email.refusal;
	if (off) return refusal ? tillSaleDeliveryRefusalText(refusal, locale) : null;
	return followUp.emailMasked !== null
		? m.payments_sale_pay_delivery_email_to({ email: followUp.emailMasked }, options)
		: m.payments_sale_done_sheet_email_typed({}, options);
}

/**
 * The field of a recipient typed now (none for a kept one), its error once «Αποστολή» was pressed — one the page can tell
 * (no Greek mobile, no email) or one the server refused (`doc0037`, its email rule).
 */
function fieldOf(
	way: TillSaleDoneAgainDraft['way'],
	kept: ReturnType<typeof keptOf>,
	draft: TillSaleDoneAgainDraft,
	locale: Locale
): TillSaleDoneAgainView['field'] {
	const options = { locale };
	if (way === 'SMS' && !kept.sms) {
		const wrong = draft.tried && (draft.refused || tillSalePayMobile(draft.phone) === null);
		return {
			kind: 'sms',
			error: wrong ? m.payments_sale_pay_delivery_mobile_error({}, options) : null
		};
	}
	if (way === 'EMAIL' && !kept.email) {
		const wrong = draft.tried && (draft.refused || tillSalePayEmail(draft.email) === null);
		return {
			kind: 'email',
			error: wrong ? m.payments_sale_pay_delivery_email_error({}, options) : null
		};
	}
	return null;
}

/**
 * 🔴 D-W62-E8: what ONE «Αποστολή» sends — by SMS or email to the kept recipient (none named: the server sends to it), or to
 * the one typed now when it is a Greek mobile / an email; `'print'` for the browser's print (D-W62-E9, no server); `null`
 * for nothing to send (no way, a way that is off, a recipient typed wrong).
 */
export function tillSaleDoneAgainPlan(
	issued: TillSaleIssued,
	followUp: TillSaleFollowUp,
	draft: TillSaleDoneAgainDraft
): TillSaleAgain | 'print' | null {
	const way = wayOf(draft, offOf(issued, followUp));
	if (way === null) return null;
	if (way === 'PRINT') return 'print';
	const kept = keptOf(issued, followUp);
	if (way === 'SMS') {
		if (kept.sms) return { method: 'SMS' };
		const phone = tillSalePayMobile(draft.phone);
		return phone ? { method: 'SMS', phone } : null;
	}
	if (kept.email) return { method: 'EMAIL' };
	const email = tillSalePayEmail(draft.email);
	return email ? { method: 'EMAIL', email } : null;
}
