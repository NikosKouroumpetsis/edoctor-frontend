import { m } from '$paraglide/messages.js';
import { formatDecimal } from '$shared/lib/format';
import type {
	TillBranchChange,
	TillBranchFacts,
	TillBranchInput
} from '$modules/till/api/branches';
import type {
	TillItemCatalogueCode,
	TillItemCatalogueEntry,
	TillItemDefaults,
	TillItemReference,
	TillItemsSeedChoice,
	TillProfileServiceChoice
} from '$modules/till/api/items';
import type {
	TillOfficeMenuRow,
	TillPaymentMethod,
	TillPaymentMethodRow,
	TillPaymentMethodsFacts
} from '$modules/till/api/payment-methods';
import type { TillProviderFacts } from '$modules/till/api/provider';
import type { TillReadinessOffice } from '$modules/till/api/readiness';
import type {
	TillSeriesFacts,
	TillSeriesKind,
	TillSeriesStartNumbers
} from '$modules/till/api/series';
import { TILL_PAYMENT_METHODS_MAX_ROWS, TILL_SERIES_START_MAX } from '$modules/till/config';
import { tillItemPriceCents } from '$modules/till/lib/item-form';
import { tillBranchNumberTyped, type TillOffice } from '$modules/till/lib/offices';
import { isTillPayOfficeWorking } from '$modules/till/lib/pay-methods';

/*
 * Wave 6.1 · screen 97 «Οδηγός πρώτης ρύθμισης» (U-245.4, U-248, U-253, U-247.1; D-W61-A3, D-W61-A6 … AG; `review/wave6/
 * 97-setup/setup.js` `STEPS`, `VALID`, `bar`): the wizard's rules — pure, no runes. What is set up is read from what the
 * server answers (each step's own read, `w61-b10` §4); here only which step is first missing, what each step holds and
 * what each «Επόμενο» sends.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W61-A6: the six steps of the first set-up, in their order (`setup.js` `STEPS`). */
export const TILL_SETUP_STEPS = [
	'business',
	'offices',
	'provider',
	'series',
	'items',
	'pay'
] as const;
export type TillSetupStep = (typeof TILL_SETUP_STEPS)[number];

/** Where the wizard stands: one of its steps, or its end («Το ταμείο σας είναι έτοιμο»). */
export type TillSetupView = TillSetupStep | 'done';

// 🔴 D-W61-A6 (`setup.js` `STEPS`): six steps in three stages — the business and its offices; the provider, the series
// and the items; the ways of payment.
const STAGE_OF: Record<TillSetupStep, number> = {
	business: 0,
	offices: 0,
	provider: 1,
	series: 1,
	items: 1,
	pay: 2
};

/** The number of stages of the progress (`setup.js` `bar`: three segments). */
export const TILL_SETUP_STAGES = 3;

/**
 * 🔴 D-W61-A6 (`setup.js` `bar`): the progress of a step — its stage (0-based) and how far into it the step is (the
 * step's place in its stage over the stage's steps).
 */
export function tillSetupProgress(step: TillSetupStep): { stage: number; fill: number } {
	const stage = STAGE_OF[step];
	const inStage = TILL_SETUP_STEPS.filter((entry) => STAGE_OF[entry] === stage);
	return { stage, fill: (inStage.indexOf(step) + 1) / inStage.length };
}

/** 🔴 D-W61-A6: the view after a step — the next step, the end after the last. */
export function tillSetupNext(step: TillSetupStep): TillSetupView {
	const index = TILL_SETUP_STEPS.indexOf(step);
	return TILL_SETUP_STEPS[index + 1] ?? 'done';
}

/** 🔴 D-W61-A6: the step before a step — `null` for the first (its «Πίσω» is «Έξοδος»). */
export function tillSetupPrevious(step: TillSetupStep): TillSetupStep | null {
	const index = TILL_SETUP_STEPS.indexOf(step);
	return index > 0 ? TILL_SETUP_STEPS[index - 1] : null;
}

/**
 * 🔴 D-W61-A3 (`w61-b10` §4): what the first set-up reads to know where it starts — each `undefined` while it is not
 * answered: whether the issuer exists, the offices' tills, the provider's account (`null` none), the active series of
 * each office with a till, how many active items the doctor has, the menu of payment of each office with a till as
 * stored with what its profile declares (where step 6 starts) and as the checkout computes it (`menus`, the bundle's rows
 * with `configured`: what step 6 writes, D-W62-1D), and 🔴 D-W62-1E each office's till as the server's readiness tells it
 * (`offices`: whether an office with a till takes payment).
 */
