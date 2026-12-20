import { afterEach, describe, expect, it, vi } from 'vitest';
import { personalQueryMeta } from '$shared/query';
import {
	getTillAttention,
	getTillDayTakings,
	getTillDocuments,
	getTillPersonDocuments,
	getTillReceipts,
	getTillUnbilled,
	transmitTillDocument
} from './endpoints';
import {
	mapTillAttention,
	mapTillDayTakings,
	mapTillDocumentsPage,
	mapTillReceipts,
	mapTillUnbilledAppointments
} from './map';
import {
	tillAttentionQuery,
	tillDayTakingsQuery,
	tillDocumentsCountQuery,
	tillDocumentsKey,
	tillDocumentsQuery,
	tillPersonDocumentsPagesQuery,
	tillPersonDocumentsQuery,
	tillReceiptsQuery,
	tillUnbilledQuery
} from './queries';

/*
 * 🔴 Wave 6.1 · screen 96 «Ταμείο» (card w61-w11; D-W61-B1, D-W61-B2, D-W61-B6, `w61-b11` §4): the day's reads of the
 * till's home — made-up rows of the contract's shapes, names of nobody, ids tied to no doctor, the tax numbers synthetic.
 */

const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
const DAY = '2026-11-14';
const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const series = (abbreviation: string, number: number) => ({
	sourceErpDocumentSeriesId: id(900),
	abbreviation,
	series: abbreviation,
	number,
	myDataType: '11.2'
});
const document = (n: number, extra: Record<string, unknown> = {}) => ({
	id: id(n),
	officeId: OFFICE,
	issueDate: '2026-11-14T10:20:00.000Z',
	status: 'COMPLETED',
	transmissionStatus: 'CONFIRMED',
	transmissionStep: 'NONE',
	needsAttention: false,
	needsAttentionReason: null,
	netAmountInCents: 6000,
	vatAmountInCents: 0,
	totalAmountInCents: 6000,
	delayedProcessCode: null,
	createdAt: '2026-11-14T10:19:00.000Z',
	documentSeries: series('ΑΠΥ-Α', n),
	counterpart: null,
	mark: null,
	paymentMethod: 'cash',
	appointmentId: null,
	...extra
});
const appointment = (n: number, extra: Record<string, unknown> = {}) => ({
	id: id(n),
	status: 'completed',
	startTime: '2026-11-14T07:00:00.000Z',
	officeTimeZone: 'Europe/Athens',
	bookedForType: 'SELF',
	finalTotalAmount: 60,
	patientSnapshot: {
		firstName: 'Σοφία',
		lastName: 'Ρήγα',
		email: 'patient@seed.edoctor.test',
		phoneE164: '+306900000000',
		amka: '01019000001',
		afm: '800000014'
	},
	relativeSnapshot: null,
	serviceLines: [{ serviceTitleSnapshot: 'Επίσκεψη', isActive: true }],
	...extra
});

const ok = (data: unknown) => ({ status: 'success', message: '', data });
type Sent = { path: string; search: Record<string, string>; method: string };

/** The server of the reads: each answer by its path; every call kept for the spec to read. */
function serve(answers: Partial<Record<string, (search: URLSearchParams) => unknown>>) {
	const calls: Sent[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			calls.push({
				path,
				search: Object.fromEntries(url.searchParams),
				method: init?.method ?? 'GET'
			});
			const reply = answers[path];
			return new Response(JSON.stringify(reply ? ok(reply(url.searchParams)) : {}), {
				status: reply ? 200 : 404
			});
		})
	);
	return calls;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 D-W61-B6 · D-W61-B2 · «Εισπράξεις σήμερα» (wave 6.1, screen 96)', () => {
	it('🔴 D-W61-B6 · U-183.1: the sales block of the daily report — its total, its receipts, each way once (rows summed), the largest first; credit notes never subtracted', () => {
		expect(
			mapTillDayTakings({
				from: '2026-11-13T22:00:00.000Z',
				to: '2026-11-14T21:59:59.999Z',
				sales: {
					rows: [
						{ day: DAY, paymentMethod: 'cash', documents: 2, totalAmountInCents: 8000 },
						{ day: DAY, paymentMethod: 'iris', documents: 1, totalAmountInCents: 3000 },
						{ day: DAY, paymentMethod: 'pos', documents: 1, totalAmountInCents: 6000 }
					],
					documents: 4,
					totals: { totalAmountInCents: 17000 }
				},
				credits: { rows: [], documents: 1, totals: { totalAmountInCents: 5000 } }
			} as never)
		).toEqual({
			totalInCents: 17000,
			receipts: 4,
			ways: [
				{ method: 'cash', receipts: 2, totalInCents: 8000 },
				{ method: 'pos', receipts: 1, totalInCents: 6000 },
				{ method: 'iris', receipts: 1, totalInCents: 3000 }
			]
		});
	});

	it('U-65.6 (negative): an unknown way, a fraction, a negative, markup as a way — dropped; a broken answer is a day of nothing', () => {
		expect(
			mapTillDayTakings({
				sales: {
					rows: [
						{ paymentMethod: 'bitcoin', documents: 1, totalAmountInCents: 100 },
						{
							paymentMethod: '<img src=x onerror=alert(1)>',
							documents: 1,
							totalAmountInCents: 100
						},
						{ paymentMethod: 'cash', documents: 1.5, totalAmountInCents: 100 },
						{ paymentMethod: 'pos', documents: 1, totalAmountInCents: -100 },
						{ paymentMethod: 'cash', documents: 1, totalAmountInCents: 4000 },
						{ paymentMethod: 'cash', documents: 1, totalAmountInCents: 1000 }
					],
					documents: 'two',
					totals: { totalAmountInCents: 5000.5 }
				}
			} as never)
		).toEqual({
			totalInCents: 0,
			receipts: 0,
			ways: [{ method: 'cash', receipts: 2, totalInCents: 5000 }]
		});
		for (const broken of [null, undefined, {}, { sales: [] }, 'x']) {
			expect(mapTillDayTakings(broken as never)).toEqual({
				totalInCents: 0,
				receipts: 0,
				ways: []
			});
		}
	});

	it('the day of one office of the session’s own doctor, the issuer’s calendar day as both ends — nothing in the request names a doctor', async () => {
		const calls = serve({
			'/erp-financial-document/reports/daily-payments': () => ({
				sales: { rows: [], documents: 0, totals: { totalAmountInCents: 0 } },
				credits: { rows: [], documents: 0, totals: { totalAmountInCents: 0 } }
			})
		});
		expect(await getTillDayTakings(OFFICE, DAY)).toEqual({
			totalInCents: 0,
			receipts: 0,
			ways: []
		});
		expect(calls).toEqual([
			{
				path: '/erp-financial-document/reports/daily-payments',
				search: { officeId: OFFICE, from: DAY, to: DAY },
				method: 'GET'
			}
		]);
	});
});

