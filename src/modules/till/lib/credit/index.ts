import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { zonedDay } from '$shared/lib/format';
import type { TillCreditPlan, TillCreditPreview, TillCreditWay } from '$modules/till/api/credit';
import type { TillSaleIssued } from '$modules/till/api/issued';
import { tillDocumentLineText } from '$modules/till/lib/document';
import { tillHomeClock, tillHomeWayLabel } from '$modules/till/lib/home';
import { tillAmountText, tillSignedAmountText } from '$modules/till/lib/items';
import { tillPaymentProviderName } from '$modules/till/lib/pay-methods';
import {
	tillSaleDeliveryRefusalText,
	tillSalePayEmail,
	tillSalePayMobile,
	type TillSalePayRowView
} from '$modules/till/lib/sale-pay';

/*
 * Wave 6.4 · screen 132 «Πιστωτικό» (D-W64-31 … 3A; `review/wave6/docs.js` `crBody`, `132-credit.html` «Νέα κείμενα»):
 * 112's page («Πληρωμή») turned around — its rules, pure, no runes. ONE document (131's read, `api/issued`) and what its
 * credit note would be (`api/credit`, D-W64-33); 🔴 D-W64-47 the money goes back to the card / IRIS where it was paid (133),
 * else in cash. Every day and time on the platform's calendar (D-118).
 */

type Locale = 'el' | 'en';

/** How the credit note reaches the patient: the three ways of 112. */
export type TillCreditDelivery = TillCreditPlan['delivery'];

/**
 * 🔴 D-W64-3C (D-W63-52): the doctor's open ways of sending — SMS and Email each only when open, from the source 112's own
 * read decides on (the doctor's delivery preferences, screen 128); «Εκτύπωση» is always there (this browser prints). 🔴
 * w64-w3d F4: and the SMS units of that same source (`receiptSms`) — a number only when eDoctor sends the SMS from them,
 * `null` when the provider sends it (no count, never «none left»).
 */
export type TillCreditWays = {
	sms: boolean;
	email: boolean;
	smsUnitsLeft: number | null;
	/**
	 * 🔴 D-W64-47 · D-W64-46: the office's devices that print (121's read, by id and name) — a refund to the card prints on
	 * its device only when that device prints (the server's rule), else on this browser; absent / on its way: none.
	 */
	printers?: readonly { id: string; name: string }[];
};

/** 🔴 D-W64-47: how the money goes back — to the card / IRIS it was paid with, or in cash. */
export type TillCreditMoney = 'card' | 'cash';

/**
 * 132 as the doctor left it — how the money goes back (`null`: the card when it can, U-316.1), the way to the patient
 * (`null`: the server's default), a mobile and an email typed.
 */
export type TillCreditDraft = {
	money: TillCreditMoney | null;
	delivery: TillCreditDelivery | null;
	sms: string;
	email: string;
	tried: boolean;
};

export const TILL_CREDIT_EMPTY_DRAFT: TillCreditDraft = {
	money: null,
	delivery: null,
	sms: '',
	email: '',
	tried: false
};

/**
 * 🔴 D-W64-39: the ONE notice of the page — the series held by a card refund (🔴 D-W64-47: «Δείτε την επιστροφή» opens its
 * 133 when the server names its payment), the deferred original.
 */
export type TillCreditNotice = {
	id: 'busy' | 'deferred';
	tone: 'warm' | 'neutral';
	title: string;
	body: string;
	action: { label: string; attemptId: string } | null;
};

/** Screen 132 in words (D-W64-39): every word from the table, nothing of the answers beyond their facts. */
export type TillCreditPage = {
	eyebrow: string;
	number: string;
	title: string;
	amount: string;
	lead: string;
	notice: TillCreditNotice | null;
	lines: { description: string; line: string; amount: string }[];
	linesFoot: string;
	ways: TillSalePayRowView[];
	/** 🔴 D-W64-47: under the ways when the card cannot take the money back (Nexi) — how to do it at the provider. */
	waysFoot: string | null;
	deliveries: TillSalePayRowView[];
	field: { kind: 'sms' | 'email'; error: string | null } | null;
	foot: string;
	total: string;
	way: string;
	/** 🔴 D-W64-47: the bar's way below 744 — «Στην κάρτα» / «Με IRIS» / «Μετρητά». */
	barWay: string;
	action: { label: string; short: string; disabled: boolean };
	reason: string | null;
	barReason: string | null;
};

