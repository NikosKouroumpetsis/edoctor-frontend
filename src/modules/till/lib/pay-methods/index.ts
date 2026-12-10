import { m } from '$paraglide/messages.js';
import type {
	TillOfficeMenuRow,
	TillOfficeWebEcrTerminal,
	TillPaymentMethod,
	TillPaymentMethodRow,
	TillPaymentProvider
} from '$modules/till/api/payment-methods';
import type { TillReadinessOffice } from '$modules/till/api/readiness';
import { TILL_PAYMENT_METHODS_MAX_ROWS } from '$modules/till/config';

/*
 * Wave 6.2 · screen 120 «Τρόποι πληρωμής» (U-290, U-289; D-W62-14, D-W62-17; `review/wave6/sale.js` `PM_DEF`,
 * `payMethodsBody`, `pmAct`): the page's rules — pure, no runes. The server keeps one row per pair (a way and who runs it);
 * the page shows one row per WAY, «Κάρτα» for every card terminal and «IRIS» for the office's IRIS (U-290). Here the two
 * directions of that one rule, which the application writes the same (same rows ⇒ same body), and the page's moves.
 */

type Locale = 'el' | 'en';

/**
 * 🔴 D-W62-14: the page's eight ways, in its order — «Δεν φαίνονται» lists them so («IRIS από απόσταση» first after the
 * office's own, `120-pay-methods/shots/w-pay-1440.png`). Never `free`: it is for documents without a payment, not a receipt.
 */
export const TILL_PAY_METHOD_KINDS = [
	'cash',
	'pos',
	'iris',
	'deposit',
	'iris-remote',
	'web-banking',
	'check',
	'credit'
] as const;
export type TillPayMethodKind = (typeof TILL_PAY_METHOD_KINDS)[number];

/**
 * One row of the page (D-W62-17): its way; whether it works now (`on`: a pair of it at a visible place, switched on and set
 * up) and at which place (its first working pair's, `null` off); whether a pair of it is set up at all (`ready`: a
 * terminal for «Κάρτα» / «IRIS», always for a way without one); and who runs its pairs that are set up, in their order.
 */
export type TillPayMethodLine = {
	kind: TillPayMethodKind;
	on: boolean;
	place: number | null;
	ready: boolean;
	providers: TillPaymentProvider[];
};

/** The page's way of a server's row: its method, `null` for `free` (never on the page). */
function kindOf(method: TillPaymentMethod): TillPayMethodKind | null {
	return TILL_PAY_METHOD_KINDS.find((kind) => kind === method) ?? null;
}

/** 🔴 D-W62-10 (`w62-b1` §2): a row «δουλεύει» — at a visible place, switched on, set up for the office. */
export function isTillMenuRowWorking(row: TillOfficeMenuRow): boolean {
	return row.priority > 0 && row.enabled && row.configured;
}

/**
 * 🔴 D-W62-10 · D-W62-15: an office's menu works — one row of it works (the server's own rule of the `PUT` and of the
 * readiness); else the «Πληρωμή» has no way there.
 */
export function tillMenuWorks(rows: readonly TillOfficeMenuRow[]): boolean {
	return rows.some(isTillMenuRowWorking);
}

/**
 * 🔴 D-W62-1E (screens 96 and 97, the server's readiness): an office takes payment at the till — it has a till
 * (`branchExists`) and its menu works (`workingPaymentMethodExists`). The ✓ of «Τρόποι πληρωμής» needs ONE such office;
 * an office without a till never counts (its menu works by «Μετρητά» by default, D-63, yet the «Πληρωμή» is not there).
 */
export function isTillPayOfficeWorking(office: TillReadinessOffice): boolean {
	return office.till && office.payWorks;
}

/**
 * 🔴 D-W62-15 (screen 96): the ways a menu that works offers, in its order — each way once («Κάρτα» once for every card
 * terminal); `free` never.
 */
export function tillMenuWorkingWays(rows: readonly TillOfficeMenuRow[]): TillPayMethodKind[] {
	const ways = rows
		.filter(isTillMenuRowWorking)
		.sort((left, right) => left.priority - right.priority)
		.flatMap((row) => {
			const kind = kindOf(row.method);
			return kind ? [kind] : [];
		});
	return [...new Set(ways)];
}

/**
 * 🔴 D-W62-17 · U-290 (from the server's rows to the page's): one row per way the menu holds — «Κάρτα» for every `pos:*`,
 * «IRIS» for every `iris:*`. It is on when a pair of it works, at its first working pair's place; it is ready when a pair
 * of it is set up. A way the server does not answer is not on the page.
 */
export function tillPayMethodLines(rows: readonly TillOfficeMenuRow[]): TillPayMethodLine[] {
	return TILL_PAY_METHOD_KINDS.flatMap((kind): TillPayMethodLine[] => {
		const pairs = rows.filter((row) => kindOf(row.method) === kind);
		if (pairs.length === 0) return [];
		const places = pairs.filter(isTillMenuRowWorking).map((row) => row.priority);
		const providers = pairs.flatMap((row) =>
			row.configured && row.provider !== null && row.provider !== 'none' ? [row.provider] : []
		);
		return [
			{
				kind,
				on: places.length > 0,
				place: places.length > 0 ? Math.min(...places) : null,
				ready: pairs.some((row) => row.configured),
				providers: [...new Set(providers)]
			}
		];
	});
}

