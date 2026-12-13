import { describe, expect, it } from 'vitest';
import {
	mapTillReadiness,
	mapTillReadinessOffices,
	tillReadinessOfficesQuery,
	tillReadinessQuery
} from './index';

describe('the till’s own reading of the readiness (wave 6.1, D-W61-2G, D-W61-2I)', () => {
	it('🔴 D-W61-2I (the orchestrator’s measure: a till not set up): only the till’s blockers, each once, in the server’s order', () => {
		expect(
			mapTillReadiness({
				blockers: [
					{ code: 'MARKETPLACE_LICENSE_INACTIVE' },
					{ code: 'ERP_ISSUER_MISSING' },
					{ code: 'ERP_SERIES_MISSING' },
					{ code: 'ESP_MISSING' },
					{ code: 'PAYMENTS_SETUP_MISSING' },
					{ code: 'ERP_ISSUER_MISSING' },
					{ code: 'APPOINTMENT_INTENT_MISSING' }
				]
			} as never)
		).toEqual({
			blockers: [
				'ERP_ISSUER_MISSING',
				'ERP_SERIES_MISSING',
				'ESP_MISSING',
				'PAYMENTS_SETUP_MISSING'
			]
		});
	});

	it('U-65.6 (negative): a broken answer blocks nothing it did not name — no list, a code that is no word, a word of nobody’s', () => {
		expect(mapTillReadiness(null)).toEqual({ blockers: [] });
		expect(mapTillReadiness({ blockers: 'ERP_ISSUER_MISSING' } as never)).toEqual({ blockers: [] });
		expect(
			mapTillReadiness({
				blockers: [null, { code: 7 }, { code: '<script>' }, { code: 'ERP_ISSUER_missing' }]
			} as never)
		).toEqual({ blockers: [] });
	});

	it('the query is the till’s own (one root), personal, read again when the page comes back to the front', () => {
		const options = tillReadinessQuery();
		expect(options.queryKey).toEqual(['till', 'readiness']);
		expect(options.meta).toEqual({ personal: true });
		expect(options.refetchOnWindowFocus).toBe('always');
	});
});

describe('🔴 D-W61-B0 · the till’s home reads each office’s till (wave 6.1, screen 96, card w61-w11)', () => {
	const A = '0199a0d0-0000-7000-8000-0000000000b1';
	const B = '0199a0d0-0000-7000-8000-0000000000b2';

	it('🔴 D-W61-B0: the blockers as 98 reads them and `facts.payments.offices` — the till and its active series, in the doctor’s order', () => {
		expect(
			mapTillReadinessOffices({
				blockers: [{ code: 'ESP_UNVERIFIED' }, { code: 'MARKETPLACE_LICENSE_INACTIVE' }],
				facts: {
					payments: {
						setupExists: true,
						offices: [
							{ officeId: A, branchExists: true, activeSeriesCount: 6 },
							{ officeId: B, branchExists: false, activeSeriesCount: 0 }
						]
					}
				}
			} as never)
		).toEqual({
			blockers: ['ESP_UNVERIFIED'],
			// Widened by D-W62-18 (card w62-w1): each office's menu works unless the server says `false` (absent here).
			offices: [
				{ officeId: A, till: true, series: 6, payWorks: true },
				{ officeId: B, till: false, series: 0, payWorks: true }
			]
		});
	});

	it('🔴 D-W62-18 (`w62-b1` γύρος 2): `workingPaymentMethodExists` of each office — only the server’s own `false` says its menu does not work (98’s dot); `true`, absent or anything else is no dot', () => {
		const C = '0199a0d0-0000-7000-8000-0000000000b3';
		const D = '0199a0d0-0000-7000-8000-0000000000b4';
		expect(
			mapTillReadinessOffices({
				blockers: [],
				facts: {
					payments: {
						offices: [
							{
								officeId: A,
								branchExists: true,
								activeSeriesCount: 6,
								workingPaymentMethodExists: true
							},
							{
								officeId: B,
								branchExists: true,
								activeSeriesCount: 0,
								workingPaymentMethodExists: false
							},
							{ officeId: C, branchExists: true, activeSeriesCount: 1 },
							{
								officeId: D,
								branchExists: true,
								activeSeriesCount: 1,
								workingPaymentMethodExists: 'no'
							}
						]
					}
				}
			} as never).offices.map((office) => [office.officeId, office.payWorks])
		).toEqual([
			[A, true],
			[B, false],
			[C, true],
			[D, true]
		]);
	});

	it('U-65.6 (negative): no server id, an office twice, a till that is no `true`, a count that is no whole number — none or 0; a broken answer is no office', () => {
		expect(
			mapTillReadinessOffices({
				blockers: [],
				facts: {
					payments: {
						offices: [
							{ officeId: 'Κηφισίας 120', branchExists: true, activeSeriesCount: 1 },
							{ officeId: A, branchExists: 'yes', activeSeriesCount: 2.5 },
							{ officeId: A, branchExists: true, activeSeriesCount: 9 },
							{ officeId: B, branchExists: true, activeSeriesCount: -3 },
							null
						]
					}
				}
			} as never)
		).toEqual({
			blockers: [],
			offices: [
				{ officeId: A, till: false, series: 0, payWorks: true },
				{ officeId: B, till: true, series: 0, payWorks: true }
			]
		});
		expect(mapTillReadinessOffices(null)).toEqual({ blockers: [], offices: [] });
		expect(
			mapTillReadinessOffices({ blockers: [], facts: { payments: { offices: 'x' } } } as never)
		).toEqual({
			blockers: [],
			offices: []
		});
	});

	// Widened by D-W62-18 (card w62-w1): «Ρυθμίσεις ταμείου» (98) reads this one too, for the dot of «Τρόποι πληρωμής»; its
	// blockers are `mapTillReadiness`'s, unchanged.
	it('🔴 D-W61-B0: one read for the page, under the readiness’ root (what makes one old makes both), personal, read again at the front; 98’s reader unchanged', () => {
		const options = tillReadinessOfficesQuery();
		expect(options.queryKey).toEqual(['till', 'readiness', 'offices']);
		expect(options.meta).toEqual({ personal: true });
		expect(options.refetchOnWindowFocus).toBe('always');
		expect(mapTillReadiness({ blockers: [{ code: 'ESP_MISSING' }] } as never)).toEqual({
			blockers: ['ESP_MISSING']
		});
	});
});

describe('🔴 D-W63-04 · each office’s printers in the readiness (wave 6.3, screen 124, card w63-w1)', () => {
	const A = '0199a0d0-0000-7000-8000-0000000000b1';
	const B = '0199a0d0-0000-7000-8000-0000000000b2';
	const C = '0199a0d0-0000-7000-8000-0000000000b3';
	const office = (officeId: string, printerAttention: unknown) => ({
		officeId,
		branchExists: true,
		activeSeriesCount: 6,
		workingPaymentMethodExists: true,
		printerAttention
	});

	it('🔴 D-W63-04: `printerAttention` of each office — there only with the server’s own `true` (98’s dot); `false`, absent or anything else is none; never a blocker', () => {
		const { blockers, offices } = mapTillReadinessOffices({
			blockers: [],
			facts: {
				payments: {
					setupExists: true,
					offices: [office(A, true), office(B, false), office(C, 'true')]
				}
			}
		} as never);
		expect(blockers).toEqual([]);
		expect(offices).toEqual([
			{ officeId: A, till: true, series: 6, payWorks: true, printerAttention: true },
			{ officeId: B, till: true, series: 6, payWorks: true },
			{ officeId: C, till: true, series: 6, payWorks: true }
		]);
	});
});