/** The document's number as it is written («ΑΠΥ-Α 127»). */
const numberOf = (issued: TillSaleIssued) => `${issued.series.code} ${issued.series.number}`;

/** 🔴 D-W64-33: an invoice's credit note — the server's kind, else the document's own (`api/issued`, D-W64-11). */
const isInvoice = (issued: TillSaleIssued, preview: TillCreditPreview) =>
	(preview.kind ?? (issued.document.kind === 'invoice' ? 'invoice' : 'retail')) === 'invoice';

/** A way in the middle of a sentence («με μετρητά», «με κατάθεση»): its first letter small, an acronym («IRIS») kept. */
function inSentence(word: string, locale: Locale): string {
	const second = word.charAt(1);
	return second && second === second.toLocaleUpperCase(locale)
		? word
		: `${word.charAt(0).toLocaleLowerCase(locale)}${word.slice(1)}`;
}

/** «Σάββατο 14 Νοεμβρίου, 11:45» of the document's issue (its creation without one), on the platform's calendar. */
function whenOf(issued: TillSaleIssued, locale: Locale): string {
	const at = issued.issuedAt ?? issued.document.createdAt;
	if (at === null) return '';
	const day = zonedDay(at, PLATFORM_TIME_ZONE);
	const date =
		formatCalendarDay(day, locale, { weekday: 'long', day: 'numeric', month: 'long' }) ?? day;
	return m.till_document_when(
		{ date, time: tillHomeClock(new Date(at).toISOString()) },
		{ locale }
	);
}

/** 🔴 D-W64-39 (`docs.js` `notice`): the series held first (its button locked), then an original not transmitted yet. */
function noticeOf(
	issued: TillSaleIssued,
	preview: TillCreditPreview,
	locale: Locale
): TillCreditNotice | null {
	const options = { locale };
	if (preview.notices.busy) {
		const attemptId = preview.notices.busy.attemptId;
		return {
			id: 'busy',
			tone: 'warm',
			title: m.till_credit_busy_title({}, options),
			body: m.till_credit_busy_body({}, options),
			// 🔴 D-W64-47: «Δείτε την επιστροφή» ⇒ 133 of the payment that holds the series.
			action: attemptId ? { label: m.till_credit_busy_open({}, options), attemptId } : null
		};
	}
	if (!preview.notices.notTransmitted) return null;
	const invoice = isInvoice(issued, preview);
	const number = numberOf(issued);
	return {
		id: 'deferred',
		tone: 'neutral',
		title: invoice
			? m.till_credit_deferred_title_invoice({ number }, options)
			: m.till_credit_deferred_title({ number }, options),
		body: invoice
			? m.till_credit_deferred_body_invoice({}, options)
			: m.till_credit_deferred_body({}, options),
		action: null
	};
}

/** 🔴 D-W64-47: the server's way back to the card or the IRIS the document was paid with (available or not); else none. */
export function tillCreditCardWay(preview: TillCreditPreview): TillCreditWay | null {
	return preview.ways.find((way) => way.method !== 'cash') ?? null;
}

/**
 * 🔴 D-W64-47 · U-316.1: how the money goes back — the doctor's «Μετρητά»; else the card / IRIS whenever the server says it
 * takes it (the default); else cash.
 */
export function tillCreditMoney(
	preview: TillCreditPreview,
	draft: TillCreditDraft
): TillCreditMoney {
	if (draft.money === 'cash') return 'cash';
	return tillCreditCardWay(preview)?.available ? 'card' : 'cash';
}

/**
 * 🔴 D-W64-2Q · D-W64-47: the device a card was paid on — the place's name, for this device the one that issued it
 * (`issuedFrom`); a WebECR terminal by its name; none when nothing names it.
 */