export type TillSetupReads = {
	issuer: boolean | undefined;
	branches: readonly TillBranchFacts[] | undefined;
	provider: TillProviderFacts | null | undefined;
	series: Readonly<Record<string, readonly TillSeriesFacts[]>> | undefined;
	items: number | undefined;
	payments: Readonly<Record<string, TillPaymentMethodsFacts>> | undefined;
	menus: Readonly<Record<string, readonly TillOfficeMenuRow[]>> | undefined;
	offices: readonly TillReadinessOffice[] | undefined;
};

/** 🔴 D-W61-A3: the tills of the doctor's offices that are his now (a seat that waits for an office has none), the seat first. */
export function tillSetupTills(branches: readonly TillBranchFacts[]): TillBranchFacts[] {
	return branches
		.filter((branch) => branch.officeOpen)
		.sort((left, right) => Number(right.seat) - Number(left.seat));
}

/** 🔴 D-W61-AA: the six kinds of a health professional's basic series, in the prototype's order (`setup.js` `SERIES`). */
export const TILL_SETUP_SERIES_KINDS: readonly TillSeriesKind[] = [
	'11.2',
	'2.1',
	'11.4',
	'5.2',
	'11.1',
	'1.1'
];

/** 🔴 D-W61-A3: an office's series are set up — an active series of each of the six kinds (`w61-b10` §4). */
export function isTillSetupSeriesComplete(list: readonly TillSeriesFacts[]): boolean {
	return TILL_SETUP_SERIES_KINDS.every((kind) => list.some((series) => series.myDataType === kind));
}

/**
 * 🔴 D-W61-AC · U-248: a stored menu offers a way — a row switched on at a visible place: where step 6 starts and a body it
 * never sends without one. Whether the step is done is NOT this (🔴 D-W62-1E: the readiness, 96's ✓).
 */
export function isTillSetupMenuOffered(rows: readonly TillPaymentMethodRow[]): boolean {
	return rows.some((row) => row.enabled && row.priority >= 1);
}

/**
 * 🔴 D-W61-A3 (`w61-b10` §4 «ποια ανάγνωση λέει έγινε»): the FIRST step that is missing — no issuer; no till with its tax
 * office, or no seat among them; no provider whose last check passed; an office of a till without the six kinds; no
 * item; 🔴 D-W62-1E (replaces D-W62-1A's «every till's menu works») no office with a till that takes payment, as the
 * server's readiness says (`isTillPayOfficeWorking`, 96's ✓) — else the end. `null` while a read it needs is not answered
 * (step 6's own reads too: it never opens without them).
 */
export function tillSetupFirstMissing(reads: TillSetupReads): TillSetupView | null {
	if (reads.issuer === undefined) return null;
	if (!reads.issuer) return 'business';
	if (reads.branches === undefined) return null;
	const tills = tillSetupTills(reads.branches);
	if (
		tills.length === 0 ||
		tills.some((till) => !till.taxOffice.trim()) ||
		!tills.some((till) => till.seat)
	) {
		return 'offices';
	}
	if (reads.provider === undefined) return null;
	if (!reads.provider?.verified) return 'provider';
	if (reads.series === undefined) return null;
	const series = reads.series;
	if (tills.some((till) => !isTillSetupSeriesComplete(series[till.officeId] ?? [])))
		return 'series';
	if (reads.items === undefined) return null;
	if (reads.items === 0) return 'items';
	if (reads.payments === undefined || reads.menus === undefined || reads.offices === undefined) {
		return null;
	}
	if (!reads.offices.some(isTillPayOfficeWorking)) return 'pay';
	return 'done';
}

// ———————————————————————————————————— Step 2 · offices ————————————————————————————————————

/** 🔴 D-W61-A8: one office of the step as the doctor leaves it — chosen for a till, its tax office, its installation's number. */
export type TillSetupOfficeValues = { chosen: boolean; taxOffice: string; number: string };

/** 🔴 D-W61-A8: the step's values — each office's, by its id, and the seat (`null` none chosen). */
export type TillSetupOffices = {
	values: Record<string, TillSetupOfficeValues>;
	seat: string | null;
};

// The field takes three digits (`100-offices` «Αριθμός εγκατάστασης»).
const MAX_TYPED_NUMBER = 999;

/** The smallest number from 1 that none of `taken` holds (0 is the seat's, «Η έδρα έχει 0»). */
function freeNumber(taken: readonly number[]): number {
	let free = 1;
	while (taken.includes(free) && free < MAX_TYPED_NUMBER) free += 1;
	return free;
}

