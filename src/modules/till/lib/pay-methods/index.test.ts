import { describe, expect, it } from 'vitest';
import type {
	TillOfficeMenuRow,
	TillPaymentMethod,
	TillPaymentProvider
} from '$modules/till/api/payment-methods';
import {
	isSameTillPayOrder,
	isTillMenuRowWorking,
	isTillPayOfficeWorking,
	TILL_PAY_METHOD_KINDS,
	tillMenuWorkingWays,
	tillMenuWorks,
	tillPayMethodLabel,
	tillPayMethodLines,
	tillPayMethodLineText,
	tillPayMethodsBody,
	tillPayMethodsHidden,
	tillPayMethodsMove,
	tillPayMethodsShown,
	tillPayMethodsToggle,
	tillPayMethodWebEcrNames,
	type TillPayMethodLine
} from './index';

/*
 * Wave 6.2 · screen 120 «Τρόποι πληρωμής» (U-290, U-289; D-W62-14, D-W62-17): the rule of ONE row «Κάρτα» / «IRIS» both
 * ways — from the server's rows (`bundle.office.paymentMethods`, `w62-b1` §2) to the page's, and from the page's back to
 * the body of the `PUT`. The application writes the same rule: the same rows give the same body.
 */

const row = (
	method: TillPaymentMethod,
	provider: TillPaymentProvider | null,
	priority: number,
	enabled: boolean,
	configured: boolean
): TillOfficeMenuRow => ({ method, provider, priority, enabled, configured });

const HIDDEN_TERMINALS: TillOfficeMenuRow[] = [
	row('pos', 'epay', -1, false, false),
	row('pos', 'nbg', -1, false, false),
	row('pos', 'nexi', -1, false, false),
	row('pos', 'webecr', -1, false, false),
	row('iris', 'epay', -1, false, false),
	row('iris', 'nbg', -1, false, false),
	row('iris', 'nexi', -1, false, false),
	row('iris', 'worldline', -1, false, false),
	row('iris', 'webecr', -1, false, false)
];

/** The seat of `demo-doctor-three-offices` as the bundle answers it (`w62-b1` §2): 19 rows, in the server's order. */
const SEAT: TillOfficeMenuRow[] = [
	row('cash', null, 1, true, true),
	row('pos', 'viva', 2, true, true),
	row('pos', 'worldline', 2, false, false),
	row('iris', 'viva', 3, true, true),
	row('deposit', null, 4, true, true),
	row('credit', null, -1, true, true),
	row('web-banking', null, -1, true, true),
	row('check', null, -1, true, true),
	row('free', null, -1, true, true),
	row('iris-remote', null, -1, true, true),
	...HIDDEN_TERMINALS
];

/** The second office: no terminal, cash and deposit (`w62-b1` §4). */
const NO_TERMINAL: TillOfficeMenuRow[] = [
	row('cash', null, 1, true, true),
	row('deposit', null, 2, true, true),
	row('pos', 'viva', 2, false, false),
	row('pos', 'worldline', 2, false, false),
	row('iris', 'viva', 3, false, false),
	row('credit', null, -1, true, true),
	row('web-banking', null, -1, true, true),
	row('check', null, -1, true, true),
	row('free', null, -1, true, true),
	row('iris-remote', null, -1, true, true)
];

/** `demo-doctor-both-counsellor`'s second office: only a card, its terminal gone; cash hidden (the 98's dot). */
const CARD_ONLY: TillOfficeMenuRow[] = [
	row('pos', 'viva', 1, true, false),
	row('cash', null, -1, false, true),
	row('deposit', null, -1, true, true),
	row('iris-remote', null, -1, true, true)
];

const linesOf = (rows: readonly TillOfficeMenuRow[]) => tillPayMethodLines(rows);
const shownOf = (rows: readonly TillOfficeMenuRow[]) => tillPayMethodsShown(linesOf(rows));
const visible = (body: readonly { priority: number }[]) =>
	body
		.map((entry) => entry.priority)
		.filter((place) => place > 0)
		.sort((a, b) => a - b);

