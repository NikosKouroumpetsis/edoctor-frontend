import { describe, expect, it } from 'vitest';
import type { TillBranchFacts } from '$modules/till/api/branches';
import type { TillItemCatalogueEntry, TillProfileServiceChoice } from '$modules/till/api/items';
import type { TillOfficeMenuRow, TillPaymentMethodsFacts } from '$modules/till/api/payment-methods';
import type { TillProviderFacts } from '$modules/till/api/provider';
import type { TillSeriesFacts } from '$modules/till/api/series';
import { joinTillOffices, type TillOfficePlace } from '$modules/till/lib/offices';
import {
	isTillSetupNumberValid,
	isTillSetupOfficesComplete,
	isTillSetupSeriesComplete,
	isTillSetupSeriesReady,
	isTillSetupStarterReady,
	tillSetupEntryVatText,
	tillSetupExtras,
	tillSetupExtrasChoice,
	tillSetupFirstMissing,
	tillSetupItemsHaveText,
	tillSetupItemsKind,
	tillSetupMenuPlan,
	tillSetupMoreOpen,
	tillSetupMoveSeat,
	tillSetupNext,
	tillSetupNumbersStart,
	tillSetupOfficeProblems,
	tillSetupOfficesPlan,
	tillSetupOfficesStart,
	tillSetupPrevious,
	tillSetupPriceProblems,
	tillSetupProgress,
	tillSetupSeriesPlan,
	tillSetupSeriesRows,
	tillSetupStarterChoice,
	tillSetupToggleOffice,
	tillSetupVatText,
	tillSetupWaysChanged,
	tillSetupWaysStart,
	tillSetupWaysUnstored,
	type TillSetupReads
} from './index';

/*
 * Wave 6.1 · screen 97 «Οδηγός πρώτης ρύθμισης» (D-W61-A3, D-W61-A6 … AG): the wizard's rules. Made-up offices and series
 * of the prototype (`97-setup/setup.js` `OFF`, `SERIES`), ids of the server's shape.
 */

const KIFISIAS: TillOfficePlace = {
	id: '0199c000-0000-7000-8000-000000000101',
	title: 'Λεωφ. Κηφισίας 120',
	town: '115 26 Αθήνα',
	address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα'
};
const PATISION: TillOfficePlace = {
	id: '0199c000-0000-7000-8000-000000000102',
	title: 'Πατησίων 45',
	town: '106 81 Αθήνα',
	address: 'Πατησίων 45, 106 81 Αθήνα'
};
const branch = (officeId: string, number: number, extra: Partial<TillBranchFacts> = {}) => ({
	officeId,
	number,
	taxOffice: 'ΚΕ.ΦΟ.Δ.Ε. Αττικής',
	seat: number === 0,
	phone: null,
	officeOpen: true,
	...extra
});
const PROVIDER: TillProviderFacts = {
	account: 'e***a@example.gr',
	apiAccount: null,
	hasApiCode: false,
	verified: true,
	checkedAt: '2026-11-28T10:00:00.000Z',
	refusedAt: null,
	changedAt: '2026-11-28T10:00:00.000Z'
};
const PREFIX: Record<string, string> = {
	'11.2': 'ΑΠΥ',
	'2.1': 'ΤΠΥ',
	'11.4': 'ΠΣΛ',
	'5.2': 'ΠΤΜΣ',
	'11.1': 'ΑΛΠ',
	'1.1': 'ΤΙΠ'
};
let made = 0;
const series = (myDataType: string, extra: Partial<TillSeriesFacts> = {}): TillSeriesFacts => {
	made += 1;
	return {
		id: `0199c000-0000-7000-8000-${String(made).padStart(12, '0')}`,
		code: `${PREFIX[myDataType] ?? 'Χ'}-Α`,
		description: 'Σειρά',
		myDataType,
		isRetail: false,
		isInvoice: false,
		isCredit: false,
		isDefault: true,
		isStart: false,
		serviceOnly: false,
		nextNumber: 1,
		busy: false,
		createdAt: `2026-11-01T10:00:0${made % 10}.000Z`,
		archivedAt: null,
		lastDocument: null,
		...extra
	};
};
const SIX = () => ['11.2', '2.1', '11.4', '5.2', '11.1', '1.1'].map((kind) => series(kind));
const MENU: TillPaymentMethodsFacts = {
	rows: [{ method: 'cash', provider: null, priority: 1, enabled: true }],
	profile: ['cash', 'pos', 'iris']
};
/** 🔴 D-W62-1A: a menu as the checkout computes it (`bundle.office.paymentMethods`) — «Μετρητά» works. */
const WORKS: TillOfficeMenuRow[] = [
	{ method: 'cash', provider: null, priority: 1, enabled: true, configured: true }
];
/** `demo-doctor-both-counsellor`'s second office: only a card, its terminal gone — it OFFERS a way, none works. */
const CARD_ONLY: TillOfficeMenuRow[] = [
	{ method: 'pos', provider: 'viva', priority: 1, enabled: true, configured: false },
	{ method: 'cash', provider: null, priority: -1, enabled: true, configured: true }
];
/** 🔴 D-W62-1E: an office of the readiness — its till (`branchExists`) and whether its menu works. */
const fact = (officeId: string, payWorks: boolean, till = true) => ({
	officeId,
	till,
	series: till ? 6 : 0,
	payWorks
});
const DONE: TillSetupReads = {
	issuer: true,
	branches: [branch(KIFISIAS.id, 0)],
	provider: PROVIDER,
	series: { [KIFISIAS.id]: SIX() },
	items: 3,
	payments: { [KIFISIAS.id]: MENU },
	menus: { [KIFISIAS.id]: WORKS },
	offices: [fact(KIFISIAS.id, true)]
};