/**
 * 🔴 D-W61-A8 · D-W61-3B (`setup.js` `S.o1`, `S.o2`, `S.hq`; 100's rules): where the step starts — every office chosen (the
 * prototype's), each with its till's tax office and number when it has one; a new one with the seat's tax office and the
 * next free number; the seat the office whose till is the seat, else the first.
 */
export function tillSetupOfficesStart(offices: readonly TillOffice[]): TillSetupOffices {
	const seatOffice = offices.find((office) => office.branch?.seat) ?? null;
	const seat = seatOffice?.id ?? offices[0]?.id ?? null;
	const seatTaxOffice = seatOffice?.branch?.taxOffice.trim() ?? '';
	const taken = offices.flatMap((office) => (office.branch ? [office.branch.number] : []));
	const values: Record<string, TillSetupOfficeValues> = {};
	for (const office of offices) {
		if (office.branch) {
			values[office.id] = {
				chosen: true,
				taxOffice: office.branch.taxOffice,
				number: String(office.branch.number)
			};
			continue;
		}
		// «Η έδρα έχει 0»: a new seat holds 0, every other new office the next free number.
		const number = office.id === seat ? 0 : freeNumber(taken);
		taken.push(number);
		values[office.id] = { chosen: true, taxOffice: seatTaxOffice, number: String(number) };
	}
	return { values, seat };
}

/**
 * 🔴 D-W61-A8 · D-W61-33 (`setup.js` `data-hq`): «Ορισμός ως έδρα» — the seat moves to `officeId`. Between two offices without
 * a till yet the numbers typed swap (the 0 goes with the seat, its number to the one that was), so none is left twice; a
 * till that exists keeps its number, as a seat moved in «Έδρα και ιατρεία» does (the server never asks «έδρα = 0»).
 */
export function tillSetupMoveSeat(
	offices: readonly TillOffice[],
	state: TillSetupOffices,
	officeId: string
): TillSetupOffices {
	const from = state.seat;
	if (from === null || from === officeId || !state.values[officeId]?.chosen) {
		return { values: state.values, seat: officeId };
	}
	const hasTill = (id: string) => offices.some((office) => office.id === id && office.branch);
	if (hasTill(from) || hasTill(officeId)) return { values: state.values, seat: officeId };
	const values = { ...state.values };
	values[from] = { ...values[from], number: state.values[officeId].number };
	values[officeId] = { ...values[officeId], number: state.values[from].number };
	return { values, seat: officeId };
}

/** The offices chosen for a till, in the doctor's order. */
export function tillSetupChosenOffices(
	offices: readonly TillOffice[],
	state: TillSetupOffices
): TillOffice[] {
	return offices.filter((office) => state.values[office.id]?.chosen);
}

/**
 * 🔴 D-W61-A8 (`setup.js` `data-toggle`): an office in or out — an office that already has a till stays in (its removal is
 * «Αφαίρεση ταμείου» of «Έδρα και ιατρεία», U-255, never a press here); a seat left out passes to the first still chosen.
 */
export function tillSetupToggleOffice(
	offices: readonly TillOffice[],
	state: TillSetupOffices,
	officeId: string
): TillSetupOffices {
	const office = offices.find((entry) => entry.id === officeId);
	const current = state.values[officeId];
	if (!office || !current || (office.branch && current.chosen)) return state;
	const values = { ...state.values, [officeId]: { ...current, chosen: !current.chosen } };
	const next = { values, seat: state.seat };
	if (next.seat === null || !values[next.seat]?.chosen) {
		next.seat = offices.find((entry) => values[entry.id]?.chosen)?.id ?? null;
	}
	return next;
}

/** 🔴 D-W61-A8: what is wrong with one chosen office — its tax office empty, its number empty or another's. */
export type TillSetupOfficeProblems = {
	taxOffice: 'missing' | null;
	number: 'missing' | 'taken' | null;
};

/** Whether an office of the step is the seat (its number is 0 and its field is not drawn, «Η έδρα έχει 0»). */
const isSeat = (state: TillSetupOffices, officeId: string) => state.seat === officeId;

/** The seat's number: its till's when it has one, else 0 unless another till holds it (then the next free). */
function seatNumber(offices: readonly TillOffice[], seat: TillOffice): number {
	if (seat.branch) return seat.branch.number;
	const taken = offices.flatMap((office) =>
		office.branch && office.id !== seat.id ? [office.branch.number] : []
	);
	return taken.includes(0) ? freeNumber(taken) : 0;
}

