import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { readZonedParts, zonedDay } from '$shared/lib/format';
import type { DoctorStandingKind } from '$shared/state/doctor-standing';
import type { StatusPillValue } from '$shared/ui/molecules/status-pill';
import type {
	TillDocumentFacts,
	TillDocumentsPerson,
	TillDocumentsSummary
} from '$modules/till/api/documents';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';
import type { TillCustomerDocument } from '$modules/till/api/traders';
import { tillHomeWayLabel } from '$modules/till/lib/home';
import { tillSignedAmountText } from '$modules/till/lib/items';

/*
 * Wave 6.4 · screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση» (D-W64-A1 … AF; `review/wave6/docs.js:812-850`
 * `pstate`, `whoSum`, `ptDocs`, `whoHead`; `sale.js` `cuCard` `inv`): the words of the documents of ONE person — 73's
 * «Αποδείξεις», 119's «Τιμολόγια» and the list for one — pure, no runes. Every count and sum is the server's (D-W64-A4,
 * D-W64-AF): never counted again from the rows. Every day on the platform's calendar (D-118).
 */

type Locale = 'el' | 'en';

/** 🔴 D-W64-A8: whom the documents are for — a patient (73's «Αποδείξεις») or a business (119's «Τιμολόγια»). */
export type TillPersonSide = 'patient' | 'business';

/** The side a person stands on: a business by 119's id, any key of 73's card a patient. */
export function tillPersonSide(person: TillDocumentsPerson): TillPersonSide {
	return person.kind === 'business' ? 'business' : 'patient';
}

/**
 * 🔴 D-W64-A6 · D-W64-A9 (U-323 / U-324): 73's «Αποδείξεις» only for a doctor with BOTH licences — the marketplace (the
 * card is his) and the till, active or ended (an ended one reads). The marketplace alone (Α) has no till: no section and
 * no read; the till alone (Β, Δ) has no patient's card (D-W62-45). Only the server's licences decide, never a guess.
 */
export function tillPersonReceiptsShown(standing: {
	kind: DoctorStandingKind;
	hasTill: boolean;
}): boolean {
	return standing.kind === 'doctor' && standing.hasTill;
}

/**
 * 🔴 D-W64-A4 · D-W64-A7 · D-W64-A8 (`docs.js` `whoSum`): the ONE line of a person's money — «5 αποδείξεις · 260,00 €» (one:
 * «1 απόδειξη»; a business «3 τιμολόγια · 410,00 €») and, only with credit notes, «· 1 πιστωτικό −60,00 €» (more:
 * «πιστωτικά»; U+2212, D-W64-8D). The server's `salesCount`, `takingsInCents`, `creditCount`, `creditsInCents` of the same
 * filter as the list (D-W64-AF: a refused one is no sale) — the card, the list's head and 119's head alike; `null` a
 * summary without them.
 */
export function tillPersonTotalsText(
	summary: TillDocumentsSummary | null,
	side: TillPersonSide,
	locale: Locale
): string | null {
	if (!summary || summary.salesCount === undefined || summary.creditCount === undefined) {
		return null;
	}
	const options = { locale };
	const sales = {
		count: summary.salesCount,
		amount: tillSignedAmountText(summary.takingsInCents, locale)
	};
	const one = summary.salesCount === 1;
	const head =
		side === 'business'
			? one
				? m.payments_person_totals_invoice_one(sales, options)
				: m.payments_person_totals_invoice_other(sales, options)
			: one
				? m.payments_person_totals_receipt_one(sales, options)
				: m.payments_person_totals_receipt_other(sales, options);
	if (summary.creditCount <= 0) return head;
	const credits = {
		count: summary.creditCount,
		amount: tillSignedAmountText(-summary.creditsInCents, locale)
	};
	const tail =
		summary.creditCount === 1
			? m.payments_person_totals_credit_one(credits, options)
			: m.payments_person_totals_credit_other(credits, options);
	return `${head} · ${tail}`;
}

/**
 * 🔴 D-W64-A4 · D-W64-A6 · D-W64-A7: «Όλες οι αποδείξεις (5)» / «Όλα τα τιμολόγια (6)» — the «(ν)» the list's own `total`
 * (its `summary.count`, 119's `documentCount`), every document but the cancelled ones; `null` with none (the card writes
 * «Καμία ακόμη.»).
 */
export function tillPersonAllText(
	total: number | null,
	side: TillPersonSide,
	locale: Locale
): string | null {
	if (total === null || total <= 0) return null;
	const options = { locale };
	return side === 'business'
		? m.payments_person_all_invoices({ count: total }, options)
		: m.payments_person_all_receipts({ count: total }, options);
}

/** 🔴 D-W64-A8 (`docs.js` `whoHead`): the over-title of the list for one — «Ασθενής» or «Πελάτης». */
export function tillPersonEyebrow(side: TillPersonSide, locale: Locale): string {
	const options = { locale };
	return side === 'business'
		? m.payments_person_head_business({}, options)
		: m.payments_person_head_patient({}, options);
}