function deviceOf(issued: TillSaleIssued, way: TillCreditWay): string | null {
	const place = way.place;
	if (!place) return null;
	if (place.kind === 'this-device')
		return place.name ?? issued.document.issuedFrom?.stationName ?? null;
	return place.name;
}

/**
 * 🔴 D-W64-46 (`w64-b4` §11): the device a refund to the card prints on — the device it was paid on when the office's
 * devices say it prints (by its id; the device that asked for it by its name); none for a WebECR terminal or one that does
 * not print.
 */
function printingDeviceOf(
	issued: TillSaleIssued,
	way: TillCreditWay,
	open: TillCreditWays
): string | null {
	const place = way.place;
	const device = deviceOf(issued, way);
	if (!place || !device || place.kind === 'webecr') return null;
	const printers = open.printers ?? [];
	const prints =
		place.kind === 'target-device'
			? printers.some((printer) => printer.id.toLowerCase() === place.id?.toLowerCase())
			: printers.some((printer) => printer.name === device);
	return prints ? device : null;
}

/** The provider of a way as its maker writes it («Viva»); none for a way without one. */
const providerOf = (way: TillCreditWay) =>
	way.provider ? tillPaymentProviderName(way.provider) : '';

/**
 * 🔴 D-W64-39 · D-W64-47 (`docs.js` `money`, `132-credit.html` «Νέα κείμενα»): «Επιστροφή χρημάτων» — a card / IRIS paid:
 * «Στην κάρτα» («{πάροχος} · ανοίγει στη συσκευή «{συσκευή}», όπου πληρώθηκε. …», a terminal «… στο τερματικό «…» …»; 🔴 w64-w4f
 * with no name «… ανοίγει στη συσκευή όπου πληρώθηκε. …», the application's words — never «στην εφαρμογή») or «Με IRIS»
 * («Πίσω στον λογαριασμό του, με IRIS · {πάροχος}.»), off with «Η {πάροχος} δεν κάνει επιστροφές από το eDoctor.» when the
 * provider takes none, and «Μετρητά» one below («Τα δίνετε εσείς από το ταμείο.»); any other way «Μετρητά» alone («Πληρώθηκε
 * με {τρόπος}· …»). The web is never the device it was paid on («σε αυτή τη συσκευή» is the application's).
 */
function waysOf(
	issued: TillSaleIssued,
	preview: TillCreditPreview,
	money: TillCreditMoney,
	locale: Locale
): TillSalePayRowView[] {
	const options = { locale };
	const method = issued.paidWith?.method ?? null;
	const card = tillCreditCardWay(preview);
	const cash: TillSalePayRowView = {
		id: 'cash',
		name: tillHomeWayLabel('cash', locale),
		line:
			card || method === null || method === 'pos' || method === 'iris'
				? m.till_credit_cash_line({}, options)
				: m.till_credit_cash_line_paid(
						{ way: inSentence(tillHomeWayLabel(method, locale), locale) },
						options
					),
		chosen: money === 'cash',
		off: false
	};
	if (!card) return [cash];
	const provider = providerOf(card);
	const device = deviceOf(issued, card);
	// 🔴 w64-w4e W-F2 (D-W62-CD): «… στη συσκευή «{συσκευή}», …», a WebECR terminal «… στο τερματικό «{τερματικό}», …».
	const line = !card.available
		? m.till_credit_card_off({ provider }, options)
		: card.method === 'iris'
			? m.till_credit_iris_line({ provider }, options)
			: device && card.place?.kind === 'webecr'
				? m.till_credit_card_line_terminal({ provider, terminal: device }, options)
				: device
					? m.till_credit_card_line({ provider, device }, options)
					: m.till_credit_card_line_app({ provider }, options);
	return [
		{
			id: 'card',
			name:
				card.method === 'iris'
					? m.till_credit_way_iris({}, options)
					: m.till_credit_way_card({}, options),
			line,
			chosen: money === 'card',
			off: !card.available
		},
		cash
	];
}

/** Whether the server keeps the recipient of `method` (the default it names, with its masked recipient). */
const keeps = (preview: TillCreditPreview, method: 'SMS' | 'EMAIL') =>
	preview.delivery.method === method && preview.delivery.recipientMasked !== null;