/** The number an office of the step will hold: the seat's own, the typed one of any other (`null` none typed). */
function numberOf(
	offices: readonly TillOffice[],
	state: TillSetupOffices,
	office: TillOffice
): number | null {
	if (isSeat(state, office.id)) return seatNumber(offices, office);
	const typed = tillBranchNumberTyped(state.values[office.id]?.number ?? '');
	return typed === '' ? null : Number(typed);
}

/**
 * 🔴 D-W61-A8 · D-W61-3B (`setup.js` `VALID.offices`): each chosen office's problems — a number another chosen office will
 * hold (the seat's too) at once, an empty tax office or number only once «Επόμενο» was tried. The seat has no number to
 * type; with one office there is none either.
 */
export function tillSetupOfficeProblems(
	offices: readonly TillOffice[],
	state: TillSetupOffices,
	officeId: string,
	tried: boolean
): TillSetupOfficeProblems {
	const values = state.values[officeId];
	const office = offices.find((entry) => entry.id === officeId);
	if (!values?.chosen || !office) return { taxOffice: null, number: null };
	const taxOffice = tried && !values.taxOffice.trim() ? 'missing' : null;
	if (isSeat(state, officeId) || offices.length < 2) return { taxOffice, number: null };
	const own = numberOf(offices, state, office);
	if (own === null) return { taxOffice, number: tried ? 'missing' : null };
	const taken = tillSetupChosenOffices(offices, state).some(
		(other) => other.id !== officeId && numberOf(offices, state, other) === own
	);
	return { taxOffice, number: taken ? 'taken' : null };
}

/** 🔴 D-W61-A8 (`setup.js` `VALID.offices`): «Επόμενο» may write — an office chosen, each with its tax office and number. */
export function isTillSetupOfficesComplete(
	offices: readonly TillOffice[],
	state: TillSetupOffices
): boolean {
	const chosen = tillSetupChosenOffices(offices, state);
	if (chosen.length === 0 || state.seat === null || !state.values[state.seat]?.chosen) return false;
	return chosen.every((office) => {
		const problems = tillSetupOfficeProblems(offices, state, office.id, true);
		return problems.taxOffice === null && problems.number === null;
	});
}

/** One write of the step: a till added, a till's tax office or number changed, or the seat moved to another till. */
export type TillSetupOfficeWrite =
	| { kind: 'create'; input: TillBranchInput }
	| { kind: 'update'; officeId: string; change: TillBranchChange }
	| { kind: 'seat'; officeId: string };

/**
 * 🔴 D-W61-A8 · D-W61-32 (the server's rule: «the first branch of the doctor becomes the head office»): what «Επόμενο» sends,
 * in its order — the seat's till first when it has none (number 0, or the next free when a till holds 0), then every other
 * chosen office without one (its number typed), then ONLY what changed of the tills there are (100's `PATCH`), and last the
 * seat moved to the office chosen when another till is the seat now (D-W61-3C, every number kept). The phone is never asked
 * here: a new till prints the business's (`null`).
 */
export function tillSetupOfficesPlan(
	offices: readonly TillOffice[],
	state: TillSetupOffices
): TillSetupOfficeWrite[] {
	if (!isTillSetupOfficesComplete(offices, state) || state.seat === null) return [];
	const seat = offices.find((office) => office.id === state.seat);
	if (!seat) return [];
	const chosen = tillSetupChosenOffices(offices, state);
	const ordered = [seat, ...chosen.filter((office) => office.id !== seat.id)];
	const writes: TillSetupOfficeWrite[] = [];
	for (const office of ordered) {
		const values = state.values[office.id];
		const taxOffice = values.taxOffice.trim();
		const number = numberOf(offices, state, office) ?? 0;
		if (!office.branch) {
			writes.push({
				kind: 'create',
				input: { officeId: office.id, number, taxOffice, phone: null }
			});
			continue;
		}
		const change: TillBranchChange = {
			...(taxOffice !== office.branch.taxOffice.trim() ? { taxOffice } : {}),
			...(number !== office.branch.number ? { number } : {})
		};
		if (Object.keys(change).length > 0)
			writes.push({ kind: 'update', officeId: office.id, change });
	}
	const otherSeat = offices.some((office) => office.id !== seat.id && office.branch?.seat);
	if (seat.branch ? !seat.branch.seat : otherSeat) writes.push({ kind: 'seat', officeId: seat.id });
	return writes;
}

// ———————————————————————————————————— Step 4 · series ————————————————————————————————————

