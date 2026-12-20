import { describe, expect, it } from 'vitest';
import { mapTillSaleIssued } from './map';
import { tillSaleIssuedPace } from './queries';

const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000dd';
const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
const QR = 'https://example.test/receipt/q1?SIG=3A18F6D4B2907E5C';
const MOBILE = '+30 69•• ••• 001';

/** An issued receipt as the server answers it (D-W62-E0 · EH, `w62-b14` §2) beside the old readers' fields — synthetic. */
function issuedView(change: Record<string, unknown> = {}) {
	return {
		id: DOCUMENT,
		officeId: OFFICE,
		amountInCents: 9000,
		series: { name: 'Απόδειξη παροχής υπηρεσιών', abbreviation: 'ΑΠΥ-Α', number: 129 },
		itemCount: 2,
		customerName: null,
		issuedAt: '2026-12-06T15:08:00.000+02:00',
		paidWith: { method: 'cash', place: null },
		transmission: {
			state: 'TRANSMITTED',
			mark: '400001924190841',
			qrUrl: QR,
			rejectionReason: null
		},
		delivery: {
			method: 'PRINT',
			status: 'DONE',
			doneAt: '2026-12-06T15:08:00.000+02:00',
			recipientMasked: null,
			printerName: null,
			stationName: null,
			jobId: null
		},
		smsUnits: 239,
		serverNow: '2026-12-06T15:10:00.000+02:00',
		pollIntervalMs: null,
		trader: null,
		// D-W62-EF · EK (`w62-b14b` / `w62-b14c`): none of these reaches a doctor any more — planted, never read.
		smsRecipient: '6971000001',
		email: 'eleni@example.test',
		lastTransmissionErrorMessage: 'Λόγια του παρόχου',
		signing: { qrUrlAADE: 'https://example.test/aade' },
		...change
	};
}

const cardSms = () =>
	issuedView({
		customerName: 'Σοφία Ρήγα',
		paidWith: {
			method: 'pos',
			place: { kind: 'WEBECR', name: 'Τερματικό ρεσεψιόν', provider: 'webecr' }
		},
		delivery: { method: 'SMS', status: 'DONE', doneAt: null, recipientMasked: MOBILE }
	});

const map = (change: Record<string, unknown> = {}) =>
	mapTillSaleIssued(issuedView(change) as never);
const transmitted = (qrUrl: unknown, mark: unknown = '400001924190841') => ({
	transmission: { state: 'TRANSMITTED', mark, qrUrl, rejectionReason: null }
});

