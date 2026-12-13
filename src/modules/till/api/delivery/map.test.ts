import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	createTillSaleBrowserPrint,
	recordTillSaleBrowserPrint,
	retryTillSaleDelivery,
	sendTillSaleAgain
} from './endpoints';
import {
	mapTillSaleBrowserPrint,
	mapTillSaleFollowUp,
	toTillSaleAckBody,
	toTillSaleReprintBody,
	toTillSaleSendBody
} from './map';

const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000dd';
const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
const STATION = '0199a0d0-0000-7000-8000-0000000000e9';
const JOB = '0199a0d0-0000-7000-8000-00000000000b';
const KEY = `till-sale-again:${DOCUMENT}:c1d2e3f4-0000-4000-8000-000000000001`;

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 «Στείλτε ξανά» of screen 115 against the contract (wave 6.2, card w62-w14; D-W62-E1 · E8, U-169)', () => {
	it('🔴 U-169: what may be sent again — each way as the server allows it, the kept recipient ONLY masked (the whole ones of the old till are never read)', () => {
		const followUp = mapTillSaleFollowUp({
			documentId: DOCUMENT,
			actions: [
				{ method: 'SMS', allowed: false, reason: 'NO_SMS_UNITS' },
				{ method: 'EMAIL', allowed: true, reason: null }
			],
			recipient: {
				phone: '6971000001',
				email: 'eleni@example.test',
				phoneMasked: '+30 69•• ••• 001',
				emailMasked: 'e•••@example•••.test'
			}
		} as never);
		expect(followUp).toEqual({
			sms: { allowed: false, refusal: 'NO_SMS_UNITS' },
			email: { allowed: true, refusal: null },
			phoneMasked: '+30 69•• ••• 001',
			emailMasked: 'e•••@example•••.test'
		});
		expect(JSON.stringify(followUp)).not.toMatch(/6971000001|eleni@example\.test/u);
	});

	it('🔴 U-169 · U-65.6 (negative): a «masked» recipient without a mask, a reason off the list, a way the server did not answer for — none, closed', () => {
		expect(
			mapTillSaleFollowUp({
				documentId: DOCUMENT,
				actions: [{ method: 'SMS', allowed: true, reason: 'SOMETHING_ELSE' }],
				recipient: { phone: null, email: null, phoneMasked: '6971000001', emailMasked: 'a@b.gr' }
			} as never)
		).toEqual({
			sms: { allowed: true, refusal: null },
			email: { allowed: false, refusal: null },
			phoneMasked: null,
			emailMasked: null
		});
		expect(mapTillSaleFollowUp(null)).toBeNull();
	});

	it('🔴 D-W62-E1 · E8: ONE send names the document, its office, this browser’s station and the way — a recipient only when one was typed — with its key in the header alone', async () => {
		expect(toTillSaleSendBody(DOCUMENT, OFFICE, STATION, { method: 'SMS' })).toEqual({
			officeId: OFFICE,
			stationId: STATION,
			documentId: DOCUMENT,
			method: 'SMS'
		});
		const fetch = vi.fn(
			async () =>
				new Response(JSON.stringify({ status: 'success', message: '', data: {} }), {
					status: 201
				})
		);
		vi.stubGlobal('fetch', fetch);
		await sendTillSaleAgain(
			DOCUMENT,
			OFFICE,
			STATION,
			{ method: 'EMAIL', email: 'a@example.test' },
			KEY
		);
		const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
		expect(new URL(url).pathname).toBe('/api/v1/erp-print-station/delivery/jobs');
		expect(init.method).toBe('POST');
		expect(new Headers(init.headers).get('Idempotency-Key')).toBe(KEY);
		expect(JSON.parse(String(init.body))).toEqual({
			officeId: OFFICE,
			stationId: STATION,
			documentId: DOCUMENT,
			method: 'EMAIL',
			email: 'a@example.test'
		});
	});

	it('🔴 D-W62-E7: «Ξανά» is ONE action on the failed send’s job — its office and the same way, with its key', async () => {
		const fetch = vi.fn(
			async () =>
				new Response(JSON.stringify({ status: 'success', message: '', data: {} }), {
					status: 200
				})
		);
		vi.stubGlobal('fetch', fetch);
		await retryTillSaleDelivery(JOB, OFFICE, 'SMS', KEY);
		const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
		expect(new URL(url).pathname).toBe(`/api/v1/erp-print-station/delivery/jobs/${JOB}/actions`);
		expect(new Headers(init.headers).get('Idempotency-Key')).toBe(KEY);
		expect(JSON.parse(String(init.body))).toEqual({ officeId: OFFICE, action: 'SMS' });
	});
});