describe('🔴 D-W61-B6 · «Θέλουν προσοχή» and «Τελευταίες αποδείξεις» (wave 6.1, screen 96)', () => {
	// Rewritten by w64-w6 (D-W64-61 · D-W64-62 · D-W64-64, screen 135 — 96 shows 135's first two cards of every office): every
	// category of the contract once, in the server's order (before: the rejected and the card payments alone, reordered),
	// with the server's customer NAME (before: none); the tax number, the last error and the provider's words still never.
	it('🔴 D-W61-B6 · U-169 · D-W64-61: every category once in the server’s order — a number, a total, a time, the customer’s NAME the server gives; no tax number, no words of the provider', () => {
		const { rows, total, provider } = mapTillAttention({
			counters: {},
			items: [
				{
					...document(1),
					category: 'awaitingDevice',
					nextAction: 'WAIT',
					lastError: null,
					issueDate: null,
					createdAt: '2026-11-14T10:31:00.000Z',
					totalAmountInCents: 4000
				},
				{
					...document(2),
					category: 'rejected',
					nextAction: 'CORRECT',
					lastError: { code: 'X', message: 'λείπει ο Τ.Κ. <b>του πελάτη</b>', at: null },
					counterpart: { name: 'Μάρκος Ηλιόπουλος', taxNumberMasked: '•••••0014' },
					documentSeries: series('ΑΠΥ-Α', 125)
				},
				{ ...document(3), category: 'deferred', nextAction: 'RETRY', lastError: null },
				{ ...document(4), category: 'uncertain', nextAction: 'REVIEW', lastError: null },
				{ ...document(5), category: 'manualReview', nextAction: 'REVIEW', lastError: null },
				{ ...document(6), category: 'canceledWithNumber', nextAction: 'REVIEW', lastError: null }
			]
		} as never);
		// Rewritten by w64-w7d (D-W64-7D): where a card payment stands (before: `unknown` true for «uncertain» and support alike).
		expect(rows.map((item) => [item.kind, item.number, item.cardState])).toEqual([
			['card', 'ΑΠΥ-Α 1', 'running'],
			['rejected', 'ΑΠΥ-Α 125', null],
			['deferred', 'ΑΠΥ-Α 3', null],
			['card', 'ΑΠΥ-Α 4', 'uncertain'],
			['card', 'ΑΠΥ-Α 5', 'review'],
			['info', 'ΑΠΥ-Α 6', null]
		]);
		expect(rows[0]).toEqual({
			id: id(1),
			kind: 'card',
			cardState: 'running',
			payment: false,
			number: 'ΑΠΥ-Α 1',
			totalInCents: 4000,
			at: '2026-11-14T10:31:00.000Z',
			// Widened by w64-w5b (D-W64-5A): a card payment is never the doctor's to correct.
			correct: false,
			retry: false,
			officeId: OFFICE,
			office: null,
			customer: null,
			rejection: null,
			attempt: null,
			since: null,
			overdue: false,
			device: null
		});
		// No counters of the server: what waits is counted from the rows (never «Για ενημέρωση»).
		expect(total).toBe(5);
		expect(provider).toBeNull();
		expect(rows[2].retry).toBe(true);
		const kept = JSON.stringify(rows);
		expect(kept).not.toMatch(/0014|Ηλιόπουλος|Τ\.Κ\.|<b>/u);
	});

	it('U-65.6 (negative): no server id, a total that is no whole number, an id twice, a category off the list — dropped; a broken answer is none', () => {
		expect(
			mapTillAttention({
				items: [
					{ ...document(1), id: 'x', category: 'rejected' },
					{ ...document(2), category: 'rejected', totalAmountInCents: '40' },
					{ ...document(3), category: 'rejected' },
					{ ...document(3), category: 'rejected' },
					{ ...document(4), category: 'toString' },
					{ ...document(5), category: 'someday' }
				]
			} as never).rows.map((item) => item.id)
		).toEqual([id(3)]);
		expect(mapTillAttention(null)).toEqual({ provider: null, total: 0, rows: [] });
		expect(mapTillAttention({ items: 'x' } as never)).toEqual({
			provider: null,
			total: 0,
			rows: []
		});
	});

	// Rewritten by D-W64-11 (card w64-w1, `w64-b1` §6): the name is the server's `customer` (the business, else the
	// patient), the counterpart carries its tax number masked only (D-W62-4A); what is kept is the same.
	it('🔴 D-W61-B6 · U-169 · D-W64-11: the latest five, the server’s order, each once — the customer’s NAME alone (no tax number), the number, the way; markup stays a word', () => {
		const list = mapTillReceipts({
			items: [
				document(10, {
					customer: 'Φαρμακευτική <script>x</script>',
					counterpart: { name: 'Φαρμακευτική <script>x</script>', taxNumberMasked: '•••••0026' },
					paymentMethod: 'pos',
					documentSeries: series('ΤΠΥ-Α', 14)
				}),
				document(11, { paymentMethod: null }),
				document(12, { paymentMethod: 'bitcoin' }),
				document(12),
				document(13),
				document(14),
				document(15)
			],
			total: 7
		} as never);
		expect(list).toHaveLength(5);
		expect(list[0]).toEqual({
			id: id(10),
			issuedAt: '2026-11-14T10:20:00.000Z',
			customer: 'Φαρμακευτική <script>x</script>',
			number: 'ΤΠΥ-Α 14',
			method: 'pos',
			totalInCents: 6000
		});
		expect(list.map((receipt) => receipt.method)).toEqual(['pos', null, null, 'cash', 'cash']);
		expect(JSON.stringify(list)).not.toContain('0026');
	});

	it('🔴 D-W61-B6 · D-W61-B8: today’s receipts of the office, or (an ended licence) of any day — five asked, newest first by the server', async () => {
		const calls = serve({ '/erp-financial-document/documents': () => ({ items: [], total: 0 }) });
		await getTillReceipts(OFFICE, DAY);
		await getTillReceipts(OFFICE, null);
		expect(calls.map((call) => [call.method, call.search])).toEqual([
			['GET', { officeId: OFFICE, issueDateFrom: DAY, issueDateTo: DAY, limit: '5' }],
			['GET', { officeId: OFFICE, limit: '5' }]
		]);
	});
});