describe('🔴 the issued receipt of screen 115 as FACTS (wave 6.2, card w62-w14; D-W62-E0 · EH, U-65.6, U-169)', () => {
	it('D-W62-E0: field by field from the page’s closed fields — and NOTHING of the old readers (whole phone, email, the provider’s words, the AADE’s link)', () => {
		const issued = map();
		expect(issued).toEqual({
			id: DOCUMENT,
			officeId: OFFICE,
			amountInCents: 9000,
			series: { name: 'Απόδειξη παροχής υπηρεσιών', code: 'ΑΠΥ-Α', number: 129 },
			itemCount: 2,
			customerName: null,
			business: false,
			issuedAt: Date.parse('2026-12-06T13:08:00.000Z'),
			paidWith: { method: 'cash', place: null },
			transmission: { state: 'transmitted', mark: '400001924190841', qrUrl: QR, rejection: null },
			delivery: {
				method: 'PRINT',
				status: 'done',
				doneAt: Date.parse('2026-12-06T13:08:00.000Z'),
				recipientMasked: null,
				printerName: null,
				stationName: null,
				jobId: null,
				// Widened by D-W63-65 (card w63-w6): a print's own facts — none for a print of before 6.3; rewritten by D-W63-6F
				// (card w63-w6b): the job's station and writing in place of its offer's end.
				failure: null,
				copy: false,
				takenAt: null,
				stationId: null,
				createdAt: null,
				// Widened by D-W63-6S (card w63-w6c): who prints it — none named for a print of before 6.3.
				printKind: null
			},
			smsUnits: 239,
			serverAt: Date.parse('2026-12-06T13:10:00.000Z'),
			pollMs: null,
			// Widened by D-W64-21 (card w64-w2, screen 131): what the page of any document adds — none of it in a view of
			// before 6.4 (a receipt, issued, of nobody, nothing offered, nothing sent).
			document: {
				kind: 'receipt',
				myDataType: null,
				stage: 'issued',
				cardState: null,
				canceledByYou: false,
				createdAt: null,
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
				// Rewritten by w64-w2b F4: the appointment with its time and service (was its id alone).
				appointment: null,
				trader: null,
				lines: [],
				totals: { netInCents: 0, vatInCents: 0, totalInCents: 0 },
				cashGivenInCents: null,
				refund: null,
				// Widened by D-W64-51 · D-W64-54 (card w64-w5, screen 134): a refusal's corrections and every correction —
				// none on a transmitted receipt.
				rejection: null,
				corrections: []
			}
		});
		const text = JSON.stringify(issued);
		for (const word of ['6971000001', 'eleni@example.test', 'Λόγια του παρόχου', 'aade']) {
			expect(text).not.toContain(word);
		}
	});

	it('D-W62-E0: the card at a WebECR terminal, its SMS masked; a business is one by its `trader` alone (none of its fields)', () => {
		expect(mapTillSaleIssued(cardSms() as never)).toMatchObject({
			customerName: 'Σοφία Ρήγα',
			paidWith: {
				method: 'pos',
				place: { kind: 'webecr', name: 'Τερματικό ρεσεψιόν', provider: 'webecr' }
			},
			delivery: { method: 'SMS', status: 'done', recipientMasked: MOBILE }
		});
		const business = map({
			customerName: 'Φαρμακευτική Αττικής Α.Ε.',
			trader: { taxNumber: '094014201', phoneNumber: '2100000000' }
		});
		expect(business?.business).toBe(true);
		expect(JSON.stringify(business)).not.toMatch(/094014201|2100000000/u);
	});

	it('🔴 D-W62-EH · U-65.6 (negative): the QR only `https:`, without credentials, 1 000 at most — and only once transmitted; the MARK too', () => {
		expect(map(transmitted(QR))?.transmission.qrUrl).toBe(QR);
		expect(map(transmitted(`  ${QR}  `))?.transmission.qrUrl).toBe(QR);
		for (const link of [
			'http://example.test/receipt',
			'javascript:alert(1)',
			'data:text/html,x',
			'https://seller:pass@example.test/r',
			'https://seller@example.test/r',
			'not a link',
			`https://example.test/${'q'.repeat(1000)}`,
			42,
			null
		]) {
			expect(map(transmitted(link))?.transmission.qrUrl, String(link)).toBeNull();
		}
		const deferred = map({
			transmission: { state: 'DEFERRED', mark: '400001', qrUrl: QR, rejectionReason: null }
		});
		expect(deferred?.transmission).toEqual({
			state: 'deferred',
			mark: null,
			qrUrl: null,
			rejection: null
		});
	});

	it('🔴 D-W62-E0 (negative): states, reasons, ways and statuses from their closed lists alone — a state off the list is no receipt of the page', () => {
		expect(
			map({ transmission: { state: 'REJECTED', rejectionReason: 'AADE_REFUSED' } })?.transmission
		).toEqual({ state: 'rejected', mark: null, qrUrl: null, rejection: 'aade-refused' });
		expect(
			map({ transmission: { state: 'REJECTED', rejectionReason: 'SEED_PROVIDER_REJECTED' } })
				?.transmission.rejection
		).toBeNull();
		for (const state of ['SENT', 'constructor', '__proto__', null]) {
			expect(map({ transmission: { state } }), String(state)).toBeNull();
		}
		expect(map({ delivery: { method: 'FAX', status: 'DONE' } })?.delivery).toBeNull();
		expect(map({ delivery: { method: 'SMS', status: 'SENT' } })?.delivery).toBeNull();
		expect(map({ paidWith: { method: 'bitcoin', place: null } })?.paidWith).toBeNull();
		expect(map({ id: 'x' })).toBeNull();
		expect(map({ officeId: null })).toBeNull();
		expect(mapTillSaleIssued(null)).toBeNull();
	});

	it('🔴 U-169 (negative): a recipient ONLY as the server masked it — a whole mobile or email is never kept', () => {
		const whole = map({
			delivery: {
				method: 'SMS',
				status: 'DONE',
				doneAt: null,
				recipientMasked: '6971000001',
				printerName: 'x',
				stationName: 'y',
				jobId: 'job'
			}
		});
		// Widened by D-W63-65 (card w63-w6): an SMS carries none of a print's own facts; D-W63-6S (card w63-w6c): who prints.
		expect(whole?.delivery).toEqual({
			method: 'SMS',
			status: 'done',
			doneAt: null,
			recipientMasked: null,
			printerName: null,
			stationName: null,
			jobId: null,
			failure: null,
			copy: false,
			takenAt: null,
			stationId: null,
			createdAt: null,
			printKind: null
		});
	});

	it('🔴 D-W62-E5: read again at the server’s pace while something moves (1″ … 60″, else 2″), never once settled, slower after a 429, never after a refusal that is an answer', async () => {
		const { ApiError } = await import('$shared/lib/http');
		const moving = map({ pollIntervalMs: 30_000 });
		expect(moving?.pollMs).toBe(30_000);
		expect(tillSaleIssuedPace(moving, null)).toBe(30_000);
		expect(map({ pollIntervalMs: 50 })?.pollMs).toBe(2_000);
		expect(tillSaleIssuedPace(map(), null)).toBe(false);
		expect(tillSaleIssuedPace(null, null)).toBe(false);
		expect(tillSaleIssuedPace(moving, new ApiError('x', 429, ''))).toBe(10_000);
		expect(tillSaleIssuedPace(moving, new ApiError('x', 404, ''))).toBe(false);
		expect(tillSaleIssuedPace(undefined, new ApiError('x', 500, ''))).toBe(false);
	});
});

