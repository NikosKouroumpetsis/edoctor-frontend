import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { zonedDay } from '$shared/lib/format';
import { qrVersionFor } from '$shared/lib/qr';
import type {
	TillSaleAgain,
	TillSaleBrowserPrint,
	TillSaleFollowUp
} from '$modules/till/api/delivery';
import type {
	TillSaleIssued,
	TillSaleIssuedDelivery,
	TillSalePrintFailure,
	TillSalePrintKind,
	TillSaleRejection
} from '$modules/till/api/issued';
import { TILL_SALE_PRINT_SILENT_MS } from '$modules/till/config';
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

/**
 * What a row's button does: the browser's print (D-W62-E9) or «Ξανά» on a send that failed (D-W62-E7); 🔴 D-W63-6A (screen
 * 129) on a device's print that did not come out, «Ξανά στη {συσκευή}» (`device`) or «Εκτύπωση από τον browser» (`browser`).
 */
/** 🔴 w64-w5b (D-W64-5A, `sale.js:519`): `fix` — «Διόρθωση» under a refused receipt's «ΑΑΔΕ» ⇒ 134. */
export type TillSaleDoneRowAction = 'print' | 'again' | 'device' | 'browser' | 'fix';

/**
 * One of the two rows (`sale.js` `.q-drows`): its key on the left, its title, a muted line, a button under them — 🔴
 * D-W63-6A: on a device's print the first one stands out and a second may follow (`alternative`), and the device's name
 * is the one «Ξανά στη {συσκευή}» says (`device`).
 */