/**
 * 🔴 D-W64-3C · w64-w3d F4: a way the doctor keeps open and that goes now — an SMS unless eDoctor sends it and no unit is
 * left (`receiptSms`, as 112: never the units of 131's «Στείλτε ξανά», which do not ask who sends it).
 */
function usable(open: TillCreditWays, way: TillCreditDelivery): boolean {
	if (way === 'SMS') return open.sms && open.smsUnitsLeft !== 0;
	return way === 'EMAIL' ? open.email : true;
}

/**
 * 🔴 D-W64-39 · D-W62-BB · D-W64-3C: the way chosen — the doctor's, else the server's default only when it is among the
 * open ways that go now, else the first of them («Εκτύπωση», always there).
 */
function deliveryOf(
	preview: TillCreditPreview,
	open: TillCreditWays,
	draft: TillCreditDraft
): TillCreditDelivery {
	for (const way of [draft.delivery, preview.delivery.method]) {
		if (way && usable(open, way)) return way;
	}
	return 'PRINT';
}

/**
 * 🔴 D-W64-39 (`docs.js` `dels`, U-169): «Το πιστωτικό στον ασθενή», 112's three ways with the server's default — the
 * browser's print; an SMS to the patient's mobile the server masked, else to one typed, with the SMS left when the
 * platform counts them (none left: unavailable); an email to the one kept, else to one typed. 🔴 D-W64-3C: SMS and Email
 * only while the doctor keeps them open (112's rule, D-W63-52).
 */
function deliveriesOf(
	issued: TillSaleIssued,
	preview: TillCreditPreview,
	open: TillCreditWays,
	chosen: TillCreditDelivery,
	money: TillCreditMoney,
	locale: Locale
): TillSalePayRowView[] {
	const options = { locale };
	// 🔴 D-W64-47 · D-W64-46 (`docs.js` `prSub`): to the card on a device that prints ⇒ it prints there once the money went
	// back; else (a device without a printer, a WebECR terminal) this browser prints it.
	const card = money === 'card' ? tillCreditCardWay(preview) : null;
	const device = card ? printingDeviceOf(issued, card, open) : null;
	const masked = preview.delivery.recipientMasked ?? '';
	// 🔴 w64-w3d F4: the units of `receiptSms` (112's source) — counted only when eDoctor sends the SMS.
	const units = open.smsUnitsLeft;
	const count = units === null ? null : new Intl.NumberFormat(locale).format(units);
	const sms = !usable(open, 'SMS')
		? tillSaleDeliveryRefusalText('NO_SMS_UNITS', locale)
		: keeps(preview, 'SMS')
			? count === null
				? m.till_credit_sms_to_plain({ mobile: masked }, options)
				: m.till_credit_sms_to({ mobile: masked, count }, options)
			: count === null
				? m.till_credit_sms_typed_plain({}, options)
				: m.till_credit_sms_typed({ count }, options);
	const email = keeps(preview, 'EMAIL')
		? isInvoice(issued, preview)
			? m.payments_sale_pay_delivery_email_to({ email: masked }, options)
			: m.till_credit_email_to_patient({ email: masked }, options)
		: m.till_credit_email_typed({}, options);
	return [
		{
			id: 'PRINT',
			name: m.payments_sale_pay_delivery_print({}, options),
			line: device
				? m.till_credit_print_device({ device }, options)
				: m.payments_sale_pay_delivery_browser({}, options),
			chosen: chosen === 'PRINT',
			off: false
		},
		{
			id: 'SMS',
			name: m.payments_delivery_method_sms({}, options),
			line: sms,
			chosen: chosen === 'SMS',
			off: !usable(open, 'SMS')
		},
		{
			id: 'EMAIL',
			name: m.payments_delivery_method_email({}, options),
			line: email,
			chosen: chosen === 'EMAIL',
			off: false
		}
	].filter((row) => row.id === 'PRINT' || (row.id === 'SMS' ? open.sms : open.email));
}

