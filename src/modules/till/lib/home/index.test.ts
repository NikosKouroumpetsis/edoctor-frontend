import { describe, expect, it } from 'vitest';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';
import {
	tillHomeAttentionLine,
	tillHomeAttentionTitle,
	tillHomeCartLine,
	tillHomeClock,
	tillHomeCustomer,
	tillHomeDateLabel,
	tillHomeDay,
	tillHomeNeedsSetup,
	tillHomeOffice,
	tillHomeOfficeChoices,
	tillHomeOffices,
	tillHomeOpenFacts,
	tillHomePayOffice,
	tillHomeProviderNeedsCheck,
	tillHomeProviderNotice,
	tillHomeReceiptLine,
	tillHomeReceiptsText,
	tillHomeMenuWays,
	tillHomeSetupReadyLine,
	tillHomeSetupRows,
	tillHomeUnbilledLine,
	tillHomeWayLabel,
	tillHomeWhen
} from './index';

/*
 * 🔴 Wave 6.1 · screen 96 «Ταμείο» (card w61-w11; D-W61-B5 … B8, U-251.3): the rules of the tab's home — made-up offices
 * and figures, ids tied to no doctor.
 */

const A = '0199a0d0-0000-7000-8000-0000000000b1';
const B = '0199a0d0-0000-7000-8000-0000000000b2';
const C = '0199a0d0-0000-7000-8000-0000000000b3';
const place = (id: string, title: string) => ({
	id,
	title,
	town: '115 26 Αθήνα',
	address: `${title}, 115 26 Αθήνα`
});
const PLACES = [place(A, 'Κηφισίας 120'), place(B, 'Πατησίων 45'), place(C, 'Γλυφάδας 3')];
// Saturday 14 November 2026, 12:40 in Athens (10:40 UTC) — the prototype's day.
const NOW = Date.parse('2026-11-14T10:40:00.000Z');
const DAY = '2026-11-14';
/** The language's own spaces (a no-break one before «€») read as one. */
const words = (value: string) => value.replace(/\s/gu, ' ');

describe('🔴 D-W61-B5 · the day and the office of this device (wave 6.1, screen 96)', () => {
	it('the platform’s today, on the Greek calendar whatever the device’s zone; its words', () => {
		expect(tillHomeDay(NOW)).toBe(DAY);
		// 22:30 UTC of the 14th is 00:30 of the 15th in Athens.
		expect(tillHomeDay(Date.parse('2026-11-14T22:30:00.000Z'))).toBe('2026-11-15');
		expect(tillHomeDateLabel(DAY, 'el')).toBe('Σάββατο 14 Νοεμβρίου');
		expect(tillHomeDateLabel(DAY, 'en')).toBe('Saturday, November 14');
		expect(tillHomeDateLabel('2026-02-31', 'el')).toBe('');
	});

	it('🔴 U-251.3 (3) · D-W61-B0: the doctor’s offices in their order, each with its till as the readiness tells it — those with a till; while none has one, every office', () => {
		// Widened by D-W62-18 (card w62-w1): each office's fact of its menu (`payWorks`) rides along; it changes no page here.
		const tills = [
			{ officeId: B, till: true, series: 6, payWorks: true },
			{ officeId: A, till: true, series: 7, payWorks: true },
			{ officeId: C, till: false, series: 0, payWorks: true }
		];
		expect(tillHomeOffices(PLACES, tills).map((office) => [office.id, office.series])).toEqual([
			[A, 7],
			[B, 6]
		]);
		expect(tillHomeOffices(PLACES, []).map((office) => [office.id, office.till])).toEqual([
			[A, false],
			[B, false],
			[C, false]
		]);
		expect(tillHomeOffices([], tills)).toEqual([]);
	});

	it('🔴 U-251.3 (3): the office remembered on this device while it is one of them; else the first with a till, else the first', () => {
		const offices = tillHomeOffices(PLACES, [
			{ officeId: B, till: true, series: 1, payWorks: true },
			{ officeId: C, till: true, series: 1, payWorks: false }
		]);
		expect(tillHomeOffice(C, offices)?.id).toBe(C);
		expect(tillHomeOffice(null, offices)?.id).toBe(B);
		// (negative) an office of another account, a gone office, the office without a till: none of them counts.
		expect(tillHomeOffice('0199a0d0-0000-7000-8000-0000000000ff', offices)?.id).toBe(B);
		expect(tillHomeOffice(A, offices)?.id).toBe(B);
		expect(tillHomeOffice(null, [])).toBeNull();
		const none = tillHomeOffices(PLACES, []);
		expect(tillHomeOffice(null, none)?.id).toBe(A);
	});

	it('🔴 D-W61-B5: the choice — each office’s street, its town under it', () => {
		expect(tillHomeOfficeChoices(tillHomeOffices(PLACES.slice(0, 2), []))).toEqual([
			{ value: A, label: 'Κηφισίας 120', detail: '115 26 Αθήνα' },
			{ value: B, label: 'Πατησίων 45', detail: '115 26 Αθήνα' }
		]);
	});
});

