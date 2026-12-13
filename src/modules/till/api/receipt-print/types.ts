import type { ApiResponseData } from '$shared/lib/api-client';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';

/** `GET /erp-financial-document/documents/{id}/print-model` as the contract writes it (D-W62-E2); it stays in `api/`. */
export type TillSaleReceiptModelView = ApiResponseData<'getErpFinancialDocumentPrintModel', 200>;
/** `GET /erp-print-station/doctor/delivery-preferences`: which colour template the doctor prints with. */
export type TillSaleReceiptPreferencesView = ApiResponseData<
	'getErpDoctorDeliveryPreferences',
	200
>;
/** `GET /erp-print-station/templates/{id}`: the colour template (`LAYOUT_JSON`, never HTML). */
export type TillSaleReceiptTemplateView = ApiResponseData<'getErpPrintTemplate', 200>;

/**
 * 🔴 D-W62-E9: the parts of a printed receipt, a closed list — the document's title (kind, number, date), the issuer, the
 * customer with the receipt's note, the lines, the totals with the VAT, the taxes and the payment, the transmission (MARK,
 * UID, the code, the QR — or the note of a deferred one).
 */
export type TillSaleReceiptPart = 'title' | 'issuer' | 'customer' | 'lines' | 'totals' | 'signing';

/** Three colours of the template, each a `#rrggbb` (D-W62-E2 · E9). */
export type TillSaleReceiptPalette = { accent: string; background: string; text: string };

/**
 * 🔴 D-W62-E9: how the template lays the receipt out — its style (`classic` / `modern`), its parts in its order (every part
 * it does not name in its own place), its colours; the default one when the template is not read.
 */
export type TillSaleReceiptLayout = {
	style: 'classic' | 'modern';
	parts: TillSaleReceiptPart[];
	palette: TillSaleReceiptPalette;
};

/** A party of the receipt as the document prints it: its name, activity, address, tax number and tax office. */
export type TillSaleReceiptParty = {
	name: string;
	jobTitle: string | null;
	address: string | null;
	postalCode: string | null;
	city: string | null;
	taxNumber: string | null;
	taxOffice: string | null;
};

export type TillSaleReceiptLine = {
	number: number;
	description: string;
	quantity: number;
	vatRate: number;
	netInCents: number;
	totalInCents: number;
};

export type TillSaleReceiptVat = {
	rate: number;
	netInCents: number;
	vatInCents: number;
	totalInCents: number;
};

/** A tax the receipt carries: withheld (`withholding`) or added (`fee`), its percent and the server's amount. */
export type TillSaleReceiptTax = {
	kind: 'withholding' | 'fee';
	percent: number | null;
	amountInCents: number;
};

/**
 * 🔴 D-W62-EJ: a card payment's two lines under the transmission (`ics-vcr` `ReceiptCardSigningSection`) — the provider's
 * signature of the payment's token and the AADE transaction id of the payment; both or none.
 */
export type TillSaleReceiptCardSigning = { providerSignature: string; transactionId: string };

/**
 * 🔴 D-W63-40 (wave 6.3, screen 127): the office's logo as the A4 paper draws it — the server's colour rendition as a
 * `data:` image of PNG, JPEG or WebP (never a link to its storage) and its size in pixels (600 × 600 at most).
 */
export type TillReceiptLogo = { dataUri: string; width: number; height: number };

/**
 * 🔴 D-W63-40: the look of a receipt beside its document — the office's message at the end (`null` none) and its A4 logo
 * (`null` none); part of the appearance, never of the document.
 */
export type TillReceiptBranding = { message: string | null; logo: TillReceiptLogo | null };

/**
 * 🔴 D-W62-E2 · E9 · EJ · U-65.6 (FACTS of the browser's print): ONE issued receipt as the paper writes it, field by field
 * from the closed list — its kind (a myDATA code), series and number, when it was issued, the issuer (its branch), the
 * customer of an invoice, the lines, the VAT by rate, the taxes that go on, the totals, the way it was paid, the signature
 * (UID, MARK, the authentication code), a card's two lines, the QR link (`https:` only) and whether its transmission is
 * deferred; its note. 🔴 D-W63-40: and its office's logo and message (`branding`).
 */
export type TillSaleReceipt = {
	kind: string | null;
	series: { code: string; number: number };
	issuedAt: number | null;
	issuer: TillSaleReceiptParty & { branch: number | null };
	customer: (TillSaleReceiptParty & { country: string | null }) | null;
	lines: TillSaleReceiptLine[];
	vat: TillSaleReceiptVat[];
	taxes: TillSaleReceiptTax[];
	totals: { netInCents: number; vatInCents: number; totalInCents: number };
	payment: { method: TillPaymentMethod | null; amountInCents: number };
	signing: { uid: string | null; mark: string | null; code: string | null } | null;
	cardSigning: TillSaleReceiptCardSigning | null;
	qr: string | null;
	deferred: boolean;
	notes: string | null;
	branding: TillReceiptBranding;
};

/** What ONE press of «Εκτύπωση» reads: the receipt and how its template lays it out. */
export type TillSaleReceiptPrint = { receipt: TillSaleReceipt; layout: TillSaleReceiptLayout };