/**
 * 🔴 D-W64-A6 (`docs.js` `pstate`): how one document of a person stands — issued, cancelled by a credit note, the credit
 * note, refused by the AADE, not issued (cancelled), a card payment still running.
 */
export type TillPersonDocumentState =
	| 'issued'
	| 'cancelled'
	| 'credit'
	| 'rejected'
	| 'canceled'
	| 'progress';

/** One document of a person as its row reads it — from the list (73) or from the card (119), the same words. */
export type TillPersonDocument = {
	id: string;
	number: string | null;
	at: string | null;
	/** Its amount as issued, positive (a credit note's too: the row writes it below 0). */
	amountInCents: number;
	method: TillPaymentMethod | null;
	state: TillPersonDocumentState;
};

/**
 * 🔴 D-W64-A6: a row of the list read for 73's card — its state by the server's order of 119's rows (`erp-trader` mapper:
 * a credit note ⇒ cancelled by one ⇒ refused ⇒ running ⇒ issued), a cancelled one «Ακυρώθηκε» (`pstate` `canc`).
 */
export function tillPersonDocumentOfList(document: TillDocumentFacts): TillPersonDocument {
	const state: TillPersonDocumentState =
		document.kind === 'credit'
			? 'credit'
			: document.canceledBy
				? 'cancelled'
				: document.stage === 'canceled'
					? 'canceled'
					: document.aade === 'rejected'
						? 'rejected'
						: document.stage === 'card'
							? 'progress'
							: 'issued';
	return {
		id: document.id,
		number: document.number,
		at: document.at,
		amountInCents: Math.abs(document.totalInCents),
		method: document.method,
		state
	};
}

/** 🔴 D-W64-A7: one of 119's «Τιμολόγια» (the server's state, D-W64-A5) — the same row as 73's. */
export function tillPersonDocumentOfCard(document: TillCustomerDocument): TillPersonDocument {
	return {
		id: document.id,
		number: document.label,
		at: document.issuedAt,
		amountInCents: document.amountCents,
		method: document.method,
		state: document.state
	};
}

/** The pill of each state (`docs.js` `pstate`): issued green, refused in the accent, running warm, the rest neutral. */
const STATE_PILLS = {
	issued: { tone: 'success', word: m.till_setup_customer_invoices_issued },
	cancelled: { tone: 'muted', word: m.till_setup_customer_invoices_cancelled },
	credit: { tone: 'muted', word: m.till_setup_customer_invoices_credit },
	rejected: { tone: 'refused', word: m.till_documents_rejected },
	canceled: { tone: 'muted', word: m.payments_person_state_canceled },
	progress: { tone: 'warning', word: m.payments_person_state_running }
} as const;

/**
 * 🔴 D-W64-A6 (`docs.js` `ptDocs` `row`): a document's day as its row writes it — «Πέμπτη 12 Νοεμβρίου», with its year when
 * it is not this year's; `null` an instant the calendar does not have.
 */
export function tillPersonDocumentDay(instant: string, now: number, locale: Locale): string | null {
	const at = Date.parse(instant);
	if (!Number.isFinite(at) || !Number.isFinite(now)) return null;
	const sameYear =
		readZonedParts(at, PLATFORM_TIME_ZONE).year === readZonedParts(now, PLATFORM_TIME_ZONE).year;
	return formatCalendarDay(
		zonedDay(at, PLATFORM_TIME_ZONE),
		locale,
		sameYear
			? { weekday: 'long', day: 'numeric', month: 'long' }
			: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
	);
}

/** 🔴 D-W64-A6 · D-W64-A7: one document of a person, in words. */
export type TillPersonDocumentRow = {
	id: string;
	title: string;
	subtitle: string;
	pill: StatusPillValue;
};

/**
 * 🔴 D-W64-A6 · D-W64-A7 (`docs.js` `ptDocs` `row`): one row of 73's «Αποδείξεις» and of 119's «Τιμολόγια» alike — «ΑΠΥ-Α 117
 * · Πέμπτη 12 Νοεμβρίου», «60,00 € · Κάρτα» (a credit note below 0 with U+2212, D-W64-8D; no way, the amount alone), and its
 * state's pill. The row opens its document (screen 131).
 */
export function tillPersonDocumentRow(
	document: TillPersonDocument,
	now: number,
	locale: Locale
): TillPersonDocumentRow {
	const day = document.at ? tillPersonDocumentDay(document.at, now, locale) : null;
	const amount = tillSignedAmountText(
		document.state === 'credit' ? -document.amountInCents : document.amountInCents,
		locale
	);
	const pill = STATE_PILLS[document.state];
	return {
		id: document.id,
		title: [document.number, day].filter(Boolean).join(' · '),
		subtitle: [amount, document.method ? tillHomeWayLabel(document.method, locale) : null]
			.filter(Boolean)
			.join(' · '),
		pill: { label: pill.word({}, { locale }), tone: pill.tone }
	};
}