describe('🔴 D-W61-B7 · the first set-up (wave 6.1, screen 96)', () => {
	const office = { ...place(A, 'Κηφισίας 120'), till: true, series: 6 };
	const ready = (rows: ReturnType<typeof tillHomeSetupRows>) =>
		rows.map((row) => [row.step, row.ready]);

	it('🔴 D-W61-B7: a till set up — six rows done, no first set-up', () => {
		const rows = tillHomeSetupRows({ blockers: [], office, tills: 1, items: 7, payWorks: true });
		expect(ready(rows)).toEqual([
			['business', true],
			['offices', true],
			['provider', true],
			['series', true],
			['items', true],
			['pay', true]
		]);
		expect(tillHomeNeedsSetup(rows)).toBe(false);
	});

	it('🔴 D-W61-B7: the issuer, the seat, the provider (`ESP_MISSING`), this office’s series, every item — each brings the first set-up, its row «Λείπει»', () => {
		const cases = [
			[{ blockers: ['ERP_ISSUER_MISSING'] as const, office, tills: 1, items: 7 }, 'business'],
			[{ blockers: ['ERP_ISSUER_HQ_MISSING'] as const, office, tills: 1, items: 7 }, 'offices'],
			[
				{ blockers: [] as const, office: { ...office, till: false }, tills: 0, items: 7 },
				'offices'
			],
			[{ blockers: [] as const, office: null, tills: 0, items: 7 }, 'offices'],
			[{ blockers: ['ESP_MISSING'] as const, office, tills: 1, items: 7 }, 'provider'],
			[{ blockers: [] as const, office: { ...office, series: 0 }, tills: 1, items: 7 }, 'series'],
			[{ blockers: [] as const, office, tills: 1, items: 0 }, 'items']
		] as const;
		for (const [reads, step] of cases) {
			const rows = tillHomeSetupRows({ ...reads, blockers: [...reads.blockers], payWorks: true });
			expect(rows.find((row) => row.step === step)?.ready, step).toBe(false);
			expect(tillHomeNeedsSetup(rows), step).toBe(true);
		}
	});

	it('🔴 D-W61-B7 (negative): a provider that needs a check (`ESP_UNVERIFIED`) is a set-up till — state 5, never the first set-up; nor the ways of payment alone', () => {
		const unverified = tillHomeSetupRows({
			blockers: ['ESP_UNVERIFIED'],
			office,
			tills: 1,
			items: 7,
			payWorks: true
		});
		expect(tillHomeNeedsSetup(unverified)).toBe(false);
		expect(tillHomeProviderNeedsCheck(['ESP_UNVERIFIED'], false)).toBe(true);
		expect(tillHomeProviderNeedsCheck([], true)).toBe(true);
		expect(tillHomeProviderNeedsCheck(['ESP_MISSING'], false)).toBe(false);
		// D-W62-1E: no office with a till takes payment (the readiness), whatever the blocker list says.
		const noWay = tillHomeSetupRows({
			blockers: ['ERP_PAYMENT_METHOD_MISSING'],
			office,
			tills: 1,
			items: 7,
			payWorks: false
		});
		expect(noWay.find((row) => row.step === 'pay')?.ready).toBe(false);
		expect(tillHomeNeedsSetup(noWay)).toBe(false);
	});

	// Rewrites «D-W62-15: by the office’s menu once read — done when a way WORKS; the blocker before» by D-W62-1E (card
	// w62-w1 γύρος 4): the ✓ is the server's readiness — an office WITH A TILL whose menu works; the menu gives only the line.
	it('🔴 D-W61-B7 · D-W62-1E: «Τρόποι πληρωμής» done only when an office with a till takes payment (the readiness); its ways from that office’s menu once read', () => {
		const pay = (
			payWorks: boolean,
			payments?: Parameters<typeof tillHomeSetupRows>[0]['payments']
		) =>
			tillHomeSetupRows({ blockers: [], office, tills: 1, items: 7, payWorks, payments }).find(
				(row) => row.step === 'pay'
			);
		const CASH = [
			{ method: 'cash', provider: null, priority: 1, enabled: true, configured: true }
		] as const;
		expect(pay(true)).toEqual({ step: 'pay', ready: true });
		expect(pay(true, [...CASH])).toEqual({ step: 'pay', ready: true, ways: ['cash'] });
		// 🔴 D-W62-1E (negative): the readiness says none — «Λείπει» and no line, whatever a menu read says.
		expect(pay(false, [...CASH])).toEqual({ step: 'pay', ready: false });
		expect(tillHomeSetupReadyLine(pay(false, [...CASH])!, 'el')).toBeNull();
	});

	it('🔴 D-W62-1E: the office «Τρόποι πληρωμής» stands on — a till that takes payment: this device’s first, else the first in order; none ⇒ `null` («Λείπει»)', () => {
		const facts = (payA: boolean, payB: boolean, tillA = true) => [
			{ officeId: A, till: tillA, series: 6, payWorks: payA },
			{ officeId: B, till: true, series: 6, payWorks: payB }
		];
		const offices = tillHomeOffices(PLACES, facts(true, true));
		const kifisias = offices[0] ?? null;
		const patision = offices[1] ?? null;
		expect(tillHomePayOffice(patision, offices, facts(true, true))?.id).toBe(B);
		// This device's office takes no payment, the other does: the ✓ and its link are the other's.
		expect(tillHomePayOffice(kifisias, offices, facts(false, true))?.id).toBe(B);
		// 🔴 A till without a way that works ⇒ «Λείπει».
		expect(tillHomePayOffice(kifisias, offices, facts(false, false))).toBeNull();
		// 🔴 `demo-doctor-payments-till-unset`: no office with a till — every office stands in, its menu works by «Μετρητά»
		// by default (D-63), yet none takes payment at a till ⇒ «Λείπει», no line.
		const unset = [
			{ officeId: A, till: false, series: 0, payWorks: true },
			{ officeId: B, till: false, series: 0, payWorks: true }
		];
		const all = tillHomeOffices(PLACES, unset);
		expect(tillHomePayOffice(all[0] ?? null, all, unset)).toBeNull();
		expect(tillHomePayOffice(null, [], [])).toBeNull();
	});

	it('🔴 D-W61-BA (`96-home/shots/m-setup.png`): each done row says what is done — «Συμπληρωμένα», «{ν} ιατρεία», «Συνδέθηκε», «Έτοιμες: φτιάχτηκαν αυτόματα», «{ν} είδη έτοιμα», the menu’s ways', () => {
		const rows = tillHomeSetupRows({
			blockers: [],
			office,
			tills: 2,
			items: 7,
			payWorks: true,
			payments: [
				{ method: 'iris', provider: 'viva', priority: 3, enabled: true, configured: true },
				{ method: 'cash', provider: null, priority: 1, enabled: true, configured: true },
				{ method: 'pos', provider: 'viva', priority: 2, enabled: true, configured: true }
			]
		});
		const lines = (locale: 'el' | 'en') =>
			rows.map((row) => [row.step, tillHomeSetupReadyLine(row, locale)]);
		expect(lines('el')).toEqual([
			['business', 'Συμπληρωμένα'],
			['offices', '2 ιατρεία'],
			['provider', 'Συνδέθηκε'],
			['series', 'Έτοιμες: φτιάχτηκαν αυτόματα'],
			['items', '7 είδη έτοιμα'],
			['pay', 'Μετρητά, Κάρτα, IRIS']
		]);
		expect(lines('en')).toEqual([
			['business', 'Filled in'],
			['offices', '2 offices'],
			['provider', 'Connected'],
			['series', 'Ready: created automatically'],
			['items', '7 items ready'],
			['pay', 'Cash, Card, IRIS']
		]);
	});

	it('🔴 D-W61-BA: one office, one item — the singular', () => {
		const rows = tillHomeSetupRows({ blockers: [], office, tills: 1, items: 1, payWorks: true });
		const line = (step: string, locale: 'el' | 'en') =>
			tillHomeSetupReadyLine(rows.find((row) => row.step === step)!, locale);
		expect(line('offices', 'el')).toBe('1 ιατρείο');
		expect(line('items', 'el')).toBe('1 είδος έτοιμο');
		expect(line('offices', 'en')).toBe('1 office');
		expect(line('items', 'en')).toBe('1 item ready');
	});

	it('🔴 D-W61-BA (negative): a missing row has no done line (it says «Λείπει»); ways not read, or none offered — no line', () => {
		const rows = tillHomeSetupRows({
			blockers: ['ERP_ISSUER_MISSING', 'ESP_MISSING'],
			office: { ...office, series: 0 },
			tills: 1,
			items: 0,
			payWorks: false
		});
		for (const step of ['business', 'provider', 'series', 'items', 'pay'] as const) {
			expect(tillHomeSetupReadyLine(rows.find((row) => row.step === step)!, 'el'), step).toBeNull();
		}
		// Ready by the readiness alone (the menu not read): no names to tell.
		const unread = tillHomeSetupRows({ blockers: [], office, tills: 1, items: 7, payWorks: true });
		expect(tillHomeSetupReadyLine(unread.find((row) => row.step === 'pay')!, 'el')).toBeNull();
	});

	// Widened by D-W62-15 (card w62-w1): only what works — a way set up for the office too (`configured`).
	it('🔴 D-W61-BA · D-W62-15: the menu’s ways — switched on, with a place, set up, in the menu’s order, each once', () => {
		expect(
			tillHomeMenuWays([
				{ method: 'pos', provider: 'viva', priority: 2, enabled: true, configured: true },
				{ method: 'free', provider: null, priority: -1, enabled: true, configured: true },
				{ method: 'check', provider: null, priority: 4, enabled: false, configured: true },
				{ method: 'cash', provider: null, priority: 1, enabled: true, configured: true },
				{ method: 'pos', provider: 'worldline', priority: 3, enabled: true, configured: true },
				{ method: 'iris', provider: 'nexi', priority: 5, enabled: true, configured: false },
				{ method: 'iris-remote', provider: null, priority: 6, enabled: true, configured: true }
			])
		).toEqual(['cash', 'pos', 'iris-remote']);
		expect(tillHomeMenuWays([])).toEqual([]);
	});
});