/** 🔴 D-W61-A0: the two kinds whose numbering goes on from another program (U-248: «στις δύο σειρές που έχουν νόημα»). */
export const TILL_SETUP_CONTINUED_KINDS = ['11.2', '2.1'] as const;
export type TillSetupContinuedKind = (typeof TILL_SETUP_CONTINUED_KINDS)[number];

const isContinued = (kind: TillSeriesKind): kind is TillSetupContinuedKind =>
	(TILL_SETUP_CONTINUED_KINDS as readonly string[]).includes(kind);

/**
 * 🔴 D-W61-AA (`setup.js` `series`): one row of an office's six — its kind, the office's series of that kind (its default,
 * else the first made; `null` none yet: the server makes it), and whether its first number may still be given (an ΑΠΥ or
 * a ΤΠΥ that issued nothing and that no card payment holds; one that issued keeps its numbering, D-W61-A0).
 */
export type TillSetupSeriesRow = {
	kind: TillSeriesKind;
	series: TillSeriesFacts | null;
	numbered: boolean;
};

/** 🔴 D-W61-AA: an office's six rows, in the prototype's order. */
export function tillSetupSeriesRows(list: readonly TillSeriesFacts[]): TillSetupSeriesRow[] {
	return TILL_SETUP_SERIES_KINDS.map((kind) => {
		const ofKind = list
			.filter((series) => series.myDataType === kind)
			.sort((left, right) => left.createdAt.localeCompare(right.createdAt));
		const series = ofKind.find((entry) => entry.isDefault) ?? ofKind[0] ?? null;
		const numbered =
			isContinued(kind) && (series === null || (series.lastDocument === null && !series.busy));
		return { kind, series, numbered };
	});
}

/** 🔴 D-W61-A0: «Συνεχίζει από» of each office as typed — its ΑΠΥ's and its ΤΠΥ's, by the office's id. */
export type TillSetupNumbers = Record<string, Partial<Record<TillSetupContinuedKind, string>>>;

/** 🔴 D-W61-A0: where «Συνεχίζει από» starts — the number the series' next document takes (1 for one not made yet). */
export function tillSetupNumbersStart(
	officeIds: readonly string[],
	series: Readonly<Record<string, readonly TillSeriesFacts[]>>
): TillSetupNumbers {
	const numbers: TillSetupNumbers = {};
	for (const officeId of officeIds) {
		const rows = tillSetupSeriesRows(series[officeId] ?? []);
		const typed: Partial<Record<TillSetupContinuedKind, string>> = {};
		for (const row of rows) {
			if (row.numbered && isContinued(row.kind)) {
				typed[row.kind] = String(row.series?.nextNumber ?? 1);
			}
		}
		numbers[officeId] = typed;
	}
	return numbers;
}

/** 🔴 D-W61-A0: a typed first number — digits only, 1 … 9 999 999 (`setup.js` `VALID.series`). */
export function isTillSetupNumberValid(typed: string): boolean {
	if (!/^\d{1,7}$/u.test(typed)) return false;
	const number = Number(typed);
	return number >= 1 && number <= TILL_SERIES_START_MAX;
}

/**
 * 🔴 D-W61-AA (`setup.js` `VALID.series`): «Επόμενο» may write — without «Συνεχίζω την αρίθμηση» always; with it every number
 * that may still be given is a number of the server's bound.
 */
export function isTillSetupSeriesReady(
	officeIds: readonly string[],
	series: Readonly<Record<string, readonly TillSeriesFacts[]>>,
	continuing: boolean,
	numbers: TillSetupNumbers
): boolean {
	if (!continuing) return true;
	return officeIds.every((officeId) =>
		tillSetupSeriesRows(series[officeId] ?? []).every(
			(row) =>
				!row.numbered ||
				!isContinued(row.kind) ||
				isTillSetupNumberValid(numbers[officeId]?.[row.kind] ?? '')
		)
	);
}

/** One «Δημιουργία βασικών σειρών» of the step: the office, and the first numbers it gives (none: the server's own, 1). */
export type TillSetupSeriesWrite = { officeId: string; startNumbers?: TillSeriesStartNumbers };

/**
 * 🔴 D-W61-AA · D-W61-A0: what «Επόμενο» sends — for each office of a till that lacks a kind, or (with «Συνεχίζω την
 * αρίθμηση») whose ΑΠΥ or ΤΠΥ gets another first number than it has now, ONE `bootstrap-defaults` with only the numbers
 * that changed; an office with its six and nothing changed sends nothing.
 */