describe('🔴 a print’s own facts on the web’s 115 (wave 6.3, card w63-w6, screen 129; D-W63-65 · D-W63-05, U-169)', () => {
	const JOB = '0199a0d0-0000-7000-8000-00000000000b';
	const STATION = '0199a0d0-0000-7000-8000-000000000051';
	const print = (change: Record<string, unknown>) =>
		map({
			delivery: {
				method: 'PRINT',
				status: 'FAILED',
				doneAt: null,
				recipientMasked: null,
				printerName: 'Ενσωματωμένος εκτυπωτής',
				stationName: 'Sunmi V3H ρεσεψιόν',
				jobId: JOB,
				failureReason: 'PAPER_OUT',
				isCopy: false,
				takenAt: '2026-12-06T15:09:02.000+02:00',
				offerExpiresAt: '2026-12-06T15:19:00.000+02:00',
				stationId: STATION,
				createdAt: '2026-12-06T15:09:00.000+02:00',
				...change
			}
		})?.delivery;

	// Rewritten by D-W63-6F (card w63-w6b): the job's station (a server id) and writing (ms) in place of the offer's end.
	it('D-W63-65: the reason of its closed list, «Αντίγραφο», its device’s first take and its offer’s end (ms of the server); the job’s printer and device', () => {
		expect(print({})).toEqual({
			method: 'PRINT',
			status: 'failed',
			doneAt: null,
			recipientMasked: null,
			printerName: 'Ενσωματωμένος εκτυπωτής',
			stationName: 'Sunmi V3H ρεσεψιόν',
			jobId: JOB,
			failure: 'paper-out',
			copy: false,
			takenAt: Date.parse('2026-12-06T13:09:02.000Z'),
			stationId: STATION,
			createdAt: Date.parse('2026-12-06T13:09:00.000Z'),
			// Widened by D-W63-6S (card w63-w6c): a print that names no kind (a server of before 6.3) is none.
			printKind: null
		});
		const reasons = ['NO_RESPONSE', 'PAPER_OUT', 'BLUETOOTH_OFF', 'NO_PERMISSION', 'EXPIRED'];
		expect(reasons.map((failureReason) => print({ failureReason })?.failure)).toEqual([
			'no-response',
			'paper-out',
			'bluetooth-off',
			'no-permission',
			'expired'
		]);
		expect(print({ status: 'DONE', isCopy: true })?.copy).toBe(true);
		expect(print({ status: 'PENDING', takenAt: null })).toMatchObject({
			status: 'pending',
			takenAt: null
		});
	});

	it('🔴 D-W63-05 · U-169 (negative): a reason off the list — the device’s own text, `COVER_OPEN`, `constructor` — is none; «Αντίγραφο» only for `true`; a time that is none is none', () => {
		for (const failureReason of [
			'Printer error: head overheated',
			'COVER_OPEN',
			'constructor',
			7
		]) {
			expect(print({ failureReason })?.failure).toBeNull();
		}
		expect(
			JSON.stringify(print({ failureReason: 'Printer error: head overheated' }))
		).not.toContain('overheated');
		for (const isCopy of ['true', 1, null]) expect(print({ isCopy })?.copy).toBe(false);
		expect(print({ takenAt: 'σήμερα', createdAt: 42, stationId: 'Sunmi V3H' })).toMatchObject({
			takenAt: null,
			stationId: null,
			createdAt: null
		});
	});

	it('🔴 D-W63-65 (negative): an SMS or an email carries none of a print’s facts, whatever the answer says', () => {
		expect(
			print({
				method: 'SMS',
				recipientMasked: '+30 69•• ••• 001',
				failureReason: 'NO_RESPONSE',
				isCopy: true
			})
		).toMatchObject({
			printerName: null,
			stationName: null,
			failure: null,
			copy: false,
			takenAt: null,
			stationId: null,
			createdAt: null
		});
	});
});