describe('🔴 D-W62-10 · «δουλεύει» (wave 6.2, screen 120)', () => {
	it('🔴 D-W62-10: a row works at a visible place, switched on, set up — each condition on its own', () => {
		expect(isTillMenuRowWorking(row('cash', null, 1, true, true))).toBe(true);
		expect(isTillMenuRowWorking(row('cash', null, -1, true, true))).toBe(false);
		expect(isTillMenuRowWorking(row('cash', null, 1, false, true))).toBe(false);
		expect(isTillMenuRowWorking(row('pos', 'viva', 1, true, false))).toBe(false);
	});

	it('🔴 D-W62-10 · D-W62-15: a menu works when one row does; only a card without a terminal does not', () => {
		expect(tillMenuWorks(SEAT)).toBe(true);
		expect(tillMenuWorks(NO_TERMINAL)).toBe(true);
		expect(tillMenuWorks(CARD_ONLY)).toBe(false);
		expect(tillMenuWorks([])).toBe(false);
		expect(tillMenuWorks([row('iris-remote', null, 1, true, true)])).toBe(true);
	});

	it('🔴 D-W62-1E: an office takes payment at the till — a till AND a menu that works, the readiness’ own facts; an office without a till never', () => {
		const office = { officeId: '0199a0d0-0000-7000-8000-0000000000b1', series: 6 };
		expect(isTillPayOfficeWorking({ ...office, till: true, payWorks: true })).toBe(true);
		expect(isTillPayOfficeWorking({ ...office, till: true, payWorks: false })).toBe(false);
		// `demo-doctor-payments-till-unset`: no till, its menu works by «Μετρητά» by default (D-63) — not a ✓.
		expect(isTillPayOfficeWorking({ ...office, till: false, payWorks: true })).toBe(false);
	});

	it('🔴 D-W62-15: the ways that work, in their order, each once — «Κάρτα» once for every terminal, never `free`', () => {
		expect(
			tillMenuWorkingWays([
				row('pos', 'webecr', 3, true, true),
				row('free', null, 1, true, true),
				row('cash', null, 2, true, true),
				row('pos', 'viva', 4, true, true)
			])
		).toEqual(['cash', 'pos']);
		expect(tillMenuWorkingWays(CARD_ONLY)).toEqual([]);
	});
});

describe('🔴 D-W62-17 · U-290 · from the server’s rows to the page’s (wave 6.2, screen 120)', () => {
	it('🔴 D-W62-17: the seat — «Στην πληρωμή» Μετρητά · Κάρτα · IRIS · Κατάθεση, «Δεν φαίνονται» IRIS από απόσταση · Web banking · Επιταγή · Επί πιστώσει (`m-pay.png`)', () => {
		const lines = linesOf(SEAT);
		const shown = tillPayMethodsShown(lines);
		expect(shown).toEqual(['cash', 'pos', 'iris', 'deposit']);
		expect(tillPayMethodsHidden(lines, shown)).toEqual([
			'iris-remote',
			'web-banking',
			'check',
			'credit'
		]);
		expect(lines.find((line) => line.kind === 'pos')).toEqual({
			kind: 'pos',
			on: true,
			place: 2,
			ready: true,
			providers: ['viva']
		});
	});

	it('🔴 U-290: ONE «Κάρτα» for every `pos:*` — on when one of them works, at the first working one’s place', () => {
		const lines = linesOf([
			row('cash', null, 1, true, true),
			row('pos', 'webecr', 4, true, true),
			row('pos', 'viva', 2, true, true),
			row('iris', 'viva', 3, true, true)
		]);
		expect(lines.filter((line) => line.kind === 'pos')).toHaveLength(1);
		expect(lines.find((line) => line.kind === 'pos')?.place).toBe(2);
		expect(lines.find((line) => line.kind === 'pos')?.providers).toEqual(['webecr', 'viva']);
		expect(tillPayMethodsShown(lines)).toEqual(['cash', 'pos', 'iris']);
	});

	it('🔴 D-W62-14: a terminal set up but hidden — «Κάρτα» off and ready (its switch takes a press); none set up — not ready', () => {
		const ready = linesOf([row('cash', null, 1, true, true), row('pos', 'viva', -1, false, true)]);
		expect(ready.find((line) => line.kind === 'pos')).toMatchObject({ on: false, ready: true });
		const none = linesOf(NO_TERMINAL);
		expect(none.find((line) => line.kind === 'pos')).toMatchObject({ on: false, ready: false });
		expect(none.find((line) => line.kind === 'iris')).toMatchObject({ on: false, ready: false });
		expect(tillPayMethodsHidden(none, tillPayMethodsShown(none))).toEqual([
			'pos',
			'iris',
			'iris-remote',
			'web-banking',
			'check',
			'credit'
		]);
	});

	it('🔴 D-W62-14 (negative): a card switched on at a place without a terminal is NOT on the page’s «Στην πληρωμή» — nothing works', () => {
		expect(shownOf(CARD_ONLY)).toEqual([]);
		expect(linesOf(CARD_ONLY).find((line) => line.kind === 'pos')).toMatchObject({
			on: false,
			ready: false
		});
	});

	it('🔴 D-W62-14 (negative): `free` is never a row of the page; a way the server does not answer is not on it', () => {
		const kinds = linesOf(SEAT).map((line) => line.kind);
		expect(kinds).not.toContain('free' as never);
		expect(kinds).toEqual([...TILL_PAY_METHOD_KINDS]);
		expect(linesOf([row('cash', null, 1, true, true)]).map((line) => line.kind)).toEqual(['cash']);
		expect(linesOf([])).toEqual([]);
	});

	it('a tie of places keeps the page’s order', () => {
		expect(
			shownOf([
				row('credit', null, 2, true, true),
				row('cash', null, 2, true, true),
				row('deposit', null, 1, true, true)
			])
		).toEqual(['deposit', 'cash', 'credit']);
	});
});

