import type { ApiResponseData } from '$shared/lib/api-client';
import type { AppointmentReceipt } from '$shared/lib/appointment-receipt';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';

/** The contract's answers the till's home reads (D-W61-B6, `w61-b11` §4); they stay inside `api/`. */
export type TillDailyPaymentsView = ApiResponseData<'getErpDailyPaymentsReport', 200>;
export type TillPendingDocumentsView = ApiResponseData<'listErpPendingFinancialDocuments', 200>;
export type TillDocumentsView = ApiResponseData<'listErpFinancialDocuments', 200>;
export type TillAppointmentsView = ApiResponseData<'listAppointments', 200>;

/** One way of payment of the day: how many receipts it took and their total in cents. */
export type TillDayWay = { method: TillPaymentMethod; receipts: number; totalInCents: number };

/**
 * FACTS of «Εισπράξεις σήμερα» (D-W61-B6, U-183.1: the server's daily report, not statistics; D-W61-B2: its sales block as
 * it is — credit notes are never subtracted): the day's total in cents, its receipts (each once) and the ways, the largest
 * first.
 */
export type TillDayTakings = { totalInCents: number; receipts: number; ways: TillDayWay[] };

/** What a document of «Θέλουν προσοχή» is: one the provider rejected, or a card payment that has not closed. */
export type TillAttentionKind = 'rejected' | 'card';

/**
 * FACTS of one document that needs the doctor (D-W61-B6): its id, its kind, its number as printed («ΑΠΥ-Α 125», `null`
 * none), its total in cents and when it was made. Nothing else is kept — no customer, no tax number, no words of the
 * provider (U-169, U-65.6).
 */
export type TillAttentionFacts = {
	id: string;
	kind: TillAttentionKind;
	number: string | null;
	totalInCents: number;
	at: string | null;
};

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