// D-W63-6F (card w63-w6b): the job's station comes with the receipt's read (`delivery.stationId`) — no read of the job.
describe('🔴 «Ξανά στη {συσκευή}» of the web’s 115 (wave 6.3, card w63-w6, screen 129; D-W63-65, U-65.6)', () => {
	it('D-W63-65: the body of ONE new print there — the document, its office, the station and PRINT, nothing else', () => {
		expect(toTillSaleReprintBody(DOCUMENT, OFFICE, STATION)).toEqual({
			officeId: OFFICE,
			stationId: STATION,
			documentId: DOCUMENT,
			method: 'PRINT'
		});
	});
});

describe('🔴 the browser’s print recorded once (wave 6.3, card w63-w6c, screen 129; D-W63-6S · D-W63-64, U-65.6)', () => {
	const answer = (data: unknown, status = 201) =>
		vi.fn(
			async () => new Response(JSON.stringify({ status: 'success', message: '', data }), { status })
		);

	it('🔴 D-W63-6S (R4): ONE new print of this browser — a PRINT on its station with the press’s key; its job and, only for `isCopy` `true`, its time', async () => {
		const fetch = answer({
			job: { id: JOB, isCopy: true, createdAt: '2026-12-06T15:12:00.000+02:00' },
			primaryInstruction: { type: 'COLOR_BROWSER_PRINT' }
		});
		vi.stubGlobal('fetch', fetch);
		const printKey = `till-sale-print:${DOCUMENT}:c1d2e3f4-0000-4000-8000-000000000002`;
		expect(await createTillSaleBrowserPrint(DOCUMENT, OFFICE, STATION, printKey)).toEqual({
			jobId: JOB,
			copyAt: Date.parse('2026-12-06T13:12:00.000Z')
		});
		const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
		expect(new URL(url).pathname).toBe('/api/v1/erp-print-station/delivery/jobs');
		expect(init.method).toBe('POST');
		expect(new Headers(init.headers).get('Idempotency-Key')).toBe(printKey);
		expect(JSON.parse(String(init.body))).toEqual({
			officeId: OFFICE,
			stationId: STATION,
			documentId: DOCUMENT,
			method: 'PRINT'
		});
	});

	it('🔴 D-W63-6S (R1): the record — the job’s `…/actions/ack` with its office and «printed» alone (no printer, no reason)', async () => {
		const fetch = answer({ job: { id: JOB } }, 200);
		vi.stubGlobal('fetch', fetch);
		await recordTillSaleBrowserPrint(JOB, OFFICE);
		const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
		expect(new URL(url).pathname).toBe(
			`/api/v1/erp-print-station/delivery/jobs/${JOB}/actions/ack`
		);
		expect(init.method).toBe('POST');
		expect(JSON.parse(String(init.body))).toEqual({ officeId: OFFICE, outcome: 'PRINTED' });
		expect(toTillSaleAckBody(OFFICE)).toEqual({ officeId: OFFICE, outcome: 'PRINTED' });
	});

	it('🔴 D-W63-64 · U-65.6 (negative): a first print has no «Αντίγραφο»; «Αντίγραφο» only for `true`; no job, an id that is no server id, a time that is none ⇒ no answer', () => {
		const createdAt = '2026-12-06T15:12:00.000+02:00';
		expect(
			mapTillSaleBrowserPrint({ job: { id: JOB, isCopy: false, createdAt } } as never)
		).toEqual({ jobId: JOB, copyAt: null });
		for (const isCopy of ['true', 1, null]) {
			expect(
				mapTillSaleBrowserPrint({ job: { id: JOB, isCopy, createdAt } } as never)?.copyAt
			).toBeNull();
		}
		for (const view of [
			null,
			{},
			{ job: null },
			{ job: { id: 'job', isCopy: false, createdAt } },
			{ job: { id: `${JOB}/../x`, createdAt } },
			{ job: { id: JOB, isCopy: true, createdAt: 'σήμερα' } },
			{ job: { id: JOB, isCopy: true } }
		]) {
			expect(mapTillSaleBrowserPrint(view as never)).toBeNull();
		}
	});
});
