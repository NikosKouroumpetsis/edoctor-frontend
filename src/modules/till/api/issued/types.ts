import type { ApiResponseData } from '$shared/lib/api-client';
import type { TillSaleRunPlace } from '$modules/till/api/attempts';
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
 * 🔴 D-W62-E0 · E7 (U-169): the latest send of the receipt — its way and how it stands, when it was done (ms of the server),
 * the recipient ONLY as the server masked it, the printer's and the station's names of a print, the job an «Ξανά» acts on.
 */
export type TillSaleIssuedDelivery = {
	method: 'PRINT' | 'SMS' | 'EMAIL';
	status: TillSaleIssuedDeliveryStatus;
	doneAt: number | null;
	recipientMasked: string | null;
	printerName: string | null;
	stationName: string | null;
	jobId: string | null;
};

/**
 * FACTS of one issued receipt for screen 115 (D-W62-E0 · E4 · EH, U-65.6, U-169): the page's closed fields alone — the
 * document and its office (the sends name them), the amount, the series and number, how many lines, the customer's name and
 * whether it is a business (never a tax number, a phone or an email of its), when it was issued, how it was paid and where
 * (`null` for cash), the AADE's state with the MARK and the QR link only once transmitted (an `https:` link without
 * credentials), the latest send, the SMS left, the server's own now and its pace (`null` once everything settled).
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
};
