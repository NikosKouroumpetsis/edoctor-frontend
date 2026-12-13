import type {
	TillReceiptLogo,
	TillSaleReceipt,
	TillSaleReceiptLayout,
	TillSaleReceiptPrint
} from '$modules/till/api/receipt-print';
import { TILL_SALE_RECEIPT_DEFAULT_LAYOUT } from '$modules/till/api/receipt-print';

/**
 * The browser's print's sample receipts (card w62-w14p, D-W62-E9): ΑΠΥ-Α 129 of 90,00 € issued at 15:08 (Athens) on
 * 06/12/2026, MARK 400001924190841, the issuer «Ιατρείο Δρ. Ελένη Παππά» and the customer «Φαρμακευτική Αττικής Α.Ε.» —
 * synthetic, for the stories and the tests alone; the QR's link is `example.test`'s, never a real one.
 */
export const PRINT_QR = 'https://example.test/receipt/q1?SIG=3A18F6D4B2907E5C';
export const PRINT_MARK = '400001924190841';
export const PRINT_UID = '9C1E7A44D2B03F58E61A0B7C3D9E2F41';
export const PRINT_CODE = 'A1B2C3D4E5F60718293A4B5C6D7E8F90';
// D-W62-EJ: a card's provider signature (88 characters, one word the paper breaks) and AADE transaction id.
export const PRINT_PROVIDER_SIGNATURE = 'A1B2C3D4'.repeat(11);
export const PRINT_TRANSACTION_ID = '0f3c9a2e-5b7d-4e1f-8a6c-2d9b0e4f7a13';
// 15:08 in Athens (EET, +2), the same every time.
export const PRINT_ISSUED_AT = Date.parse('2026-12-06T13:08:00.000Z');
// 🔴 D-W63-40 (screen 127): an office's A4 logo — a synthetic PNG of shapes alone (a red ring and two bars), drawn here,
// 120 × 40 pixels — and its message at the end, the first of 127's suggestions.
const LOGO_ACROSS = 120;
const LOGO_DOWN = 40;
export const PRINT_LOGO: TillReceiptLogo = {
	dataUri:
		'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHgAAAAoCAYAAAA16j4lAAAA0klEQVR42u3bMQ6DMAwFUI7Rvfffer9UPQBSAZsY5w1/ZfADZDnONsbYpG8UAbAAFsDSBPjzfg2FbQL8w/w3iv0g4COwoB8EfAUWdHHgSFzIxYCvIkEuDBwJk/WSyH4dTxU2uvMGPAk465d65rkAbwCOHogAngic3RAdfT7AZOCMDg8wYMCApQWwBA467po4mWxNnGT5ggEDBgwY8IJddElgk6xmwGbRCwI7TWoG7Dx4UWAbHY2A7WTZqrRVaS8arpsN4m6SuF0o7gcDFsACWErkC/L0+NmQDQRIAAAAAElFTkSuQmCC',
	width: LOGO_ACROSS,
	height: LOGO_DOWN
};
export const PRINT_MESSAGE = 'Ευχαριστούμε για την προτίμηση!';

/** The seeded `modern` template's layout (`seeded-templates.ts`): its sections in its order, its three colours. */
export const PRINT_MODERN_LAYOUT: TillSaleReceiptLayout = {
	style: 'modern',
	parts: ['title', 'issuer', 'customer', 'lines', 'totals', 'signing'],
	palette: { accent: '#1d3557', background: '#f8fafc', text: '#101828' }
};

/** A receipt of services without VAT, paid in cash, transmitted with its signature and QR — change what a state needs. */
export function sampleReceipt(change: Partial<TillSaleReceipt> = {}): TillSaleReceipt {
	return {
		kind: '11.2',
		series: { code: 'ΑΠΥ-Α', number: 129 },
		issuedAt: PRINT_ISSUED_AT,
		issuer: {
			name: 'Ιατρείο Δρ. Ελένη Παππά',
			jobTitle: 'Ιατρός παθολόγος',
			address: 'Λεωφόρος Αλεξάνδρας 12',
			postalCode: '11473',
			city: 'Αθήνα',
			taxNumber: '000000001',
			taxOffice: 'Α΄ Αθηνών',
			branch: null
		},
		customer: null,
		lines: [
			{
				number: 1,
				description: 'Επίσκεψη',
				quantity: 1,
				vatRate: 0,
				netInCents: 6000,
				totalInCents: 6000
			},
			{
				number: 2,
				description: 'Ηλεκτροκαρδιογράφημα',
				quantity: 1,
				vatRate: 0,
				netInCents: 3000,
				totalInCents: 3000
			}
		],
		vat: [{ rate: 0, netInCents: 9000, vatInCents: 0, totalInCents: 9000 }],
		taxes: [],
		totals: { netInCents: 9000, vatInCents: 0, totalInCents: 9000 },
		payment: { method: 'cash', amountInCents: 9000 },
		signing: { uid: PRINT_UID, mark: PRINT_MARK, code: PRINT_CODE },
		cardSigning: null,
		qr: PRINT_QR,
		deferred: false,
		notes: null,
		branding: { message: null, logo: null },
		...change
	};
}

