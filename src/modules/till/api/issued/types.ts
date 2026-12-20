import type { ApiResponseData } from '$shared/lib/api-client';
import type { TillCardState, TillSaleRunPlace } from '$modules/till/api/attempts';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';

/** `GET /erp-financial-document/documents/{id}` as the contract writes it (D-W62-E0 · EH); it stays in `api/`. */
export type TillSaleIssuedView = ApiResponseData<'getErpFinancialDocument', 200>;

/**
 * 🔴 D-W62-E0: where the AADE stands with the receipt, a closed list from the server's ONE rule — transmitted (its MARK and
 * QR), on its way, deferred (the provider does not answer), held until the card is confirmed (a statement «Πληρώθηκε»),
 * refused by the provider; a series without myDATA, a document that is no receipt (no line «ΑΑΔΕ» for either).
 */
export type TillSaleIssuedTransmission =
	| 'transmitted'
	| 'transmitting'
	| 'deferred'
	| 'awaiting-card'
	| 'rejected'
	| 'not-transmitted'
	| 'not-issued';

/** 🔴 D-W62-E0 (U-65.6): why the provider refused it, our own word for a closed list of its codes — never its text. */
export type TillSaleRejection =
	| 'invalid-data'
	| 'totals-mismatch'
	| 'card-payment-missing'
	| 'card-amount-mismatch'
	| 'card-payment-unexpected'
	| 'card-payment-invalid'
	| 'aade-refused';

/** 🔴 D-W62-E0: how the latest send stands — leaving now, done, waiting for the transmission, retried, given up. */
export type TillSaleIssuedDeliveryStatus =
	| 'pending'
	| 'done'
	| 'awaiting-transmission'
	| 'retrying'
	| 'failed';

/**
 * 🔴 D-W63-05 · D-W63-60 (U-169): why a print did not come out, a closed list — the device's printer did not answer, its paper
 * is out (a cover left open too), its Bluetooth is off, it has no permission for Bluetooth; the offer's ten minutes ran out
 * (the server's own). Never the device's text.
 */
export type TillSalePrintFailure =
	| 'no-response'
	| 'paper-out'
	| 'bluetooth-off'
	| 'no-permission'
	| 'expired';

/**
 * 🔴 D-W63-6S (`w63-b6d` R3): who prints a print job, a closed list — a device on its own (`device`), or a browser only when
 * «Εκτύπωση» is pressed there (`browser`: never on offer, never «δεν απαντά»).
 */
export type TillSalePrintKind = 'device' | 'browser';

/**
 * 🔴 D-W62-E0 · E7 (U-169): the latest send of the receipt — its way and how it stands, when it was done (ms of the server),
 * the recipient ONLY as the server masked it, the printer's and the station's names of a print, the job an «Ξανά» acts on.
 * 🔴 D-W63-65 (screen 129): of a print, also why it failed, whether it is a reprint («Αντίγραφο») and when its device first
 * took it; 🔴 D-W63-6F its job's station (the device «Ξανά στη …» prints on, or this browser's own) and when it was written
 * (ms of the server; `null` none); 🔴 D-W63-6S who prints it (`null` none).
 */
export type TillSaleIssuedDelivery = {
	method: 'PRINT' | 'SMS' | 'EMAIL';
	status: TillSaleIssuedDeliveryStatus;
	doneAt: number | null;
	recipientMasked: string | null;
	printerName: string | null;
	stationName: string | null;
	jobId: string | null;
	failure: TillSalePrintFailure | null;
	copy: boolean;
	takenAt: number | null;
	stationId: string | null;
	createdAt: number | null;
	printKind: TillSalePrintKind | null;
};

/**
 * 🔴 D-W64-22 (D-118, screen 131): what the page of a document offers NOW, the server's closed list in its order — never
 * inferred from a state: «Στείλτε ξανά», the reprint of an ended licence, «Λήψη PDF», a credit note, a correction.
 */
export type TillDocumentAction =
	| 'send-again'
	| 'print'
	| 'download-pdf'
	| 'issue-credit'
	| 'correct';

