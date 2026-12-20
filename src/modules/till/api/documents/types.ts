import type { ApiResponseData } from '$shared/lib/api-client';
import type { AppointmentReceipt } from '$shared/lib/appointment-receipt';
import type { TillAttemptRef, TillCardState } from '$modules/till/api/attempts';
import type { TillRejectionCategory } from '$modules/till/api/issued';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';

/** The contract's answers the till's home reads (D-W61-B6, `w61-b11` §4); they stay inside `api/`. */
export type TillDailyPaymentsView = ApiResponseData<'getErpDailyPaymentsReport', 200>;
export type TillPendingDocumentsView = ApiResponseData<'listErpPendingFinancialDocuments', 200>;
export type TillDocumentsView = ApiResponseData<'listErpFinancialDocuments', 200>;
export type TillAppointmentsView = ApiResponseData<'listAppointments', 200>;
/** 🔴 D-W64-65 (screen 135 «Αποστολή τώρα»): the answer of a send now — read only for its envelope's word. */
export type TillTransmitView = ApiResponseData<'transmitErpFinancialDocumentNow', 200>;

/** One way of payment of the day: how many receipts it took and their total in cents. */
export type TillDayWay = { method: TillPaymentMethod; receipts: number; totalInCents: number };

/**
 * FACTS of «Εισπράξεις σήμερα» (D-W61-B6, U-183.1: the server's daily report, not statistics; D-W61-B2: its sales block as
 * it is — credit notes are never subtracted): the day's total in cents, its receipts (each once) and the ways, the largest
 * first.
 */
export type TillDayTakings = { totalInCents: number; receipts: number; ways: TillDayWay[] };

/**
 * What a document of «Θέλουν προσοχή» is — rewritten by D-W64-61 (screen 135; before: one the provider rejected, or a card
 * payment that has not closed): refused by the AADE, a card payment that has not closed, waiting for the provider, its
 * print on a device nobody confirmed (D-W64-66), flagged for any other reason (the server's `needsAttention`), or cancelled
 * keeping its number («Για ενημέρωση», counted by nobody).
 */
export type TillAttentionKind = 'rejected' | 'card' | 'deferred' | 'printer' | 'flagged' | 'info';

/**
 * FACTS of one document that needs the doctor (D-W61-B6): its id, its kind, its number as printed («ΑΠΥ-Α 125», `null`
 * none), its total in cents and when it was made; 🔴 w64-w5b (D-W64-5A) whether the server says a refused one is the
 * doctor's to correct (its `nextAction` CORRECT). 🔴 Widened by D-W64-61 … 66 (screen 135): where a card payment stands
 * (`cardState`; rewritten by w64-w7d · D-W64-7D, before `unknown` for «δεν ξέρουμε» and support alike), a flagged one
 * about a card payment (`payment`), whether the server asks a waiting one sent now (`retry`, its `nextAction` RETRY), its
 * office (`officeId`, and its street, `office`), the customer's NAME the server gives (`null`: «Ιδιώτης»), a refused one's
 * reason by the server's category, the latest card attempt (`attempt`: 113 / 114, or 133 for a refund), since when it
 * waits for the provider and whether past the 36 hours (`since`, `overdue`), and the device it is about (`device`). Never
 * a tax number nor a word of the provider (U-169, U-65.6).
 */
export type TillAttentionFacts = {
	id: string;
	kind: TillAttentionKind;
	cardState: TillCardState | null;
	payment: boolean;
	number: string | null;
	totalInCents: number;
	at: string | null;
	correct: boolean;
	retry: boolean;
	officeId: string | null;
	office: string | null;
	customer: string | null;
	rejection: TillRejectionCategory | null;
	attempt: TillAttemptRef | null;
	since: string | null;
	overdue: boolean;
	device: string | null;
};

/** 🔴 D-W64-63: why the provider refuses the doctor's account, in the server's closed words — never the provider's text. */
export type TillProviderBlockReason = 'credentials' | 'no-credits' | 'locked' | 'other';

/** 🔴 D-W64-63: the provider's block of the account — its reason and since when (`null`: an answer of no instant). */
export type TillAttentionProvider = { reason: TillProviderBlockReason; since: string | null };

/**
 * 🔴 D-W64-61 · D-W64-62 · D-W64-63 (screens 96 and 135): «Θέλουν προσοχή» of every office — the provider's block (`null`
 * none), how many things wait for the doctor (the server's `counters.total`: every row but «Για ενημέρωση», plus the block),
 * and the documents, each once, in the server's order (the most urgent first).
 */
export type TillAttention = {
	provider: TillAttentionProvider | null;
	total: number;
	rows: TillAttentionFacts[];
};

/** 🔴 D-W64-65 («Αποστολή τώρα»): the provider took the document now, or the server answered why not in its body. */
export type TillTransmitOutcome = 'sent' | 'refused';

/**
 * FACTS of one receipt of «Τελευταίες αποδείξεις» (D-W61-B6): its id, when it was issued, the customer's name (`null`:
 * «Ιδιώτης»), its number as printed, its way of payment (`null` none) and its total in cents. The customer's tax number is
 * never kept (U-169).
 */
export type TillReceiptFacts = {
	id: string;
	issuedAt: string | null;
	customer: string | null;
	number: string | null;
	method: TillPaymentMethod | null;
	totalInCents: number;
};

