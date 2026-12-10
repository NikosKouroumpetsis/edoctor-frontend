import type { TillSaleFollowUp } from '$modules/till/api/delivery';
import type { TillSaleIssued } from '$modules/till/api/issued';
import { TILL_SALE_DONE_AGAIN_EMPTY, type TillSaleDoneAgainDraft } from './index';

/**
 * Screen 115's sample receipts (card w62-w14): the prototype's own (`sale.js:227-247`, `:452-518`) — ΑΠΥ-Α 129 of 90,00 €
 * with 2 lines, issued at 15:08 (Athens) on 06/12/2026, MARK 400001924190841, «Σοφία Ρήγα» or «Ιδιώτης», «Τερματικό
 * ρεσεψιόν» (WebECR), «Sunmi V3H ρεσεψιόν», the invoice ΤΠΥ-Α 15 of «Φαρμακευτική Αττικής Α.Ε.» — synthetic, for the stories
 * and the tests alone; the QR's link is `example.test`'s, never a real one.
 */
export const doneId = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
export const DONE_DOCUMENT = doneId(0xdd);
export const DONE_OFFICE = doneId(0x0f);
export const DONE_JOB = doneId(0x0b);
export const DONE_PATIENT = 'Σοφία Ρήγα';
export const DONE_BUSINESS = 'Φαρμακευτική Αττικής Α.Ε.';
export const DONE_SUNMI = 'Sunmi V3H ρεσεψιόν';
export const DONE_MOBILE = '+30 69•• ••• 001';
export const DONE_EMAIL = 'f•••@pharm•••.gr';
export const DONE_MARK = '400001924190841';
export const DONE_QR = 'https://example.test/receipt/q1?SIG=3A18F6D4B2907E5C';
// 15:08 and 15:10 in Athens (EET, +2) — the issue and the server's now, the same every time.
export const DONE_ISSUED_AT = Date.parse('2026-12-06T13:08:00.000Z');
export const DONE_SERVER_AT = Date.parse('2026-12-06T13:10:00.000Z');

/** One receipt's facts: cash, «Ιδιώτης», transmitted with its QR, printed by nobody named — change what a state needs. */
export function sampleIssued(change: Partial<TillSaleIssued> = {}): TillSaleIssued {
	return {
		id: DONE_DOCUMENT,
		officeId: DONE_OFFICE,
		amountInCents: 9000,
		series: { name: 'Απόδειξη παροχής υπηρεσιών', code: 'ΑΠΥ-Α', number: 129 },
		itemCount: 2,
		customerName: null,
		business: false,
		issuedAt: DONE_ISSUED_AT,
		paidWith: { method: 'cash', place: null },
		transmission: { state: 'transmitted', mark: DONE_MARK, qrUrl: DONE_QR, rejection: null },
		delivery: {
			method: 'PRINT',
			status: 'done',
			doneAt: DONE_ISSUED_AT,
			recipientMasked: null,
			printerName: null,
			stationName: null,
			jobId: null
		},
		smsUnits: 239,
		serverAt: DONE_SERVER_AT,
		pollMs: null,
		...change
	};
}

const webEcr = {
	method: 'pos',
	place: { kind: 'webecr', name: 'Τερματικό ρεσεψιόν', provider: 'webecr' }
} as const;
const smsSent = {
	method: 'SMS',
	status: 'done',
	doneAt: DONE_ISSUED_AT,
	recipientMasked: DONE_MOBILE,
	printerName: null,
	stationName: null,
	jobId: null
} as const;
const invoice = {
	series: { name: 'Τιμολόγιο παροχής υπηρεσιών', code: 'ΤΠΥ-Α', number: 15 },
	customerName: DONE_BUSINESS,
	business: true
};
const unsent = { mark: null, qrUrl: null, rejection: null };

