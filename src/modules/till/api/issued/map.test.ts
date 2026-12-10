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
				jobId: null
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
		expect(whole?.delivery).toEqual({
			method: 'SMS',
			status: 'done',
			doneAt: null,
			recipientMasked: null,
			printerName: null,
			stationName: null,
			jobId: null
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
