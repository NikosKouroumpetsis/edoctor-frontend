import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { formatDecimal, zonedDay } from '$shared/lib/format';
import { qrVersionFor } from '$shared/lib/qr';
import type {
	TillCorrection,
	TillDocumentAction,
	TillDocumentDelivery,
	TillDocumentHistoryEntry,
	TillDocumentLine,
	TillDocumentPatient,
	TillSaleIssued
} from '$modules/till/api/issued';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';
import {
	tillCardStateName,
	tillDocumentsRejectedText,
	tillRejectionTitle
} from '$modules/till/lib/documents';
import { tillHomeClock, tillHomeWayLabel } from '$modules/till/lib/home';
import { tillAmountText, tillSignedAmountText } from '$modules/till/lib/items';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import { tillPaymentProviderName } from '$modules/till/lib/pay-methods';
import { tillSaleCountText, tillSaleQuantityText } from '$modules/till/lib/sale';
import {
	tillSaleDoneAadeRow,
	tillSaleDoneChange,
	tillSaleDonePatientRow,
	tillPrintedText,
	tillSaleDoneMethod,
	tillSaleDoneReason,
	type TillSaleDoneContext,
	type TillSaleDoneRow
} from '$modules/till/lib/sale-done';
import { tillReceiptTaxOfficeName } from '$modules/till/lib/sale-print';
import { tillSeriesKindName } from '$modules/till/lib/series-form';

/*
 * Wave 6.4 · screen 131 «Το παραστατικό» (D-W64-21 … 2L; `review/wave6/docs.js` `docBody`, `131-doc.html`): 115's page
 * («Εκδόθηκε») for any document, later — its rules, pure, no runes. ONE read (`api/issued`, D-W64-2G), its words here; the
 * rows 115 already has keep 115's words (D-W64-2L). Every day and time on the platform's calendar (D-118).
 */

type Locale = 'el' | 'en';

/** 🔴 D-W62-40 · U-140: the cause of exemption of article 22 — the one the doctors' services are cut with. */
const ARTICLE_22 = 7;

/**
 * 🔴 D-W64-2H: where something of the page leads — the payment that runs (113, by its receipt and its id), another document
 * (131), the patient's card (73), the appointment (68), the business (119); 🔴 D-W64-4F the card refund that runs (133, by
 * the original and its id). Only with the server's field.
 */
export type TillDocumentLink =
	| { to: 'payment'; cartId: string; attemptId: string }
	| { to: 'refund'; documentId: string; attemptId: string }
	| { to: 'document'; documentId: string }
	| { to: 'patient'; patient: TillDocumentPatient }
	| { to: 'appointment'; appointmentId: string }
	| { to: 'customer'; traderId: string }
	| { to: 'credit'; documentId: string }
	| { to: 'fix'; documentId: string };

/**
 * 🔴 D-W64-23: the note on top, only when something is not done — its tone, its two lines, the ONE way that fixes it.
 * 🔴 D-W64-34: or, on a credit note just issued in cash, the green «Εκδόθηκε το πιστωτικό …» (the navigation's memory);
 * 🔴 D-W64-54 after 134 the green «Διορθώθηκε και ξαναστάλθηκε». 🔴 D-W64-5A: «Διόρθωση» is the strong one (`docs.js` `notes`
 * `a-btn dark`).
 */
export type TillDocumentNote = {
	id: 'rejected' | 'card' | 'credited' | 'not-issued' | 'canceled' | 'credit-issued' | 'fixed';
	tone: 'warn' | 'plain' | 'done';
	title: string;
	body: string;
	action: { label: string; link: TillDocumentLink; strong?: boolean } | null;
};

/**
 * 🔴 D-W64-54 (screen 134 ⇒ 131): the correction 134 just sent, the navigation's memory alone — what changed, whether the
 * customer came from the registry, the number the document had before.
 */
export type TillDocumentFixed = {
	correction: TillCorrection;
	registry?: boolean;
	from?: string;
};

/** One send of «Στον ασθενή» in words: what happened and when. */
export type TillDocumentSend = { title: string; line: string };

/**
 * One row of the page (`docs.js` `.q-drows`): its key on the left, its title and line, the sends of «Στον ασθενή», a link
 * under them.
 */
export type TillDocumentRow = {
	id: 'aade' | 'patient' | 'credit-of' | 'customer' | 'appointment' | 'issued';
	label: string;
	title: string | null;
	line: string | null;
	sends: TillDocumentSend[];
	link: { label: string; link: TillDocumentLink } | null;
};

/** 🔴 D-W64-22 · D-W64-2F: the buttons of the page — only those of the server's list that open something now. */
export type TillDocumentButton = 'send-again' | 'print' | 'download-pdf';

/**
 * The page beside the facts: the doctor's offices (the office's name), an ended licence (U-245.7), the marketplace; 🔴
 * D-W64-34 whether it opened from 132 right after the credit note was issued (the navigation's memory, never the server's);
 * 🔴 D-W64-3B 115's context of the send then (the job printed here instead, this browser's own station).
 */
export type TillDocumentContext = {
	offices: readonly TillOfficePlace[];
	readOnly: boolean;
	marketplace: boolean;
	creditIssued?: boolean;
	send?: TillSaleDoneContext;
	/** 🔴 D-W64-54: the correction 134 just sent (the navigation's memory), else none. */
	fixed?: TillDocumentFixed | null;
};

/** Screen 131 in words (D-W64-21 … 2L): every word from the table, nothing of the answer beyond its facts. */
export type TillDocumentPage = {
	eyebrow: string;
	title: string;
	lead: string;
	note: TillDocumentNote | null;
	amount: string;
	struck: boolean;
	way: string | null;
	summary: string;
	change: { given: string; change: string } | null;
	qr: { value: string; title: string; body: string } | null;
	rows: TillDocumentRow[];
	lines: { description: string; line: string; amount: string }[];
	sums: { net: string; vat: string; totalLabel: string; total: string };
	history: { time: string; text: string }[];
	buttons: TillDocumentButton[];
	/** 🔴 D-W64-38 · D-W64-2F: «Έκδοση πιστωτικού» (132), last and quiet, with its line — only with the server's `ISSUE_CREDIT`. */
	credit: { label: string; line: string; link: TillDocumentLink } | null;
	/**
	 * 🔴 D-W64-3B: the credit note 132 just issued — its «Στον ασθενή» is 115's row «μόλις εκδόθηκε» (its words and its
	 * buttons: «Εκτύπωση», «Ξανά …»); `null` on any other opening of 131.
	 */
	issuedSend: TillSaleDoneRow | null;
	licenceNote: string | null;
	moving: boolean;
};

