import { afterEach, describe, expect, it, vi } from 'vitest';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillReport, mapTillReport, tillReportQuery, TILL_REPORT_SUMMARY_PATH } from './index';

/*
 * 🔴 Wave 6.4 · screen 137 «Αναφορές» (card w64-w8; D-W64-81 · D-W64-82): the contract's answer (`w64-b8` §2), made-up ids
 * and amounts only.
 */

const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
const ITEM = '0199a0d0-0000-7000-8000-000000000101';

/** November by day, compared with October (`w64-b8` §2, shortened). */
function answer(extra: Record<string, unknown> = {}) {
	return {
		from: '2026-11-01',
		to: '2026-11-30',
		groupBy: 'day',
		sales: { documents: 13, receipts: 13, invoices: 0, totalAmountInCents: 53600 },
		credits: { documents: 0, totalAmountInCents: 0 },
		series: [
			{ unit: '2026-11-01', documents: 0, salesAmountInCents: 0, creditsAmountInCents: 0 },
			{ unit: '2026-11-03', documents: 1, salesAmountInCents: 3000, creditsAmountInCents: 0 }
		],
		paymentMethods: [
			{ paymentMethod: 'iris', documents: 4, totalAmountInCents: 18200 },
			{ paymentMethod: 'pos', documents: 3, totalAmountInCents: 15200 }
		],
		vat: [
			{
				vatRate: 0,
				vatExemption: 7,
				exemptionLabel: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ',
				documents: 10,
				netAmountInCents: 35000,
				vatAmountInCents: 0,
				totalAmountInCents: 35000,
				itemDescriptions: ['Ιατρική πράξη', 'Επανεξέταση', 'Ιατρική επίσκεψη', 'Τέταρτη']
			},
			{
				vatRate: 24,
				vatExemption: null,
				exemptionLabel: null,
				documents: 3,
				netAmountInCents: 15000,
				vatAmountInCents: 3600,
				totalAmountInCents: 18600,
				itemDescriptions: ['Ιατρική υπηρεσία εκτός απαλλαγής']
			}
		],
		items: [
			{
				sourceErpItemId: ITEM,
				description: 'Ιατρική υπηρεσία εκτός απαλλαγής',
				documents: 3,
				quantity: 3,
				totalAmountInCents: 18600
			},
			{
				sourceErpItemId: null,
				description: 'Γραμμή με το χέρι',
				documents: 1,
				quantity: 1.5,
				totalAmountInCents: 1000
			}
		],
		offices: [{ officeId: OFFICE, documents: 13, totalAmountInCents: 53600 }],
		appointments: {
			withAppointment: { documents: 0, totalAmountInCents: 0 },
			withoutAppointment: { documents: 13, totalAmountInCents: 53600 }
		},
		comparison: { from: '2026-10-01', to: '2026-10-31', documents: 17, salesAmountInCents: 73600 },
		...extra
	};
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 D-W64-81 · «Αναφορές» reads ONE period (card w64-w8, screen 137)', () => {
	it('🔴 D-W64-81: the sales and the credit notes apart, the series in its order, the ways, VAT (three names at most), items, offices, the appointments and the comparison', () => {
		expect(mapTillReport(answer() as never)).toEqual({
			from: '2026-11-01',
			to: '2026-11-30',
			unit: 'day',
			sales: { documents: 13, receipts: 13, invoices: 0, totalInCents: 53600 },
			credits: { documents: 0, totalInCents: 0 },
			series: [
				{ unit: '2026-11-01', documents: 0, salesInCents: 0, creditsInCents: 0 },
				{ unit: '2026-11-03', documents: 1, salesInCents: 3000, creditsInCents: 0 }
			],
			ways: [
				{ method: 'iris', documents: 4, totalInCents: 18200 },
				{ method: 'pos', documents: 3, totalInCents: 15200 }
			],
			vat: [
				{
					rate: 0,
					exemption: 7,
					exemptionLabel: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ',
					documents: 10,
					netInCents: 35000,
					vatInCents: 0,
					totalInCents: 35000,
					items: ['Ιατρική πράξη', 'Επανεξέταση', 'Ιατρική επίσκεψη']
				},
				{
					rate: 24,
					exemption: null,
					exemptionLabel: null,
					documents: 3,
					netInCents: 15000,
					vatInCents: 3600,
					totalInCents: 18600,
					items: ['Ιατρική υπηρεσία εκτός απαλλαγής']
				}
			],
			items: [
				{
					itemId: ITEM,
					description: 'Ιατρική υπηρεσία εκτός απαλλαγής',
					documents: 3,
					quantity: 3,
					totalInCents: 18600
				},
				{
					itemId: null,
					description: 'Γραμμή με το χέρι',
					documents: 1,
					quantity: 1.5,
					totalInCents: 1000
				}
			],
			offices: [{ officeId: OFFICE, documents: 13, totalInCents: 53600 }],
			appointments: {
				withAppointment: { documents: 0, totalInCents: 0 },
				withoutAppointment: { documents: 13, totalInCents: 53600 }
			},
			comparison: { from: '2026-10-01', to: '2026-10-31', documents: 17, salesInCents: 73600 }
		});
	});

	it('🔴 D-W64-81 · D-W64-K1: a doctor without the marketplace’s licence reads `appointments: null`; no comparison asked reads `null`', () => {
		const read = mapTillReport(answer({ appointments: null, comparison: null }) as never);
		expect(read.appointments).toBeNull();
		expect(read.comparison).toBeNull();
	});

	it('🔴 D-W64-88 · U-65.6 (negative): an answer without its sales, credit notes, unit or period is no answer — it fails, never «0,00 €»', () => {
		for (const broken of [
			null,
			answer({ sales: null }),
			answer({ sales: { documents: -1, receipts: 0, invoices: 0, totalAmountInCents: 0 } }),
			answer({ credits: { documents: 0 } }),
			answer({ groupBy: 'week' }),
			answer({ from: '1 Νοεμβρίου' }),
			answer({ appointments: { withAppointment: { documents: 1 } } })
		]) {
			expect(() => mapTillReport(broken as never)).toThrow(/till report/u);
		}
	});

	it('U-65.6 (negative): a row of an unknown way, another unit’s shape, a fraction of a cent, an office that is no uuid, a word past its bound or a markup are dropped or kept as words', () => {
		const read = mapTillReport(
			answer({
				series: [
					{ unit: '2026-11', documents: 1, salesAmountInCents: 1, creditsAmountInCents: 0 },
					{ unit: '2026-11-02', documents: 1, salesAmountInCents: 10.5, creditsAmountInCents: 0 },
					{ unit: '2026-11-03', documents: 1, salesAmountInCents: 3000, creditsAmountInCents: 0 }
				],
				paymentMethods: [
					{ paymentMethod: 'bitcoin', documents: 1, totalAmountInCents: 100 },
					{ paymentMethod: 'cash', documents: 1, totalAmountInCents: 100 }
				],
				items: [
					{
						sourceErpItemId: 'x',
						description: '<img src=x onerror=alert(1)>',
						documents: 1,
						quantity: 1,
						totalAmountInCents: 1
					},
					{
						sourceErpItemId: null,
						description: 'x'.repeat(501),
						documents: 1,
						quantity: 1,
						totalAmountInCents: 1
					}
				],
				offices: [{ officeId: '../x', documents: 1, totalAmountInCents: 1 }]
			}) as never
		);
		expect(read.series.map((point) => point.unit)).toEqual(['2026-11-03']);
		expect(read.ways.map((way) => way.method)).toEqual(['cash']);
		expect(read.items).toEqual([
			{
				itemId: null,
				description: '<img src=x onerror=alert(1)>',
				documents: 1,
				quantity: 1,
				totalInCents: 1
			}
		]);
		expect(read.offices).toEqual([]);
	});

	it('🔴 D-W64-81 · D-W64-87: ONE read — its days, its unit, one office and both days of the comparison, or none of them; under `documents()`', async () => {
		const asked: URL[] = [];
		vi.stubGlobal(
			'fetch',
			vi.fn(async (input: string | URL | Request) => {
				asked.push(new URL(input instanceof Request ? input.url : String(input)));
				return new Response(JSON.stringify({ status: 'success', message: '', data: answer() }));
			})
		);
		await getTillReport({
			from: '2026-11-01',
			to: '2026-11-30',
			unit: 'day',
			officeId: OFFICE,
			compare: { from: '2026-10-01', to: '2026-10-14' }
		});
		await getTillReport({
			from: '2026-11-14',
			to: '2026-11-14',
			unit: 'day',
			officeId: null,
			compare: null
		});
		expect(asked.map((url) => url.pathname.replace(/^\/api\/v1/u, ''))).toEqual([
			TILL_REPORT_SUMMARY_PATH,
			TILL_REPORT_SUMMARY_PATH
		]);
		expect(asked.map((url) => Object.fromEntries(url.searchParams))).toEqual([
			{
				from: '2026-11-01',
				to: '2026-11-30',
				groupBy: 'day',
				officeId: OFFICE,
				compareFrom: '2026-10-01',
				compareTo: '2026-10-14'
			},
			{ from: '2026-11-14', to: '2026-11-14', groupBy: 'day' }
		]);
		const key = tillReportQuery({
			from: '2026-11-01',
			to: '2026-11-30',
			unit: 'day',
			officeId: null,
			compare: null
		}).queryKey;
		expect(key.slice(0, 3)).toEqual([...tillQueryKeys.documents(), 'report']);
	});
});