export type PrintSample = 'retail' | 'vat' | 'invoice' | 'deferred' | 'branded' | 'brandedModern';

/**
 * The four receipts of the card's stories: a retail receipt (services without VAT, cash), one with VAT at two rates (card,
 * with its two lines, D-W62-EJ), an invoice to a business with a withholding (its customer, «Ανάλυση ΦΠΑ», the note), and a
 * deferred transmission; 🔴 D-W63-40 (screen 127) and the retail one with the office's logo and message in both designs.
 */
export const PRINT_SAMPLES: Record<PrintSample, TillSaleReceiptPrint> = {
	retail: { receipt: sampleReceipt(), layout: TILL_SALE_RECEIPT_DEFAULT_LAYOUT },
	vat: {
		receipt: sampleReceipt({
			kind: '11.1',
			series: { code: 'ΑΛΠ-Α', number: 41 },
			lines: [
				{
					number: 1,
					description: 'Θερμόμετρο',
					quantity: 2,
					vatRate: 24,
					netInCents: 2000,
					totalInCents: 2480
				},
				{
					number: 2,
					description: 'Βιβλίο διατροφής',
					quantity: 1,
					vatRate: 6,
					netInCents: 1500,
					totalInCents: 1590
				}
			],
			vat: [
				{ rate: 24, netInCents: 2000, vatInCents: 480, totalInCents: 2480 },
				{ rate: 6, netInCents: 1500, vatInCents: 90, totalInCents: 1590 }
			],
			totals: { netInCents: 3500, vatInCents: 570, totalInCents: 4070 },
			payment: { method: 'pos', amountInCents: 4070 },
			cardSigning: {
				providerSignature: PRINT_PROVIDER_SIGNATURE,
				transactionId: PRINT_TRANSACTION_ID
			}
		}),
		layout: TILL_SALE_RECEIPT_DEFAULT_LAYOUT
	},
	invoice: {
		receipt: sampleReceipt({
			kind: '2.1',
			series: { code: 'ΤΠΥ-Α', number: 15 },
			customer: {
				name: 'Φαρμακευτική Αττικής Α.Ε.',
				jobTitle: 'Χονδρικό εμπόριο φαρμάκων',
				address: 'Πατησίων 100',
				postalCode: '10434',
				city: 'Αθήνα',
				taxNumber: '094014201',
				taxOffice: 'ΦΑΕ Αθηνών',
				country: 'GR'
			},
			lines: [
				{
					number: 1,
					description: 'Ιατρική εξέταση εργαζομένων',
					quantity: 4,
					vatRate: 0,
					netInCents: 32000,
					totalInCents: 32000
				}
			],
			vat: [{ rate: 0, netInCents: 32000, vatInCents: 0, totalInCents: 32000 }],
			taxes: [{ kind: 'withholding', percent: 20, amountInCents: 6400 }],
			totals: { netInCents: 32000, vatInCents: 0, totalInCents: 25600 },
			payment: { method: 'web-banking', amountInCents: 25600 },
			notes: 'Εξετάσεις Νοεμβρίου.'
		}),
		layout: PRINT_MODERN_LAYOUT
	},
	deferred: {
		receipt: sampleReceipt({
			signing: { uid: PRINT_UID, mark: null, code: null },
			qr: null,
			deferred: true
		}),
		layout: TILL_SALE_RECEIPT_DEFAULT_LAYOUT
	},
	// 🔴 D-W63-40 (screen 127): the retail receipt with the office's logo and message, «Κλασική» and «Μοντέρνα».
	branded: {
		receipt: sampleReceipt({ branding: { message: PRINT_MESSAGE, logo: PRINT_LOGO } }),
		layout: TILL_SALE_RECEIPT_DEFAULT_LAYOUT
	},
	brandedModern: {
		receipt: sampleReceipt({ branding: { message: PRINT_MESSAGE, logo: PRINT_LOGO } }),
		layout: PRINT_MODERN_LAYOUT
	}
};