const isoOf = (at: number) => new Date(at).toISOString();
const dayOf = (at: number) => zonedDay(at, PLATFORM_TIME_ZONE);

/** A way in the middle of a sentence («σε μετρητά», «με κάρτα»): its first letter small, an acronym («IRIS») kept. */
function inSentence(word: string, locale: Locale): string {
	const first = word.charAt(0);
	const second = word.charAt(1);
	return second && second === second.toLocaleUpperCase(locale)
		? word
		: `${first.toLocaleLowerCase(locale)}${word.slice(1)}`;
}

/** «Σάββατο 14 Νοεμβρίου 2026» of a day, in the reader's words. */
const fullDay = (day: string, locale: Locale) =>
	formatCalendarDay(day, locale, {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	}) ?? day;

/** «14 Νοεμβρίου» of a day, in the reader's words. */
const shortDay = (day: string, locale: Locale) =>
	formatCalendarDay(day, locale, { day: 'numeric', month: 'long' }) ?? day;

/** The server's today (D-118), else the instant's own day. */
const todayOf = (issued: TillSaleIssued, at: number) => dayOf(issued.serverAt ?? at);

/**
 * 🔴 D-W64-2L (`docs.js` `when`): «Σήμερα · Σάββατο 14 Νοεμβρίου 2026, 12:20», «Χθες · …», else the day alone with its
 * time — of its issue, else of its creation (a card still running, a document not issued).
 */
function leadOf(issued: TillSaleIssued, locale: Locale): string {
	const options = { locale };
	const at = issued.issuedAt ?? issued.document.createdAt;
	if (at === null) return '';
	const day = dayOf(at);
	const today = todayOf(issued, at);
	const date = fullDay(day, locale);
	const named =
		day === today
			? m.till_documents_day_today({ date }, options)
			: day === shiftDay(today, -1)
				? m.till_documents_day_yesterday({ date }, options)
				: date;
	return m.till_document_when({ date: named, time: tillHomeClock(isoOf(at)) }, options);
}

/** A calendar day `delta` days away (`YYYY-MM-DD`). */
function shiftDay(day: string, delta: number): string {
	const [year, month, date] = day.split('-').map(Number);
	const next = new Date(Date.UTC(year, month - 1, date + delta));
	return next.toISOString().slice(0, 10);
}

/**
 * When something happened, as «Ιστορικό» and the sends write it: its time on the document's own day («12:20»), «13
 * Νοεμβρίου, 17:30» on another.
 */
function momentOf(at: number, reference: number | null, locale: Locale): string {
	const time = tillHomeClock(isoOf(at));
	if (reference !== null && dayOf(at) === dayOf(reference)) return time;
	return m.till_document_when({ date: shortDay(dayOf(at), locale), time }, { locale });
}

/** «Σήμερα 12:50», «Χθες 17:30» or «12 Νοεμβρίου 17:30» — when a credit note or a cancellation happened. */
function relativeOf(issued: TillSaleIssued, at: number, locale: Locale): string {
	const options = { locale };
	const time = tillHomeClock(isoOf(at));
	const today = todayOf(issued, at);
	const day = dayOf(at);
	if (day === today) return m.till_document_today_at({ time }, options);
	if (day === shiftDay(today, -1)) return m.till_document_yesterday_at({ time }, options);
	return m.till_document_day_at({ date: shortDay(day, locale), time }, options);
}

/** The document's number as it is written («ΑΠΥ-Α 128»). */
const numberOf = (code: string, number: number) => `${code} ${number}`;

/** 🔴 D-W64-11 (`docs.js` `TYPES`): the kind's one name («Απόδειξη παροχής υπηρεσιών»), else the series' own name. */
function eyebrowOf(issued: TillSaleIssued, locale: Locale): string {
	const type = issued.document.myDataType;
	return (
		(type ? tillSeriesKindName(type, locale) : null) ?? issued.series.name ?? issued.series.code
	);
}

/**
 * 🔴 w64-w7d · D-W64-7D (screen 136): 131's note of a card payment that has not closed, by where it stands (the document's
 * status) — its name from the ONE map of 131 / 135 / 96 (`tillCardStateName`), and its line: one that runs, where and
 * since when; nobody knows, 113 / 133's «Το τερματικό δεν απάντησε εγκαίρως…»; with support (`MANUAL_REVIEW`), 113 / 133's
 * approved sentence («… εσείς δεν χρειάζεται να κάνετε τίποτα»). A credit note's card is money going back: the refund's.
 */
function cardNoteOf(
	facts: TillSaleIssued['document'],
	locale: Locale
): { title: string; body: string } {
	const options = { locale };
	const state = facts.cardState ?? 'running';
	const refund = facts.kind === 'credit';
	const title = tillCardStateName(state, refund, locale);
	if (state === 'uncertain') {
		return {
			title,
			body: refund
				? m.till_refund_fail_uncertain_lead({}, options)
				: m.payments_sale_fail_uncertain_lead({}, options)
		};
	}
	if (state === 'review') {
		return {
			title,
			body: refund
				? m.till_refund_fail_review_lead({}, options)
				: m.payments_sale_fail_review_lead({}, options)
		};
	}
	const card = facts.cardInProgress;
	const since = card?.startedAt ?? facts.createdAt;
	const time = since === null ? '' : tillHomeClock(isoOf(since));
	const device =
		card?.place?.name ??
		(card?.place?.kind === 'webecr' ? tillPaymentProviderName('webecr') : null);
	if (refund) {
		return {
			title,
			body: device
				? m.till_document_refund_card_body({ device, time }, options)
				: m.till_document_refund_card_body_nowhere({ time }, options)
		};
	}
	return {
		title,
		body: device
			? m.till_document_card_body({ device, time }, options)
			: m.till_document_card_body_nowhere({ time }, options)
	};
}