describe('🔴 D-W61-B1 · D-W62-G5 · G7 · «Ραντεβού χωρίς απόδειξη» (wave 6.1, screen 96, both licences; screen 117)', () => {
	// Rewritten by D-W62-G7 · U-270.1 (card w62-w16): who «Ήρθε» joins the completed ones («στο ιατρείο»), each row with its
	// receipt as the server read it — the expectations below gained `arrived` and `receipt` (none read here: `null`).
	it('🔴 D-W61-B1 · U-169: the completed appointments of the platform’s day, in their order — the person who came (the relative’s name for one), the services, the final price in cents; no phone, email, ΑΜΚΑ or ΑΦΜ kept', () => {
		const list = mapTillUnbilledAppointments(
			{
				items: [
					appointment(2, { startTime: '2026-11-14T08:30:00.000Z', finalTotalAmount: 40.5 }),
					appointment(1),
					appointment(3, {
						bookedForType: 'RELATIVE',
						relativeSnapshot: {
							firstName: 'Δημήτρης',
							lastName: 'Ζαφειρίου',
							amka: '01019000002',
							phone: '+306900000001'
						},
						serviceLines: [
							{ serviceTitleSnapshot: 'Επανέλεγχος', isActive: true },
							{ serviceTitleSnapshot: 'Ηλεκτροκαρδιογράφημα', isActive: true },
							{ serviceTitleSnapshot: 'Αφαιρέθηκε', isActive: false }
						],
						finalTotalAmount: null
					}),
					// Yesterday on the Greek calendar (21:30 UTC of the 13th is 23:30 in Athens): not today's.
					appointment(4, { startTime: '2026-11-13T21:30:00.000Z' }),
					// Tomorrow on the Greek calendar (22:30 UTC of the 14th is 00:30 of the 15th).
					appointment(5, { startTime: '2026-11-14T22:30:00.000Z' }),
					appointment(6, { status: 'no_show' }),
					appointment(7, { id: 'not-an-id' })
				],
				nextCursor: null,
				total: 7
			} as never,
			DAY
		);
		expect(list).toEqual([
			{
				id: id(1),
				startTime: '2026-11-14T07:00:00.000Z',
				arrived: false,
				name: 'Σοφία Ρήγα',
				service: 'Επίσκεψη',
				totalInCents: 6000,
				receipt: null
			},
			{
				id: id(3),
				startTime: '2026-11-14T07:00:00.000Z',
				arrived: false,
				name: 'Δημήτρης Ζαφειρίου',
				service: 'Επανέλεγχος, Ηλεκτροκαρδιογράφημα',
				totalInCents: null,
				receipt: null
			},
			{
				id: id(2),
				startTime: '2026-11-14T08:30:00.000Z',
				arrived: false,
				name: 'Σοφία Ρήγα',
				service: 'Επίσκεψη',
				totalInCents: 4050,
				receipt: null
			}
		]);
		expect(JSON.stringify(list)).not.toMatch(/seed\.edoctor|\+30|0101900|800000014/u);
	});

	it('🔴 D-W62-G7 · U-270.1: who «Ήρθε» joins the list («στο ιατρείο»), an open receipt stays (its «Απόδειξη» opens it), an issued one leaves; a request, a kept visit, «Δεν ήρθε» never', () => {
		const open = { state: 'OPEN', cartId: id(700), startedAt: '2026-11-14T07:15:00.000Z' };
		const issued = {
			state: 'ISSUED',
			cartId: null,
			startedAt: null,
			document: {
				id: id(701),
				abbreviation: 'ΑΠΥ-Α',
				number: 129,
				totalAmountInCents: 6000,
				paymentMethod: 'cash',
				issuedAt: '2026-11-14T07:20:00.000Z'
			}
		};
		const list = mapTillUnbilledAppointments(
			{
				items: [
					appointment(1, { status: 'checked_in', receipt: { state: 'NONE' } }),
					appointment(2, { receipt: open }),
					appointment(3, { receipt: issued }),
					appointment(4, { status: 'booked', receipt: { state: 'NONE' } }),
					appointment(5, { status: 'pending' }),
					appointment(6, { status: 'no_show', receipt: { state: 'NONE' } }),
					appointment(7, { status: 'canceled' })
				],
				nextCursor: null,
				total: 7
			} as never,
			DAY
		);
		expect(list.map((entry) => [entry.id, entry.arrived, entry.receipt])).toEqual([
			[id(1), true, { state: 'none' }],
			[id(2), false, { state: 'open', cartId: id(700), startedAt: '2026-11-14T07:15:00.000Z' }]
		]);
	});

	it('🔴 D-W61-B1 · D-W62-G5 · U-65.6: ONE read — the day’s window, both states as the server’s list of values, its `receipt` beside each; no read of documents any more; reads only', async () => {
		// Rewritten by D-W62-G5 (card w62-w16): «ήρθε» + «ολοκληρώθηκε» in ONE read with the server's `receipt` — before,
		// the completed ones and then their documents 50 ids a read.
		const many = Array.from({ length: 60 }, (_, index) =>
			appointment(index + 1, {
				startTime: '2026-11-14T09:00:00.000Z',
				receipt:
					index === 0 || index === 54
						? {
								state: 'ISSUED',
								document: {
									id: id(500 + index),
									abbreviation: 'ΑΠΥ-Α',
									number: 100 + index,
									totalAmountInCents: 6000,
									paymentMethod: 'cash',
									issuedAt: null
								}
							}
						: { state: 'NONE' }
			})
		);
		const calls = serve({
			'/appointment/appointments': () => ({ items: many, nextCursor: null, total: 60 })
		});
		const list = await getTillUnbilled(OFFICE, DAY);
		expect(list).toHaveLength(58);
		expect(list.map((entry) => entry.id)).not.toContain(id(1));
		expect(list.map((entry) => entry.id)).not.toContain(id(55));
		expect(calls).toEqual([
			{
				path: '/appointment/appointments',
				search: {
					as: 'doctor',
					status: 'checked_in,completed',
					officeId: OFFICE,
					from: '2026-11-13T10:00:00.000Z',
					to: '2026-11-15T14:00:00.000Z',
					limit: '100',
					sortDir: 'asc'
				},
				method: 'GET'
			}
		]);
	});

	it('(negative) no appointment today: one read, nothing else', async () => {
		const calls = serve({
			'/appointment/appointments': () => ({ items: [], nextCursor: null, total: 0 })
		});
		expect(await getTillUnbilled(OFFICE, DAY)).toEqual([]);
		expect(calls.map((call) => call.path)).toEqual(['/appointment/appointments']);
	});
});