export function tillSetupSeriesPlan(
	officeIds: readonly string[],
	series: Readonly<Record<string, readonly TillSeriesFacts[]>>,
	continuing: boolean,
	numbers: TillSetupNumbers
): TillSetupSeriesWrite[] {
	if (!isTillSetupSeriesReady(officeIds, series, continuing, numbers)) return [];
	const writes: TillSetupSeriesWrite[] = [];
	for (const officeId of officeIds) {
		const list = series[officeId] ?? [];
		const startNumbers: TillSeriesStartNumbers = {};
		if (continuing) {
			for (const row of tillSetupSeriesRows(list)) {
				if (!row.numbered || !isContinued(row.kind)) continue;
				const typed = Number(numbers[officeId]?.[row.kind] ?? '');
				if (typed !== (row.series?.nextNumber ?? 1)) startNumbers[row.kind] = typed;
			}
		}
		const named = Object.keys(startNumbers).length > 0;
		if (!named && isTillSetupSeriesComplete(list)) continue;
		writes.push(named ? { officeId, startNumbers } : { officeId });
	}
	return writes;
}

// ———————————————————————————————————— Step 5 · items ————————————————————————————————————

/**
 * 🔴 D-W61-AB: what the step offers — the services of the profile (a doctor with a profile whose services have a price),
 * or the starter items with a field of price (the till's licence alone, or a profile without services with a price).
 */
export type TillSetupItemsKind = 'services' | 'starter';

/** 🔴 D-W61-AB (`setup.js` `starter`): which of the two the step offers. */
export function tillSetupItemsKind(
	tillOnly: boolean,
	services: readonly TillProfileServiceChoice[]
): TillSetupItemsKind {
	return !tillOnly && services.some((service) => service.priceInCents > 0) ? 'services' : 'starter';
}

/**
 * 🔴 D-W61-AB (`setup.js` `EXTRA`): «Άλλα συνηθισμένα» under the services of the profile — the starter items the prototype
 * offers there («Γνωμάτευση», «Αναλώσιμα»; never «Τηλεϊατρική», U-89.1), as the server would make them, without a price.
 */
export const TILL_SETUP_EXTRA_CODES: readonly TillItemCatalogueCode[] = ['opinion', 'consumables'];

/** 🔴 D-W61-AB: the starter items of «Άλλα συνηθισμένα», in the server's order (none the scheme leaves out). */
export function tillSetupExtras(
	catalogue: readonly TillItemCatalogueEntry[]
): TillItemCatalogueEntry[] {
	return catalogue.filter((entry) => TILL_SETUP_EXTRA_CODES.includes(entry.code));
}

/** 🔴 D-W61-AB: «Τιμή για {είδος}» of each starter item as typed, by its code (`''` none: «Τιμή στην απόδειξη»). */
export type TillSetupPrices = Partial<Record<TillItemCatalogueCode, string>>;

/** 🔴 D-W61-0A: the starter items whose typed price is no amount (a third decimal, a sign) — nothing is sent while one is. */
export function tillSetupPriceProblems(
	catalogue: readonly TillItemCatalogueEntry[],
	prices: TillSetupPrices
): TillItemCatalogueCode[] {
	return catalogue.flatMap((entry) =>
		tillItemPriceCents(prices[entry.code] ?? '') === null ? [entry.code] : []
	);
}

/**
 * 🔴 D-W61-AB (`setup.js` `VALID.items`): «Επόμενο» of the starter items lights up — a price above 0 on one at least. A
 * typed price that is no amount is said under its field when it is pressed (D-W61-8G, the 105's way), nothing sent.
 */
export function isTillSetupStarterReady(
	catalogue: readonly TillItemCatalogueEntry[],
	prices: TillSetupPrices
): boolean {
	return catalogue.some((entry) => (tillItemPriceCents(prices[entry.code] ?? '') ?? 0) > 0);
}

/**
 * 🔴 D-W61-A1 · D-W61-AB: «Επόμενο» of the starter items — every starter item of the catalogue, each priced one with its
 * final price in cents («Όσα μείνουν χωρίς τιμή, τη ρωτάμε την ώρα της απόδειξης»: born at 0); `null` while a price is no
 * amount or the catalogue is empty.
 */
export function tillSetupStarterChoice(
	catalogue: readonly TillItemCatalogueEntry[],
	prices: TillSetupPrices
): TillItemsSeedChoice | null {
	if (catalogue.length === 0 || tillSetupPriceProblems(catalogue, prices).length > 0) return null;
	const priced = catalogue.flatMap((entry) => {
		const cents = tillItemPriceCents(prices[entry.code] ?? '') ?? 0;
		return cents > 0 ? [{ code: entry.code, totalInCents: cents }] : [];
	});
	return {
		codes: catalogue.map((entry) => entry.code),
		...(priced.length > 0 ? { prices: priced } : {})
	};
}