/**
 * 🔴 D-W64-23 · D-W64-2F (`docs.js` `notes`): ONE note when something is not done — the AADE refused it (🔴 D-W64-5A
 * «Διόρθωση» ⇒ 134 with the server's `CORRECT`), a card still running (in {device} since {time} ⇒ «Δείτε την πληρωμή», 113; 🔴 D-W64-4F a credit note's card refund
 * «Επιστροφή με κάρτα σε εξέλιξη» ⇒ «Δείτε την επιστροφή», 133; 🔴 w64-w7d · D-W64-7D its title and line by where the
 * payment stands, `cardNoteOf`), cancelled by a credit note (⇒ the
 * credit note), not issued (the card did not pass, or cancelled by the doctor, D-W64-1E); 🔴 D-W64-34 else, a credit note
 * 132 just issued, the green «Εκδόθηκε το πιστωτικό …».
 */
function noteOf(
	issued: TillSaleIssued,
	context: TillDocumentContext,
	locale: Locale
): TillDocumentNote | null {
	const options = { locale };
	const facts = issued.document;
	const code = numberOf(issued.series.code, issued.series.number);
	const invoice = facts.kind === 'invoice';
	if (facts.stage === 'card') {
		const card = facts.cardInProgress;
		const { title, body } = cardNoteOf(facts, locale);
		// 🔴 D-W64-4F: a credit note's card is money going back — the refund's words and its 133 (the original's address;
		// 133 moves itself to the original the server names).
		if (facts.kind === 'credit') {
			return {
				id: 'card',
				tone: 'plain',
				title,
				body,
				action: card
					? {
							label: m.till_credit_busy_open({}, options),
							link: {
								to: 'refund',
								documentId: facts.creditOf?.documentId ?? issued.id,
								attemptId: card.attemptId
							}
						}
					: null
			};
		}
		return {
			id: 'card',
			tone: 'plain',
			title,
			body,
			action:
				card && facts.sourceCartId
					? {
							label: m.payments_home_attention_see_payment({}, options),
							link: { to: 'payment', cartId: facts.sourceCartId, attemptId: card.attemptId }
						}
					: null
		};
	}
	if (facts.stage === 'canceled') {
		if (facts.canceledByYou) {
			const when = facts.canceledAt === null ? null : relativeOf(issued, facts.canceledAt, locale);
			return {
				id: 'canceled',
				tone: 'plain',
				title: m.till_documents_canceled({}, options),
				body: [when ? `${when}.` : null, m.till_document_canceled_body({ number: code }, options)]
					.filter(Boolean)
					.join(' '),
				action: null
			};
		}
		return {
			id: 'not-issued',
			tone: 'plain',
			title: m.till_document_not_issued_title({}, options),
			body: m.till_document_not_issued_body({ number: code }, options),
			action: null
		};
	}
	if (issued.transmission.state === 'rejected') {
		// 🔴 D-W64-58 (`docs.js` `notes` `rej`): the reason by the server's category, «Δεν βρήκε την πληρωμή με κάρτα.», else
		// 115's word of the provider's code.
		const title = tillRejectionTitle(facts.rejection?.reason ?? null, locale);
		const reason = title ? `${title}.` : tillSaleDoneReason(issued.transmission.rejection, locale);
		// 🔴 D-W64-5D: with a MARK on record the second sentence promises no correction (none exists). 🔴 D-W64-5E: with an
		// ended licence (Δ) none now — after the renewal, from here (as the foot says); the MARK's words come first.
		const marked = (facts.rejection?.mark ?? null) !== null;
		const rest = marked
			? invoice
				? m.till_document_rejected_marked_body_invoice({}, options)
				: m.till_document_rejected_marked_body({}, options)
			: context.readOnly
				? m.till_document_rejected_expired_body({}, options)
				: invoice
					? m.till_document_rejected_body_invoice({}, options)
					: m.till_document_rejected_body({}, options);
		// Rewritten by D-W64-5A (card w64-w5, the end of D-W64-2F): «Διόρθωση» ⇒ 134 with the server's `CORRECT` alone, and
		// 🔴 D-W64-5B never with an ended licence (Δ).
		const correct = facts.actions.includes('correct') && !context.readOnly;
		return {
			id: 'rejected',
			tone: 'warn',
			title: m.till_document_rejected_title({}, options),
			body: [reason, rest].filter(Boolean).join(' '),
			action: correct
				? {
						label: m.till_document_fix_open({}, options),
						link: { to: 'fix', documentId: issued.id },
						strong: true
					}
				: null
		};
	}
	const credit = facts.creditedBy;
	if (credit) {
		const number = numberOf(credit.code, credit.number);
		const when = credit.issuedAt === null ? null : relativeOf(issued, credit.issuedAt, locale);
		const refund = credit.refundMethod
			? m.till_document_credited_refund(
					{
						amount: tillAmountText(credit.amountInCents, locale),
						way: inSentence(tillHomeWayLabel(credit.refundMethod, locale), locale)
					},
					options
				)
			: null;
		const first = [when, refund].filter(Boolean).join(' · ');
		const rest = invoice
			? m.till_document_credited_body_invoice({}, options)
			: m.till_document_credited_body({}, options);
		return {
			id: 'credited',
			tone: 'plain',
			title: m.till_documents_credited({ number }, options),
			body: first ? `${first}. ${rest}` : rest,
			action: {
				label: m.till_document_credit_open({ number }, options),
				link: { to: 'document', documentId: credit.documentId }
			}
		};
	}
	if (context.fixed) return fixedNoteOf(issued, context.fixed, locale);
	return context.creditIssued ? issuedNoteOf(issued, locale) : null;
}

/**
 * 🔴 D-W64-54 (`docs.js` `fxApply`, `134-fix/shots/m-done.png`, `w-1440-done.png`): the correction 134 just sent — green
 * «Διορθώθηκε και ξαναστάλθηκε», what changed («Ξαναστάλθηκε όπως είναι.», «Η ημερομηνία έγινε Παρασκευή 13 Νοεμβρίου.»,
 * «Πήρε τον αριθμό ΑΠΥ-Α 130 (ο ΑΠΥ-Α 125 δεν ξαναχρησιμοποιείται).», the customer's), «Θα δείτε εδώ όταν τη δεχτεί η ΑΑΔΕ.»
 * and what the server does once it does: a changed printed one prints again on its device, an emailed one leaves again.
 */