/** 🔴 D-W62-BB · BC: the field of a recipient to type, its error once the issue was tried. */
function fieldOf(
	preview: TillCreditPreview,
	chosen: TillCreditDelivery,
	draft: TillCreditDraft,
	locale: Locale
): TillCreditPage['field'] {
	const options = { locale };
	if (chosen === 'SMS' && !keeps(preview, 'SMS')) {
		const wrong = draft.tried && tillSalePayMobile(draft.sms) === null;
		return {
			kind: 'sms',
			error: wrong ? m.payments_sale_pay_delivery_mobile_error({}, options) : null
		};
	}
	if (chosen === 'EMAIL' && !keeps(preview, 'EMAIL')) {
		const wrong = draft.tried && tillSalePayEmail(draft.email) === null;
		return {
			kind: 'email',
			error: wrong ? m.payments_sale_pay_delivery_email_error({}, options) : null
		};
	}
	return null;
}

/**
 * 🔴 D-W64-36 · U-245.7 · D-W64-34: whether 132 leaves for the document's 131 in place of itself — an ended licence (Δ:
 * no credit note, U-245.7), or a document that takes no credit note now (not completed, a credit note, credited already:
 * 131 says why). A series missing stays (its reason under the button).
 */
export function tillCreditLeaves(preview: TillCreditPreview, readOnly: boolean): boolean {
	return readOnly || (!preview.allowed && preview.reason !== 'no-credit-series');
}

/**
 * 🔴 D-W64-39 (screen 132 «Πιστωτικό», `docs.js` `crBody`): the credit note of ONE whole document in words — «Πιστωτικά
 * λιανικής · ΠΣΛ-Α 4» (an invoice's «Πιστωτικά τιμολογίων»), «Πιστωτικό» / «Πιστωτικό τιμολόγιο», the amount below 0 with
 * «Ακυρώνει ολόκληρη την {αριθμός} · {πελάτης}»; ONE notice; «Τι ακυρώνει» with its lines and «Ολόκληρη η …»;
 * «Επιστροφή χρημάτων» (🔴 D-W64-47: the card / IRIS by default, «Μετρητά» one below); «Το πιστωτικό στον ασθενή» (112's
 * ways, the server's default); the number it takes; «Επιστροφή» with the amount, the way and «Επιστροφή {ποσό} στην κάρτα» /
 * «… με IRIS» / «Έκδοση πιστωτικού» — locked by a busy series or a missing one.
 */