describe('🔴 D-W61-A3 · the first step missing (`w61-b10` §4)', () => {
	it.each<[string, Partial<TillSetupReads>, string]>([
		['no issuer', { issuer: false }, 'business'],
		['no till', { branches: [] }, 'offices'],
		[
			'a till without its tax office',
			{ branches: [branch(KIFISIAS.id, 0, { taxOffice: ' ' })] },
			'offices'
		],
		['no seat among the tills', { branches: [branch(KIFISIAS.id, 1, { seat: false })] }, 'offices'],
		[
			'a seat that waits for an office (its office went)',
			{ branches: [branch(KIFISIAS.id, 0, { officeOpen: false })] },
			'offices'
		],
		['no provider', { provider: null }, 'provider'],
		[
			'a provider whose last check failed',
			{ provider: { ...PROVIDER, verified: false } },
			'provider'
		],
		['an office without its six', { series: { [KIFISIAS.id]: SIX().slice(0, 5) } }, 'series'],
		['no item', { items: 0 }, 'items'],
		// Rewrites «D-W62-1A: a menu in which no way works / … switched off or hidden / no menu ⇒ pay» (each till's menu read
		// from its bundle) by D-W62-1E (card w62-w1 γύρος 4): the step is the server's readiness — ONE office with a till
		// whose menu works (96's ✓); the menus no longer judge it.
		[
			'🔴 D-W62-1E: the office with a till takes no payment (its menu works nowhere)',
			{ offices: [fact(KIFISIAS.id, false)] },
			'pay'
		],
		[
			'🔴 D-W62-1E: no office with a till — a menu that works by «Μετρητά» (D-63) counts for nothing',
			{ offices: [fact(KIFISIAS.id, true, false)] },
			'pay'
		],
		['🔴 D-W62-1E: the readiness names no office', { offices: [] }, 'pay'],
		[
			'🔴 D-W62-1E: a menu read that works nowhere does not hold back an office that takes payment',
			{ menus: { [KIFISIAS.id]: CARD_ONLY } },
			'done'
		],
		['everything there', {}, 'done']
	])('D-W61-A3: %s ⇒ %s', (_, change, expected) => {
		expect(tillSetupFirstMissing({ ...DONE, ...change })).toBe(expected);
	});

	it('D-W61-A3: a read it needs on its way ⇒ `null` (the wizard waits); one it does not need yet never holds it back', () => {
		expect(tillSetupFirstMissing({ ...DONE, issuer: undefined })).toBeNull();
		expect(tillSetupFirstMissing({ ...DONE, provider: undefined })).toBeNull();
		expect(tillSetupFirstMissing({ ...DONE, payments: undefined })).toBeNull();
		expect(tillSetupFirstMissing({ ...DONE, menus: undefined })).toBeNull();
		expect(tillSetupFirstMissing({ ...DONE, offices: undefined })).toBeNull();
		// No issuer: the first step is known whatever else is still on its way.
		expect(
			tillSetupFirstMissing({
				issuer: false,
				branches: undefined,
				provider: undefined,
				series: undefined,
				items: undefined,
				payments: undefined,
				menus: undefined,
				offices: undefined
			})
		).toBe('business');
	});

	// Rewrites «… or without a menu, is missing too» (every till's menu) by D-W62-1E (card w62-w1 γύρος 4): the ways of
	// payment are missing only while NO office with a till takes payment.
	it('D-W61-A3 · D-W62-1E: two offices — the second without its six is missing too; the ways only while neither takes payment', () => {
		const two: TillSetupReads = {
			...DONE,
			branches: [branch(KIFISIAS.id, 0), branch(PATISION.id, 1)],
			series: { [KIFISIAS.id]: SIX(), [PATISION.id]: [] },
			payments: { [KIFISIAS.id]: MENU, [PATISION.id]: MENU },
			menus: { [KIFISIAS.id]: WORKS, [PATISION.id]: WORKS },
			offices: [fact(KIFISIAS.id, true), fact(PATISION.id, true)]
		};
		expect(tillSetupFirstMissing(two)).toBe('series');
		const six = { [KIFISIAS.id]: SIX(), [PATISION.id]: SIX() };
		expect(
			tillSetupFirstMissing({
				...two,
				series: six,
				offices: [fact(KIFISIAS.id, false), fact(PATISION.id, false)]
			})
		).toBe('pay');
	});

	// Rewrites «D-W62-1A (both ways): judged by what works — the second of two offices does not work ⇒ missing» by D-W62-1E
	// (card w62-w1 γύρος 4): one office with a till that takes payment is enough (96's ✓, the server's readiness).
	it('🔴 D-W62-1E (both ways): the step is the readiness — one office with a till that takes payment is enough; none ⇒ missing', () => {
		const offered: TillPaymentMethodsFacts = {
			rows: [{ method: 'pos', provider: 'viva', priority: 1, enabled: true }],
			profile: []
		};
		const both = {
			...DONE,
			branches: [branch(KIFISIAS.id, 0), branch(PATISION.id, 1)],
			series: { [KIFISIAS.id]: SIX(), [PATISION.id]: SIX() },
			payments: { [KIFISIAS.id]: MENU, [PATISION.id]: offered },
			menus: { [KIFISIAS.id]: WORKS, [PATISION.id]: CARD_ONLY }
		};
		// `both-counsellor`: the seat takes payment, the second office (a card without its terminal) does not ⇒ done.
		expect(
			tillSetupFirstMissing({
				...both,
				offices: [fact(KIFISIAS.id, true), fact(PATISION.id, false)]
			})
		).toBe('done');
		// Only the second office takes payment ⇒ done too.
		expect(
			tillSetupFirstMissing({
				...both,
				offices: [fact(KIFISIAS.id, false), fact(PATISION.id, true)]
			})
		).toBe('done');
		// Neither ⇒ the step is missing.
		expect(
			tillSetupFirstMissing({
				...both,
				offices: [fact(KIFISIAS.id, false), fact(PATISION.id, false)]
			})
		).toBe('pay');
		// Nothing stored yet, the office's till takes payment by «Μετρητά» (D-63, R2-2 accepted) ⇒ the end opens.
		expect(
			tillSetupFirstMissing({
				...DONE,
				payments: { [KIFISIAS.id]: { rows: [], profile: ['cash', 'pos', 'iris'] } }
			})
		).toBe('done');
	});
});