function fixedNoteOf(
	issued: TillSaleIssued,
	fixed: TillDocumentFixed,
	locale: Locale
): TillDocumentNote | null {
	const options = { locale };
	const facts = issued.document;
	if (facts.stage !== 'issued') return null;
	const invoice = facts.kind === 'invoice';
	const number = numberOf(issued.series.code, issued.series.number);
	const at = issued.issuedAt;
	let what: string;
	switch (fixed.correction) {
		case 'restore':
			what = m.till_document_fixed_restore({}, options);
			break;
		case 'issue-date':
			what =
				at === null
					? m.till_document_fixed_date_plain({}, options)
					: m.till_document_fixed_date(
							{
								date:
									formatCalendarDay(dayOf(at), locale, {
										weekday: 'long',
										day: 'numeric',
										month: 'long'
									}) ?? dayOf(at)
							},
							options
						);
			break;
		case 'series-number':
			what =
				fixed.from && fixed.from !== number
					? m.till_document_fixed_number({ number, old: fixed.from }, options)
					: m.till_document_fixed_number_plain({ number }, options);
			break;
		case 'counterpart':
			what =
				fixed.registry || !issued.customerName
					? m.till_document_fixed_registry({}, options)
					: m.till_document_fixed_other({ name: issued.customerName }, options);
	}
	const wait = invoice
		? m.till_document_fixed_wait_invoice({}, options)
		: m.till_document_fixed_wait({}, options);
	return {
		id: 'fixed',
		tone: 'done',
		title: m.till_document_fixed_title({}, options),
		body: [what, wait, fixedTailOf(issued, fixed, locale)].filter(Boolean).join(' '),
		action: null
	};
}

/**
 * 🔴 D-W64-54 (`w64-b5` §1): what leaves again once the AADE takes it — emailed: the email again (any correction, D-123);
 * printed: the paper again on its device, only when the date, the number or the customer changed (never twice the same).
 */
function fixedTailOf(
	issued: TillSaleIssued,
	fixed: TillDocumentFixed,
	locale: Locale
): string | null {
	const options = { locale };
	const invoice = issued.document.kind === 'invoice';
	const method = issued.delivery?.method ?? null;
	if (method === 'EMAIL') {
		return invoice
			? m.till_document_fixed_email_invoice({}, options)
			: m.till_document_fixed_email({}, options);
	}
	if (method !== 'PRINT' || fixed.correction === 'restore') return null;
	const device =
		issued.document.deliveries.find((send) => send.method === 'PRINT')?.stationName ??
		issued.document.issuedFrom?.stationName ??
		null;
	if (invoice) {
		return device
			? m.till_document_fixed_print_invoice({ device }, options)
			: m.till_document_fixed_print_invoice_plain({}, options);
	}
	return device
		? m.till_document_fixed_print({ device }, options)
		: m.till_document_fixed_print_plain({}, options);
}

/**
 * 🔴 D-W64-46 (`docs.js` `crIssue`): where a credit note's money went back to the card — «{πάροχος} · {συσκευή}» of its
 * payment (D-W64-2Q: the device by its name, the one that issued it for this device); none for cash.
 */
function refundPlaceOf(issued: TillSaleIssued): string | null {
	const method = issued.document.refund?.method;
	const place = issued.paidWith?.place;
	if ((method !== 'pos' && method !== 'iris') || !place) return null;
	const device =
		place.name ??
		(place.kind === 'this-device' ? (issued.document.issuedFrom?.stationName ?? null) : null);
	return [tillPaymentProviderName(place.provider), device].filter(Boolean).join(' · ');
}

/**
 * 🔴 D-W64-34 (`docs.js` `crIssue`, `132-credit/shots/w-1440-done.png`): a credit note 132 just issued in cash — green, as
 * the «Αποθηκεύτηκε» notes: «Εκδόθηκε το πιστωτικό {αριθμός}» · «Δώστε {ποσό} στον ασθενή σε μετρητά. Η {αριθμός}
 * ακυρώθηκε και μένει στα βιβλία.»; 🔴 D-W64-46 (`133-refund/shots/w-1440-done.png`) one 133 saw paid back to the card:
 * «Τα {ποσό} επιστράφηκαν στην κάρτα του ασθενή ({πάροχος} · {συσκευή}). …»; only on a credit note that names what it
 * credits (any note that something is not done comes first).
 */
function issuedNoteOf(issued: TillSaleIssued, locale: Locale): TillDocumentNote | null {
	const options = { locale };
	const facts = issued.document;
	if (!isFreshCredit(issued) || !facts.creditOf) return null;
	const original = numberOf(facts.creditOf.code, facts.creditOf.number);
	const amount = tillAmountText(Math.abs(issued.amountInCents), locale);
	const invoice = facts.myDataType === '5.2';
	const place = refundPlaceOf(issued);
	return {
		id: 'credit-issued',
		tone: 'done',
		title: m.till_credit_issued_title(
			{ number: numberOf(issued.series.code, issued.series.number) },
			options
		),
		body: place
			? invoice
				? m.till_refund_issued_body_invoice({ amount, place, number: original }, options)
				: m.till_refund_issued_body({ amount, place, number: original }, options)
			: invoice
				? m.till_credit_issued_body_invoice({ amount, number: original }, options)
				: m.till_credit_issued_body({ amount, number: original }, options),
		action: null
	};
}

/** 🔴 D-W64-34 · D-W64-3B: an issued credit note that names what it credits — the one 132 just issued may be. */
function isFreshCredit(issued: TillSaleIssued): boolean {
	const facts = issued.document;
	return facts.kind === 'credit' && facts.stage === 'issued' && facts.creditOf !== null;
}

/**
 * 🔴 D-W64-3B: the credit note 132 just issued (the navigation's memory) — its «Στον ασθενή» as 115 draws it right after a
 * sale; any other opening of 131 has none.
 */
function issuedSendOf(
	issued: TillSaleIssued,
	context: TillDocumentContext,
	locale: Locale
): TillSaleDoneRow | null {
	if (!context.creditIssued || !isFreshCredit(issued)) return null;
	return tillSaleDonePatientRow(issued, context.send ?? {}, locale);
}