describe('🔴 who prints a print on the web’s 115 (wave 6.3, card w63-w6c, screen 129; D-W63-6S)', () => {
	const delivery = (change: Record<string, unknown>) =>
		map({
			delivery: {
				method: 'PRINT',
				status: 'PENDING',
				doneAt: null,
				recipientMasked: null,
				printerName: null,
				stationName: 'edoctor web',
				jobId: '0199a0d0-0000-7000-8000-00000000000b',
				failureReason: null,
				isCopy: false,
				takenAt: null,
				offerExpiresAt: null,
				stationId: '0199a0d0-0000-7000-8000-0000000000e9',
				createdAt: '2026-12-06T15:08:00.000+02:00',
				...change
			}
		})?.delivery;

	it('🔴 D-W63-6S (R3): `printKind` from its closed list — BROWSER the browser’s, DEVICE a device’s', () => {
		expect(delivery({ printKind: 'BROWSER' })?.printKind).toBe('browser');
		expect(delivery({ printKind: 'DEVICE' })?.printKind).toBe('device');
	});

	it('🔴 D-W63-6S · U-65.6 (negative): a kind off the list, none, or on an SMS / email is none', () => {
		for (const printKind of ['browser', 'PRINTER', 'constructor', 1, null, undefined]) {
			expect(delivery({ printKind })?.printKind).toBeNull();
		}
		expect(delivery({ method: 'SMS', printKind: 'BROWSER' })?.printKind).toBeNull();
		expect(delivery({ method: 'EMAIL', printKind: 'DEVICE' })?.printKind).toBeNull();
	});
});

/*
 * 🔴 Wave 6.4 · screen 131 «Το παραστατικό» (card w64-w2; D-W64-21 … 2C): what the same read adds for the page of any
 * document — `w64-b2` §6's answers, synthetic (made-up names, ids tied to nobody, a masked mobile).
 */