describe('the day’s queries (wave 6.1, screen 96)', () => {
	it('🔴 D-W61-B6 · U-65.6: each under the day’s root, personal, again every 60″ while the page shows and when it comes back', () => {
		// Rewritten by w64-w6 (D-W64-62): «Θέλουν προσοχή» is every office's now — the same root and pace, no office in it
		// (below); the other three stay the office's.
		for (const options of [
			tillDayTakingsQuery(OFFICE, DAY),
			tillReceiptsQuery(OFFICE, DAY),
			tillUnbilledQuery(OFFICE, DAY)
		]) {
			expect(options.queryKey.slice(0, 2)).toEqual(['till', 'day']);
			expect(options.queryKey).toContain(OFFICE);
			expect(options.meta).toEqual(personalQueryMeta);
			expect(options.refetchOnWindowFocus).toBe('always');
			expect(options.refetchIntervalInBackground).toBe(false);
		}
		const attention = tillAttentionQuery();
		expect(attention.queryKey).toEqual(['till', 'day', 'attention']);
		expect(attention.meta).toEqual(personalQueryMeta);
		expect(attention.refetchOnWindowFocus).toBe('always');
		expect(attention.refetchIntervalInBackground).toBe(false);
		expect(tillReceiptsQuery(OFFICE, null).queryKey).toEqual([
			'till',
			'day',
			'receipts',
			OFFICE,
			'any'
		]);
	});
});