describe('🔴 D-W61-A6 · six steps in three stages (`setup.js` `STEPS`, `bar`)', () => {
	it('D-W61-A6: the stage of each step and how far into it — 2 / 3 / 1 steps', () => {
		expect(tillSetupProgress('business')).toEqual({ stage: 0, fill: 0.5 });
		expect(tillSetupProgress('offices')).toEqual({ stage: 0, fill: 1 });
		expect(tillSetupProgress('provider').stage).toBe(1);
		expect(tillSetupProgress('series').fill).toBeCloseTo(2 / 3);
		expect(tillSetupProgress('items')).toEqual({ stage: 1, fill: 1 });
		expect(tillSetupProgress('pay')).toEqual({ stage: 2, fill: 1 });
	});

	it('D-W61-A6: «Επόμενο» and «Πίσω» — the end after the last, none before the first', () => {
		expect(tillSetupNext('business')).toBe('offices');
		expect(tillSetupNext('pay')).toBe('done');
		expect(tillSetupPrevious('offices')).toBe('business');
		expect(tillSetupPrevious('business')).toBeNull();
	});
});

describe('🔴 D-W61-A8 · step 2, the offices (100’s rules)', () => {
	it('D-W61-A8: one office — chosen, the seat, number 0; «Δ.Ο.Υ.» needed; a POST with 0 and no phone', () => {
		const offices = joinTillOffices([KIFISIAS], []);
		const start = tillSetupOfficesStart(offices);
		expect(start.seat).toBe(KIFISIAS.id);
		expect(start.values[KIFISIAS.id]).toMatchObject({ chosen: true, taxOffice: '' });
		expect(isTillSetupOfficesComplete(offices, start)).toBe(false);
		expect(tillSetupOfficeProblems(offices, start, KIFISIAS.id, true).taxOffice).toBe('missing');
		const typed = {
			...start,
			values: { [KIFISIAS.id]: { ...start.values[KIFISIAS.id], taxOffice: ' Α΄ Αθηνών ' } }
		};
		expect(isTillSetupOfficesComplete(offices, typed)).toBe(true);
		expect(tillSetupOfficesPlan(offices, typed)).toEqual([
			{
				kind: 'create',
				input: { officeId: KIFISIAS.id, number: 0, taxOffice: 'Α΄ Αθηνών', phone: null }
			}
		]);
	});

	it('D-W61-A8 · D-W61-32: two new offices — the seat first (0), the other with its number; «Ορισμός ως έδρα» moves the 0', () => {
		const offices = joinTillOffices([KIFISIAS, PATISION], []);
		const start = tillSetupOfficesStart(offices);
		const values = {
			[KIFISIAS.id]: { chosen: true, taxOffice: 'ΚΕ.ΦΟ.Δ.Ε.', number: '1' },
			[PATISION.id]: { chosen: true, taxOffice: 'ΚΕ.ΦΟ.Δ.Ε.', number: '2' }
		};
		expect(tillSetupOfficesPlan(offices, { values, seat: KIFISIAS.id })).toEqual([
			{
				kind: 'create',
				input: { officeId: KIFISIAS.id, number: 0, taxOffice: 'ΚΕ.ΦΟ.Δ.Ε.', phone: null }
			},
			{
				kind: 'create',
				input: { officeId: PATISION.id, number: 2, taxOffice: 'ΚΕ.ΦΟ.Δ.Ε.', phone: null }
			}
		]);
		expect(tillSetupOfficesPlan(offices, { values, seat: PATISION.id })).toEqual([
			{
				kind: 'create',
				input: { officeId: PATISION.id, number: 0, taxOffice: 'ΚΕ.ΦΟ.Δ.Ε.', phone: null }
			},
			{
				kind: 'create',
				input: { officeId: KIFISIAS.id, number: 1, taxOffice: 'ΚΕ.ΦΟ.Δ.Ε.', phone: null }
			}
		]);
		expect([start.values[KIFISIAS.id].number, start.values[PATISION.id].number]).toEqual([
			'0',
			'1'
		]);
		// «Ορισμός ως έδρα»: the 0 goes with the seat, its number to the one that was.
		const moved = tillSetupMoveSeat(offices, start, PATISION.id);
		expect(moved.seat).toBe(PATISION.id);
		expect([moved.values[KIFISIAS.id].number, moved.values[PATISION.id].number]).toEqual([
			'1',
			'0'
		]);
	});

	it('D-W61-A8 (negative): a number another chosen office holds, the seat’s 0, or none typed — nothing is sent', () => {
		const offices = joinTillOffices([KIFISIAS, PATISION], []);
		const values = (number: string) => ({
			values: {
				[KIFISIAS.id]: { chosen: true, taxOffice: 'Δ.Ο.Υ.', number: '' },
				[PATISION.id]: { chosen: true, taxOffice: 'Δ.Ο.Υ.', number }
			},
			seat: KIFISIAS.id
		});
		expect(tillSetupOfficeProblems(offices, values('0'), PATISION.id, false).number).toBe('taken');
		expect(tillSetupOfficeProblems(offices, values(''), PATISION.id, false).number).toBeNull();
		expect(tillSetupOfficeProblems(offices, values(''), PATISION.id, true).number).toBe('missing');
		expect(tillSetupOfficesPlan(offices, values('0'))).toEqual([]);
		expect(tillSetupOfficesPlan(offices, values(''))).toEqual([]);
	});

	it('D-W61-A8: existing tills — only what changed (`PATCH`), and the seat moved last; an office with a till never leaves', () => {
		const offices = joinTillOffices(
			[KIFISIAS, PATISION],
			[branch(KIFISIAS.id, 0), branch(PATISION.id, 3)]
		);
		const start = tillSetupOfficesStart(offices);
		expect(tillSetupOfficesPlan(offices, start)).toEqual([]);
		expect(tillSetupToggleOffice(offices, start, PATISION.id)).toBe(start);
		const moved = {
			values: { ...start.values, [KIFISIAS.id]: { ...start.values[KIFISIAS.id], number: '4' } },
			seat: PATISION.id
		};
		expect(tillSetupOfficesPlan(offices, moved)).toEqual([
			{ kind: 'update', officeId: KIFISIAS.id, change: { number: 4 } },
			{ kind: 'seat', officeId: PATISION.id }
		]);
	});

	it('🔴 D-W61-A8 · D-W61-33 / 3C: the seat moved from a till there is to a new office — no number swapped, the new till at the next free, then the seat moved to it (every number kept)', () => {
		const offices = joinTillOffices([KIFISIAS, PATISION], [branch(KIFISIAS.id, 0)]);
		const start = tillSetupOfficesStart(offices);
		expect(start.values[PATISION.id].number).toBe('1');
		const moved = tillSetupMoveSeat(offices, start, PATISION.id);
		expect(moved.values).toBe(start.values);
		expect(tillSetupOfficeProblems(offices, moved, KIFISIAS.id, true)).toEqual({
			taxOffice: null,
			number: null
		});
		const typed = {
			...moved,
			values: {
				...moved.values,
				[PATISION.id]: { ...moved.values[PATISION.id], taxOffice: 'Δ.Ο.Υ.' }
			}
		};
		expect(tillSetupOfficesPlan(offices, typed)).toEqual([
			{
				kind: 'create',
				input: { officeId: PATISION.id, number: 1, taxOffice: 'Δ.Ο.Υ.', phone: null }
			},
			{ kind: 'seat', officeId: PATISION.id }
		]);
	});

	it('D-W61-A8: a new office left out writes nothing; the seat passes to one still chosen; none chosen ⇒ not complete', () => {
		const offices = joinTillOffices([KIFISIAS, PATISION], []);
		const start = tillSetupOfficesStart(offices);
		const out = tillSetupToggleOffice(offices, start, KIFISIAS.id);
		expect(out.seat).toBe(PATISION.id);
		const none = tillSetupToggleOffice(offices, out, PATISION.id);
		expect(none.seat).toBeNull();
		expect(isTillSetupOfficesComplete(offices, none)).toBe(false);
	});
});