/** 🔴 D-W62-14: «Στην πληρωμή» — the ways that are on, by their place (a tie in the page's order). */
export function tillPayMethodsShown(lines: readonly TillPayMethodLine[]): TillPayMethodKind[] {
	return lines
		.filter((line) => line.on)
		.sort(
			(left, right) =>
				(left.place ?? 0) - (right.place ?? 0) ||
				TILL_PAY_METHOD_KINDS.indexOf(left.kind) - TILL_PAY_METHOD_KINDS.indexOf(right.kind)
		)
		.map((line) => line.kind);
}

/** 🔴 D-W62-14: «Δεν φαίνονται» — every other way of the page, in the page's order. */
export function tillPayMethodsHidden(
	lines: readonly TillPayMethodLine[],
	shown: readonly TillPayMethodKind[]
): TillPayMethodKind[] {
	return lines.filter((line) => !shown.includes(line.kind)).map((line) => line.kind);
}

/**
 * 🔴 D-W62-17 · U-290 (from the page's rows to the body of the `PUT`; 04/12 after `w62-w1` Κρίσεις 3): every row the
 * server gave, in its order —
 * - a way on: EVERY pair of it switched on at consecutive places in the page's order, first the ones set up, then the
 *   rest, each group among itself as it stood — so a terminal added later (121 / 123) comes in by itself, no new save;
 * - a way off: each of its pairs hidden (`-1`), its switch as it was;
 * - what the page does not show (`free`): as it was — hidden stays hidden, a visible one after the page's ways;
 * so the places run 1 … ν without a gap or a twin, at most 19 (the server's bound).
 */
export function tillPayMethodsBody(
	rows: readonly TillOfficeMenuRow[],
	shown: readonly TillPayMethodKind[]
): TillPaymentMethodRow[] {
	const kept = rows.slice(0, TILL_PAYMENT_METHODS_MAX_ROWS);
	const on = (row: TillOfficeMenuRow) => {
		const kind = kindOf(row.method);
		return kind !== null && shown.includes(kind);
	};
	const placed = new Map<TillOfficeMenuRow, number>();
	let place = 0;
	for (const kind of new Set(shown)) {
		const pairs = kept.filter((row) => kindOf(row.method) === kind);
		for (const row of [
			...pairs.filter((pair) => pair.configured),
			...pairs.filter((pair) => !pair.configured)
		]) {
			placed.set(row, ++place);
		}
	}
	for (const row of kept) {
		if (kindOf(row.method) === null && row.priority > 0) placed.set(row, ++place);
	}
	return kept.map((row) => ({
		method: row.method,
		provider: row.provider,
		priority: placed.get(row) ?? -1,
		enabled: on(row) || row.enabled
	}));
}

/**
 * 🔴 D-W62-14 (`sale.js` `q-pmsw`): a switch pressed — a way off comes on LAST in «Στην πληρωμή» (only one that is ready);
 * a way on goes, unless it is the last one (`refused`: «Χρειάζεται τουλάχιστον ένας τρόπος πληρωμής.», nothing changes).
 */
export function tillPayMethodsToggle(
	shown: readonly TillPayMethodKind[],
	kind: TillPayMethodKind,
	lines: readonly TillPayMethodLine[]
): { shown: TillPayMethodKind[]; refused: boolean } {
	if (shown.includes(kind)) {
		if (shown.length === 1) return { shown: [...shown], refused: true };
		return { shown: shown.filter((entry) => entry !== kind), refused: false };
	}
	const ready = lines.some((line) => line.kind === kind && line.ready);
	return { shown: ready ? [...shown, kind] : [...shown], refused: false };
}

/** 🔴 D-W62-14 (`sale.js` `q-pmmv`): «Πιο πάνω» / «Πιο κάτω» — a way swaps with its neighbour; the ends stay. */
export function tillPayMethodsMove(
	shown: readonly TillPayMethodKind[],
	kind: TillPayMethodKind,
	by: -1 | 1
): TillPayMethodKind[] {
	const from = shown.indexOf(kind);
	const to = from + by;
	if (from < 0 || to < 0 || to >= shown.length) return [...shown];
	const next = [...shown];
	[next[from], next[to]] = [next[to], next[from]];
	return next;
}

/** Two orders of «Στην πληρωμή» are the same: the same ways at the same places. */
export function isSameTillPayOrder(
	left: readonly TillPayMethodKind[],
	right: readonly TillPayMethodKind[]
): boolean {
	return left.length === right.length && left.every((kind, index) => kind === right[index]);
}