describe('🔴 D-W64-11 … 15 · «Παραστατικά» (wave 6.4, screen 130)', () => {
	const credit = { abbreviation: 'ΠΣΛ-Α', number: 3 };
	const row = (n: number, extra: Record<string, unknown> = {}) =>
		document(n, {
			customer: null,
			kind: 'RECEIPT',
			state: 'TRANSMITTED',
			canceledByCredit: null,
			creditOf: null,
			cancelReason: null,
			deviceName: null,
			...extra
		});
	const QUERY = {
		search: '',
		from: null,
		to: null,
		kinds: [],
		methods: [],
		states: [],
		officeIds: []
	};

	it('🔴 D-W64-11 · U-169: each row once in the server’s order — the customer’s NAME (never a tax number, not even masked), the kind, the stage, the AADE’s word, the credit notes’ numbers', () => {
		const page = mapTillDocumentsPage({
			items: [
				row(1, {
					customer: 'Φαρμακευτική Αττικής Α.Ε.',
					counterpart: { name: 'Φαρμακευτική Αττικής Α.Ε.', taxNumberMasked: '•••••0152' },
					kind: 'INVOICE',
					paymentMethod: 'pos',
					documentSeries: series('ΤΠΥ-Α', 14)
				}),
				row(2, { status: 'PAYMENT_PENDING', state: 'NOT_ISSUED', issueDate: null }),
				row(3, { status: 'FAILED_TERMINAL', state: 'REJECTED' }),
				row(4, { state: 'DEFERRED' }),
				row(5, { canceledByCredit: credit }),
				row(6, { kind: 'CREDIT', creditOf: { abbreviation: 'ΑΠΥ-Α', number: 119 } }),
				row(7, { status: 'CANCELED', state: 'NOT_ISSUED' }),
				row(8, { status: 'PAYMENT_UNCERTAIN' }),
				row(9, { status: 'PAYMENT_MANUAL_REVIEW', kind: 'SOMETHING' })
			],
			total: 9,
			nextCursor: 'eyJjIjoxfQ',
			summary: { count: 9, takingsInCents: 31200, creditsInCents: 600, netInCents: 30600 },
			days: [
				{ day: DAY, netInCents: 27000 },
				{ day: '2026-11-13', netInCents: -600 }
			]
		} as never);
		expect(page.items[0]).toEqual({
			id: id(1),
			officeId: OFFICE,
			at: '2026-11-14T10:20:00.000Z',
			customer: 'Φαρμακευτική Αττικής Α.Ε.',
			number: 'ΤΠΥ-Α 14',
			kind: 'invoice',
			method: 'pos',
			totalInCents: 6000,
			stage: 'issued',
			// Widened by w64-w7e (D-W64-7E): where a card payment stands — none on an issued one.
			cardState: null,
			aade: null,
			canceledBy: null,
			creditOf: null,
			// Rewritten by D-W64-1E · D-W64-1F (card w64-w1b): the row tells a cancellation by hand and the card's device.
			canceledByYou: false,
			device: null,
			// Widened by D-W64-58 (card w64-w5): a refused one's category — none on an issued one.
			rejection: null
		});
		expect(
			page.items.map((item) => [item.stage, item.aade, item.canceledBy, item.creditOf, item.kind])
		).toEqual([
			['issued', null, null, null, 'invoice'],
			['card', null, null, null, 'receipt'],
			['issued', 'rejected', null, null, 'receipt'],
			['issued', 'deferred', null, null, 'receipt'],
			['issued', null, 'ΠΣΛ-Α 3', null, 'receipt'],
			['issued', null, null, 'ΑΠΥ-Α 119', 'credit'],
			['canceled', null, null, null, 'receipt'],
			['card', null, null, null, 'receipt'],
			['card', null, null, null, 'receipt']
		]);
		// A card still running sits at the time it was written.
		expect(page.items[1].at).toBe('2026-11-14T10:19:00.000Z');
		// 🔴 w64-w7e · D-W64-7E: where each card payment stands, by its status (support never «uncertain»); none for the rest.
		expect(page.items.map((item) => item.cardState)).toEqual([
			null,
			'running',
			null,
			null,
			null,
			null,
			null,
			'uncertain',
			'review'
		]);
		expect(page.nextCursor).toBe('eyJjIjoxfQ');
		expect(page.summary).toEqual({
			count: 9,
			takingsInCents: 31200,
			creditsInCents: 600,
			netInCents: 30600
		});
		expect(page.days).toEqual([
			{ day: DAY, netInCents: 27000 },
			{ day: '2026-11-13', netInCents: -600 }
		]);
		expect(JSON.stringify(page)).not.toMatch(/0152|taxNumber|•/u);
	});

	it('🔴 D-W64-1E · D-W64-1F · U-65.6: «by hand» only for a cancelled one whose reason is the contract’s `MANUAL`; the device the server names, trimmed — else none', () => {
		const page = mapTillDocumentsPage({
			items: [
				row(1, {
					status: 'CANCELED',
					state: 'NOT_ISSUED',
					cancelReason: 'MANUAL',
					paymentMethod: 'pos'
				}),
				row(2, {
					status: 'CANCELED',
					state: 'NOT_ISSUED',
					cancelReason: 'PAYMENT_DECLINED',
					paymentMethod: 'pos',
					deviceName: 'Sunmi V3H'
				}),
				row(3, { status: 'CANCELED', state: 'NOT_ISSUED', cancelReason: null }),
				row(4, { status: 'CANCELED', state: 'NOT_ISSUED', cancelReason: 'manual' }),
				row(5, { cancelReason: 'MANUAL' }),
				row(6, {
					status: 'PAYMENT_PENDING',
					state: 'NOT_ISSUED',
					issueDate: null,
					paymentMethod: 'pos',
					deviceName: '  iPhone 15  '
				}),
				row(7, { deviceName: '' }),
				row(8, { deviceName: 'x'.repeat(501) }),
				row(9, { deviceName: 42 })
			],
			total: 9
		} as never);
		expect(page.items.map((item) => [item.stage, item.canceledByYou, item.device])).toEqual([
			['canceled', true, null],
			['canceled', false, 'Sunmi V3H'],
			['canceled', false, null],
			['canceled', false, null],
			['issued', false, null],
			['card', false, 'iPhone 15'],
			['issued', false, null],
			['issued', false, null],
			['issued', false, null]
		]);
	});

	it('U-65.6 (negative): a row without a server id or a whole total, a row twice, a day not of the calendar, a cursor past 200, a broken summary — dropped; a broken answer is an empty last page', () => {
		const page = mapTillDocumentsPage({
			items: [
				row(1, { id: 'x' }),
				row(2, { totalAmountInCents: '40' }),
				row(3, { officeId: 'not-an-office' }),
				row(3)
			],
			total: 4,
			nextCursor: 'c'.repeat(201),
			summary: { count: 4, takingsInCents: -1, creditsInCents: 0, netInCents: 0 },
			days: [{ day: '14/11/2026', netInCents: 100 }, { day: DAY, netInCents: 1.5 }, { day: DAY }]
		} as never);
		expect(page.items.map((item) => [item.id, item.officeId])).toEqual([[id(3), null]]);
		expect(page.nextCursor).toBeNull();
		expect(page.summary).toBeNull();
		expect(page.days).toEqual([]);
		expect(mapTillDocumentsPage(null)).toEqual({
			items: [],
			nextCursor: null,
			summary: null,
			days: []
		});
	});

	it('🔴 D-W64-12 · D-W64-15: by the cursor, the filter as ONE comma list each, the words only when there are some, every office unless named', async () => {
		const calls = serve({
			'/erp-financial-document/documents': () => ({
				items: [],
				total: 0,
				nextCursor: null,
				days: []
			})
		});
		await getTillDocuments(QUERY, null, 25);
		await getTillDocuments(
			{
				search: 'ΑΠΥ-Α 128',
				from: '2026-11-09',
				to: DAY,
				kinds: ['receipt', 'credit'],
				methods: ['pos', 'iris-remote'],
				states: ['REJECTED', 'NOT_ISSUED'],
				officeIds: [OFFICE]
			},
			'eyJjIjoxfQ',
			25
		);
		expect(calls.map((call) => call.search)).toEqual([
			{ pageByCursor: 'true', limit: '25' },
			{
				pageByCursor: 'true',
				limit: '25',
				cursor: 'eyJjIjoxfQ',
				search: 'ΑΠΥ-Α 128',
				issueDateFrom: '2026-11-09',
				issueDateTo: DAY,
				kinds: 'RECEIPT,CREDIT',
				states: 'REJECTED,NOT_ISSUED',
				paymentMethods: 'pos,iris-remote',
				officeIds: OFFICE
			}
		]);
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
	});

	it('🔴 D-W64-15 · U-65.6: page after page by the cursor the page before named; under `documents()`, personal; the same filter the same key', () => {
		const options = tillDocumentsQuery(QUERY);
		expect(options.queryKey.slice(0, 3)).toEqual(['till', 'documents', 'list']);
		expect(options.meta).toEqual(personalQueryMeta);
		expect(options.initialPageParam).toBeNull();
		const next = options.getNextPageParam as (page: { nextCursor: string | null }) => unknown;
		expect(next({ nextCursor: 'abc' })).toBe('abc');
		expect(next({ nextCursor: null })).toBeUndefined();
		expect(tillDocumentsCountQuery(QUERY).queryKey.slice(0, 3)).toEqual([
			'till',
			'documents',
			'count'
		]);
		expect(
			tillDocumentsKey({ ...QUERY, methods: ['pos', 'cash'], states: ['NOT_ISSUED', 'REJECTED'] })
		).toBe(
			tillDocumentsKey({ ...QUERY, methods: ['cash', 'pos'], states: ['REJECTED', 'NOT_ISSUED'] })
		);
		expect(tillDocumentsKey({ ...QUERY, search: 'α' })).not.toBe(tillDocumentsKey(QUERY));
	});

	it('🔴 D-W64-14: the count of the filters’ choices is the server’s `summary.count` of a ONE-row page', async () => {
		const calls = serve({
			'/erp-financial-document/documents': () => ({
				items: [row(1)],
				total: 41,
				nextCursor: 'x',
				summary: { count: 41, takingsInCents: 0, creditsInCents: 0, netInCents: 0 },
				days: []
			})
		});
		const options = tillDocumentsCountQuery(QUERY);
		const count = await (options.queryFn as (context: { signal: AbortSignal }) => Promise<unknown>)(
			{
				signal: new AbortController().signal
			}
		);
		expect(count).toEqual({ count: 41, takingsInCents: 0, creditsInCents: 0, netInCents: 0 });
		expect(calls[0].search).toEqual({ pageByCursor: 'true', limit: '1' });
	});
});