/**
 * 🔴 D-W64-38 · D-W64-2F (`docs.js` `credit`): «Έκδοση πιστωτικού» — the last action, quiet, with «Ακυρώνει ολόκληρη την
 * απόδειξη (ολόκληρο το τιμολόγιο) και επιστρέφει τα χρήματα.»; ONLY with the server's `ISSUE_CREDIT` (D-118), and 🔴
 * D-W64-36 · U-245.7 never with an ended licence (Δ: no 132), whatever a server said.
 */
function creditOf(
	issued: TillSaleIssued,
	context: TillDocumentContext,
	locale: Locale
): TillDocumentPage['credit'] {
	const facts = issued.document;
	if (context.readOnly || !facts.actions.includes('issue-credit')) return null;
	const options = { locale };
	return {
		label: m.till_credit_issue({}, options),
		line:
			facts.kind === 'invoice'
				? m.till_document_credit_line_invoice({}, options)
				: m.till_document_credit_line({}, options),
		link: { to: 'credit', documentId: issued.id }
	};
}

/**
 * 🔴 D-W64-25 (U-169): one send in words — a print where it came out (115's words: the device, the printer, the browser),
 * its failure or its wait; an SMS or an email to the recipient the server masked, sent, failed or on its way; its time
 * under it, «Αντίγραφο · {ώρα}» for a reprint.
 */
function sendOf(
	send: TillDocumentDelivery,
	reference: number | null,
	locale: Locale
): TillDocumentSend {
	const options = { locale };
	const time = momentOf(send.at, reference, locale);
	const line = send.copy ? m.payments_sale_done_print_copy({ time }, options) : time;
	if (send.method === 'PRINT') {
		const device = send.stationName;
		// 🔴 D-W64-2S: «Τυπώθηκε» by the ONE rule of 115 and «Ιστορικό».
		if (send.status === 'done') return { title: tillPrintedText(send, locale), line };
		if (send.status === 'failed') {
			return {
				title: device
					? m.payments_sale_done_patient_device_failed({ device }, options)
					: m.till_document_print_failed({}, options),
				line
			};
		}
		return {
			title: device
				? m.payments_sale_done_patient_device_printing({ device }, options)
				: m.payments_sale_done_patient_printing({}, options),
			line
		};
	}
	const sms = send.method === 'SMS';
	const to = send.recipientMasked;
	const way = sms
		? m.payments_delivery_method_sms({}, options)
		: m.payments_delivery_method_email({}, options);
	if (send.status === 'failed') {
		const title = !to
			? way
			: sms
				? m.payments_sale_done_patient_sms_failed({ mobile: to }, options)
				: m.payments_sale_done_patient_email_failed({ email: to }, options);
		return { title, line };
	}
	const head = !to
		? way
		: sms
			? m.payments_sale_done_patient_sms({ mobile: to }, options)
			: m.payments_sale_done_patient_email({ email: to }, options);
	if (send.status === 'done') return { title: head, line };
	const wait =
		send.status === 'awaiting-transmission'
			? m.payments_sale_done_patient_awaits({}, options)
			: send.status === 'retrying'
				? m.payments_sale_done_patient_retrying({}, options)
				: m.payments_sale_done_patient_soon({}, options);
	return { title: head, line: `${line} · ${wait}` };
}

/**
 * 🔴 D-W64-27 · D-W64-2H · D-W64-K1 (`docs.js` `patRow`): who it is for — a business with its WHOLE tax number, tax office
 * and address (D-W62-40) and «Ο πελάτης» (119); a patient with «Η καρτέλα του ασθενή» (73) only with the server's keys and
 * the marketplace; else «Ιδιώτης» «Η απόδειξη δεν συνδέθηκε με ασθενή.».
 */
function customerRowOf(
	issued: TillSaleIssued,
	context: TillDocumentContext,
	locale: Locale
): TillDocumentRow {
	const options = { locale };
	const facts = issued.document;
	const row = (
		label: string,
		title: string,
		line: string | null,
		link: TillDocumentRow['link']
	): TillDocumentRow => ({ id: 'customer', label, title, line, sends: [], link });
	const customer = m.till_document_customer_label({}, options);
	const trader = facts.trader;
	if (facts.customer.kind === 'trader' && trader) {
		const address = [trader.address, [trader.postalCode, trader.city].filter(Boolean).join(' ')]
			.filter(Boolean)
			.join(', ');
		const line = [
			m.till_document_trader_tax({ number: trader.taxNumber }, options),
			// 🔴 w64-w2b F7 (D-W63-4A): a tax office stored with its own «ΔΟΥ» says it once.
			trader.taxOffice
				? m.till_document_trader_office(
						{ office: tillReceiptTaxOfficeName(trader.taxOffice) },
						options
					)
				: null,
			address || null
		]
			.filter(Boolean)
			.join(' · ');
		const traderId = facts.customer.traderId;
		return row(
			customer,
			facts.customer.name ?? trader.name,
			line,
			traderId
				? {
						label: m.till_document_customer_card({}, options),
						link: { to: 'customer', traderId }
					}
				: null
		);
	}
	const patient = facts.customer.kind === 'patient' && context.marketplace ? facts.customer : null;
	if (patient?.name) {
		return row(
			m.till_document_patient_label({}, options),
			patient.name,
			null,
			patient.patient
				? {
						label: m.till_document_patient_card({}, options),
						link: { to: 'patient', patient: patient.patient }
					}
				: null
		);
	}
	return row(
		customer,
		m.till_home_private({}, options),
		m.till_document_private_line({}, options),
		null
	);
}

/**
 * 🔴 D-W64-23 (`docs.js` `aade`): the row «ΑΑΔΕ» — 115's row for an issued document (transmitted with its MARK, on its
 * way, deferred, held for the card, refused); «Δεν διαβιβάστηκε» for one not issued, with why; none without myDATA.
 */