/** 🔴 D-W61-A1 · D-W61-AB: «Άλλα συνηθισμένα» ticked — the codes chosen, without a price (`null` none). */
export function tillSetupExtrasChoice(
	extras: readonly TillItemCatalogueEntry[],
	chosen: readonly string[]
): TillItemsSeedChoice | null {
	const codes = extras.filter((entry) => chosen.includes(entry.code)).map((entry) => entry.code);
	return codes.length > 0 ? { codes } : null;
}

/**
 * 🔴 U-253 · D-W61-AB (`setup.js` `items`, `w61-texts-s10.md` «Βήμα 5»): the ONE VAT line of the services — under «Απαλλαγή
 * από ΦΠΑ σε όλα» the 106's «Χωρίς ΦΠΑ, με το ειδικό καθεστώς σας.»; a profession with VAT «Με ΦΠΑ {ν} %…» (under
 * «Μειωμένοι συντελεστές» with what the receipts carry); else «Χωρίς ΦΠΑ (άρθρο 22)…» — each saying where it changes.
 */
export function tillSetupVatText(
	defaults: TillItemDefaults,
	reference: TillItemReference | null,
	locale: Locale
): string {
	const options = { locale };
	if (defaults.regime === 'zero') return m.till_from_services_vat_zero({}, options);
	if (defaults.vatRate === 0) return m.till_setup_items_vat_exempt({}, options);
	const rate = formatDecimal(defaults.vatRate, locale, 2, 0);
	const reduced = reference?.reducedRates[defaults.vatRate];
	return defaults.regime === 'reduced' && reduced !== undefined
		? m.till_setup_items_vat_reduced(
				{ rate, reduced: formatDecimal(reduced, locale, 2, 0) },
				options
			)
		: m.till_setup_items_vat_rate({ rate }, options);
}

// The reason of the article 22 (`vatExemption 7` with the rate 0, the 104's).
const ARTICLE_22 = 7;

/**
 * 🔴 U-253 · D-W61-AB (`setup.js` `items` starter): the VAT under a starter item, as the server would make it — «Χωρίς ΦΠΑ
 * (άρθρο 22)» for the article 22, «Χωρίς ΦΠΑ» for another reason, «ΦΠΑ {ν} %» with a rate.
 */
export function tillSetupEntryVatText(entry: TillItemCatalogueEntry, locale: Locale): string {
	const options = { locale };
	if (entry.vatRate > 0) {
		return m.till_items_vat({ rate: formatDecimal(entry.vatRate, locale, 2, 0) }, options);
	}
	return entry.vatExemption === ARTICLE_22
		? m.till_business_services_exempt({}, options)
		: m.till_items_vat_exempt({}, options);
}

/** 🔴 D-W61-AB: «υπάρχοντα είδη ⇒ το βήμα το λέει» — «Έχετε ήδη 1 είδος», «Έχετε ήδη {ν} είδη». */
export function tillSetupItemsHaveText(count: number, locale: Locale): string {
	return count === 1
		? m.till_setup_items_have_one({}, { locale })
		: m.till_setup_items_have_many({ count }, { locale });
}

// ———————————————————————————————————— Step 6 · ways of payment ————————————————————————————————————

/** 🔴 D-W61-AC: the ways the step offers — three cards, and three more under «Περισσότεροι τρόποι» (`setup.js` `PAY`). */
export type TillSetupWay = Extract<
	TillPaymentMethod,
	'cash' | 'pos' | 'iris' | 'deposit' | 'check' | 'credit'
>;
export const TILL_SETUP_WAYS: readonly TillSetupWay[] = ['cash', 'pos', 'iris'];
export const TILL_SETUP_MORE_WAYS: readonly TillSetupWay[] = ['deposit', 'check', 'credit'];
const ALL_WAYS: readonly TillSetupWay[] = [...TILL_SETUP_WAYS, ...TILL_SETUP_MORE_WAYS];
// 🔴 D-W61-AG: a card and IRIS are stored only with a terminal set up for the office (🔴 D-W62-1D: the bundle's `configured`).
const TERMINAL_WAYS: readonly TillSetupWay[] = ['pos', 'iris'];

const isWay = (method: TillPaymentMethod): method is TillSetupWay =>
	(ALL_WAYS as readonly string[]).includes(method);

/**
 * 🔴 D-W62-1D (120's rule): a pair of a card or IRIS whose terminal is set up for the office — `configured` of the menu as
 * the checkout computes it, never whether a stored row names a provider (a terminal that went keeps its stored row).
 */