/** 🔴 D-W62-EB: every state of `q15` as the prototype draws it on the web, with «Δόθηκαν» where 112 left one. */
export const DONE_SAMPLES = {
	cash: { issued: sampleIssued(), givenInCents: null },
	cashgiven: { issued: sampleIssued(), givenInCents: 10000 },
	card: {
		issued: sampleIssued({ paidWith: webEcr, customerName: DONE_PATIENT, delivery: smsSent }),
		givenInCents: null
	},
	sending: {
		issued: sampleIssued({
			paidWith: webEcr,
			customerName: DONE_PATIENT,
			transmission: { state: 'transmitting', ...unsent },
			delivery: { ...smsSent, status: 'awaiting-transmission', doneAt: null },
			pollMs: 2_000
		}),
		givenInCents: null
	},
	deferred: {
		issued: sampleIssued({ transmission: { state: 'deferred', ...unsent }, pollMs: 30_000 }),
		givenInCents: null
	},
	claimed: {
		issued: sampleIssued({
			paidWith: webEcr,
			customerName: DONE_PATIENT,
			transmission: { state: 'awaiting-card', ...unsent },
			pollMs: 30_000
		}),
		givenInCents: null
	},
	rejected: {
		issued: sampleIssued({
			...invoice,
			transmission: { state: 'rejected', mark: null, qrUrl: null, rejection: 'invalid-data' }
		}),
		givenInCents: null
	},
	smsfail: {
		issued: sampleIssued({
			paidWith: webEcr,
			customerName: DONE_PATIENT,
			delivery: { ...smsSent, status: 'failed', doneAt: null, jobId: DONE_JOB }
		}),
		givenInCents: null
	},
	again: {
		issued: sampleIssued({ customerName: DONE_PATIENT, delivery: smsSent }),
		givenInCents: null
	},
	againnew: { issued: sampleIssued(), givenInCents: null },
	sunmi: {
		issued: sampleIssued({
			paidWith: {
				method: 'pos',
				place: { kind: 'target-device', name: DONE_SUNMI, provider: 'viva' }
			},
			delivery: {
				method: 'PRINT',
				status: 'done',
				doneAt: DONE_ISSUED_AT,
				recipientMasked: null,
				printerName: null,
				stationName: DONE_SUNMI,
				jobId: DONE_JOB
			}
		}),
		givenInCents: null
	},
	invoice: {
		issued: sampleIssued({
			...invoice,
			delivery: { ...smsSent, method: 'EMAIL', recipientMasked: DONE_EMAIL }
		}),
		givenInCents: null
	},
	irisr: {
		issued: sampleIssued({
			paidWith: { method: 'iris-remote', place: null },
			customerName: DONE_PATIENT,
			delivery: smsSent
		}),
		givenInCents: null
	}
} satisfies Record<string, { issued: TillSaleIssued; givenInCents: number | null }>;

export type DoneSample = keyof typeof DONE_SAMPLES;

/** What may be sent again: SMS and email allowed, the patient's mobile kept (masked) — change what a state needs. */
export function sampleFollowUp(change: Partial<TillSaleFollowUp> = {}): TillSaleFollowUp {
	return {
		sms: { allowed: true, refusal: null },
		email: { allowed: true, refusal: null },
		phoneMasked: DONE_MOBILE,
		emailMasked: null,
		...change
	};
}

/** 🔴 D-W62-EB (`q15=again|againnew`): «Στείλτε ξανά» open — SMS to the kept mobile; SMS to «6944» typed, tried. */
export const DONE_AGAIN_SAMPLES = {
	again: {
		followUp: sampleFollowUp(),
		draft: { ...TILL_SALE_DONE_AGAIN_EMPTY, way: 'SMS' } as TillSaleDoneAgainDraft
	},
	againnew: {
		followUp: sampleFollowUp({ phoneMasked: null }),
		draft: {
			...TILL_SALE_DONE_AGAIN_EMPTY,
			way: 'SMS',
			phone: '6944',
			tried: true
		} as TillSaleDoneAgainDraft
	}
};