describe('🔴 D-W62-17 · U-290 · from the page’s rows to the body of the `PUT` (wave 6.2, screen 120)', () => {
	it('🔴 D-W62-17: nothing changed — a way on: EVERY pair of it at consecutive places, the set-up ones first, each switched on; `free` and the closed ways hidden', () => {
		const body = tillPayMethodsBody(SEAT, shownOf(SEAT));
		expect(body).toHaveLength(SEAT.length);
		expect(body.slice(0, 10)).toEqual([
			{ method: 'cash', provider: null, priority: 1, enabled: true },
			{ method: 'pos', provider: 'viva', priority: 2, enabled: true },
			{ method: 'pos', provider: 'worldline', priority: 3, enabled: true },
			{ method: 'iris', provider: 'viva', priority: 8, enabled: true },
			{ method: 'deposit', provider: null, priority: 14, enabled: true },
			{ method: 'credit', provider: null, priority: -1, enabled: true },
			{ method: 'web-banking', provider: null, priority: -1, enabled: true },
			{ method: 'check', provider: null, priority: -1, enabled: true },
			{ method: 'free', provider: null, priority: -1, enabled: true },
			{ method: 'iris-remote', provider: null, priority: -1, enabled: true }
		]);
		// The card's terminals not set up after Viva (4 … 7), the IRIS's after Viva's (9 … 13), each switched on.
		expect(body.slice(10)).toEqual([
			{ method: 'pos', provider: 'epay', priority: 4, enabled: true },
			{ method: 'pos', provider: 'nbg', priority: 5, enabled: true },
			{ method: 'pos', provider: 'nexi', priority: 6, enabled: true },
			{ method: 'pos', provider: 'webecr', priority: 7, enabled: true },
			{ method: 'iris', provider: 'epay', priority: 9, enabled: true },
			{ method: 'iris', provider: 'nbg', priority: 10, enabled: true },
			{ method: 'iris', provider: 'nexi', priority: 11, enabled: true },
			{ method: 'iris', provider: 'worldline', priority: 12, enabled: true },
			{ method: 'iris', provider: 'webecr', priority: 13, enabled: true }
		]);
		expect(visible(body)).toEqual(Array.from({ length: 14 }, (_, index) => index + 1));
		// The same rows give the same body (the application's own rule).
		expect(tillPayMethodsBody(SEAT, shownOf(SEAT))).toEqual(body);
	});

	it('🔴 D-W62-17 (`q20=dirty`): «Κάρτα» first and «Επί πιστώσει» on — the card’s pairs first, the new way last, the places 1 … ν without a gap or a twin', () => {
		const body = tillPayMethodsBody(SEAT, ['pos', 'cash', 'iris', 'deposit', 'credit']);
		const at = (method: TillPaymentMethod, provider: TillPaymentProvider | null = null) =>
			body.find((entry) => entry.method === method && entry.provider === provider);
		expect(at('pos', 'viva')).toMatchObject({ priority: 1, enabled: true });
		expect(at('pos', 'webecr')).toMatchObject({ priority: 6, enabled: true });
		expect(at('cash')).toMatchObject({ priority: 7, enabled: true });
		expect(at('iris', 'viva')).toMatchObject({ priority: 8, enabled: true });
		expect(at('deposit')).toMatchObject({ priority: 14, enabled: true });
		expect(at('credit')).toMatchObject({ priority: 15, enabled: true });
		expect(visible(body)).toEqual(Array.from({ length: 15 }, (_, index) => index + 1));
	});

	it('🔴 U-290: «Κάρτα» on with two terminals — every pair set up at CONSECUTIVE places, among them as they stood, each switched on', () => {
		const rows = [
			row('cash', null, 1, true, true),
			row('pos', 'viva', 2, true, true),
			row('deposit', null, 3, true, true),
			row('pos', 'webecr', -1, false, true)
		];
		const body = tillPayMethodsBody(rows, ['pos', 'cash', 'deposit']);
		expect(body).toEqual([
			{ method: 'cash', provider: null, priority: 3, enabled: true },
			{ method: 'pos', provider: 'viva', priority: 1, enabled: true },
			{ method: 'deposit', provider: null, priority: 4, enabled: true },
			{ method: 'pos', provider: 'webecr', priority: 2, enabled: true }
		]);
	});

	it('🔴 D-W62-17: a way off — every pair of it hidden, its switch as it was (a terminal not set up too)', () => {
		const body = tillPayMethodsBody(SEAT, ['cash', 'iris', 'deposit']);
		expect(body.filter((entry) => entry.method === 'pos')).toEqual([
			{ method: 'pos', provider: 'viva', priority: -1, enabled: true },
			{ method: 'pos', provider: 'worldline', priority: -1, enabled: false },
			{ method: 'pos', provider: 'epay', priority: -1, enabled: false },
			{ method: 'pos', provider: 'nbg', priority: -1, enabled: false },
			{ method: 'pos', provider: 'nexi', priority: -1, enabled: false },
			{ method: 'pos', provider: 'webecr', priority: -1, enabled: false }
		]);
		expect(visible(body)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
	});

	it('🔴 D-W62-17 (both ways): a terminal added later comes in by itself — the card on, its pair not set up stored on at the card’s places; once set up, the same «Κάρτα» names it, at the same place, with no new save', () => {
		const before = [
			row('cash', null, 1, true, true),
			row('pos', 'worldline', 2, false, false),
			row('pos', 'viva', 3, true, true),
			row('deposit', null, 4, true, true)
		];
		const body = tillPayMethodsBody(before, ['pos', 'cash', 'deposit']);
		expect(body).toEqual([
			{ method: 'cash', provider: null, priority: 3, enabled: true },
			{ method: 'pos', provider: 'worldline', priority: 2, enabled: true },
			{ method: 'pos', provider: 'viva', priority: 1, enabled: true },
			{ method: 'deposit', provider: null, priority: 4, enabled: true }
		]);
		// As the server answers it back (by place), before the terminal: «Κάρτα» on through Viva alone.
		const byPlace = [...body].sort((left, right) => left.priority - right.priority);
		const stored = byPlace.map((entry) => ({
			...entry,
			configured: entry.method !== 'pos' || entry.provider === 'viva'
		}));
		expect(tillPayMethodsShown(linesOf(stored))).toEqual(['pos', 'cash', 'deposit']);
		expect(linesOf(stored).find((line) => line.kind === 'pos')).toMatchObject({
			on: true,
			place: 1,
			providers: ['viva']
		});
		// 121 / 123 set up Worldline: nothing else written, it works at its place, under the same «Κάρτα».
		const later = stored.map((entry) => ({ ...entry, configured: true }));
		expect(tillMenuWorkingWays(later)).toEqual(['pos', 'cash', 'deposit']);
		expect(linesOf(later).find((line) => line.kind === 'pos')).toMatchObject({
			on: true,
			place: 1,
			providers: ['viva', 'worldline']
		});
		expect(tillPayMethodsBody(later, ['pos', 'cash', 'deposit'])).toEqual(byPlace);
	});

	it('🔴 D-W62-17 (negative): a way on never leaves a pair of it hidden or off — the old «only the set-up ones» is gone', () => {
		const body = tillPayMethodsBody(NO_TERMINAL, ['cash', 'deposit']);
		expect(body.filter((entry) => entry.method === 'pos' || entry.method === 'iris')).toEqual([
			{ method: 'pos', provider: 'viva', priority: -1, enabled: false },
			{ method: 'pos', provider: 'worldline', priority: -1, enabled: false },
			{ method: 'iris', provider: 'viva', priority: -1, enabled: false }
		]);
		const card = tillPayMethodsBody(SEAT, ['cash', 'pos']).filter(
			(entry) => entry.method === 'pos'
		);
		expect(card.every((entry) => entry.enabled && entry.priority > 0)).toBe(true);
		expect(card.map((entry) => entry.priority)).toEqual([2, 3, 4, 5, 6, 7]);
	});

	it('🔴 D-W62-17: `free` at a place stays at one, after the page’s ways; hidden stays hidden', () => {
		const rows = [row('cash', null, 1, true, true), row('free', null, 1, true, true)];
		expect(tillPayMethodsBody(rows, ['cash'])).toEqual([
			{ method: 'cash', provider: null, priority: 1, enabled: true },
			{ method: 'free', provider: null, priority: 2, enabled: true }
		]);
	});

	it('🔴 D-W62-10 (`tl=setup`): only a card without a terminal — «Μετρητά» on: cash first and switched on, the card hidden, nothing else moves', () => {
		const body = tillPayMethodsBody(CARD_ONLY, ['cash']);
		expect(body).toEqual([
			{ method: 'pos', provider: 'viva', priority: -1, enabled: true },
			{ method: 'cash', provider: null, priority: 1, enabled: true },
			{ method: 'deposit', provider: null, priority: -1, enabled: true },
			{ method: 'iris-remote', provider: null, priority: -1, enabled: true }
		]);
	});

	it('🔴 U-289: «IRIS από απόσταση» on — no provider, at its place, switched on', () => {
		const body = tillPayMethodsBody(SEAT, ['cash', 'pos', 'iris', 'deposit', 'iris-remote']);
		expect(body.find((entry) => entry.method === 'iris-remote')).toEqual({
			method: 'iris-remote',
			provider: null,
			priority: 15,
			enabled: true
		});
	});

	it('U-65.6 (negative): never more rows than the server takes (19), never a place past them, never two at one place', () => {
		const many = [
			...SEAT,
			row('cash', 'viva', 1, true, true),
			row('deposit', 'viva', 2, true, true)
		];
		const body = tillPayMethodsBody(many, ['cash', 'pos', 'iris', 'deposit']);
		expect(body).toHaveLength(19);
		const places = visible(body);
		expect(new Set(places).size).toBe(places.length);
		expect(Math.max(...places)).toBeLessThanOrEqual(19);
		expect(places).toEqual(places.map((_, index) => index + 1));
	});
});

describe('🔴 D-W62-14 · the page’s presses (wave 6.2, screen 120, `sale.js` `pmAct`)', () => {
	const lines = linesOf(SEAT);
	const shown = tillPayMethodsShown(lines);

	it('🔴 D-W62-14 (`q-pmsw`): a way that comes on goes LAST in «Στην πληρωμή»; a way on goes off', () => {
		expect(tillPayMethodsToggle(shown, 'credit', lines)).toEqual({
			shown: ['cash', 'pos', 'iris', 'deposit', 'credit'],
			refused: false
		});
		expect(tillPayMethodsToggle(shown, 'pos', lines)).toEqual({
			shown: ['cash', 'iris', 'deposit'],
			refused: false
		});
	});

	it('🔴 D-W62-14 (`q20=lastoff`): the last way never goes — refused, nothing changes', () => {
		expect(tillPayMethodsToggle(['deposit'], 'deposit', lines)).toEqual({
			shown: ['deposit'],
			refused: true
		});
	});

	it('🔴 D-W62-14 (negative): a card or IRIS without a terminal never comes on', () => {
		const none = linesOf(NO_TERMINAL);
		expect(tillPayMethodsToggle(['cash', 'deposit'], 'pos', none)).toEqual({
			shown: ['cash', 'deposit'],
			refused: false
		});
		expect(tillPayMethodsToggle(['cash', 'deposit'], 'iris', none).shown).toEqual([
			'cash',
			'deposit'
		]);
	});

	it('🔴 D-W62-14 (`q-pmmv`): «Πιο πάνω» / «Πιο κάτω» swap with the neighbour; the first never up, the last never down', () => {
		expect(tillPayMethodsMove(shown, 'pos', -1)).toEqual(['pos', 'cash', 'iris', 'deposit']);
		expect(tillPayMethodsMove(shown, 'pos', 1)).toEqual(['cash', 'iris', 'pos', 'deposit']);
		expect(tillPayMethodsMove(shown, 'cash', -1)).toEqual(shown);
		expect(tillPayMethodsMove(shown, 'deposit', 1)).toEqual(shown);
		expect(tillPayMethodsMove(shown, 'credit', -1)).toEqual(shown);
	});

	it('two orders are the same only with the same ways at the same places', () => {
		expect(isSameTillPayOrder(shown, [...shown])).toBe(true);
		expect(isSameTillPayOrder(shown, tillPayMethodsMove(shown, 'pos', -1))).toBe(false);
		expect(isSameTillPayOrder(shown, shown.slice(1))).toBe(false);
	});
});

describe('🔴 D-W62-14 · D-W62-08 · the words of each way (wave 6.2, screen 120, `sale.js` `PM_DEF`)', () => {
	const line = (partial: Partial<TillPayMethodLine> & Pick<TillPayMethodLine, 'kind'>) => ({
		on: false,
		place: null,
		ready: true,
		providers: [],
		...partial
	});

	it('the eight names in the till’s words, both languages', () => {
		expect(TILL_PAY_METHOD_KINDS.map((kind) => tillPayMethodLabel(kind, 'el'))).toEqual([
			'Μετρητά',
			'Κάρτα',
			'IRIS',
			'Κατάθεση σε λογαριασμό',
			'IRIS από απόσταση',
			'Web banking',
			'Επιταγή',
			'Επί πιστώσει'
		]);
		expect(TILL_PAY_METHOD_KINDS.map((kind) => tillPayMethodLabel(kind, 'en'))).toEqual([
			'Cash',
			'Card',
			'IRIS',
			'Bank deposit',
			'Remote IRIS',
			'Web banking',
			'Cheque',
			'On credit'
		]);
	});

	it('🔴 D-W62-08 · U-290: «Κάρτα» set up — the office’s terminals («Viva · WebECR «Ρεσεψιόν»», no «σε αυτή τη συσκευή» before 121); IRIS «Μέσω Viva»', () => {
		const card = line({ kind: 'pos', providers: ['viva', 'webecr'] });
		expect(tillPayMethodLineText(card, ['Ρεσεψιόν'], 'el')).toBe('Viva · WebECR «Ρεσεψιόν»');
		expect(tillPayMethodLineText(card, ['Ρεσεψιόν'], 'en')).toBe('Viva · WebECR “Ρεσεψιόν”');
		expect(tillPayMethodLineText(card, [], 'el')).toBe('Viva · WebECR');
		expect(tillPayMethodLineText(card, ['Α', 'Β'], 'el')).toBe('Viva · WebECR «Α» · WebECR «Β»');
		expect(
			tillPayMethodLineText(line({ kind: 'pos', providers: ['nbg', 'worldline'] }), [], 'el')
		).toBe('NBG Pay · Worldline');
		expect(tillPayMethodLineText(line({ kind: 'iris', providers: ['viva'] }), [], 'el')).toBe(
			'Μέσω Viva'
		);
		expect(tillPayMethodLineText(line({ kind: 'iris', providers: ['viva'] }), [], 'en')).toBe(
			'Through Viva'
		);
	});

	it('🔴 D-W62-3C (round 2 of card w62-w3, `sale.js` `tmLabel`): the WebECR terminals of «Κάρτα» — each by the doctor’s name, else «Τερματικό {TID}»; each once, in the server’s order', () => {
		const terminals = [
			{ name: 'Ρεσεψιόν', tid: '55018801' },
			{ name: null, tid: '55018803' },
			{ name: 'Ρεσεψιόν', tid: '55018809' },
			{ name: null, tid: '55018803' }
		];
		expect(tillPayMethodWebEcrNames(terminals, 'el')).toEqual(['Ρεσεψιόν', 'Τερματικό 55018803']);
		expect(tillPayMethodWebEcrNames(terminals, 'en')).toEqual(['Ρεσεψιόν', 'Terminal 55018803']);
		expect(tillPayMethodWebEcrNames([], 'el')).toEqual([]);
		const card = line({ kind: 'pos', providers: ['viva', 'webecr'] });
		expect(tillPayMethodLineText(card, tillPayMethodWebEcrNames(terminals, 'el'), 'el')).toBe(
			'Viva · WebECR «Ρεσεψιόν» · WebECR «Τερματικό 55018803»'
		);
	});

	it('🔴 D-W62-2D · D-W62-2E (card w62-w2, screen 121): «Κάρτα» with the office’s devices read — each device whose card works by its provider and name («Viva «Sunmi V3H»»), the WebECR terminals by theirs; never «σε αυτή τη συσκευή» on the web', () => {
		const card = line({ kind: 'pos', providers: ['viva', 'webecr'] });
		const devices = [
			{ provider: 'viva' as const, name: 'iPhone 15' },
			{ provider: 'viva' as const, name: 'Sunmi V3H' }
		];
		expect(tillPayMethodLineText(card, ['Ρεσεψιόν'], 'el', devices)).toBe(
			'Viva «iPhone 15» · Viva «Sunmi V3H» · WebECR «Ρεσεψιόν»'
		);
		expect(tillPayMethodLineText(card, ['Ρεσεψιόν'], 'en', devices)).toBe(
			'Viva “iPhone 15” · Viva “Sunmi V3H” · WebECR “Ρεσεψιόν”'
		);
		// Not read (`null`, the default) — the providers alone, as before 121.
		expect(tillPayMethodLineText(card, ['Ρεσεψιόν'], 'el', null)).toBe('Viva · WebECR «Ρεσεψιόν»');
	});

	it('(negative) D-W62-2D: a device of a provider the menu does not set up is not written; a provider no device names keeps its name; IRIS never names a device', () => {
		const card = line({ kind: 'pos', providers: ['nexi'] });
		expect(tillPayMethodLineText(card, [], 'el', [{ provider: 'viva', name: 'iPhone 15' }])).toBe(
			'Nexi'
		);
		expect(tillPayMethodLineText(card, [], 'el', [])).toBe('Nexi');
		expect(
			tillPayMethodLineText(line({ kind: 'iris', providers: ['viva'] }), [], 'el', [
				{ provider: 'viva', name: 'iPhone 15' }
			])
		).toBe('Μέσω Viva');
		expect(
			tillPayMethodLineText(line({ kind: 'pos', ready: false }), [], 'el', [
				{ provider: 'viva', name: 'iPhone 15' }
			])
		).toBe('Χρειάζεται τερματικό καρτών σε αυτό το ιατρείο.');
	});

	it('🔴 D-W62-14: without a terminal — «Χρειάζεται τερματικό καρτών…» / «…με IRIS…»', () => {
		expect(tillPayMethodLineText(line({ kind: 'pos', ready: false }), [], 'el')).toBe(
			'Χρειάζεται τερματικό καρτών σε αυτό το ιατρείο.'
		);
		expect(tillPayMethodLineText(line({ kind: 'iris', ready: false }), [], 'el')).toBe(
			'Χρειάζεται τερματικό με IRIS σε αυτό το ιατρείο.'
		);
		expect(tillPayMethodLineText(line({ kind: 'pos', ready: false }), [], 'en')).toBe(
			'This office needs a card terminal.'
		);
	});

	it('every other way its own line; «Μετρητά» and «Επιταγή» none', () => {
		expect(
			(['cash', 'deposit', 'iris-remote', 'web-banking', 'check', 'credit'] as const).map((kind) =>
				tillPayMethodLineText(line({ kind }), [], 'el')
			)
		).toEqual([
			null,
			'Ο ασθενής έχει ήδη καταθέσει στον λογαριασμό σας.',
			'Ο ασθενής πλήρωσε με IRIS από την τράπεζά του, χωρίς να είναι στο ιατρείο.',
			'Ο ασθενής πληρώνει από το web banking της τράπεζάς του.',
			null,
			'Η απόδειξη κόβεται τώρα και πληρώνεται αργότερα.'
		]);
	});
});
