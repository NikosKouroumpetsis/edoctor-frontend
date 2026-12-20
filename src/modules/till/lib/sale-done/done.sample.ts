import type { TillSaleFollowUp } from '$modules/till/api/delivery';
import type { TillDocumentFacts, TillSaleIssued } from '$modules/till/api/issued';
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
export const DONE_PRINTER = 'Ενσωματωμένος εκτυπωτής';
// 🔴 D-W63-6F: the Sunmi's station and this browser's own, by their server ids.
export const DONE_SUNMI_STATION = doneId(0x51);
export const DONE_BROWSER_STATION = doneId(0xe9);
export const DONE_MOBILE = '+30 69•• ••• 001';
export const DONE_EMAIL = 'f•••@pharm•••.gr';
export const DONE_MARK = '400001924190841';
export const DONE_QR = 'https://example.test/receipt/q1?SIG=3A18F6D4B2907E5C';
// 15:08 and 15:10 in Athens (EET, +2) — the issue and the server's now, the same every time.
export const DONE_ISSUED_AT = Date.parse('2026-12-06T13:08:00.000Z');
export const DONE_SERVER_AT = Date.parse('2026-12-06T13:10:00.000Z');
/** 🔴 D-W63-65: none of a print's own facts (a send that is no print, or a print of before 6.3). */
export const DONE_NO_PRINT = {
	failure: null,
	copy: false,
	takenAt: null,
	stationId: null,
	createdAt: null,
	printKind: null
} as const;
// 🔴 D-W63-6S: another computer's browser of the office, by its server id.
export const DONE_OTHER_BROWSER_STATION = doneId(0xea);

/**
 * 🔴 D-W64-21 (screen 131): what the page of any document adds — an issued receipt in cash of one line, «Ιδιώτης», nothing
 * sent, nothing offered; change what a state needs.
 */
export function sampleDocument(change: Partial<TillDocumentFacts> = {}): TillDocumentFacts {
	return {
		kind: 'receipt',
		myDataType: '11.2',
		stage: 'issued',
		cardState: null,
		canceledByYou: false,
		createdAt: DONE_ISSUED_AT,
		canceledAt: null,
		actions: [],
		creditedBy: null,
		creditOf: null,
		cardInProgress: null,
		sourceCartId: null,
		issuedFrom: null,
		deliveries: [],
		history: [],
		customer: { kind: 'private', name: null, patient: null, traderId: null },
		appointment: null,
		trader: null,
		lines: [
			{
				description: 'Επίσκεψη',
				quantity: 1,
				unitInCents: 9000,
				vatRate: 0,
				exemption: 7,
				totalInCents: 9000
			}
		],
		totals: { netInCents: 9000, vatInCents: 0, totalInCents: 9000 },
		cashGivenInCents: null,
		refund: { method: 'cash', amountInCents: 9000 },
		// 🔴 D-W64-51 · D-W64-54 (card w64-w5): no refusal, no correction.
		rejection: null,
		corrections: [],
		...change
	};
}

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
			jobId: null,
			...DONE_NO_PRINT
		},
		smsUnits: 239,
		serverAt: DONE_SERVER_AT,
		pollMs: null,
		document: sampleDocument(),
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
	jobId: null,
	...DONE_NO_PRINT
} as const;
const sunmiCard = {
	method: 'pos',
	place: { kind: 'target-device', name: DONE_SUNMI, provider: 'viva' }
} as const;

/**
 * 🔴 D-W63-65 (screen 129, `sale.js:502-516` `wwait` / `wfail` / `woff`): the Sunmi's print of a card it took, on its built-in
 * printer — its job written `ago` ms before the server's now (D-W63-6F `createdAt`), on the Sunmi's station, the rest as a
 * state needs.
 */
export function sampleDevicePrint(
	ago: number,
	change: Partial<NonNullable<TillSaleIssued['delivery']>> = {}
): TillSaleIssued {
	const written = DONE_SERVER_AT - ago;
	return sampleIssued({
		paidWith: sunmiCard,
		delivery: {
			method: 'PRINT',
			status: 'pending',
			doneAt: null,
			recipientMasked: null,
			printerName: DONE_PRINTER,
			stationName: DONE_SUNMI,
			jobId: DONE_JOB,
			failure: null,
			copy: false,
			takenAt: null,
			stationId: DONE_SUNMI_STATION,
			createdAt: written,
			printKind: 'device',
			...change
		},
		pollMs: change.status && change.status !== 'pending' ? null : 2_000
	});
}

/**
 * 🔴 D-W63-6S (`w63-b6d` R1 · R3): a browser's print as the server answers it — the issuance's colour print on THIS
 * browser's station («edoctor web», no printer, never on offer), written `ago` ms before the server's now, waiting until
 * «Εκτύπωση» is pressed; the rest as a state needs (another computer's station, done, a reprint).
 */