function aadeRowOf(issued: TillSaleIssued, locale: Locale): TillDocumentRow | null {
	const options = { locale };
	const facts = issued.document;
	const row = (title: string, line: string | null): TillDocumentRow => ({
		id: 'aade',
		label: m.payments_sale_done_aade_label({}, options),
		title,
		line,
		sends: [],
		link: null
	});
	if (facts.stage === 'card') {
		// 🔴 D-W64-4F: a credit note leaves once the money went back, not «once the card passes».
		// 🔴 w64-w7d · D-W64-7D: with support (`MANUAL_REVIEW`, the card most likely charged) no «once it passes» — the row
		// alone, the note above says who closes it.
		if (facts.cardState === 'review') return row(m.till_document_aade_not_sent({}, options), null);
		return row(
			m.till_document_aade_not_sent({}, options),
			facts.kind === 'credit'
				? m.till_document_aade_refund_card({}, options)
				: m.till_document_aade_card({}, options)
		);
	}
	if (facts.stage === 'canceled') {
		return row(
			m.till_document_aade_not_sent({}, options),
			facts.canceledByYou
				? m.till_document_aade_canceled({}, options)
				: m.till_document_aade_not_issued({}, options)
		);
	}
	// 🔴 D-W64-58 (card w64-w5 §3): «Δεν τη δέχτηκε η ΑΑΔΕ · {λόγος}», the line of 130's row (ONE place); without one of the
	// five, 115's words of the provider's code under it.
	if (issued.transmission.state === 'rejected') {
		const category = facts.rejection?.reason ?? null;
		return row(
			tillDocumentsRejectedText(category, locale),
			category ? null : tillSaleDoneReason(issued.transmission.rejection, locale)
		);
	}
	const done = tillSaleDoneAadeRow(issued, locale);
	if (!done) return null;
	// 🔴 D-W64-54 (`docs.js` `aade` `snd`): sent again after a correction — «Διορθώθηκε σήμερα 12:50 και ξαναστάλθηκε.».
	const fixedAt = issued.transmission.state === 'transmitting' ? lastFixAt(issued) : null;
	return row(
		done.title,
		fixedAt === null
			? done.line
			: m.till_document_aade_fixed(
					{ when: inSentence(relativeOf(issued, fixedAt, locale), locale) },
					options
				)
	);
}

/** 🔴 D-W64-54: when the latest correction was made — only one after the latest refusal; else none. */
function lastFixAt(issued: TillSaleIssued): number | null {
	const facts = issued.document;
	const fix = facts.corrections.at(-1)?.at ?? null;
	const refused = [...facts.history].reverse().find((entry) => entry.kind === 'rejected')?.at;
	return fix !== null && (refused === undefined || fix >= refused) ? fix : null;
}

/**
 * 🔴 w64-w2b F4 (`docs.js` `appt`): «Σάββατο 14 Νοεμβρίου, 12:00 · Επίσκεψη» — its day and time in Athens, its service
 * when the server names one; nothing without a time (the link alone).
 */
function appointmentText(
	appointment: NonNullable<TillSaleIssued['document']['appointment']>,
	locale: Locale
): string | null {
	if (appointment.startsAt === null) return null;
	const day = dayOf(appointment.startsAt);
	const date =
		formatCalendarDay(day, locale, { weekday: 'long', day: 'numeric', month: 'long' }) ?? day;
	const when = m.till_document_when(
		{ date, time: tillHomeClock(isoOf(appointment.startsAt)) },
		{ locale }
	);
	return [when, appointment.serviceName].filter(Boolean).join(' · ');
}

/**
 * 🔴 D-W64-23 … 2H (`docs.js` `rows`): «ΑΑΔΕ», «Στον ασθενή» / «Στον πελάτη» (every send with its time, D-W64-25; only of
 * an issued document), «Πιστωτικό της» (a credit note: its original and the refund), the customer, «Ραντεβού» (only with
 * the server's appointment and the marketplace), «Εκδόθηκε» (the device, the office, the series).
 */
function rowsOf(
	issued: TillSaleIssued,
	context: TillDocumentContext,
	issuedSend: TillSaleDoneRow | null,
	locale: Locale
): TillDocumentRow[] {
	const options = { locale };
	const facts = issued.document;
	const reference = issued.issuedAt ?? facts.createdAt;
	const rows: TillDocumentRow[] = [];
	const aade = aadeRowOf(issued, locale);
	if (aade) rows.push(aade);
	if (facts.stage === 'issued') {
		const label =
			facts.kind === 'invoice'
				? m.till_document_to_customer({}, options)
				: m.payments_sale_done_patient_label({}, options);
		// 🔴 D-W64-3B: right after 132, 115's row «μόλις εκδόθηκε» (its buttons are the page's `issuedSend`).
		if (issuedSend) {
			rows.push({
				id: 'patient',
				label,
				title: issuedSend.title,
				line: issuedSend.line,
				sends: [],
				link: null
			});
		} else {
			// 🔴 w64-w2b F2 (`docs.js` `del`): the oldest send first — the server lists them newest first.
			const sends = [...facts.deliveries].reverse().map((send) => sendOf(send, reference, locale));
			rows.push({
				id: 'patient',
				label,
				title: sends.length ? null : m.till_document_not_sent({}, options),
				line: null,
				sends,
				link: null
			});
		}
	}
	if (facts.kind === 'credit' && facts.creditOf) {
		const original = facts.creditOf;
		// 🔴 D-W64-46 · D-W64-2Q: «Επιστροφή: Κάρτα · {πάροχος} · {συσκευή} {ποσό}» for a refund to the card, else its way.
		const card =
			facts.refund && refundPlaceOf(issued)
				? tillSaleDoneMethod(issued.paidWith, locale, facts.issuedFrom?.stationName ?? null)
				: null;
		const refund = facts.refund
			? m.till_document_refund(
					{
						way: card ?? tillHomeWayLabel(facts.refund.method, locale),
						amount: tillAmountText(facts.refund.amountInCents, locale)
					},
					options
				)
			: null;
		rows.push({
			id: 'credit-of',
			label: m.till_document_credit_of_label({}, options),
			title: numberOf(original.code, original.number),
			line: refund,
			sends: [],
			link: {
				label:
					facts.myDataType === '5.2'
						? m.till_document_open_invoice({}, options)
						: m.till_document_open_receipt({}, options),
				link: { to: 'document', documentId: original.documentId }
			}
		});
	}
	rows.push(customerRowOf(issued, context, locale));
	if (facts.appointment && context.marketplace) {
		rows.push({
			id: 'appointment',
			label: m.till_document_appointment_label({}, options),
			title: appointmentText(facts.appointment, locale),
			line: null,
			sends: [],
			link: {
				label: m.till_document_appointment({}, options),
				link: { to: 'appointment', appointmentId: facts.appointment.id }
			}
		});
	}
	const office = context.offices.find((entry) => entry.id === issued.officeId)?.title ?? null;
	const where = [facts.issuedFrom?.stationName ?? null, office].filter(Boolean).join(' · ');
	rows.push({
		id: 'issued',
		label: m.till_document_issued_label({}, options),
		title: where || null,
		line: m.till_document_series({ name: issued.series.name ?? issued.series.code }, options),
		sends: [],
		link: null
	});
	return rows;
}