const hasTerminal = (row: TillOfficeMenuRow, way: TillSetupWay) =>
	row.method === way && row.configured;

/**
 * 🔴 D-W61-AC · U-248 (`97-setup.html` γύρος 2: «αν δεν έχουν δηλωθεί τρόποι πληρωμής, ξεκινά με τα μετρητά»): where the
 * step starts — a stored menu that offers a way: what it offers; else what the profile declares («Ξεκινήσαμε από όσα
 * δηλώσατε στο προφίλ σας»); else «Μετρητά».
 */
export function tillSetupWaysStart(menu: TillPaymentMethodsFacts | null): TillSetupWay[] {
	if (menu && isTillSetupMenuOffered(menu.rows)) {
		const offered = menu.rows
			.filter((row) => row.enabled && row.priority >= 1)
			.map((row) => row.method)
			.filter(isWay);
		return ALL_WAYS.filter((way) => offered.includes(way));
	}
	const declared = (menu?.profile ?? []).filter(isWay);
	return declared.length > 0 ? ALL_WAYS.filter((way) => declared.includes(way)) : ['cash'];
}

/** 🔴 D-W61-AC: «Περισσότεροι τρόποι» stands open when one of its ways is chosen already. */
export function tillSetupMoreOpen(ways: readonly TillSetupWay[]): boolean {
	return ways.some((way) => TILL_SETUP_MORE_WAYS.includes(way));
}

/** 🔴 D-W61-AC: the doctor changed the ways the step started from. */
export function tillSetupWaysChanged(
	start: readonly TillSetupWay[],
	ways: readonly TillSetupWay[]
): boolean {
	return start.length !== ways.length || start.some((way) => !ways.includes(way));
}

/**
 * 🔴 D-W61-AG · D-W62-1D: a card or IRIS chosen that the office cannot store yet — no pair of it set up in the menu as the
 * checkout computes it (`working`, the bundle's rows) — the end says «Συνδέστε το τερματικό καρτών ή το κινητό σας…».
 */
export function tillSetupWaysUnstored(
	working: readonly TillOfficeMenuRow[] | null,
	ways: readonly TillSetupWay[]
): boolean {
	return TERMINAL_WAYS.some(
		(way) => ways.includes(way) && !(working ?? []).some((row) => hasTerminal(row, way))
	);
}

/**
 * 🔴 D-W61-AC · D-W61-AG · D-W61-A2: the COMPLETE menu «Ολοκλήρωση» stores for one office — in the order of the cards: «Μετρητά»;
 * each card / IRIS pair whose terminal is set up (🔴 D-W62-1D: `configured` of `working`, the menu as the checkout computes
 * it, in its order), switched on or off by its card; «Κατάθεση», «Επιταγή», «Επί πιστώσει» when chosen; and «Μετρητά»
 * whenever a card or IRIS is chosen without a terminal (the till opens with cash until it is set, `97-setup.html` «Κάρτα
 * χωρίς τερματικό»). A stored way the step does not show stays as it is, after them. Each row at its own place from 1,
 * 19 at most (`TILL_PAYMENT_METHODS_MAX_ROWS`); `[]` while nothing would be offered.
 */
export function tillSetupMenuPlan(
	menu: TillPaymentMethodsFacts | null,
	working: readonly TillOfficeMenuRow[] | null,
	ways: readonly TillSetupWay[]
): TillPaymentMethodRow[] {
	const stored = menu?.rows ?? [];
	const cash = ways.includes('cash') || tillSetupWaysUnstored(working, ways);
	const rows: Omit<TillPaymentMethodRow, 'priority'>[] = [];
	if (cash) rows.push({ method: 'cash', provider: null, enabled: true });
	for (const way of TERMINAL_WAYS) {
		for (const row of working ?? []) {
			if (hasTerminal(row, way)) {
				rows.push({ method: way, provider: row.provider, enabled: ways.includes(way) });
			}
		}
	}
	for (const way of TILL_SETUP_MORE_WAYS) {
		if (ways.includes(way)) rows.push({ method: way, provider: null, enabled: true });
	}
	for (const row of stored) {
		if (!isWay(row.method)) {
			rows.push({ method: row.method, provider: row.provider, enabled: row.enabled });
		}
	}
	const placed = rows
		.slice(0, TILL_PAYMENT_METHODS_MAX_ROWS)
		.map((row, index) => ({ ...row, priority: index + 1 }));
	return isTillSetupMenuOffered(placed) ? placed : [];
}