/** 🔴 D-W62-14 (`sale.js` `PM_DEF`): a way's name — the till's one word for it. */
export function tillPayMethodLabel(kind: TillPayMethodKind, locale: Locale): string {
	const options = { locale };
	switch (kind) {
		case 'cash':
			return m.payments_method_cash({}, options);
		case 'pos':
			return m.payments_method_pos({}, options);
		case 'iris':
			return m.payments_method_iris({}, options);
		case 'deposit':
			return m.payments_method_deposit({}, options);
		case 'iris-remote':
			return m.payments_method_iris_remote({}, options);
		case 'web-banking':
			return m.payments_method_web_banking({}, options);
		case 'check':
			return m.payments_method_check({}, options);
		case 'credit':
			return m.payments_method_credit({}, options);
	}
}

/**
 * The brands that run a card or IRIS, as their makers write them (`sale.js` `TM_PROV`; one word in every language): a
 * WebECR terminal is named by its own name (`tillPayMethodPieces`).
 */
const PROVIDER_NAMES: Record<Exclude<TillPaymentProvider, 'none'>, string> = {
	viva: 'Viva',
	worldline: 'Worldline',
	nexi: 'Nexi',
	nbg: 'NBG Pay',
	epay: 'epay',
	webecr: 'WebECR'
};

/** A provider's name as its maker writes it (`''` for none) — 120's line, and 121's devices and IRIS (screen 121). */
export function tillPaymentProviderName(provider: TillPaymentProvider): string {
	return provider === 'none' ? '' : PROVIDER_NAMES[provider];
}

/** 🔴 D-W62-2D (screen 121): a device of the office whose card takes payment — its card's provider and its name. */
export type TillPayMethodDevice = { provider: TillPaymentProvider; name: string };

/**
 * 🔴 D-W62-3C (`sale.js` `tmLabel`): the names of the office's WebECR terminals for «Κάρτα» — each the doctor's own, else
 * «Τερματικό {TID}» (the bank's name never); each once, in the server's order.
 */
export function tillPayMethodWebEcrNames(
	terminals: readonly TillOfficeWebEcrTerminal[],
	locale: Locale
): string[] {
	const names: string[] = [];
	for (const terminal of terminals) {
		const name =
			terminal.name ?? m.till_terminals_webecr_unnamed({ tid: terminal.tid }, { locale });
		if (!names.includes(name)) names.push(name);
	}
	return names;
}

/**
 * 🔴 D-W62-14 · D-W62-08 (U-290): the line under a way —
 * - «Κάρτα» set up: the office's terminals («Viva · WebECR «Ρεσεψιόν»»; each WebECR terminal that works by its name —
 *   `tillPayMethodWebEcrNames`, D-W62-3C —, none read as «WebECR»); 🔴 D-W62-2D (screen 121, U-291: a card is a DEVICE's): with the office's devices read,
 *   each device whose card works by its provider and its name («Viva «Sunmi V3H» · WebECR «Ρεσεψιόν»», the web's words:
 *   no «σε αυτή τη συσκευή», D-W62-2E) — only for a provider the menu sets up; not read (`null`) or none named for it,
 *   the provider alone as before; without a terminal «Χρειάζεται τερματικό καρτών σε αυτό το ιατρείο.»;
 * - «IRIS» set up: «Μέσω {πάροχος}»; without one «Χρειάζεται τερματικό με IRIS σε αυτό το ιατρείο.»;
 * - every other way its own line (`PM_DEF`), «Μετρητά» and «Επιταγή» none (`null`).
 */
export function tillPayMethodLineText(
	line: TillPayMethodLine,
	webEcrNames: readonly string[],
	locale: Locale,
	devices: readonly TillPayMethodDevice[] | null = null
): string | null {
	const options = { locale };
	switch (line.kind) {
		case 'pos': {
			if (!line.ready) return m.till_pay_methods_card_needs({}, options);
			const pieces = line.providers.flatMap((provider) => {
				if (provider === 'webecr') {
					if (webEcrNames.length === 0) return [tillPaymentProviderName(provider)];
					return webEcrNames.map((name) => m.till_pay_methods_webecr({ name }, options));
				}
				const name = tillPaymentProviderName(provider);
				const held = (devices ?? []).filter((device) => device.provider === provider);
				if (held.length === 0) return [name];
				return held.map((device) =>
					m.till_pay_methods_device({ provider: name, name: device.name }, options)
				);
			});
			return pieces.filter(Boolean).join(' · ') || null;
		}
		case 'iris': {
			if (!line.ready) return m.till_pay_methods_iris_needs({}, options);
			const provider = line.providers.map(tillPaymentProviderName).find(Boolean);
			return provider ? m.till_pay_methods_via({ provider }, options) : null;
		}
		case 'deposit':
			return m.till_pay_methods_deposit_line({}, options);
		case 'iris-remote':
			return m.till_pay_methods_iris_remote_line({}, options);
		case 'web-banking':
			return m.till_pay_methods_web_banking_line({}, options);
		case 'credit':
			return m.till_pay_methods_credit_line({}, options);
		case 'cash':
		case 'check':
			return null;
	}
}