describe('🔴 the page of any document as FACTS (wave 6.4, card w64-w2, screen 131; D-W64-21 … 2C, U-169, U-65.6)', () => {
	const CREDIT = '0199a0d0-0000-7000-8000-0000000000c3';
	const ORIGINAL = '0199a0d0-0000-7000-8000-000000000119';
	const STATION = '0199a0d0-0000-7000-8000-0000000000e2';
	const PATIENT = '0199a0d0-0000-7000-8000-0000000000a1';
	const APPOINTMENT = '0199a0d0-0000-7000-8000-0000000000a2';
	const TRADER = '0199a0d0-0000-7000-8000-0000000000f1';
	const ATTEMPT = '0199a0d0-0000-7000-8000-0000000000a3';
	const CART = '0199a0d0-0000-7000-8000-0000000000a4';
	const page = (change: Record<string, unknown> = {}) => map(change)?.document;

	it('🔴 D-W64-21 … 27 · D-W64-2C: the kind by myDATA, the server’s actions in order, the sends, «Ιστορικό», the patient by its keys, the appointment, the lines and sums, «Δόθηκαν»', () => {
		const facts = page({
			status: 'COMPLETED',
			createdAt: '2026-12-06T15:07:30.000+02:00',
			documentSeries: { abbreviation: 'ΑΠΥ-Α', myDataType: '11.2' },
			pageActions: ['SEND_AGAIN', 'DOWNLOAD_PDF', 'ISSUE_CREDIT', 'CORRECT'],
			issuedFrom: { stationId: STATION, stationName: 'Sunmi V3H' },
			deliveries: [
				{
					method: 'SMS',
					status: 'DONE',
					at: '2026-12-06T15:09:00.000+02:00',
					recipientMasked: MOBILE,
					stationName: null,
					printerName: null,
					isCopy: false,
					failureReason: null
				},
				{
					method: 'PRINT',
					status: 'DONE',
					at: '2026-12-06T15:08:05.000+02:00',
					recipientMasked: null,
					stationName: 'Sunmi V3H',
					stationKind: 'DEVICE',
					printerName: 'Θερμικός',
					isCopy: true,
					failureReason: null
				}
			],
			history: [
				{ kind: 'PAID', at: '2026-12-06T15:08:00.000+02:00' },
				{ kind: 'ISSUED', at: '2026-12-06T15:08:00.000+02:00' },
				{ kind: 'SENT_BY_SMS', at: '2026-12-06T15:09:00.000+02:00' }
			],
			customer: {
				kind: 'PATIENT',
				name: 'Σοφία Ρήγα',
				patient: { patientId: PATIENT, patientKind: 'ACCOUNT', relativeId: null },
				traderId: null
			},
			appointment: {
				id: APPOINTMENT,
				startsAt: '2026-11-14T12:00:00.000+02:00',
				serviceName: 'Επίσκεψη'
			},
			items: [
				{
					description: 'Επίσκεψη',
					quantity: 1,
					selectedPriceInCents: 6000,
					vatRate: 0,
					vatExemption: 7,
					totalAmountInCents: 6000
				},
				{
					description: 'Υλικά',
					quantity: 1.5,
					selectedPriceInCents: 2000,
					vatRate: 24,
					vatExemption: null,
					totalAmountInCents: 3000
				}
			],
			netAmountInCents: 8419,
			vatAmountInCents: 581,
			totalAmountInCents: 9000,
			payments: [{ paymentMethod: 'cash', amountInCents: 9000, cashGivenInCents: 10_000 }]
		});
		expect(facts).toMatchObject({
			kind: 'receipt',
			myDataType: '11.2',
			stage: 'issued',
			createdAt: Date.parse('2026-12-06T13:07:30.000Z'),
			actions: ['send-again', 'download-pdf', 'issue-credit', 'correct'],
			issuedFrom: { stationName: 'Sunmi V3H' },
			customer: {
				kind: 'patient',
				name: 'Σοφία Ρήγα',
				patient: { patientId: PATIENT, kind: 'account', relativeId: null },
				traderId: null
			},
			// Rewritten by w64-w2b F4 (w64-b2d §13.2): the appointment's time and service with its id.
			appointment: {
				id: APPOINTMENT,
				startsAt: Date.parse('2026-11-14T10:00:00.000Z'),
				serviceName: 'Επίσκεψη'
			},
			totals: { netInCents: 8419, vatInCents: 581, totalInCents: 9000 },
			cashGivenInCents: 10_000,
			refund: { method: 'cash', amountInCents: 9000 }
		});
		expect(facts?.deliveries).toEqual([
			{
				method: 'SMS',
				status: 'done',
				at: Date.parse('2026-12-06T13:09:00.000Z'),
				recipientMasked: MOBILE,
				stationName: null,
				stationKind: null,
				printerName: null,
				copy: false,
				failure: null
			},
			{
				method: 'PRINT',
				status: 'done',
				at: Date.parse('2026-12-06T13:08:05.000Z'),
				recipientMasked: null,
				stationName: 'Sunmi V3H',
				stationKind: 'device',
				printerName: 'Θερμικός',
				copy: true,
				failure: null
			}
		]);
		expect(facts?.history.map((line) => line.kind)).toEqual(['paid', 'issued', 'sent-by-sms']);
		expect(facts?.lines).toEqual([
			{
				description: 'Επίσκεψη',
				quantity: 1,
				unitInCents: 6000,
				vatRate: 0,
				exemption: 7,
				totalInCents: 6000
			},
			{
				description: 'Υλικά',
				quantity: 1.5,
				unitInCents: 2000,
				vatRate: 24,
				exemption: null,
				totalInCents: 3000
			}
		]);
	});

	it('🔴 D-W64-23: a credit note and the receipt it cancelled, a card still running with its place, a cancellation by the doctor (D-W64-1E)', () => {
		expect(
			page({
				documentSeries: { myDataType: '11.4' },
				creditOf: { documentId: ORIGINAL, abbreviation: 'ΑΠΥ-Α', number: 119 },
				payments: [{ paymentMethod: 'cash', amountInCents: 6000, cashGivenInCents: null }]
			})
		).toMatchObject({
			kind: 'credit',
			creditOf: { documentId: ORIGINAL, code: 'ΑΠΥ-Α', number: 119 },
			cashGivenInCents: null,
			refund: { method: 'cash', amountInCents: 6000 }
		});
		expect(
			page({
				creditedBy: {
					documentId: CREDIT,
					abbreviation: 'ΠΣΛ-Α',
					number: 3,
					issuedAt: '2026-12-05T17:30:00.000+02:00',
					amountInCents: 6000,
					refundMethod: 'cash'
				}
			})?.creditedBy
		).toEqual({
			documentId: CREDIT,
			code: 'ΠΣΛ-Α',
			number: 3,
			issuedAt: Date.parse('2026-12-05T15:30:00.000Z'),
			amountInCents: 6000,
			refundMethod: 'cash'
		});
		expect(
			page({
				status: 'PAYMENT_PENDING',
				sourceCartId: CART,
				cardInProgress: {
					attemptId: ATTEMPT,
					startedAt: '2026-12-06T15:07:00.000+02:00',
					place: { kind: 'TARGET_DEVICE', id: STATION, name: 'iPhone 15', provider: 'viva' }
				}
			})
		).toMatchObject({
			stage: 'card',
			sourceCartId: CART,
			cardInProgress: {
				attemptId: ATTEMPT,
				startedAt: Date.parse('2026-12-06T13:07:00.000Z'),
				place: { kind: 'target-device', name: 'iPhone 15', provider: 'viva' }
			}
		});
		expect(page({ status: 'CANCELED', cancelReason: 'MANUAL' })).toMatchObject({
			stage: 'canceled',
			canceledByYou: true
		});
		expect(page({ status: 'CANCELED', cancelReason: 'PAYMENT_DECLINED' })?.canceledByYou).toBe(
			false
		);
		expect(page({ status: 'COMPLETED', cancelReason: 'MANUAL' })?.canceledByYou).toBe(false);
	});

	it('🔴 w64-w7d · D-W64-7D: where a card payment stands, by the document’s status — on the terminal, nobody knows, with support (`MANUAL_REVIEW`, never «uncertain»); none of an issued or cancelled one', () => {
		const state = (status: string) => page({ status })?.cardState;
		expect(state('PAYMENT_PENDING')).toBe('running');
		expect(state('PAYMENT_UNCERTAIN')).toBe('uncertain');
		expect(state('PAYMENT_MANUAL_REVIEW')).toBe('review');
		expect(page({ status: 'PAYMENT_MANUAL_REVIEW' })?.stage).toBe('card');
		expect(state('COMPLETED')).toBeNull();
		expect(state('CANCELED')).toBeNull();
		expect(state('toString')).toBeNull();
	});

	it('🔴 D-W64-27 · D-W62-40 · U-169: a business with its WHOLE tax number, tax office and address on this page alone — never its phone or email', () => {
		const facts = page({
			customer: {
				kind: 'TRADER',
				name: 'Φαρμακευτική Αττικής Α.Ε.',
				patient: null,
				traderId: TRADER
			},
			trader: {
				name: 'Φαρμακευτική Αττικής Α.Ε.',
				taxNumber: '094010152',
				taxOffice: 'ΦΑΕ Αθηνών',
				address: 'Λεωφ. Κηφισίας 12',
				postalCode: '115 26',
				city: 'Αθήνα',
				phoneNumber: '2100000000',
				email: 'grafeio@example.test'
			}
		});
		expect(facts?.customer).toEqual({
			kind: 'trader',
			name: 'Φαρμακευτική Αττικής Α.Ε.',
			patient: null,
			traderId: TRADER
		});
		expect(facts?.trader).toEqual({
			name: 'Φαρμακευτική Αττικής Α.Ε.',
			taxNumber: '094010152',
			taxOffice: 'ΦΑΕ Αθηνών',
			address: 'Λεωφ. Κηφισίας 12',
			postalCode: '115 26',
			city: 'Αθήνα'
		});
		expect(JSON.stringify(facts)).not.toMatch(/2100000000|grafeio/u);
	});

	it('🔴 w64-w2b F3 · F4 (w64-b2d §13.6, U-169): «Ιστορικό» keeps where a print came out and nothing of any other line; the appointment its start and service, none of them unknown', () => {
		const facts = page({
			history: [
				{ kind: 'ISSUED', at: '2026-12-06T15:08:00.000+02:00', stationName: 'Sunmi V3H' },
				{
					kind: 'PRINTED',
					at: '2026-12-06T15:08:00.000+02:00',
					stationName: 'Sunmi V3H',
					printerName: 'Θερμικός'
				},
				{ kind: 'PRINTED', at: '2026-12-06T15:09:00.000+02:00', stationName: null },
				{
					kind: 'SENT_BY_SMS',
					at: '2026-12-06T15:09:00.000+02:00',
					stationName: MOBILE,
					printerName: MOBILE
				},
				{ kind: 'PRINTED', at: '2026-12-06T15:10:00.000+02:00', printerName: 'x'.repeat(5000) }
			],
			appointment: { id: APPOINTMENT, startsAt: 'Saturday', serviceName: null }
		});
		const minute = (time: string) => Date.parse(`2026-12-06T${time}:00.000+02:00`);
		expect(facts?.history).toEqual([
			// Widened by D-W64-2S: each line also its station's kind (none told here).
			{
				kind: 'issued',
				at: minute('15:08'),
				stationName: null,
				stationKind: null,
				printerName: null
			},
			{
				kind: 'printed',
				at: minute('15:08'),
				stationName: 'Sunmi V3H',
				stationKind: null,
				printerName: 'Θερμικός'
			},
			{
				kind: 'printed',
				at: minute('15:09'),
				stationName: null,
				stationKind: null,
				printerName: null
			},
			{
				kind: 'sent-by-sms',
				at: minute('15:09'),
				stationName: null,
				stationKind: null,
				printerName: null
			},
			{
				kind: 'printed',
				at: minute('15:10'),
				stationName: null,
				stationKind: null,
				printerName: null
			}
		]);
		expect(facts?.appointment).toEqual({ id: APPOINTMENT, startsAt: null, serviceName: null });
		expect(
			page({ appointment: { startsAt: '2026-11-14T12:00:00.000+02:00' } })?.appointment
		).toBeNull();
	});

	it('🔴 w64-w2e D-W64-2S (w64-b2d §15): a print’s station kind — `DEVICE` a device, `BROWSER` a web station, any other word none; never on an SMS, an email or a line that is no print', () => {
		const at = '2026-12-06T15:08:00.000+02:00';
		const facts = page({
			deliveries: [
				{
					method: 'PRINT',
					status: 'DONE',
					at,
					stationName: 'Ταμείο ιατρείου',
					stationKind: 'DEVICE'
				},
				{ method: 'PRINT', status: 'DONE', at, stationName: 'edoctor web', stationKind: 'BROWSER' },
				{ method: 'PRINT', status: 'DONE', at, stationKind: 'KIOSK' },
				{ method: 'SMS', status: 'DONE', at, recipientMasked: MOBILE, stationKind: 'DEVICE' }
			],
			history: [
				{ kind: 'PRINTED', at, stationName: 'edoctor web', stationKind: 'BROWSER' },
				{ kind: 'SENT_BY_EMAIL', at, stationKind: 'DEVICE' }
			]
		});
		expect(facts?.deliveries.map((send) => send.stationKind)).toEqual([
			'device',
			'browser',
			null,
			null
		]);
		expect(facts?.history.map((line) => line.stationKind)).toEqual(['browser', null]);
	});

	it('🔴 D-W64-K1 · D-W64-2K (U-324): a doctor without the marketplace is told no patient and no appointment — nothing kept of them', () => {
		const facts = page({
			customerName: null,
			patientId: null,
			appointmentId: null,
			customer: { kind: 'PRIVATE', name: null, patient: null, traderId: null },
			appointment: null
		});
		expect(facts?.customer).toEqual({ kind: 'private', name: null, patient: null, traderId: null });
		expect(facts?.appointment).toBeNull();
		// A private customer never keeps a name or a patient, whatever else came.
		expect(
			page({
				customer: {
					kind: 'PRIVATE',
					name: 'Σοφία Ρήγα',
					patient: { patientId: PATIENT, patientKind: 'ACCOUNT', relativeId: null },
					traderId: TRADER
				}
			})?.customer
		).toEqual({ kind: 'private', name: null, patient: null, traderId: null });
	});

	it('🔴 D-W64-21 · U-65.6 · U-169 (negative): every field from its closed list or bound — an action, a kind, a status off the list, a broken id, a whole mobile, a line without its price are none', () => {
		const facts = page({
			pageActions: ['SEND_AGAIN', 'DELETE', 'constructor', 'SEND_AGAIN', 42],
			deliveries: [
				{ method: 'FAX', status: 'DONE', at: '2026-12-06T15:09:00.000+02:00' },
				{ method: 'SMS', status: 'SENT', at: '2026-12-06T15:09:00.000+02:00' },
				{ method: 'SMS', status: 'DONE', at: 'yesterday' },
				{
					method: 'SMS',
					status: 'DONE',
					at: '2026-12-06T15:09:00.000+02:00',
					recipientMasked: '6971000001'
				},
				{
					method: 'PRINT',
					status: 'FAILED',
					at: '2026-12-06T15:09:00.000+02:00',
					failureReason: 'COVER_OPEN'
				}
			],
			history: [
				{ kind: 'PRINTED_BY_HAND', at: '2026-12-06T15:09:00.000+02:00' },
				{ kind: 'ISSUED' }
			],
			customer: {
				kind: 'PATIENT',
				name: '<img src=x onerror=alert(1)>',
				patient: { patientId: 'x', patientKind: 'ACCOUNT', relativeId: null },
				traderId: null
			},
			appointment: { id: 'not-an-id' },
			creditOf: { documentId: 'x', abbreviation: 'ΑΠΥ-Α', number: 119 },
			cardInProgress: { attemptId: ATTEMPT, startedAt: null, place: null },
			items: [{ description: 'Επίσκεψη', quantity: 1, totalAmountInCents: 6000 }],
			payments: [{ paymentMethod: 'cash', amountInCents: 9000, cashGivenInCents: -1 }]
		});
		expect(facts?.actions).toEqual(['send-again']);
		expect(facts?.deliveries).toEqual([
			{
				method: 'SMS',
				status: 'done',
				at: Date.parse('2026-12-06T13:09:00.000Z'),
				recipientMasked: null,
				stationName: null,
				stationKind: null,
				printerName: null,
				copy: false,
				failure: null
			},
			{
				method: 'PRINT',
				status: 'failed',
				at: Date.parse('2026-12-06T13:09:00.000Z'),
				recipientMasked: null,
				stationName: null,
				stationKind: null,
				printerName: null,
				copy: false,
				failure: null
			}
		]);
		expect(facts?.history).toEqual([]);
		// The name stays words (the page writes it as a text node); a broken id is no patient.
		expect(facts?.customer).toEqual({
			kind: 'patient',
			name: '<img src=x onerror=alert(1)>',
			patient: null,
			traderId: null
		});
		expect(facts?.appointment).toBeNull();
		expect(facts?.creditOf).toBeNull();
		// A card under way only while the document says so.
		expect(facts?.cardInProgress).toBeNull();
		expect(facts?.lines).toEqual([]);
		expect(facts?.cashGivenInCents).toBeNull();
		expect(JSON.stringify(facts)).not.toContain('6971000001');
	});
});