export type TillSaleDoneRow = {
	id: 'aade' | 'patient';
	label: string;
	title: string;
	line: string | null;
	action: TillSaleDoneRowAction | null;
	alternative: TillSaleDoneRowAction | null;
	device: string | null;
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

/**
 * The page beside the receipt's facts: 🔴 D-W63-6A the job of a device's print the doctor chose to print from the browser
 * instead (the page's memory alone), else none; 🔴 D-W63-6F this browser's own station in the receipt's office, where it
 * knows one, else none. Rewritten by D-W64-2J (U-318): «Δόθηκαν» is the payment's own (`document.cashGivenInCents`), no
 * longer the page's memory of 112.
 */
export type TillSaleDoneContext = {
	printedHereFor?: string | null;
	ownStationId?: string | null;
};

const isoOf = (at: number) => new Date(at).toISOString();

/** The platform's day of the server's now (D-118), else of the instant itself. */
const serverDayOf = (issued: TillSaleIssued, at: number) =>
	zonedDay(issued.serverAt ?? at, PLATFORM_TIME_ZONE);

/**
 * 🔴 D-W62-E5 · D-W62-CF · D-W64-2Q (`docs.js` `place`): the way it was paid — the 120's word for every way, and for a
 * card or an IRIS «{τρόπος} · {πάροχος} · {συσκευή}» (115 and 131 alike): the device the server names, for the
 * application's own payment the device that issued it (`issuedOn`), else «Στην εφαρμογή»; «WebECR» at a terminal; the way
 * alone when the server names no place.
 */
export function tillSaleDoneMethod(
	paidWith: TillSaleIssued['paidWith'],
	locale: Locale,
	issuedOn: string | null = null
): string | null {
	if (!paidWith) return null;
	const options = { locale };
	const { method, place } = paidWith;
	if (method === 'free') return tillHomeWayLabel(method, locale);
	const word = tillPayMethodLabel(method, locale);
	if ((method !== 'pos' && method !== 'iris') || !place) return word;
	if (place.kind === 'webecr') return [word, tillPaymentProviderName('webecr')].join(' · ');
	const own = place.kind === 'this-device';
	const device =
		place.name ?? (own ? (issuedOn ?? m.payments_sale_done_where_app({}, options)) : null);
	return [word, tillPaymentProviderName(place.provider), device].filter(Boolean).join(' · ');
}

/**
 * 🔴 D-W62-E5 (precedent 96 `tillHomeWhen`): «Σήμερα 15:08 · {τρόπος}» on the server's day, «{ημερομηνία} 15:08 · {τρόπος}»
 * on an earlier one; the way alone without a time of issue.
 */
function leadOf(issued: TillSaleIssued, locale: Locale): string | null {
	const options = { locale };
	const method =
		tillSaleDoneMethod(issued.paidWith, locale, issued.document.issuedFrom?.stationName ?? null) ??
		'';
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

/**
 * 🔴 D-W62-E0 (U-65.6): the provider's refusal in our words — one sentence per reason of the closed list; 🔴 D-W64-23: 131's
 * note says the same.
 */
export function tillSaleDoneReason(
	rejection: TillSaleRejection | null,
	locale: Locale
): string | null {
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
 * is no receipt (`NOT_TRANSMITTED` / `NOT_ISSUED` have no words). 🔴 D-W64-2G: 131's row of an issued document is this one.
 */
export function tillSaleDoneAadeRow(
	issued: TillSaleIssued,
	locale: Locale
): TillSaleDoneRow | null {
	const options = { locale };
	const row = (title: string, line: string | null): TillSaleDoneRow => ({
		id: 'aade',
		label: m.payments_sale_done_aade_label({}, options),
		title,
		line,
		action: null,
		alternative: null,
		device: null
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
			return row(
				m.payments_sale_done_aade_rejected({}, options),
				tillSaleDoneReason(rejection, locale)
			);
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

type PatientRow = (
	title: string,
	line: string | null,
	action?: TillSaleDoneRowAction | null,
	more?: { alternative?: TillSaleDoneRowAction; device?: string }
) => TillSaleDoneRow;

/** 🔴 D-W63-05 · D-W63-60 (`sale.js:502` `wfail`): why a device did not print, in our words — never the device's text. */
function failedLineOf(failure: TillSalePrintFailure | null, locale: Locale): string {
	const options = { locale };
	switch (failure) {
		case 'paper-out':
			return m.payments_sale_done_patient_device_failed_paper({}, options);
		case 'bluetooth-off':
		case 'no-permission':
			return m.payments_sale_done_patient_device_failed_bluetooth({}, options);
		default:
			return m.payments_sale_done_patient_device_failed_no_response({}, options);
	}
}

/**
 * 🔴 D-W63-65 · D-W63-6F (screen 129): a device's print waiting that its device has not taken 20″ after its job was written
 * (`createdAt`) — by the server's clock alone.
 */
function isSilent(issued: TillSaleIssued, delivery: TillSaleIssuedDelivery): boolean {
	if (delivery.takenAt !== null || delivery.createdAt === null || issued.serverAt === null) {
		return false;
	}
	return issued.serverAt - delivery.createdAt >= TILL_SALE_PRINT_SILENT_MS;
}

/** 🔴 D-W63-6F · D-W63-6S: a print on THIS browser's own station, by its id — only where the page knows one. */
function isOwnStation(delivery: TillSaleIssuedDelivery, context: TillSaleDoneContext): boolean {
	const own = context.ownStationId ?? null;
	return own !== null && delivery.stationId === own;
}

/**
 * 🔴 D-W62-E9 · D-W63-6F: a print that is the browser's to print — one on this browser's own station (by its id, where the
 * page knows it), or one that names no printer (a browser's colour print: this one's, or another computer's of the office).
 */
function isBrowserPrint(delivery: TillSaleIssuedDelivery, context: TillSaleDoneContext): boolean {
	return isOwnStation(delivery, context) || !delivery.printerName;
}

/**
 * 🔴 D-W63-6S (R1 · R3, `w63-b6d`): a browser's print — made only when «Εκτύπωση» is pressed, never on offer: no «δεν απαντά»,
 * no «τυπώνει μόνη της», no «Ξανά στη {συσκευή}».
 * - This browser's own (its station, or one the server names no computer of): «Εκτύπωση από τον browser» with «Εκτύπωση»;
 *   once recorded «Τυπώθηκε από τον browser» (the deferred note under it) with «Εκτύπωση» again — a copy.
 * - Another computer's: «Εκτύπωση από τον browser στη {συσκευή}» with its line while it waits, «Τυπώθηκε από τον browser στη
 *   {συσκευή}» once recorded — no button (it prints only there); one that did not come out is the browser's here.
 */
function browserRowOf(
	issued: TillSaleIssued,
	delivery: TillSaleIssuedDelivery,
	context: TillSaleDoneContext,
	row: PatientRow,
	browserPrint: TillSaleDoneRow,
	locale: Locale
): TillSaleDoneRow {
	const options = { locale };
	const device = isOwnStation(delivery, context) ? null : delivery.stationName;
	if (delivery.status === 'done') {
		const note =
			issued.transmission.state === 'deferred'
				? m.payments_sale_done_patient_deferred_note({}, options)
				: null;
		return device
			? row(m.payments_sale_done_patient_browser_done({ device }, options), note)
			: row(m.payments_sale_done_patient_browser_printed({}, options), note, 'print');
	}
	const waiting = delivery.status === 'pending' || delivery.status === 'retrying';
	if (!device || !waiting) return browserPrint;
	return row(
		m.payments_sale_done_patient_browser_printing({ device }, options),
		m.payments_sale_done_patient_browser_printing_body({}, options)
	);
}

/** Where a print came out, as the server names it (D-W64-2S): its printer, its station and the station's kind. */
export type TillPrintedPlace = {
	printerName: string | null;
	stationName: string | null;
	stationKind: TillSalePrintKind | null;
};

/**
 * 🔴 D-W64-2R · D-W64-2S (`sale.js:499`, `docs.js:245, 331`): ONE «Τυπώθηκε» for 115 and 131, in «Στον ασθενή» / «Στον
 * πελάτη» and «Ιστορικό» — the printer by its name, else «από τον browser» on a web station, else «στο {συσκευή}» on a
 * device, else «Τυπώθηκε».
 */
export function tillPrintedText(place: TillPrintedPlace, locale: Locale): string {
	const options = { locale };
	if (place.printerName) {
		return m.payments_sale_done_patient_printer({ name: place.printerName }, options);
	}
	if (place.stationKind === 'browser') {
		return m.payments_sale_done_patient_browser_printed({}, options);
	}
	if (place.stationKind === 'device' && place.stationName) {
		return m.payments_sale_done_patient_device({ device: place.stationName }, options);
	}
	return m.till_document_history_printed({}, options);
}

/**
 * 🔴 D-W62-E7 · D-W63-6A (`sale.js:486-516` `del`, `wwait` / `wfail` / `woff`): a print as the web sees it.
 * - Done: 🔴 D-W64-2S `tillPrintedText` (rewrites D-W63-6A «the device first») — the printer by its name in «», else «στο
 *   {συσκευή}» (a station of a print not the browser's is a device's); the deferred note under it.
 * - Of a device (its job names a printer): «Τυπώνεται στη {συσκευή}…» while it waits; «Η {συσκευή} δεν απαντά» once it waits
 *   20″ untaken, with «Εκτύπωση από τον browser»; «Η {συσκευή} δεν τύπωσε» with the reason, «Ξανά στη {συσκευή}» and
 *   «Εκτύπωση από τον browser» once it failed or its ten minutes ran out — never silently the browser's any more.
 * - The browser's own print (`isBrowserPrint`, D-W63-6F), one of a device the doctor printed here instead, or a print
 *   nobody named: «Εκτύπωση από τον browser» with «Εκτύπωση».
 * - 🔴 D-W63-6S: a print the server names a browser's is `browserRowOf`'s.
 */
function printRowOf(
	issued: TillSaleIssued,
	delivery: TillSaleIssuedDelivery,
	context: TillSaleDoneContext,
	row: PatientRow,
	browserPrint: TillSaleDoneRow,
	locale: Locale
): TillSaleDoneRow {
	if (delivery.printKind === 'browser') {
		return browserRowOf(issued, delivery, context, row, browserPrint, locale);
	}
	const options = { locale };
	const { status, printerName, stationName } = delivery;
	if (status === 'done') {
		if (!printerName && !stationName) return browserPrint;
		const note =
			issued.transmission.state === 'deferred'
				? m.payments_sale_done_patient_deferred_note({}, options)
				: null;
		return row(
			tillPrintedText(
				{ printerName, stationName, stationKind: stationName ? 'device' : null },
				locale
			),
			note
		);
	}
	const printedHere = delivery.jobId !== null && context.printedHereFor === delivery.jobId;
	const browserPrinting = isBrowserPrint(delivery, context);
	const device = !browserPrinting && !printedHere ? stationName : null;
	const waiting = status === 'pending' || status === 'retrying';
	if (!device) {
		return waiting && !browserPrinting && !printedHere
			? row(m.payments_sale_done_patient_printing({}, options), null)
			: browserPrint;
	}
	if (!waiting) {
		return row(
			m.payments_sale_done_patient_device_failed({ device }, options),
			failedLineOf(delivery.failure, locale),
			'device',
			{ alternative: 'browser', device }
		);
	}
	if (isSilent(issued, delivery)) {
		return row(
			m.payments_sale_done_patient_device_silent({ device }, options),
			m.payments_sale_done_patient_device_silent_body({}, options),
			'browser',
			{ device }
		);
	}
	return row(
		m.payments_sale_done_patient_device_printing({ device }, options),
		m.payments_sale_done_patient_device_printing_body({}, options),
		null,
		{ device }
	);
}

/**
 * 🔴 D-W62-E7 (`sale.js:486-492` `del`): the row «Στον ασθενή» from the latest send — a print as `printRowOf` draws it; with
 * none, the browser's own: «Εκτύπωση από τον browser» with «Εκτύπωση». An SMS or email to the recipient the server masked:
 * sent (with the SMS left), waiting for the transmission, leaving shortly, retried by the server, or not sent with «Ξανά».
 */
function patientRowOf(
	issued: TillSaleIssued,
	context: TillSaleDoneContext,
	locale: Locale
): TillSaleDoneRow {
	const options = { locale };
	const row: PatientRow = (title, line, action = null, more = {}) => ({
		id: 'patient',
		label: m.payments_sale_done_patient_label({}, options),
		title,
		line,
		action,
		alternative: more.alternative ?? null,
		device: more.device ?? null
	});
	const browserPrint = row(
		m.payments_sale_done_patient_browser({}, options),
		m.payments_sale_done_patient_browser_body({}, options),
		'print'
	);
	const delivery = issued.delivery;
	if (!delivery) return browserPrint;
	if (delivery.method === 'PRINT') {
		return printRowOf(issued, delivery, context, row, browserPrint, locale);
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
 * 🔴 D-W64-3B (screen 131 right after 132): the row «Στον ασθενή» as 115 draws it «μόλις εκδόθηκε» — the state of the
 * print («Εκτύπωση από τον browser» with «Εκτύπωση», a device's «Τυπώνεται…», «Ξανά …») or of the SMS / email — for the
 * credit note 132 just issued; the same ONE rule as 115's own row.
 */
export function tillSaleDonePatientRow(
	issued: TillSaleIssued,
	context: TillSaleDoneContext,
	locale: Locale
): TillSaleDoneRow {
	return patientRowOf(issued, context, locale);
}

/**
 * 🔴 D-W62-B9 · E5 (`sale.js:484` `change`): «Δόθηκαν · Ρέστα» only for cash, and only when what was given covers the
 * amount. Rewritten by D-W64-2J (U-318 over D-W62-B9 / E5): what was given is the payment's own, as the server keeps it
 * (`document.cashGivenInCents`) — on 115 and on 131 alike, after a refresh too.
 */
export function tillSaleDoneChange(
	issued: TillSaleIssued,
	locale: Locale
): TillSaleDonePage['change'] {
	const givenInCents = issued.document.cashGivenInCents;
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
 * 🔴 D-W62-E5: the sentence under «Η απόδειξη θέλει διόρθωση». 🔴 D-W64-5D (w64-w5d): with a MARK on record its second sentence
 * is 131's own — nothing is corrected or sent again from here (never «διορθώνεται χωρίς νέα πληρωμή»); an invoice's own words.
 */
function rejectedLead(issued: TillSaleIssued, locale: Locale): string {
	const options = { locale };
	const { code, number } = issued.series;
	if ((issued.document.rejection?.mark ?? null) === null) {
		return m.payments_sale_done_rejected_lead({ code, number }, options);
	}
	const rest =
		issued.document.kind === 'invoice'
			? m.till_document_rejected_marked_body_invoice({}, options)
			: m.till_document_rejected_marked_body({}, options);
	return `${m.payments_sale_done_rejected_head({ code, number }, options)} ${rest}`;
}

/**
 * 🔴 D-W62-E5 … E7 · EH (screen 115 «Εκδόθηκε», `sale.js` `donePage`): ONE issued receipt as its page in words — the series,
 * «Εκδόθηκε» with «Σήμερα {ώρα} · {τρόπος}» (or «Η απόδειξη θέλει διόρθωση» with its sentence, when the provider refused
 * it), the card (amount, the number bold, «{ν} είδη · {πελάτης}», «Δόθηκαν · Ρέστα» (D-W64-2J: the payment's own), the QR only once transmitted and only
 * when it fits a symbol), the rows «ΑΑΔΕ» (🔴 w64-w5b: «Διόρθωση» ⇒ 134 of a refused one with the server's CORRECT) and
 * «Στον ασθενή», «Στείλτε ξανά» (never for a refused one) and whether the server still moves something (it reads again).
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
	const row = tillSaleDoneAadeRow(issued, locale);
	// Rewritten by w64-w5b (D-W64-5A, the end of D-W61-08 for 115): «Διόρθωση» under «ΑΑΔΕ» of a refused receipt ⇒ 134, only
	// with the server's CORRECT (an ended licence never reaches 115).
	const aade =
		row && rejected && issued.document.actions.includes('correct')
			? { ...row, action: 'fix' as const }
			: row;
	return {
		rejected,
		eyebrow: name ?? code,
		title: rejected
			? m.payments_sale_done_rejected_title({}, options)
			: m.payments_sale_done_title({}, options),
		lead: rejected ? rejectedLead(issued, locale) : leadOf(issued, locale),
		amount: tillAmountText(issued.amountInCents, locale),
		number: `${code} ${number}`,
		summary: `${tillSaleCountText(issued.itemCount, locale)} · ${
			issued.customerName ?? m.payments_customer_type_citizen({}, options)
		}`,
		change: tillSaleDoneChange(issued, locale),
		qr: qr && qrVersionFor(qr) !== null ? qr : null,
		rows: [...(aade ? [aade] : []), patientRowOf(issued, context, locale)],
		sendAgain: !rejected,
		moving: issued.pollMs !== null
	};
}

/**
 * 🔴 D-W63-6S (R1, `w63-b6d` Α-6S: never two originals): this browser's OWN print still waiting — the latest send is a
 * browser's print on this browser's station (by its id) that the server has not been told printed. «Εκτύπωση» prints THAT
 * job (a new one would be a second original: the receipt has no print date yet), «Αντίγραφο · {ώρα}» when it is a reprint;
 * none otherwise (another computer's, a device's, done, or a reprint without its time): the press asks for a new job.
 */
export function tillSaleDoneWaitingPrint(
	issued: TillSaleIssued,
	ownStationId: string | null
): TillSaleBrowserPrint | null {
	const delivery = issued.delivery;
	if (!delivery || delivery.method !== 'PRINT' || delivery.printKind !== 'browser') return null;
	if (delivery.status !== 'pending' && delivery.status !== 'retrying') return null;
	if (!delivery.jobId || ownStationId === null || delivery.stationId !== ownStationId) return null;
	if (delivery.copy && delivery.createdAt === null) return null;
	return { jobId: delivery.jobId, copyAt: delivery.copy ? delivery.createdAt : null };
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