describe('🔴 D-W61-B6 · D-W61-0A · the words of the day (wave 6.1, screen 96)', () => {
	it('«7 αποδείξεις», «1 απόδειξη»', () => {
		expect(tillHomeReceiptsText(7, 'el')).toBe('7 αποδείξεις');
		expect(tillHomeReceiptsText(1, 'el')).toBe('1 απόδειξη');
		expect(tillHomeReceiptsText(1, 'en')).toBe('1 receipt');
		expect(tillHomeReceiptsText(4, 'en')).toBe('4 receipts');
	});

	// Widened by D-W62-19 (card w62-w1, U-289): the ninth, «IRIS από απόσταση»; D-W62-1B (U-173): «Κατάθεση σε λογαριασμό».
	it('the nine ways in the till’s words — one word each (U-173)', () => {
		const ways: TillPaymentMethod[] = [
			'cash',
			'pos',
			'iris',
			'deposit',
			'check',
			'credit',
			'web-banking',
			'free',
			'iris-remote'
		];
		expect(ways.map((way) => tillHomeWayLabel(way, 'el'))).toEqual([
			'Μετρητά',
			'Κάρτα',
			'IRIS',
			'Κατάθεση σε λογαριασμό',
			'Επιταγή',
			'Επί πιστώσει',
			'Web banking',
			'Χωρίς χρέωση',
			'IRIS από απόσταση'
		]);
		expect(ways.map((way) => tillHomeWayLabel(way, 'en'))).toEqual([
			'Cash',
			'Card',
			'IRIS',
			'Bank deposit',
			'Cheque',
			'On credit',
			'Web banking',
			'Free of charge',
			'Remote IRIS'
		]);
	});

	it('🔴 D-W61-B6 · D-W61-B8: a receipt’s time on the platform’s clock today, its date on another day', () => {
		expect(tillHomeClock('2026-11-14T10:20:00.000Z')).toBe('12:20');
		expect(tillHomeClock(null)).toBe('');
		expect(tillHomeClock('not a time')).toBe('');
		expect(tillHomeWhen('2026-11-14T10:20:00.000Z', DAY, 'el')).toBe('12:20');
		expect(tillHomeWhen('2026-10-31T10:20:00.000Z', DAY, 'el')).toBe('31 Οκτ');
		expect(tillHomeWhen(null, DAY, 'el')).toBe('');
	});

	it('🔴 D-W61-0A: the amounts with their two decimals — «0,00 €», «40,00 €»', () => {
		expect(
			words(
				tillHomeAttentionLine(
					{
						id: A,
						kind: 'card',
						number: null,
						totalInCents: 4000,
						at: '2026-11-14T10:31:00.000Z',
						correct: false
					},
					DAY,
					'el'
				)
			)
		).toBe('40,00 € · 12:31');
		expect(
			words(
				tillHomeUnbilledLine(
					{
						id: A,
						startTime: '2026-11-14T07:00:00.000Z',
						arrived: false,
						name: 'Σοφία Ρήγα',
						service: 'Επίσκεψη',
						totalInCents: 0,
						receipt: null
					},
					'el'
				)
			)
		).toBe('Επίσκεψη · 0,00 €');
		expect(
			tillHomeUnbilledLine(
				{
					id: A,
					startTime: '2026-11-14T07:00:00.000Z',
					arrived: false,
					name: null,
					service: null,
					totalInCents: null,
					receipt: null
				},
				'el'
			)
		).toBe('');
	});

	it('🔴 D-W61-B6: the titles of «Θέλουν προσοχή», the receipt’s line, the customer or «Ιδιώτης», the open receipt’s lines', () => {
		expect(
			tillHomeAttentionTitle(
				{ id: A, kind: 'rejected', number: 'ΑΠΥ-Α 125', totalInCents: 1, at: null, correct: true },
				'el'
			)
		).toBe('Η απόδειξη ΑΠΥ-Α 125 δεν διαβιβάστηκε');
		expect(
			tillHomeAttentionTitle(
				{ id: A, kind: 'card', number: 'ΑΠΥ-Α 1', totalInCents: 1, at: null, correct: false },
				'en'
			)
		).toBe('Card payment in progress');
		expect(
			tillHomeReceiptLine(
				{
					id: A,
					issuedAt: null,
					customer: null,
					number: 'ΑΠΥ-Α 128',
					method: 'pos',
					totalInCents: 1
				},
				'el'
			)
		).toBe('ΑΠΥ-Α 128 · Κάρτα');
		expect(
			tillHomeReceiptLine(
				{
					id: A,
					issuedAt: null,
					customer: null,
					number: 'ΑΠΥ-Α 128',
					method: null,
					totalInCents: 1
				},
				'el'
			)
		).toBe('ΑΠΥ-Α 128');
		expect(tillHomeCustomer(null, 'el')).toBe('Ιδιώτης');
		expect(tillHomeCustomer(null, 'en')).toBe('Private individual');
		expect(tillHomeCustomer('Βασιλική Θεοδώρου', 'el')).toBe('Βασιλική Θεοδώρου');
	});

	it('🔴 D-W61-BB (`till.js` `DAY.open`): the open receipt — its lines and «{ν} είδη», «1 είδος»', () => {
		const cart = {
			id: '0199a0d0-0000-7000-8000-000000000320',
			customer: null,
			lines: ['Επίσκεψη', 'Ηλεκτροκαρδιογράφημα'],
			count: 2,
			totalInCents: 9000
		};
		expect(tillHomeCartLine(cart, 'el')).toBe('Επίσκεψη, Ηλεκτροκαρδιογράφημα · 2 είδη');
		expect(tillHomeCartLine(cart, 'en')).toBe('Επίσκεψη, Ηλεκτροκαρδιογράφημα · 2 items');
		const one = { ...cart, lines: ['Επίσκεψη'], count: 1 };
		expect(tillHomeCartLine(one, 'el')).toBe('Επίσκεψη · 1 είδος');
		expect(tillHomeCartLine(one, 'en')).toBe('Επίσκεψη · 1 item');
	});

	it('🔴 D-W62-ED (`sale.js` `askSheet`): «Υπάρχει ανοιχτή απόδειξη» says the open receipt — its customer, lines and total', () => {
		const cart = {
			id: '0199a0d0-0000-7000-8000-000000000320',
			customer: 'Αντώνης Πέτρου',
			lines: ['Επίσκεψη', 'Ηλεκτροκαρδιογράφημα'],
			count: 2,
			totalInCents: 9000
		};
		expect(tillHomeOpenFacts(cart, 'el').replace(/\u00a0/gu, ' ')).toBe(
			'Αντώνης Πέτρου · Επίσκεψη, Ηλεκτροκαρδιογράφημα · 2 είδη · 90,00 €'
		);
		expect(tillHomeOpenFacts({ ...cart, customer: null }, 'en').replace(/\u00a0/gu, ' ')).toBe(
			'Private individual · Επίσκεψη, Ηλεκτροκαρδιογράφημα · 2 items · €90.00'
		);
	});
});

describe('🔴 w64-w6b · D-W64-6G · ONE message of a blocked provider on 96 (wave 6.4, screen 135)', () => {
	it('🔴 w64-w6b · D-W64-6G: the notice of state 5 only for `ESP_UNVERIFIED` while nothing blocks the account — a block (alone or with it) is the card’s of «Θέλουν προσοχή»; «Νέα απόδειξη» off in every case of a check', () => {
		expect(tillHomeProviderNotice(['ESP_UNVERIFIED'], false)).toBe(true);
		expect(tillHomeProviderNotice([], true)).toBe(false);
		expect(tillHomeProviderNotice(['ESP_UNVERIFIED'], true)).toBe(false);
		expect(tillHomeProviderNotice(['ESP_MISSING'], false)).toBe(false);
		expect(tillHomeProviderNotice([], false)).toBe(false);
		for (const [blockers, blocked] of [
			[['ESP_UNVERIFIED'], false],
			[[], true],
			[['ESP_UNVERIFIED'], true]
		] as const) {
			expect(tillHomeProviderNeedsCheck(blockers, blocked)).toBe(true);
		}
	});
});