describe('🔴 D-W61-AA · D-W61-A0 · step 4, the series', () => {
	it('D-W61-AA: the six in the prototype’s order; a kind not made yet ⇒ none (the server names it); the default of a kind', () => {
		const second = series('11.2', { isDefault: false, createdAt: '2026-11-02T10:00:00.000Z' });
		const rows = tillSetupSeriesRows([second, series('11.2'), series('2.1')]);
		expect(rows.map((row) => row.kind)).toEqual(['11.2', '2.1', '11.4', '5.2', '11.1', '1.1']);
		expect(rows[0].series?.isDefault).toBe(true);
		expect(rows[2].series).toBeNull();
		expect(rows.map((row) => row.numbered)).toEqual([true, true, false, false, false, false]);
		expect(isTillSetupSeriesComplete(SIX())).toBe(true);
		expect(isTillSetupSeriesComplete(SIX().slice(1))).toBe(false);
	});

	it('D-W61-A0: a series that issued or that a card payment holds keeps its numbering — no field', () => {
		const rows = tillSetupSeriesRows([
			series('11.2', { lastDocument: { kind: 'receipt', issuedAt: '2026-11-10T10:00:00.000Z' } }),
			series('2.1', { busy: true })
		]);
		expect(rows[0].numbered).toBe(false);
		expect(rows[1].numbered).toBe(false);
	});

	it('D-W61-A0: «Συνεχίζει από» starts at the next number; only a number that changed is sent; one bootstrap per office', () => {
		const list = { [KIFISIAS.id]: SIX(), [PATISION.id]: [] };
		const start = tillSetupNumbersStart([KIFISIAS.id, PATISION.id], list);
		expect(start[KIFISIAS.id]).toEqual({ '11.2': '1', '2.1': '1' });
		expect(tillSetupSeriesPlan([KIFISIAS.id, PATISION.id], list, false, start)).toEqual([
			{ officeId: PATISION.id }
		]);
		const typed = {
			...start,
			[KIFISIAS.id]: { '11.2': '129', '2.1': '1' },
			[PATISION.id]: { '11.2': '1', '2.1': '15' }
		};
		expect(tillSetupSeriesPlan([KIFISIAS.id, PATISION.id], list, true, typed)).toEqual([
			{ officeId: KIFISIAS.id, startNumbers: { '11.2': 129 } },
			{ officeId: PATISION.id, startNumbers: { '2.1': 15 } }
		]);
	});

	it('D-W61-A0 (negative): 0, an eighth digit, a letter, empty — «Επόμενο» locked, nothing sent', () => {
		for (const bad of ['0', '12345678', '12a', '', '-1', '1.5'])
			expect(isTillSetupNumberValid(bad)).toBe(false);
		expect(isTillSetupNumberValid('9999999')).toBe(true);
		const list = { [KIFISIAS.id]: SIX() };
		const typed = { [KIFISIAS.id]: { '11.2': '0', '2.1': '1' } };
		expect(isTillSetupSeriesReady([KIFISIAS.id], list, true, typed)).toBe(false);
		expect(tillSetupSeriesPlan([KIFISIAS.id], list, true, typed)).toEqual([]);
		// Without «Συνεχίζω την αρίθμηση» what was typed is never read.
		expect(isTillSetupSeriesReady([KIFISIAS.id], list, false, typed)).toBe(true);
	});
});