/** 🔴 D-W64-2L (`docs.js` `lines`): a line's VAT — «Χωρίς ΦΠΑ (άρθρο 22)», another exemption «Χωρίς ΦΠΑ», else its rate. */
function vatOf(line: TillDocumentLine, locale: Locale): string {
	const options = { locale };
	if (line.exemption === ARTICLE_22) return m.till_business_services_exempt({}, options);
	if (line.exemption !== null || line.vatRate === 0) return m.till_items_vat_exempt({}, options);
	return m.till_items_vat({ rate: formatDecimal(line.vatRate, locale, 2, 0) }, options);
}

/**
 * 🔴 D-W64-2L · w64-w3c F1: ONE line's words under its description — «1 × 40,00 € · ΦΠΑ 24 %», «… · Χωρίς ΦΠΑ (άρθρο
 * 22)» — on 131's «Τι γράφει» and 132's «Τι ακυρώνει» alike, so a total with its VAT is always explained.
 */
export function tillDocumentLineText(line: TillDocumentLine, locale: Locale): string {
	return m.till_sale_line(
		{
			quantity: tillSaleQuantityText(line.quantity, locale),
			price: tillAmountText(line.unitInCents, locale),
			vat: vatOf(line, locale)
		},
		{ locale }
	);
}

/** An amount, a credit note's below 0 («−60,00 €», as 130 writes it, D-W64-8C · Ε4); a zero never signed. */
function signed(cents: number, credit: boolean, locale: Locale): string {
	return tillSignedAmountText(credit && cents !== 0 ? -Math.abs(cents) : cents, locale);
}

/**
 * 🔴 D-W64-26 (`docs.js` `hist`): «Ιστορικό», oldest first, each line its time and the page's words for its kind — an issue
 * and its transmission (or deferral) at the same minute in one line; a credit note's payment is its refund.
 */
function historyOf(issued: TillSaleIssued, locale: Locale): TillDocumentPage['history'] {
	const options = { locale };
	const facts = issued.document;
	const reference = issued.issuedAt ?? facts.createdAt;
	const lines: TillDocumentPage['history'] = [];
	const entries = facts.history;
	const minute = (at: number) => Math.floor(at / 60_000);
	for (let index = 0; index < entries.length; index += 1) {
		const entry = entries[index];
		const next = entries[index + 1];
		const together =
			entry.kind === 'issued' &&
			next !== undefined &&
			(next.kind === 'transmitted' || next.kind === 'deferred') &&
			minute(next.at) === minute(entry.at);
		const said = together
			? next.kind === 'transmitted'
				? m.till_document_history_issued_transmitted({}, options)
				: m.till_document_history_issued_deferred({}, options)
			: historyText(entry, issued, locale);
		const text = entry.kind === 'issued' ? linkedText(said, issued, locale) : said;
		if (together) index += 1;
		lines.push({ time: momentOf(entry.at, reference, locale), text });
	}
	return lines;
}

/**
 * 🔴 w64-w2b F5 (`docs.js` `hist` of `c3`): a credit note's issue names what it credits — «Εκδόθηκε και διαβιβάστηκε,
 * συνδεδεμένο με την ΑΠΥ-Α 119» («με το» an invoice's); any other document's issue as it is.
 */
function linkedText(said: string, issued: TillSaleIssued, locale: Locale): string {
	const facts = issued.document;
	if (facts.kind !== 'credit' || !facts.creditOf) return said;
	const number = numberOf(facts.creditOf.code, facts.creditOf.number);
	return facts.myDataType === '5.2'
		? m.till_document_history_linked_invoice({ text: said, number }, { locale })
		: m.till_document_history_linked_receipt({ text: said, number }, { locale });
}

/** One line of «Ιστορικό» in the page's words. */
function historyText(
	entry: TillDocumentHistoryEntry,
	issued: TillSaleIssued,
	locale: Locale
): string {
	const options = { locale };
	const facts = issued.document;
	switch (entry.kind) {
		case 'payment-started':
			// 🔴 D-W64-4F: a credit note's card is a refund.
			return facts.kind === 'credit'
				? m.till_document_history_refund_started({}, options)
				: m.till_document_history_payment_started({}, options);
		case 'paid':
			return paidText(issued, locale);
		case 'issued':
			return m.till_document_history_issued({}, options);
		case 'deferred':
			return m.payments_sale_done_aade_deferred({}, options);
		case 'transmitted':
			return m.till_document_history_transmitted({}, options);
		case 'rejected':
			return m.till_document_rejected_title({}, options);
		case 'printed':
			// 🔴 w64-w2b F3 · D-W64-2R · D-W64-2S: where it came out, by the sends' ONE rule.
			return tillPrintedText(entry, locale);
		case 'sent-by-sms':
			return m.till_document_history_sms({}, options);
		case 'sent-by-email':
			return m.till_document_history_email({}, options);
		case 'corrected':
			return correctedText(entry, issued, locale);
		case 'credited':
			return facts.creditedBy
				? m.till_documents_credited(
						{ number: numberOf(facts.creditedBy.code, facts.creditedBy.number) },
						options
					)
				: m.till_document_history_credited({}, options);
		case 'canceled':
			return facts.canceledByYou
				? m.till_documents_canceled({}, options)
				: m.till_document_history_not_issued({}, options);
	}
}

/**
 * 🔴 D-W64-54 (card w64-w5 §3): a line «Διορθώθηκε» by the correction the server names at the same instant — «Διορθώθηκε:
 * ημερομηνία 13/11/2026», «Διορθώθηκε: αριθμός ΑΠΥ-Α 130», «Διορθώθηκε: πελάτης {όνομα}» (the value only on the latest of its
 * kind: the page holds no older one), «Ξαναστάλθηκε όπως είναι»; none named, «Διορθώθηκε».
 */