describe('🔴 w64-w7e · D-W64-7E · 130’s row: where its card payment stands, by its status', () => {
	it('🔴 w64-w7e · D-W64-7E: `PAYMENT_PENDING` on the terminal, `PAYMENT_UNCERTAIN` nobody knows, `PAYMENT_MANUAL_REVIEW` with support — all three the stage «card»; none for any other status, nor a word off the list', () => {
		const read = (status: unknown) =>
			mapTillDocumentsPage({
				items: [document(1, { status, kind: 'RECEIPT', state: 'NOT_ISSUED' })],
				nextCursor: null
			} as never).items[0];
		expect(read('PAYMENT_PENDING')).toMatchObject({ stage: 'card', cardState: 'running' });
		expect(read('PAYMENT_UNCERTAIN')).toMatchObject({ stage: 'card', cardState: 'uncertain' });
		expect(read('PAYMENT_MANUAL_REVIEW')).toMatchObject({ stage: 'card', cardState: 'review' });
		for (const status of ['COMPLETED', 'CANCELED', 'toString', 'payment_uncertain', 7, null]) {
			expect(read(status).cardState, String(status)).toBeNull();
		}
	});
});

describe('🔴 D-W64-58 (card w64-w5): a refused row’s reason, by the server’s category alone', () => {
	const view = (rejection: unknown, state = 'REJECTED') => ({
		items: [
			{
				id: '0199a0d0-0000-7000-8000-000000000125',
				officeId: '0199a0d0-0000-7000-8000-0000000000b1',
				issueDate: '2026-11-14T08:40:00.000Z',
				createdAt: '2026-11-14T08:40:00.000Z',
				status: 'FAILED_TERMINAL',
				state,
				kind: 'RECEIPT',
				customer: null,
				totalAmountInCents: 4000,
				paymentMethod: 'pos',
				documentSeries: { abbreviation: 'ΑΠΥ-Α', number: 125 },
				canceledByCredit: null,
				creditOf: null,
				cancelReason: null,
				deviceName: null,
				lastTransmissionErrorMessage: 'Λείπει ο Τ.Κ. του πελάτη',
				rejection
			}
		],
		total: 1
	});

	it('D-W64-58: «CARD_PAYMENT_NOT_FOUND» ⇒ `card-not-found`; none of the five, a word off the list, the provider’s text or a row not refused ⇒ none', () => {
		const read = (rejection: unknown, state?: string) =>
			mapTillDocumentsPage(view(rejection, state) as never).items[0].rejection;
		expect(
			read({ reason: 'CARD_PAYMENT_NOT_FOUND', suggestedAction: 'RESTORE_TRANSMISSION' })
		).toBe('card-not-found');
		expect(read({ reason: 'NUMBER_TAKEN', suggestedAction: 'SERIES_NUMBER' })).toBe('number-taken');
		expect(read({ reason: null, suggestedAction: null })).toBeNull();
		expect(read({ reason: 'Λείπει ο Τ.Κ.' })).toBeNull();
		expect(read(null)).toBeNull();
		expect(read({ reason: 'ISSUE_DATE' }, 'TRANSMITTED')).toBeNull();
		expect(JSON.stringify(mapTillDocumentsPage(view(null) as never))).not.toContain('Τ.Κ.');
	});
});

describe('🔴 w64-w5b (D-W64-5A): «Θέλουν προσοχή» knows which refused receipt is the doctor’s to correct', () => {
	it('🔴 w64-w5b: `correct` only for a refused one the server says CORRECT of — never for another word, a card payment, or none', () => {
		const pending = (nextAction: unknown, category = 'rejected') => ({
			id: '0199a0d0-0000-7000-8000-000000000125',
			category,
			nextAction,
			totalAmountInCents: 4000,
			documentSeries: { abbreviation: 'ΑΠΥ-Α', number: 125 },
			issueDate: '2026-11-14T08:40:00.000Z'
		});
		// Widened by w64-w6 (D-W64-61): the list is the answer's `rows` now — the same rule.
		const read = (nextAction: unknown, category?: string) =>
			mapTillAttention({ items: [pending(nextAction, category)] } as never).rows[0]?.correct;
		expect(read('CORRECT')).toBe(true);
		for (const word of ['REVIEW', 'WAIT', 'RETRY', 'correct', null, undefined]) {
			expect(read(word), String(word)).toBe(false);
		}
		expect(read('CORRECT', 'awaitingDevice')).toBe(false);
	});
});