export function tillCreditPage(
	issued: TillSaleIssued,
	preview: TillCreditPreview,
	open: TillCreditWays,
	draft: TillCreditDraft,
	locale: Locale
): TillCreditPage {
	const options = { locale };
	const invoice = isInvoice(issued, preview);
	const number = numberOf(issued);
	const code = preview.series?.code ?? '';
	const next = preview.series?.nextNumber ?? null;
	const customer = issued.customerName ?? m.payments_customer_type_citizen({}, options);
	const chosen = deliveryOf(preview, open, draft);
	const noSeries = !preview.allowed && preview.reason === 'no-credit-series';
	const when = whenOf(issued, locale);
	const money = tillCreditMoney(preview, draft);
	const cardWay = tillCreditCardWay(preview);
	const card = money === 'card' ? cardWay : null;
	const total = tillAmountText(Math.abs(issued.amountInCents), locale);
	const iris = card?.method === 'iris';
	return {
		eyebrow: invoice
			? m.till_credit_eyebrow_invoice({ code }, options)
			: m.till_credit_eyebrow_retail({ code }, options),
		number: next === null ? '' : String(next),
		title: invoice ? m.till_credit_title_invoice({}, options) : m.till_credit_title({}, options),
		amount: tillSignedAmountText(-Math.abs(issued.amountInCents), locale),
		lead: invoice
			? m.till_credit_lead_invoice({ number, customer }, options)
			: m.till_credit_lead({ number, customer }, options),
		notice: noticeOf(issued, preview, locale),
		lines: issued.document.lines.map((line) => ({
			description: line.description,
			// 🔴 w64-w3c F1: 131's ONE rule of a line («1 × 40,00 € · ΦΠΑ 24 %»).
			line: tillDocumentLineText(line, locale),
			amount: tillAmountText(line.totalInCents, locale)
		})),
		linesFoot: invoice
			? m.till_credit_lines_foot_invoice({ number, date: when }, options)
			: m.till_credit_lines_foot({ number, date: when }, options),
		ways: waysOf(issued, preview, money, locale),
		waysFoot:
			cardWay && !cardWay.available
				? m.till_credit_card_off_foot({ provider: providerOf(cardWay) }, options)
				: null,
		deliveries: deliveriesOf(issued, preview, open, chosen, money, locale),
		field: fieldOf(preview, chosen, draft, locale),
		foot:
			next === null
				? ''
				: invoice
					? m.till_credit_foot_invoice({ credit: `${code} ${next}`, number }, options)
					: m.till_credit_foot({ credit: `${code} ${next}`, number }, options),
		total,
		// 🔴 D-W64-47 (`docs.js` `side` / `bar`): «Κάρτα · {πάροχος}» / «IRIS · {πάροχος}» beside; «Στην κάρτα» / «Με IRIS» in the bar.
		way: card
			? [tillHomeWayLabel(card.method, locale), providerOf(card)].filter(Boolean).join(' · ')
			: tillHomeWayLabel('cash', locale),
		barWay: card
			? iris
				? m.till_credit_way_iris({}, options)
				: m.till_credit_way_card({}, options)
			: tillHomeWayLabel('cash', locale),
		action: {
			label: card
				? iris
					? m.till_credit_refund_iris({ amount: total }, options)
					: m.till_credit_refund_card({ amount: total }, options)
				: m.till_credit_issue({}, options),
			short: card
				? m.till_credit_refund_short({}, options)
				: m.payments_sale_pay_issue({}, options),
			disabled: !preview.allowed || preview.notices.busy !== null
		},
		reason: noSeries ? m.till_credit_no_series({}, options) : null,
		barReason: noSeries ? m.payments_sale_pay_bar_series({}, options) : null
	};
}

/**
 * 🔴 D-W64-3A · D-W64-35 · D-W62-BB: the ONE refund of a press, or `null` while a recipient typed is wrong or nothing may be
 * issued — in cash, or 🔴 D-W64-47 · D-W64-41 to the card / IRIS with its provider and the station it was paid on (a device
 * of the office by its id; the device that asked for it and a WebECR terminal the server's own), the way to the patient
 * with a mobile / an email typed now (the server's kept one otherwise), this browser's station (115's way); the series the
 * server's own (D-W64-32).
 */
export function tillCreditPlan(
	issued: TillSaleIssued,
	preview: TillCreditPreview,
	open: TillCreditWays,
	draft: TillCreditDraft,
	printStationId: string | null
): TillCreditPlan | null {
	if (!preview.allowed || preview.notices.busy !== null) return null;
	const delivery = deliveryOf(preview, open, draft);
	const phone = delivery === 'SMS' && !keeps(preview, 'SMS') ? tillSalePayMobile(draft.sms) : null;
	const email =
		delivery === 'EMAIL' && !keeps(preview, 'EMAIL') ? tillSalePayEmail(draft.email) : null;
	if (delivery === 'SMS' && !keeps(preview, 'SMS') && phone === null) return null;
	if (delivery === 'EMAIL' && !keeps(preview, 'EMAIL') && email === null) return null;
	const card = tillCreditMoney(preview, draft) === 'card' ? tillCreditCardWay(preview) : null;
	const place = card?.place;
	return {
		...(card && card.method !== 'cash' ? { method: card.method } : {}),
		...(card?.provider ? { provider: card.provider } : {}),
		...(place?.kind === 'target-device' && place.id ? { targetStationId: place.id } : {}),
		delivery,
		...(phone ? { phone } : {}),
		...(email ? { email } : {}),
		...(printStationId ? { printStationId } : {})
	};
}

/** 🔴 D-W64-3A: the reservation key of ONE credit note of a document — its id and a new random one, never a word of a person. */
export function tillCreditKey(documentId: string, random: string): string {
	return `till-credit:${documentId}:${random}`;
}