export function sampleBrowserPrint(
	ago: number,
	change: Partial<NonNullable<TillSaleIssued['delivery']>> = {}
): TillSaleIssued {
	const print = sampleDevicePrint(ago, {
		printerName: null,
		stationName: 'edoctor web',
		stationId: DONE_BROWSER_STATION,
		printKind: 'browser',
		...change
	});
	return { ...print, paidWith: { method: 'cash', place: null } };
}
const invoice = {
	series: { name: 'Τιμολόγιο παροχής υπηρεσιών', code: 'ΤΠΥ-Α', number: 15 },
	customerName: DONE_BUSINESS,
	business: true
};
const unsent = { mark: null, qrUrl: null, rejection: null };

/** 🔴 D-W62-EB: every state of `q15` as the prototype draws it on the web, with «Δόθηκαν» where the payment has one. */
export const DONE_SAMPLES = {
	cash: { issued: sampleIssued() },
	// Rewritten by D-W64-2J (U-318): «Δόθηκαν» is the payment's own (the server's), no longer 112's memory.
	cashgiven: { issued: sampleIssued({ document: sampleDocument({ cashGivenInCents: 10_000 }) }) },
	card: {
		issued: sampleIssued({ paidWith: webEcr, customerName: DONE_PATIENT, delivery: smsSent })
	},
	sending: {
		issued: sampleIssued({
			paidWith: webEcr,
			customerName: DONE_PATIENT,
			transmission: { state: 'transmitting', ...unsent },
			delivery: { ...smsSent, status: 'awaiting-transmission', doneAt: null },
			pollMs: 2_000
		})
	},
	deferred: {
		issued: sampleIssued({ transmission: { state: 'deferred', ...unsent }, pollMs: 30_000 })
	},
	claimed: {
		issued: sampleIssued({
			paidWith: webEcr,
			customerName: DONE_PATIENT,
			transmission: { state: 'awaiting-card', ...unsent },
			pollMs: 30_000
		})
	},
	rejected: {
		issued: sampleIssued({
			...invoice,
			transmission: { state: 'rejected', mark: null, qrUrl: null, rejection: 'invalid-data' }
		})
	},
	smsfail: {
		issued: sampleIssued({
			paidWith: webEcr,
			customerName: DONE_PATIENT,
			delivery: { ...smsSent, status: 'failed', doneAt: null, jobId: DONE_JOB }
		})
	},
	again: {
		issued: sampleIssued({ customerName: DONE_PATIENT, delivery: smsSent })
	},
	againnew: { issued: sampleIssued() },
	sunmi: {
		issued: sampleIssued({
			paidWith: sunmiCard,
			delivery: {
				method: 'PRINT',
				status: 'done',
				doneAt: DONE_ISSUED_AT,
				recipientMasked: null,
				printerName: null,
				stationName: DONE_SUNMI,
				jobId: DONE_JOB,
				...DONE_NO_PRINT
			}
		})
	},
	// 🔴 D-W63-6A (card w63-w6, screen 129): the web's device states — printing there (5″, untaken), not answering (60″
	// untaken), failed (its printer did not answer), its ten minutes out, printed.
	wwait: { issued: sampleDevicePrint(5_000) },
	woff: { issued: sampleDevicePrint(60_000) },
	wfail: {
		issued: sampleDevicePrint(60_000, {
			status: 'failed',
			failure: 'no-response',
			takenAt: DONE_SERVER_AT - 58_000
		})
	},
	wexpired: {
		issued: sampleDevicePrint(660_000, { status: 'failed', failure: 'expired' })
	},
	wdone: {
		issued: sampleDevicePrint(60_000, {
			status: 'done',
			doneAt: DONE_SERVER_AT - 55_000,
			takenAt: DONE_SERVER_AT - 58_000
		})
	},
	// 🔴 D-W63-6S (card w63-w6c): a browser's print — this browser's own waiting and printed (the page knows its station:
	// `DONE_BROWSER_STATION`), another computer's of the office waiting.
	bown: { issued: sampleBrowserPrint(60_000) },
	bprinted: {
		issued: sampleBrowserPrint(60_000, { status: 'done', doneAt: DONE_SERVER_AT - 30_000 })
	},
	belse: {
		issued: sampleBrowserPrint(60_000, {
			stationId: DONE_OTHER_BROWSER_STATION,
			stationName: 'edoctor web (2)'
		})
	},
	invoice: {
		issued: sampleIssued({
			...invoice,
			delivery: { ...smsSent, method: 'EMAIL', recipientMasked: DONE_EMAIL }
		})
	},
	irisr: {
		issued: sampleIssued({
			paidWith: { method: 'iris-remote', place: null },
			customerName: DONE_PATIENT,
			delivery: smsSent
		})
	}
} satisfies Record<string, { issued: TillSaleIssued }>;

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