describe('🔴 D-W61-AB · D-W61-A1 · step 5, the items', () => {
	const service = (priceInCents: number): TillProfileServiceChoice => ({
		id: '0199c000-0000-7000-8000-00000000c001',
		title: 'Επίσκεψη',
		priceInCents,
		item: null
	});
	const entry = (
		code: TillItemCatalogueEntry['code'],
		vatRate: 24 | 0 = 0
	): TillItemCatalogueEntry => ({
		code,
		description: `Είδος ${code}`,
		type: code === 'consumables' ? 'good' : 'service',
		vatRate,
		vatExemption: vatRate === 0 ? 7 : null
	});
	const CATALOGUE = [
		entry('visit'),
		entry('opinion'),
		entry('consumables', 24),
		entry('taxed-service', 24)
	];

	it('D-W61-AB: a profile with a priced service ⇒ its services; the till’s licence alone, or no price ⇒ the starter items', () => {
		expect(tillSetupItemsKind(false, [service(6000)])).toBe('services');
		expect(tillSetupItemsKind(false, [service(0)])).toBe('starter');
		expect(tillSetupItemsKind(false, [])).toBe('starter');
		expect(tillSetupItemsKind(true, [service(6000)])).toBe('starter');
	});

	it('D-W61-AB: «Άλλα συνηθισμένα» — «Γνωμάτευση» and «Αναλώσιμα» of the server’s catalogue, never another; ticked codes only', () => {
		expect(tillSetupExtras(CATALOGUE).map((known) => known.code)).toEqual([
			'opinion',
			'consumables'
		]);
		expect(tillSetupExtrasChoice(tillSetupExtras(CATALOGUE), ['consumables', 'visit'])).toEqual({
			codes: ['consumables']
		});
		expect(tillSetupExtrasChoice(tillSetupExtras(CATALOGUE), [])).toBeNull();
	});

	it('D-W61-A1: the starter items — every code, the priced ones in cents; one price above 0 at least', () => {
		expect(isTillSetupStarterReady(CATALOGUE, {})).toBe(false);
		expect(isTillSetupStarterReady(CATALOGUE, { visit: '0' })).toBe(false);
		expect(isTillSetupStarterReady(CATALOGUE, { visit: '60' })).toBe(true);
		expect(
			tillSetupStarterChoice(CATALOGUE, { visit: '60', opinion: '30,50', consumables: '' })
		).toEqual({
			codes: ['visit', 'opinion', 'consumables', 'taxed-service'],
			prices: [
				{ code: 'visit', totalInCents: 6000 },
				{ code: 'opinion', totalInCents: 3050 }
			]
		});
	});

	it('D-W61-0A (negative): a price that is no amount stops the step — nothing sent', () => {
		for (const bad of ['60,505', '-5', '1e3', '6.0.0']) {
			expect(tillSetupPriceProblems(CATALOGUE, { visit: bad })).toEqual(['visit']);
			expect(tillSetupStarterChoice(CATALOGUE, { visit: bad })).toBeNull();
			// «Επόμενο» lights up by the good one; pressed, the bad one is said and nothing is sent.
			expect(isTillSetupStarterReady(CATALOGUE, { visit: bad, opinion: '30' })).toBe(true);
			expect(tillSetupStarterChoice(CATALOGUE, { visit: bad, opinion: '30' })).toBeNull();
		}
		expect(tillSetupStarterChoice([], { visit: '60' })).toBeNull();
	});

	it('🔴 U-253: the VAT line of the services and of a starter item, by the specialty and the scheme', () => {
		const reference = { exemptions: [], reducedRates: { 24: 17 } };
		expect(tillSetupVatText({ vatRate: 0, vatExemption: 7, regime: 'standard' }, null, 'el')).toBe(
			'Χωρίς ΦΠΑ (άρθρο 22), όπως ισχύει για την ειδικότητά σας. Το αλλάζετε στις «Ρυθμίσεις ταμείου».'
		);
		expect(tillSetupVatText({ vatRate: 24, vatExemption: null, regime: null }, null, 'el')).toBe(
			'Με ΦΠΑ 24 %, όπως ισχύει για την ειδικότητά σας. Το αλλάζετε στις «Ρυθμίσεις ταμείου».'
		);
		expect(
			tillSetupVatText({ vatRate: 24, vatExemption: null, regime: 'reduced' }, reference, 'el')
		).toContain('(στις αποδείξεις σας 17 %)');
		expect(tillSetupVatText({ vatRate: 24, vatExemption: null, regime: 'zero' }, null, 'el')).toBe(
			'Χωρίς ΦΠΑ, με το ειδικό καθεστώς σας.'
		);
		expect(tillSetupEntryVatText(entry('visit'), 'el')).toBe('Χωρίς ΦΠΑ (άρθρο 22)');
		expect(tillSetupEntryVatText(entry('consumables', 24), 'el')).toBe('ΦΠΑ 24 %');
		expect(tillSetupEntryVatText({ ...entry('visit'), vatExemption: 27 }, 'el')).toBe('Χωρίς ΦΠΑ');
		expect(tillSetupItemsHaveText(1, 'el')).toBe('Έχετε ήδη 1 είδος');
		expect(tillSetupItemsHaveText(4, 'en')).toBe('You already have 4 items');
	});
});

