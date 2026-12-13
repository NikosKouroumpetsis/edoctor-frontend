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
			pollMs: null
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