/** 🔴 D-W64-26: one line of «Ιστορικό», by its closed kind (the words are the page's, never a text of the provider). */
export type TillDocumentHistoryKind =
	| 'payment-started'
	| 'paid'
	| 'issued'
	| 'deferred'
	| 'transmitted'
	| 'rejected'
	| 'printed'
	| 'sent-by-sms'
	| 'sent-by-email'
	| 'corrected'
	| 'credited'
	| 'canceled';

/**
 * 🔴 D-W64-25 (U-169): one send of the document — a print or a message — with when it went (ms of the server), the
 * recipient ONLY as the server masked it, the station's and the printer's names of a print, a reprint, why a print failed.
 */
export type TillDocumentDelivery = {
	method: 'PRINT' | 'SMS' | 'EMAIL';
	status: TillSaleIssuedDeliveryStatus;
	at: number;
	recipientMasked: string | null;
	stationName: string | null;
	/** 🔴 D-W64-2S: a print's station — a device app or a web station (`null` gone, and for every SMS or email). */
	stationKind: TillSalePrintKind | null;
	printerName: string | null;
	copy: boolean;
	failure: TillSalePrintFailure | null;
};

/** One line of «Τι γράφει»: its words, the quantity and the unit price, its VAT (a rate, or a cause of exemption), its total. */
export type TillDocumentLine = {
	description: string;
	quantity: number;
	unitInCents: number;
	vatRate: number;
	exemption: number | null;
	totalInCents: number;
};

/**
 * 🔴 D-W64-26 · w64-b2d / w64-w2b F3: one line of «Ιστορικό» — its kind and time; a print also where it came out (the
 * station's and the printer's names, `null` unknown), never a recipient (U-169).
 */
export type TillDocumentHistoryEntry = {
	kind: TillDocumentHistoryKind;
	at: number;
	stationName: string | null;
	stationKind: TillSalePrintKind | null;
	printerName: string | null;
};

/**
 * 🔴 D-W64-51 · D-W64-58 (screen 134): why the AADE refused a document — our word for the server's five categories (the card
 * payment it did not find, a number it already holds, the customer of an invoice, the issue date, a submission the provider
 * may still hold); never a code or a word of the provider (U-65.6).
 */
export type TillRejectionCategory =
	| 'card-not-found'
	| 'number-taken'
	| 'customer'
	| 'issue-date'
	| 'provider-may-hold';

/** 🔴 D-W64-51: a correction the server takes on a refused document — send it again, its date, its customer, its number. */
export type TillCorrection = 'restore' | 'issue-date' | 'counterpart' | 'series-number';

/**
 * 🔴 D-W64-51 · D-W64-55 · D-W64-56 (screen 134): what «Διόρθωση» offers NOW, the server's own — the reason by its category
 * (`null` none of the five), the correction that fits it (always one of `corrections`, else `null`), the corrections in the
 * server's order, and the cancel below them with the card or IRIS money it does not give back (`null` no cancel offered:
 * a MARK, an ended licence); 🔴 D-W64-5D the MARK the AADE already gave it (`signing.mark`, `null` none) — its words then
 * promise no correction.
 */
export type TillDocumentRejection = {
	reason: TillRejectionCategory | null;
	suggested: TillCorrection | null;
	corrections: TillCorrection[];
	cancel: { cardPaidInCents: number | null } | null;
	mark: string | null;
};

/** 🔴 D-W64-54 (screen 131 «Ιστορικό»): one correction of a document — what changed and when (ms of the server). */
export type TillDocumentCorrectionEntry = { correction: TillCorrection; at: number };

/** 🔴 D-W64-2H · w64-w2b F4: the appointment of a document — its id, when it starts and its service (`null` unknown). */
export type TillDocumentAppointment = {
	id: string;
	startsAt: number | null;
	serviceName: string | null;
};

/** 🔴 D-W64-27: the patient a document names, by its keys alone (the account, one of its relatives, the doctor's record). */
export type TillDocumentPatient = {
	patientId: string;
	kind: 'account' | 'record';
	relativeId: string | null;
};