describe('🔴 D-W61-AC · D-W61-AG · D-W61-A2 · step 6, the ways of payment', () => {
	it('D-W61-AC: a stored menu’s ways; else what the profile declares; else «Μετρητά»', () => {
		expect(tillSetupWaysStart(MENU)).toEqual(['cash']);
		expect(tillSetupWaysStart({ rows: [], profile: ['cash', 'pos', 'iris'] })).toEqual([
			'cash',
			'pos',
			'iris'
		]);
		expect(tillSetupWaysStart({ rows: [], profile: [] })).toEqual(['cash']);
		expect(tillSetupWaysStart(null)).toEqual(['cash']);
		expect(tillSetupMoreOpen(['cash', 'check'])).toBe(true);
		expect(tillSetupMoreOpen(['cash', 'pos'])).toBe(false);
		expect(tillSetupWaysChanged(['cash', 'pos'], ['pos', 'cash'])).toBe(false);
		expect(tillSetupWaysChanged(['cash'], ['cash', 'check'])).toBe(true);
	});

	// Rewrites the source of «without a terminal» by D-W62-1D (card w62-w1 γύρος 3): `configured` of the menu as the checkout
	// computes it (`working`, 120's rule), no longer «a stored row names a provider»; the meaning of D-W61-AG is the same.
	it('🔴 D-W61-AG · D-W62-1D: a card or IRIS without a terminal — not stored, «Μετρητά» with it, the end says where it is set', () => {
		const fresh: TillPaymentMethodsFacts = { rows: [], profile: ['cash', 'pos', 'iris'] };
		// Nothing stored: «Μετρητά» by default (D-63), the card and IRIS of Viva not set up.
		const working: TillOfficeMenuRow[] = [
			...WORKS,
			{ method: 'pos', provider: 'viva', priority: -1, enabled: true, configured: false },
			{ method: 'iris', provider: 'viva', priority: -1, enabled: true, configured: false }
		];
		expect(tillSetupMenuPlan(fresh, working, ['pos', 'iris'])).toEqual([
			{ method: 'cash', provider: null, enabled: true, priority: 1 }
		]);
		expect(tillSetupWaysUnstored(working, ['pos'])).toBe(true);
		expect(tillSetupWaysUnstored(null, ['iris'])).toBe(true);
		expect(tillSetupWaysUnstored(working, ['cash', 'check'])).toBe(false);
		expect(tillSetupMenuPlan(fresh, working, ['cash', 'deposit', 'check', 'credit'])).toEqual([
			{ method: 'cash', provider: null, enabled: true, priority: 1 },
			{ method: 'deposit', provider: null, enabled: true, priority: 2 },
			{ method: 'check', provider: null, enabled: true, priority: 3 },
			{ method: 'credit', provider: null, enabled: true, priority: 4 }
		]);
	});

	it('D-W61-A2 · D-W62-1D: a terminal set up stays, switched by its card; a way the step does not show stays as stored', () => {
		const stored: TillPaymentMethodsFacts = {
			rows: [
				{ method: 'pos', provider: 'viva', priority: 1, enabled: true },
				{ method: 'web-banking', provider: null, priority: 2, enabled: false }
			],
			profile: []
		};
		const working: TillOfficeMenuRow[] = [
			{ method: 'pos', provider: 'viva', priority: 1, enabled: true, configured: true },
			{ method: 'web-banking', provider: null, priority: 2, enabled: false, configured: true }
		];
		expect(tillSetupWaysUnstored(working, ['pos'])).toBe(false);
		expect(tillSetupMenuPlan(stored, working, ['cash'])).toEqual([
			{ method: 'cash', provider: null, enabled: true, priority: 1 },
			{ method: 'pos', provider: 'viva', enabled: false, priority: 2 },
			{ method: 'web-banking', provider: null, enabled: false, priority: 3 }
		]);
	});

	it('🔴 D-W62-1D (`w62-w1` R2-4): the seat stored only a card, its terminal went — «Ολοκλήρωση» unchanged sends «Μετρητά» too (no 422), the end says where the terminal is set', () => {
		const stored: TillPaymentMethodsFacts = {
			rows: [{ method: 'pos', provider: 'viva', priority: 1, enabled: true }],
			profile: []
		};
		// The step starts from what the stored menu offers: «Κάρτα».
		expect(tillSetupWaysStart(stored)).toEqual(['pos']);
		expect(tillSetupWaysUnstored(CARD_ONLY, ['pos'])).toBe(true);
		expect(tillSetupMenuPlan(stored, CARD_ONLY, ['pos'])).toEqual([
			{ method: 'cash', provider: null, enabled: true, priority: 1 }
		]);
	});

	it('🔴 D-W62-1D (negative): a provider on a stored row is no terminal — and a terminal set up needs no stored row', () => {
		const viva: TillPaymentMethodsFacts = {
			rows: [{ method: 'pos', provider: 'viva', priority: 1, enabled: true }],
			profile: []
		};
		// A stored provider whose terminal is not set up: not stored again, «Μετρητά» with the card.
		expect(tillSetupMenuPlan(viva, CARD_ONLY, ['cash', 'pos'])).toEqual([
			{ method: 'cash', provider: null, enabled: true, priority: 1 }
		]);
		// Nothing stored yet, the office's Viva set up (the bundle's default row): the card is stored, no «Μετρητά» added.
		const setUp: TillOfficeMenuRow[] = [
			{ method: 'pos', provider: 'viva', priority: 2, enabled: true, configured: true }
		];
		expect(tillSetupWaysUnstored(setUp, ['pos'])).toBe(false);
		expect(tillSetupMenuPlan({ rows: [], profile: ['pos'] }, setUp, ['pos'])).toEqual([
			{ method: 'pos', provider: 'viva', enabled: true, priority: 1 }
		]);
	});

	it('D-W61-A2 (negative): nothing chosen offers nothing — no menu at all (the server would answer 422)', () => {
		expect(tillSetupMenuPlan({ rows: [], profile: [] }, null, [])).toEqual([]);
	});
});