describe('🔴 D-W64-61 … 66 · «Θέλουν προσοχή» of every office (wave 6.4, card w64-w6, screen 135)', () => {
	const pending = (n: number, category: string, extra: Record<string, unknown> = {}) => ({
		...document(n),
		category,
		nextAction: 'REVIEW',
		lastError: null,
		rejection: null,
		office: { id: OFFICE, name: 'Κηφισίας 120' },
		customer: null,
		attempt: null,
		deferredSince: null,
		overdue: false,
		device: null,
		...extra
	});

	it('🔴 D-W64-61 · D-W64-66: the eight categories each to its kind, in the server’s order; the number is the server’s `counters.total`', () => {
		const { rows, total } = mapTillAttention({
			counters: { total: 9 },
			provider: null,
			items: [
				pending(1, 'rejected'),
				pending(2, 'uncertain'),
				pending(3, 'manualReview'),
				pending(4, 'awaitingDevice'),
				pending(5, 'deferred'),
				pending(6, 'needsAttention', { needsAttentionReason: 'PAYMENT_PROVIDER_RECONCILIATION' }),
				pending(7, 'needsAttention', { needsAttentionReason: 'REPEATED_QUEUE_LOSS' }),
				pending(8, 'unconfirmedPrint'),
				pending(9, 'canceledWithNumber')
			]
		} as never);
		// Rewritten by w64-w7d (D-W64-7D): 🔴 w64-w7d · D-W64-7D `manualReview` is support's («review»), never «uncertain»;
		// a flagged one about a payment has no state of its own (before: `unknown` true for both).
		expect(rows.map((row) => [row.kind, row.cardState, row.payment])).toEqual([
			['rejected', null, false],
			['card', 'uncertain', false],
			['card', 'review', false],
			['card', 'running', false],
			['deferred', null, false],
			['flagged', null, true],
			['flagged', null, false],
			['printer', null, false],
			['info', null, false]
		]);
		expect(total).toBe(9);
	});

	it('🔴 D-W64-63 · U-65.6: the provider’s block by its closed reason and since when — a word off the list is «anything else», the provider’s text never kept; no block ⇒ none, and it counts once', () => {
		const since = '2026-11-12T10:10:00.000Z';
		const read = (provider: unknown) => mapTillAttention({ items: [], provider } as never).provider;
		expect(read({ blocked: true, reason: 'CREDENTIALS', since })).toEqual({
			reason: 'credentials',
			since
		});
		expect(read({ blocked: true, reason: 'NO_CREDITS', since })?.reason).toBe('no-credits');
		expect(read({ blocked: true, reason: 'SUBSCRIPTION_LOCKED', since })?.reason).toBe('locked');
		expect(read({ blocked: true, reason: 'OTHER', since })?.reason).toBe('other');
		for (const reason of ['NOT_ENOUGH_CREDITS', 'Ο πάροχος <b>είπε</b>', 'toString', null]) {
			expect(read({ blocked: true, reason, since })?.reason, String(reason)).toBe('other');
		}
		expect(read({ blocked: true, reason: 'OTHER', since: 'x' })).toEqual({
			reason: 'other',
			since: null
		});
		for (const none of [null, undefined, { blocked: false, reason: 'OTHER', since }, 'blocked']) {
			expect(read(none), String(none)).toBeNull();
		}
		const kept = JSON.stringify(
			mapTillAttention({
				items: [],
				provider: { blocked: true, reason: 'OTHER', since, message: 'Λάθος <script>x</script>' }
			} as never)
		);
		expect(kept).not.toMatch(/script|Λάθος/u);
		// No counters of the server: the block counts once beside the rows.
		expect(
			mapTillAttention({
				items: [pending(1, 'deferred')],
				provider: { blocked: true, reason: 'OTHER', since }
			} as never).total
		).toBe(2);
	});

	it('🔴 D-W64-64 · D-W64-62: the office by id and street, the customer’s name, a refused one’s category, the card’s latest attempt (a refund by its own kind), the wait and its 36 hours of one that waits, the device by name, RETRY of one that waits', () => {
		const attempt = id(0xa1);
		const { rows } = mapTillAttention({
			items: [
				pending(1, 'rejected', {
					customer: 'Ελένη Σταύρου',
					rejection: { reason: 'CARD_PAYMENT_NOT_FOUND', suggestedAction: 'RESTORE_TRANSMISSION' }
				}),
				pending(2, 'awaitingDevice', {
					attempt: { id: attempt, status: 'AWAITING_DEVICE_RESULT', kind: 'SALE' },
					device: { name: '  iPhone 15  ' }
				}),
				pending(3, 'uncertain', {
					attempt: { id: attempt, status: 'UNCERTAIN', kind: 'REFUND' }
				}),
				pending(4, 'deferred', {
					nextAction: 'RETRY',
					deferredSince: '2026-11-12T07:50:00.000Z',
					overdue: true,
					office: { id: id(0xb2), name: 'Πατησίων 45' }
				}),
				pending(5, 'unconfirmedPrint', { device: { name: 'Samsung Galaxy A54' } })
			]
		} as never);
		expect(rows[0]).toMatchObject({
			officeId: OFFICE,
			office: 'Κηφισίας 120',
			customer: 'Ελένη Σταύρου',
			rejection: 'card-not-found'
		});
		expect(rows[1]).toMatchObject({
			attempt: { id: attempt, refund: false },
			device: 'iPhone 15'
		});
		expect(rows[2].attempt).toEqual({ id: attempt, refund: true });
		expect(rows[3]).toMatchObject({
			officeId: id(0xb2),
			office: 'Πατησίων 45',
			since: '2026-11-12T07:50:00.000Z',
			overdue: true,
			retry: true
		});
		expect(rows[4]).toMatchObject({ kind: 'printer', device: 'Samsung Galaxy A54' });
	});

	it('🔴 D-W64-64 · U-65.6 (negative): an attempt of no server id, a void or of another category; the wait, `overdue` or RETRY of another category; a name past 500 or markup kept as words — none or a word', () => {
		const attempt = id(0xa1);
		const { rows } = mapTillAttention({
			items: [
				pending(1, 'awaitingDevice', { attempt: { id: 'x', kind: 'SALE' } }),
				pending(2, 'uncertain', { attempt: { id: attempt, kind: 'VOID' } }),
				pending(3, 'rejected', {
					attempt: { id: attempt, kind: 'SALE' },
					deferredSince: '2026-11-12T07:50:00.000Z',
					overdue: true,
					nextAction: 'RETRY'
				}),
				pending(4, 'deferred', { overdue: 'true', deferredSince: 'yesterday' }),
				pending(5, 'flagged', {}),
				pending(6, 'rejected', {
					customer: 'x'.repeat(501),
					office: { id: 'x', name: '<img src=x onerror=alert(1)>' }
				})
			]
		} as never);
		expect(rows.map((row) => row.attempt)).toEqual([null, null, null, null, null]);
		expect(rows[2]).toMatchObject({ since: null, overdue: false, retry: false, correct: false });
		expect(rows[3]).toMatchObject({ since: null, overdue: false });
		// `flagged` is no category of the contract: dropped; the street stays a word, the office id the document's.
		expect(rows.map((row) => row.id)).toEqual([id(1), id(2), id(3), id(4), id(6)]);
		expect(rows[4]).toMatchObject({
			customer: null,
			office: '<img src=x onerror=alert(1)>',
			officeId: OFFICE
		});
	});

	it('🔴 D-W64-62 · D-W64-65: ONE read of every office (no office named, the backend’s 200); «Αποστολή τώρα» ONE POST of the escaped id, an empty body — `success` sent, any other word refused, an HTTP refusal thrown', async () => {
		const calls = serve({
			'/erp-financial-document/documents/pending': () => ({ counters: { total: 0 }, items: [] })
		});
		expect(await getTillAttention()).toEqual({ provider: null, total: 0, rows: [] });
		expect(calls).toEqual([
			{ path: '/erp-financial-document/documents/pending', search: { limit: '200' }, method: 'GET' }
		]);
		vi.unstubAllGlobals();

		const sent: { url: string; method: string; body: unknown }[] = [];
		const replies = [
			{ status: 200, body: { status: 'success', message: 'ok', data: {} } },
			{ status: 200, body: { status: 'error', message: 'TRANSMISSION_IN_FLIGHT', data: {} } },
			{ status: 429, body: { status: 'error', message: 'Too many' } }
		];
		vi.stubGlobal(
			'fetch',
			vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
				sent.push({
					url: String(input),
					method: init?.method ?? 'GET',
					body: init?.body ? JSON.parse(String(init.body)) : undefined
				});
				const reply = replies.shift() ?? { status: 500, body: {} };
				return new Response(JSON.stringify(reply.body), { status: reply.status });
			})
		);
		expect(await transmitTillDocument(id(5))).toBe('sent');
		expect(await transmitTillDocument(id(5))).toBe('refused');
		await expect(transmitTillDocument(id(5))).rejects.toMatchObject({ status: 429 });
		expect(sent[0]).toMatchObject({ method: 'POST', body: {} });
		expect(new URL(sent[0].url).pathname).toBe(
			`/api/v1/erp-transmission-financial-documents/documents/${id(5)}/actions/transmit`
		);
		await transmitTillDocument('../x?y').catch(() => null);
		expect(new URL(sent[3].url).pathname).toBe(
			'/api/v1/erp-transmission-financial-documents/documents/..%2Fx%3Fy/actions/transmit'
		);
	});
});