/**
 * 🔴 D-W64-21 … 2C (screen 131 «Το παραστατικό», the same read as 115): what the page of any document adds — its kind
 * (by the series' myDATA type), whether it is issued, a card still running or not issued (and by whom; 🔴 w64-w7d ·
 * D-W64-7D where that card stands, `cardState`: on the terminal, nobody knows, with support), its times, the
 * server's actions, the credit note that cancelled it or the document a credit note credits, the running card with its
 * place, the device it was issued on, every send, «Ιστορικό», who it is for (D-W64-K1: never a patient or an appointment
 * for a doctor without the marketplace — the server's `null`), the business with its WHOLE tax number, tax office and
 * address (D-W62-40: on this page alone; never its phone or email, U-169), its lines and sums, «Δόθηκαν» (D-W64-2J) and
 * a credit note's refund.
 */
export type TillDocumentFacts = {
	kind: 'receipt' | 'invoice' | 'credit';
	myDataType: string | null;
	stage: 'issued' | 'card' | 'canceled';
	cardState: TillCardState | null;
	canceledByYou: boolean;
	createdAt: number | null;
	canceledAt: number | null;
	actions: TillDocumentAction[];
	creditedBy: {
		documentId: string;
		code: string;
		number: number;
		issuedAt: number | null;
		amountInCents: number;
		refundMethod: TillPaymentMethod | null;
	} | null;
	creditOf: { documentId: string; code: string; number: number } | null;
	cardInProgress: {
		attemptId: string;
		startedAt: number | null;
		place: TillSaleRunPlace | null;
	} | null;
	sourceCartId: string | null;
	issuedFrom: { stationName: string | null } | null;
	deliveries: TillDocumentDelivery[];
	history: TillDocumentHistoryEntry[];
	customer: {
		kind: 'patient' | 'trader' | 'private';
		name: string | null;
		patient: TillDocumentPatient | null;
		traderId: string | null;
	};
	appointment: TillDocumentAppointment | null;
	trader: {
		name: string;
		taxNumber: string;
		taxOffice: string | null;
		address: string | null;
		postalCode: string | null;
		city: string | null;
	} | null;
	lines: TillDocumentLine[];
	totals: { netInCents: number; vatInCents: number; totalInCents: number };
	cashGivenInCents: number | null;
	refund: { method: TillPaymentMethod; amountInCents: number } | null;
	/** 🔴 D-W64-51 (screen 134): a refused document's reason and corrections (`null` on any other). */
	rejection: TillDocumentRejection | null;
	/** 🔴 D-W64-54: every correction of the document, in the server's order. */
	corrections: TillDocumentCorrectionEntry[];
};

/**
 * FACTS of one issued receipt for screen 115 (D-W62-E0 · E4 · EH, U-65.6, U-169): the page's closed fields alone — the
 * document and its office (the sends name them), the amount, the series and number, how many lines, the customer's name and
 * whether it is a business (never a tax number, a phone or an email of its), when it was issued, how it was paid and where
 * (`null` for cash), the AADE's state with the MARK and the QR link only once transmitted (an `https:` link without
 * credentials), the latest send, the SMS left, the server's own now and its pace (`null` once everything settled).
 * 🔴 D-W64-21: and `document`, what the page of any document (131) adds to the same read.
 */
export type TillSaleIssued = {
	id: string;
	officeId: string;
	amountInCents: number;
	series: { name: string | null; code: string; number: number };
	itemCount: number;
	customerName: string | null;
	business: boolean;
	issuedAt: number | null;
	paidWith: { method: TillPaymentMethod; place: TillSaleRunPlace | null } | null;
	transmission: {
		state: TillSaleIssuedTransmission;
		mark: string | null;
		qrUrl: string | null;
		rejection: TillSaleRejection | null;
	};
	delivery: TillSaleIssuedDelivery | null;
	smsUnits: number | null;
	serverAt: number | null;
	pollMs: number | null;
	/** 🔴 D-W64-21 · D-W64-2G: what the page of any document adds (131) — ONE read, ONE mapping for both pages. */
	document: TillDocumentFacts;
};