function correctedText(
	entry: TillDocumentHistoryEntry,
	issued: TillSaleIssued,
	locale: Locale
): string {
	const options = { locale };
	const facts = issued.document;
	const fix = facts.corrections.find((each) => each.at === entry.at);
	if (!fix) return m.till_document_history_corrected({}, options);
	const latest =
		facts.corrections.filter((each) => each.correction === fix.correction).at(-1) === fix;
	switch (fix.correction) {
		case 'restore':
			return m.till_document_history_fixed_restore({}, options);
		case 'issue-date': {
			const at = issued.issuedAt;
			return latest && at !== null
				? m.till_document_history_fixed_date(
						{
							date:
								formatCalendarDay(dayOf(at), locale, {
									day: '2-digit',
									month: '2-digit',
									year: 'numeric'
								}) ?? dayOf(at)
						},
						options
					)
				: m.till_document_history_fixed_date_plain({}, options);
		}
		case 'series-number':
			return latest
				? m.till_document_history_fixed_number(
						{ number: numberOf(issued.series.code, issued.series.number) },
						options
					)
				: m.till_document_history_fixed_number_plain({}, options);
		case 'counterpart':
			return latest && issued.customerName
				? m.till_document_history_fixed_customer({ name: issued.customerName }, options)
				: m.till_document_history_fixed_customer_plain({}, options);
	}
}

/** «Πληρώθηκε με κάρτα · Viva», a credit note's «Επιστροφή 60,00 € σε μετρητά». */
function paidText(issued: TillSaleIssued, locale: Locale): string {
	const options = { locale };
	const facts = issued.document;
	if (facts.kind === 'credit' && facts.refund) {
		return m.till_document_history_refund(
			{
				amount: tillAmountText(facts.refund.amountInCents, locale),
				way: inSentence(tillHomeWayLabel(facts.refund.method, locale), locale)
			},
			options
		);
	}
	const method: TillPaymentMethod | null = issued.paidWith?.method ?? facts.refund?.method ?? null;
	if (!method) return m.till_document_history_paid_plain({}, options);
	const provider = issued.paidWith?.place
		? tillPaymentProviderName(issued.paidWith.place.provider)
		: '';
	const way = [inSentence(tillHomeWayLabel(method, locale), locale), provider || null]
		.filter(Boolean)
		.join(' · ');
	return m.till_document_history_paid({ way }, options);
}

/**
 * 🔴 D-W64-22 · D-W64-2F (D-118): the buttons from the server's list alone, in its order — «Στείλτε ξανά», «Εκτύπωση» (an
 * ended licence), «Λήψη PDF». Rewritten by D-W64-38: «Έκδοση πιστωτικού» is no button — the quiet link under them
 * (`creditOf`); 🔴 D-W64-5A «Διόρθωση» is no button either — the refusal's note carries it (`noteOf`).
 */
function buttonsOf(actions: readonly TillDocumentAction[]): TillDocumentButton[] {
	return actions.filter(
		(action): action is TillDocumentButton =>
			action === 'send-again' || action === 'print' || action === 'download-pdf'
	);
}

/**
 * 🔴 D-W64-21 … 2L (screen 131 «Το παραστατικό», `docs.js` `docBody`): ONE document as its page in words — the kind, the
 * number, when; ONE note when something is not done; 115's card (the amount — struck when not issued, below 0 for a credit
 * note —, the way, «{ν} είδη · {πελάτης}», «Δόθηκαν · Ρέστα», the QR once transmitted); the rows; «Τι γράφει» with its
 * sums; «Ιστορικό»; the buttons of the server; an ended licence's sentence (U-245.7).
 */
export function tillDocumentPage(
	issued: TillSaleIssued,
	context: TillDocumentContext,
	locale: Locale
): TillDocumentPage {
	const options = { locale };
	const facts = issued.document;
	const credit = facts.kind === 'credit';
	const invoice = facts.kind === 'invoice';
	const qr = issued.transmission.qrUrl;
	const issuedSend = issuedSendOf(issued, context, locale);
	return {
		eyebrow: eyebrowOf(issued, locale),
		title: numberOf(issued.series.code, issued.series.number),
		lead: leadOf(issued, locale),
		note: noteOf(issued, context, locale),
		amount: signed(issued.amountInCents, credit, locale),
		struck: facts.stage === 'canceled',
		way: tillSaleDoneMethod(issued.paidWith, locale, facts.issuedFrom?.stationName ?? null),
		summary: `${tillSaleCountText(issued.itemCount, locale)} · ${
			issued.customerName ?? m.payments_customer_type_citizen({}, options)
		}`,
		change: tillSaleDoneChange(issued, locale),
		qr:
			qr && qrVersionFor(qr) !== null
				? {
						value: qr,
						title: invoice
							? m.till_document_qr_title_invoice({}, options)
							: m.payments_sale_done_qr_title({}, options),
						body: invoice
							? m.till_document_qr_body_invoice({}, options)
							: m.payments_sale_done_qr_body({}, options)
					}
				: null,
		rows: rowsOf(issued, context, issuedSend, locale),
		lines: facts.lines.map((line) => ({
			description: line.description,
			line: tillDocumentLineText(line, locale),
			amount: signed(line.totalInCents, credit, locale)
		})),
		sums: {
			net: signed(facts.totals.netInCents, credit, locale),
			vat: signed(facts.totals.vatInCents, credit, locale),
			totalLabel: credit
				? m.till_document_total_credit({}, options)
				: m.till_sale_total({}, options),
			total: signed(facts.totals.totalInCents, credit, locale)
		},
		history: historyOf(issued, locale),
		buttons: buttonsOf(facts.actions),
		credit: creditOf(issued, context, locale),
		issuedSend,
		licenceNote:
			context.readOnly && facts.stage === 'issued' ? m.till_document_expired({}, options) : null,
		moving: issued.pollMs !== null
	};
}

/**
 * 🔴 D-W64-29 · D-W64-2I: the file's name when the browser may not read the server's — the server's own rule
 * («{σειρά}-{αριθμός}.pdf»).
 */
export function tillDocumentPdfName(issued: Pick<TillSaleIssued, 'series'>): string {
	return `${issued.series.code}-${issued.series.number}.pdf`;
}