/**
 * FACTS of one appointment of today without a receipt (D-W61-B1, screen 96 «Ραντεβού χωρίς απόδειξη», both licences; 🔴
 * D-W62-G7 · U-270.1 who arrived too): its id, its start (told on the platform's clock, D-118), whether the patient is
 * still at the office (`checked_in`: «στο ιατρείο»), the name of the person who came (the relative's when it was for one),
 * its services' titles, its final price in cents (`null` none) and its receipt as the server read it (none, or one open:
 * its «Απόδειξη» opens it; `null` none read). No phone, email, ΑΜΚΑ or ΑΦΜ is kept (U-169).
 */
export type TillUnbilledFacts = {
	id: string;
	startTime: string;
	arrived: boolean;
	name: string | null;
	service: string | null;
	totalInCents: number | null;
	receipt: AppointmentReceipt | null;
};

/** 🔴 D-W64-11 (screen 130): what a document is, by the myDATA type of its series — a receipt, an invoice, a credit note. */
export type TillDocumentKind = 'receipt' | 'invoice' | 'credit';

/** 🔴 D-W64-12: the states the list may be narrowed to, in the server's words (none: all but those not issued). */
export type TillDocumentsState =
	| 'REJECTED'
	| 'AWAITING_TRANSMISSION'
	| 'CARD_IN_PROGRESS'
	| 'CANCELED_BY_CREDIT'
	| 'NOT_ISSUED';

/** Where a document's money stands: a card payment still running, not issued (cancelled), or issued. */
export type TillDocumentStage = 'card' | 'canceled' | 'issued';

/** What the AADE said of an issued one that the row tells: refused, or waiting for the provider (`null` nothing to tell). */
export type TillDocumentAade = 'rejected' | 'deferred';

/**
 * FACTS of one row of «Παραστατικά» (D-W64-11, screen 130): its id, its office, when it was issued (else written: a card
 * still running sits at its own time), the customer's name the server gives (the business, else the patient; `null`:
 * «Ιδιώτης» — never a patient to a doctor without the marketplace, D-W64-K1), its number as printed, its kind, its way of
 * payment, its total in cents, its stage, what the AADE said, and the numbers of the credit note that cancelled it or of
 * the document it credits; 🔴 D-W64-1E whether the doctor cancelled it by hand (the server's `cancelReason` `MANUAL`; any
 * other cancelled one is a card that did not pass); 🔴 D-W64-1F the device a card payment ran on (the server's
 * `deviceName`, `null` none); 🔴 D-W64-58 a refused one's reason by the server's category (`null` none of the five, or not
 * refused); 🔴 w64-w7e · D-W64-7E where a card payment that has not closed stands (`cardState`, by its status; `null` for
 * any other stage). No tax number is ever kept (U-169: not even the server's mask).
 */
export type TillDocumentFacts = {
	id: string;
	officeId: string | null;
	at: string | null;
	customer: string | null;
	number: string | null;
	kind: TillDocumentKind;
	method: TillPaymentMethod | null;
	totalInCents: number;
	stage: TillDocumentStage;
	cardState: TillCardState | null;
	aade: TillDocumentAade | null;
	canceledBy: string | null;
	creditOf: string | null;
	canceledByYou: boolean;
	device: string | null;
	rejection: TillRejectionCategory | null;
};

/**
 * 🔴 D-W64-14: the money of the whole filter — its documents (the list's `total`, `document-list/Query.ts:181`), taken in,
 * credited (positive) and the net of the two. 🔴 D-W64-A4 (screen 139): the sales and the credit notes that money counts,
 * from the same read — present when the server sends them (a summary without them still is the list's).
 */
export type TillDocumentsSummary = {
	count: number;
	takingsInCents: number;
	creditsInCents: number;
	netInCents: number;
	salesCount?: number;
	creditCount?: number;
};

/**
 * 🔴 D-W64-A1 · D-W64-A2 (screen 139): the ONE person a list of documents is for — a patient by the key of 73's card (an
 * account, a relative, a record; the server reads it as the card reads its appointments), or a business by its card's id
 * (119). Only ids and a kind, never a name.
 */
export type TillDocumentsPerson =
	| { kind: 'account' | 'relative' | 'record'; id: string }
	| { kind: 'business'; id: string };

/** 🔴 D-W64-14: the net of one Greek day (`YYYY-MM-DD`) of a page, over every document of that day the filter keeps. */
export type TillDocumentsDay = { day: string; netInCents: number };

/** One page of «Παραστατικά» read by the server's cursor (D-W64-15): its rows, the next page's cursor (`null` the last). */
export type TillDocumentsPage = {
	items: TillDocumentFacts[];
	nextCursor: string | null;
	summary: TillDocumentsSummary | null;
	days: TillDocumentsDay[];
};

/**
 * 🔴 D-W64-12 · D-W64-13 (screen 130): what the list is asked for — the words searched (`''` none), the days of the period
 * (`YYYY-MM-DD` on the Greek calendar, `null` without a bound), the kinds, the ways, the states and the offices (none: all).
 */
export type TillDocumentsQuery = {
	search: string;
	from: string | null;
	to: string | null;
	kinds: readonly TillDocumentKind[];
	methods: readonly TillPaymentMethod[];
	states: readonly TillDocumentsState[];
	officeIds: readonly string[];
};