describe('🔴 wave 6.4 · screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση» (card w64-w10; D-W64-A1 … A6)', () => {
	const PERSON = '0199a0d0-0000-7000-8000-0000000000aa';
	const empty = () => ({ items: [], total: 0, nextCursor: null, days: [] });

	it('🔴 D-W64-A1 · D-W64-A2 (U-309): the filter from the key of the card — each kind of 73 its `patientKind` in capitals with its `patientId`, a business its `traderId` alone; by the cursor; never both, never a name', async () => {
		const calls = serve({ '/erp-financial-document/documents': empty });
		await getTillPersonDocuments({ kind: 'account', id: PERSON }, null, 3);
		await getTillPersonDocuments({ kind: 'relative', id: PERSON }, 'eyJjIjoxfQ', 25);
		await getTillPersonDocuments({ kind: 'record', id: PERSON }, null, 25);
		await getTillPersonDocuments({ kind: 'business', id: PERSON }, null, 25);
		expect(calls.map((call) => call.search)).toEqual([
			{ pageByCursor: 'true', limit: '3', patientId: PERSON, patientKind: 'ACCOUNT' },
			{
				pageByCursor: 'true',
				limit: '25',
				cursor: 'eyJjIjoxfQ',
				patientId: PERSON,
				patientKind: 'RELATIVE'
			},
			{ pageByCursor: 'true', limit: '25', patientId: PERSON, patientKind: 'RECORD' },
			{ pageByCursor: 'true', limit: '25', traderId: PERSON }
		]);
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
		expect(calls.every((call) => call.path === '/erp-financial-document/documents')).toBe(true);
	});

	it('🔴 D-W64-A4: the summary carries the server’s `salesCount` / `creditCount` when it sends both — never counted from the rows; a broken one is left out', async () => {
		const page = mapTillDocumentsPage({
			items: [],
			total: 6,
			nextCursor: null,
			summary: {
				count: 6,
				takingsInCents: 26000,
				creditsInCents: 6000,
				netInCents: 20000,
				salesCount: 5,
				creditCount: 1
			},
			days: []
		} as never);
		expect(page.summary).toEqual({
			count: 6,
			takingsInCents: 26000,
			creditsInCents: 6000,
			netInCents: 20000,
			salesCount: 5,
			creditCount: 1
		});
		for (const broken of [
			{ salesCount: -1, creditCount: 1 },
			{ salesCount: 5 },
			{ salesCount: '5', creditCount: 1 },
			{ salesCount: 1.5, creditCount: 0 }
		]) {
			const read = mapTillDocumentsPage({
				items: [],
				total: 6,
				summary: { count: 6, takingsInCents: 0, creditsInCents: 0, netInCents: 0, ...broken }
			} as never).summary;
			expect(read, JSON.stringify(broken)).toEqual({
				count: 6,
				takingsInCents: 0,
				creditsInCents: 0,
				netInCents: 0
			});
		}
	});

	it('🔴 D-W64-A6 · D-W64-A8: the card’s ONE read of three and the list’s pages — under `documents()` (a new document makes them old), personal; another person another key', async () => {
		const card = tillPersonDocumentsQuery({ kind: 'account', id: PERSON });
		expect(card.queryKey.slice(0, 3)).toEqual(['till', 'documents', 'person']);
		expect(card.meta).toEqual(personalQueryMeta);
		const pages = tillPersonDocumentsPagesQuery({ kind: 'account', id: PERSON });
		expect(pages.queryKey.slice(0, 3)).toEqual(['till', 'documents', 'person']);
		expect(pages.meta).toEqual(personalQueryMeta);
		expect(pages.queryKey).not.toEqual(card.queryKey);
		const next = pages.getNextPageParam as (page: { nextCursor: string | null }) => unknown;
		expect(next({ nextCursor: 'abc' })).toBe('abc');
		expect(next({ nextCursor: null })).toBeUndefined();
		expect(tillPersonDocumentsQuery({ kind: 'relative', id: PERSON }).queryKey).not.toEqual(
			card.queryKey
		);
		const calls = serve({ '/erp-financial-document/documents': empty });
		await (card.queryFn as (context: { signal: AbortSignal }) => Promise<unknown>)({
			signal: new AbortController().signal
		});
		expect(calls[0].search).toEqual({
			pageByCursor: 'true',
			limit: '3',
			patientId: PERSON,
			patientKind: 'ACCOUNT'
		});
	});
});
