import { afterEach, describe, expect, it, vi } from 'vitest';
import { personalQueryMeta } from '$shared/query';
import { getTillDayTakings, getTillReceipts, getTillUnbilled } from './endpoints';
import {
	mapTillAttention,
	mapTillBilledAppointments,
	mapTillCompletedAppointments,
	mapTillDayTakings,
	mapTillReceipts
} from './map';
import {
	tillAttentionQuery,
	tillDayTakingsQuery,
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
	it('🔴 D-W61-B6 · U-169: the rejected first, then the card payments that have not closed — a number, a total, a time; no customer, no tax number, no words of the provider', () => {
		const list = mapTillAttention({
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
					counterpart: { name: 'Μάρκος Ηλιόπουλος', taxNumber: '800000014' },
					documentSeries: series('ΑΠΥ-Α', 125)
				},
				{ ...document(3), category: 'deferred', nextAction: 'RETRY', lastError: null },
				{ ...document(4), category: 'uncertain', nextAction: 'REVIEW', lastError: null },
				{ ...document(5), category: 'manualReview', nextAction: 'REVIEW', lastError: null },
				{ ...document(6), category: 'canceledWithNumber', nextAction: 'REVIEW', lastError: null }
			]
		} as never);
		expect(list.map((item) => [item.kind, item.number])).toEqual([
			['rejected', 'ΑΠΥ-Α 125'],
			['card', 'ΑΠΥ-Α 1'],
			['card', 'ΑΠΥ-Α 4'],
			['card', 'ΑΠΥ-Α 5']
		]);
		expect(list[1]).toEqual({
			id: id(1),
			kind: 'card',
			number: 'ΑΠΥ-Α 1',
			totalInCents: 4000,
			at: '2026-11-14T10:31:00.000Z'
		});
		const kept = JSON.stringify(list);
		expect(kept).not.toMatch(/800000014|Ηλιόπουλος|Τ\.Κ\.|<b>/u);
	});

	it('U-65.6 (negative): no server id, a total that is no whole number, an id twice — dropped; a broken answer is none', () => {
		expect(
			mapTillAttention({
				items: [
					{ ...document(1), id: 'x', category: 'rejected' },
					{ ...document(2), category: 'rejected', totalAmountInCents: '40' },
					{ ...document(3), category: 'rejected' },
					{ ...document(3), category: 'rejected' }
				]
			} as never).map((item) => item.id)
		).toEqual([id(3)]);
		expect(mapTillAttention(null)).toEqual([]);
		expect(mapTillAttention({ items: 'x' } as never)).toEqual([]);
	});

	it('🔴 D-W61-B6 · U-169: the latest five, the server’s order, each once — the customer’s NAME alone (no tax number), the number, the way; markup stays a word', () => {
		const list = mapTillReceipts({
			items: [
				document(10, {
					counterpart: { name: 'Φαρμακευτική <script>x</script>', taxNumber: '800000026' },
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
		expect(JSON.stringify(list)).not.toContain('800000026');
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

describe('🔴 D-W61-B1 · «Ραντεβού χωρίς απόδειξη» (wave 6.1, screen 96, both licences)', () => {
	it('🔴 D-W61-B1 · U-169: the completed appointments of the platform’s day, in their order — the person who came (the relative’s name for one), the services, the final price in cents; no phone, email, ΑΜΚΑ or ΑΦΜ kept', () => {
		const list = mapTillCompletedAppointments(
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
				name: 'Σοφία Ρήγα',
				service: 'Επίσκεψη',
				totalInCents: 6000
			},
			{
				id: id(3),
				startTime: '2026-11-14T07:00:00.000Z',
				name: 'Δημήτρης Ζαφειρίου',
				service: 'Επανέλεγχος, Ηλεκτροκαρδιογράφημα',
				totalInCents: null
			},
			{
				id: id(2),
				startTime: '2026-11-14T08:30:00.000Z',
				name: 'Σοφία Ρήγα',
				service: 'Επίσκεψη',
				totalInCents: 4050
			}
		]);
		expect(JSON.stringify(list)).not.toMatch(/seed\.edoctor|\+30|0101900|800000014/u);
	});

	it('🔴 D-W61-B1: the documents of a page name their appointments — server ids only', () => {
		expect(
			mapTillBilledAppointments({
				items: [
					document(1, { appointmentId: id(101) }),
					document(2, { appointmentId: null }),
					document(3, { appointmentId: "1' OR 1=1" })
				],
				total: 3
			} as never)
		).toEqual([id(101)]);
	});

	it('🔴 D-W61-B1 · U-65.6: one page of the completed of a window around the day, then their documents 50 ids a read (comma list) — those with none; reads only', async () => {
		const many = Array.from({ length: 60 }, (_, index) =>
			appointment(index + 1, { startTime: '2026-11-14T09:00:00.000Z' })
		);
		const calls = serve({
			'/appointment/appointments': () => ({ items: many, nextCursor: null, total: 60 }),
			'/erp-financial-document/documents': (search) => {
				const asked = (search.get('appointmentIds') ?? '').split(',');
				return {
					items: asked
						.filter((value) => value === id(1) || value === id(55))
						.map((value, index) => document(500 + index, { appointmentId: value })),
					total: 1
				};
			}
		});
		const list = await getTillUnbilled(OFFICE, DAY);
		expect(list).toHaveLength(58);
		expect(list.map((entry) => entry.id)).not.toContain(id(1));
		expect(list.map((entry) => entry.id)).not.toContain(id(55));
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
		expect(calls[0]).toEqual({
			path: '/appointment/appointments',
			search: {
				as: 'doctor',
				status: 'completed',
				officeId: OFFICE,
				from: '2026-11-13T10:00:00.000Z',
				to: '2026-11-15T14:00:00.000Z',
				limit: '100',
				sortDir: 'asc'
			},
			method: 'GET'
		});
		const documents = calls.slice(1);
		expect(documents).toHaveLength(2);
		expect(documents[0]?.search.appointmentIds?.split(',')).toHaveLength(50);
		expect(documents[1]?.search.appointmentIds?.split(',')).toHaveLength(10);
		expect(documents.every((call) => call.search.limit === '200')).toBe(true);
		expect(documents.every((call) => call.search.officeId === undefined)).toBe(true);
	});

	it('(negative) no completed appointment today: no read of documents at all', async () => {
		const calls = serve({
			'/appointment/appointments': () => ({ items: [], nextCursor: null, total: 0 })
		});
		expect(await getTillUnbilled(OFFICE, DAY)).toEqual([]);
		expect(calls.map((call) => call.path)).toEqual(['/appointment/appointments']);
	});
});

describe('the day’s queries (wave 6.1, screen 96)', () => {
	it('🔴 D-W61-B6 · U-65.6: each under the day’s root, personal, again every 60″ while the page shows and when it comes back', () => {
		for (const options of [
			tillDayTakingsQuery(OFFICE, DAY),
			tillAttentionQuery(OFFICE),
			tillReceiptsQuery(OFFICE, DAY),
			tillUnbilledQuery(OFFICE, DAY)
		]) {
			expect(options.queryKey.slice(0, 2)).toEqual(['till', 'day']);
			expect(options.queryKey).toContain(OFFICE);
			expect(options.meta).toEqual(personalQueryMeta);
			expect(options.refetchOnWindowFocus).toBe('always');
			expect(options.refetchIntervalInBackground).toBe(false);
		}
		expect(tillReceiptsQuery(OFFICE, null).queryKey).toEqual([
			'till',
			'day',
			'receipts',
			OFFICE,
			'any'
		]);
	});
});