describe('🔴 D-W64-51 · D-W64-54 · D-W64-55 · D-W64-56 (card w64-w5, screen 134): a refusal and the corrections, as FACTS', () => {
	const rejected = (rejection: unknown, change: Record<string, unknown> = {}) =>
		map({
			transmission: {
				state: 'REJECTED',
				mark: null,
				qrUrl: null,
				rejectionReason: 'CARD_PAYMENT_MISSING'
			},
			rejection,
			...change
		})?.document;

	it('D-W64-51: the category, the suggested correction among the server’s, the corrections in its order (each once, never the cancel), the card money of the cancel', () => {
		expect(
			rejected({
				reason: 'CARD_PAYMENT_NOT_FOUND',
				suggestedAction: 'RESTORE_TRANSMISSION',
				actions: ['RESTORE_TRANSMISSION', 'ISSUE_DATE', 'SERIES_NUMBER', 'ISSUE_DATE', 'CANCEL'],
				cancel: { cardPaidInCents: 4000 }
			})?.rejection
		).toEqual({
			reason: 'card-not-found',
			suggested: 'restore',
			corrections: ['restore', 'issue-date', 'series-number'],
			cancel: { cardPaidInCents: 4000 },
			// Widened by w64-w5c (D-W64-5D): no `signing`, no MARK on record.
			mark: null
		});
		for (const [reason, read] of [
			['NUMBER_TAKEN', 'number-taken'],
			['CUSTOMER_DETAILS', 'customer'],
			['ISSUE_DATE', 'issue-date'],
			['PROVIDER_MAY_HOLD', 'provider-may-hold']
		]) {
			expect(
				rejected({ reason, suggestedAction: null, actions: [], cancel: null })?.rejection?.reason
			).toBe(read);
		}
	});

	it('D-W64-56 · U-65.6 (negative): a MARK — nothing offered; a word off the lists, a suggestion the server does not take, a provider’s text — none; no rejection on a document that is not refused', () => {
		expect(
			rejected({
				reason: 'CARD_PAYMENT_NOT_FOUND',
				suggestedAction: null,
				actions: [],
				cancel: null
			})?.rejection
		).toEqual({
			reason: 'card-not-found',
			suggested: null,
			corrections: [],
			cancel: null,
			// Widened by w64-w5c (D-W64-5D): no `signing`, no MARK on record.
			mark: null
		});
		expect(
			rejected({
				reason: 'Λείπει ο Τ.Κ.',
				suggestedAction: 'COUNTERPART',
				actions: ['ISSUE_DATE', 'constructor', '<b>x</b>'],
				cancel: { cardPaidInCents: -5 }
			})?.rejection
		).toEqual({
			reason: null,
			suggested: null,
			corrections: ['issue-date'],
			cancel: { cardPaidInCents: null },
			// Widened by w64-w5c (D-W64-5D): no `signing`, no MARK on record.
			mark: null
		});
		expect(rejected('ΑΑΔΕ: λάθος')?.rejection).toBeNull();
		expect(
			map({ rejection: { reason: 'ISSUE_DATE', actions: ['ISSUE_DATE'], cancel: null } })?.document
				.rejection
		).toBeNull();
	});

	it('🔴 w64-w5c · D-W64-5D: a refusal with a MARK on record carries it (`signing.mark`, trimmed); none without one, a blank or an overlong one is none; never on a document that is not refused', () => {
		const marked = {
			reason: 'CARD_PAYMENT_NOT_FOUND',
			suggestedAction: null,
			actions: [],
			cancel: null
		};
		expect(
			rejected(marked, { signing: { uid: 'u', mark: ' 400000000134505 ' } })?.rejection?.mark
		).toBe('400000000134505');
		expect(rejected(marked, { signing: null })?.rejection?.mark).toBeNull();
		expect(rejected(marked, { signing: { mark: '   ' } })?.rejection?.mark).toBeNull();
		expect(rejected(marked, { signing: { mark: '9'.repeat(65) } })?.rejection?.mark).toBeNull();
		expect(rejected(marked, { signing: { mark: 400000000134505 } })?.rejection?.mark).toBeNull();
		expect(
			map({ rejection: marked, signing: { mark: '400000000134505' } })?.document.rejection
		).toBeNull();
	});

	it('D-W64-54: every correction with its time, in the server’s order; one off the list or without a time is none', () => {
		expect(
			map({
				corrections: [
					{ action: 'ISSUE_DATE', at: '2026-12-06T13:09:00.000Z' },
					{ action: 'CANCEL', at: '2026-12-06T13:10:00.000Z' },
					{ action: 'SERIES_NUMBER', at: 'later' },
					{ action: 'RESTORE_TRANSMISSION', at: '2026-12-06T13:11:00.000Z', reason: 'Ξανά' }
				]
			})?.document.corrections
		).toEqual([
			{ correction: 'issue-date', at: Date.parse('2026-12-06T13:09:00.000Z') },
			{ correction: 'restore', at: Date.parse('2026-12-06T13:11:00.000Z') }
		]);
	});
});
