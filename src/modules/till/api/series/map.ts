import { isUuid } from '$shared/lib/ids';
import type {
	TillSeriesBootstrapBody,
	TillSeriesBootstrapView,
	TillSeriesCreateBody,
	TillSeriesChange,
	TillSeriesDetailFacts,
	TillSeriesDetailView,
	TillSeriesDocumentKind,
	TillSeriesFacts,
	TillSeriesInput,
	TillSeriesKind,
	TillSeriesListView,
	TillSeriesNewNames,
	TillSeriesNewNamesView,
	TillSeriesRef,
	TillSeriesStartNumbers,
	TillSeriesTaxBody,
	TillSeriesTaxInput,
	TillSeriesTaxListView,
	TillSeriesTaxRule,
	TillSeriesUpdateBody,
	TillSeriesView,
	TillTaxCatalogue,
	TillTaxCatalogueView,
	TillTaxCategory,
	TillTaxOption
} from './types';

// The server's bounds (`erp-document-series` schema and policy, `w61-b5` §5): a name and a description of 255, an
// abbreviation of 50, a myDATA code of a handful of characters, a number from 1. An office's series are a few dozen at
// most (six of the defaults, a few of the doctor's own): a longer list is a broken answer, cut here.
const MAX_CODE = 50;
const MAX_TEXT = 255;
const MAX_TYPE = 8;
const MAX_NUMBER = 999_999_999;
const MAX_ROWS = 100;
const MAX_CREATED = 100;
const DOCUMENT_KINDS: readonly TillSeriesDocumentKind[] = ['receipt', 'invoice', 'credit'];

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A trimmed word within its bound, else none. */
function text(value: unknown, max: number): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= max ? read : null;
}

/** An instant the calendar has, as the server wrote it; else none. */
function instant(value: unknown): string | null {
	return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
}

/** 🔴 D-W61-52: the last document — one of the three kinds and a real instant, else none at all. */
function lastDocumentOf(value: unknown): TillSeriesFacts['lastDocument'] {
	const row = record(value);
	const kind = DOCUMENT_KINDS.find((known) => known === row?.kind);
	const issuedAt = instant(row?.issuedAt);
	return kind && issuedAt ? { kind, issuedAt } : null;
}

/**
 * 🔴 U-65.6 · D-W61-52: one series field by field — without an id of the server's, a code and a whole next number it is
 * no series (`null`); its words are its description, else its name; every flag is `true` only when the server says so.
 */
export function mapTillSeries(
	view: TillSeriesView | TillSeriesListView[number] | null | undefined
): TillSeriesFacts | null {
	const row = record(view);
	if (!row) return null;
	const id = text(row.id, 64);
	const code = text(row.abbreviation, MAX_CODE);
	const next = row.nextNumber;
	if (!id || !isUuid(id) || !code) return null;
	if (typeof next !== 'number' || !Number.isInteger(next) || next < 1 || next > MAX_NUMBER) {
		return null;
	}
	return {
		id,
		code,
		description: text(row.description, MAX_TEXT) ?? text(row.series, MAX_TEXT) ?? code,
		myDataType: text(row.myDataType, MAX_TYPE) ?? '',
		isRetail: row.isRetail === true,
		isInvoice: row.isInvoice === true,
		isCredit: row.isCredit === true,
		isDefault: row.isDefault === true,
		isStart: row.isStart === true,
		serviceOnly: row.serviceOnly === true,
		nextNumber: next,
		busy: row.busy === true,
		createdAt: instant(row.createdAt) ?? '',
		archivedAt: instant(row.archivedAt),
		lastDocument: lastDocumentOf(row.lastDocument)
	};
}

/** 🔴 D-W61-52: an office's series in the server's order — each once, a broken row none. */
export function mapTillSeriesList(view: TillSeriesListView | null | undefined): TillSeriesFacts[] {
	const rows = Array.isArray(view) ? view.slice(0, MAX_ROWS) : [];
	const list: TillSeriesFacts[] = [];
	for (const row of rows) {
		const series = mapTillSeries(row);
		if (series && !list.some((known) => known.id === series.id)) list.push(series);
	}
	return list;
}

/** 🔴 D-W61-5E: «Δημιουργία βασικών σειρών» — how many it made (0: the office had them all, or a broken answer). */
export function mapTillSeriesBootstrapped(
	view: TillSeriesBootstrapView | null | undefined
): number {
	const count = record(view)?.createdSeries;
	return typeof count === 'number' && Number.isInteger(count) && count >= 0 && count <= MAX_CREATED
		? count
		: 0;
}

// 🔴 D-W61-60 (`w61-b6` §1): the six kinds of screen 103 in the prototype's order — the keys of `new-names`, the radios.
export const TILL_SERIES_KINDS: readonly TillSeriesKind[] = [
	'11.2',
	'11.1',
	'2.1',
	'1.1',
	'11.4',
	'5.2'
];
// The server's bounds of screen 103 (`w61-b6` §7): a start number 1 … 9 999 999; a series' documents counted, a few
// hundred thousand at most in a lifetime; a tax's rate a percentage; a code of the catalogue a small number; the gross
// amount of a threshold the column's `Int` of cents.
const MAX_START = 9_999_999;
const MAX_ISSUED = 999_999_999;
const MAX_TAX_CODE = 999;
const MAX_THRESHOLD_CENTS = 2_147_483_647;
const MAX_TAX_RULES = 20;
const MAX_TAX_OPTIONS = 50;
const TAX_CATEGORIES: readonly TillTaxCategory[] = ['WITHHOLDING_TAX', 'DIGITAL_TRANSACTION_FEE'];
const TAX_POLICIES: readonly TillSeriesTaxRule['policy'][] = [
	'ASK_AT_PAYMENT',
	'AUTO',
	'AUTO_OVER_THRESHOLD'
];

/** A whole number from `min` to `max`, else none. */
function whole(value: unknown, min: number, max: number): number | null {
	return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
		? value
		: null;
}

/** 🔴 D-W61-62: a series named in what follows a removal — its id and its code, else none. */
function refOf(value: unknown): TillSeriesRef | null {
	const row = record(value);
	const id = text(row?.id, 64);
	const code = text(row?.name, MAX_CODE);
	return id && isUuid(id) && code ? { id, code } : null;
}

/**
 * 🔴 U-65.6 · D-W61-62: ONE series field by field — the list's facts (no series without them), and only with its office's
 * id, a whole count of what it issued and a start number of the server's bounds; the flags `true` only when the server
 * says so; what follows a removal each `null` unless named whole.
 */
export function mapTillSeriesDetail(
	view: TillSeriesDetailView | null | undefined
): TillSeriesDetailFacts | null {
	const series = mapTillSeries(view);
	const row = record(view);
	if (!series || !row) return null;
	const officeId = text(row.financialBranchId, 64);
	const issuedCount = whole(row.issuedCount, 0, MAX_ISSUED);
	const startNumber = whole(row.startNumber, 1, MAX_START);
	if (!officeId || !isUuid(officeId) || issuedCount === null || startNumber === null) return null;
	const after = record(row.afterRemoval);
	return {
		...series,
		officeId,
		ownDescription: text(row.description, MAX_TEXT),
		startNumber,
		isTaxFee: row.isTaxFee === true,
		issuedCount,
		isOnlyOfKind: row.isOnlyOfKind === true,
		afterRemoval: {
			defaultSeries: refOf(after?.defaultSeries),
			startSeries: refOf(after?.startSeries)
		}
	};
}

/** 🔴 D-W61-61: the next free name of each of the six kinds — a name of the code's bound, else none. */
export function mapTillSeriesNewNames(
	view: TillSeriesNewNamesView | null | undefined
): TillSeriesNewNames {
	const row = record(view);
	const names = {} as TillSeriesNewNames;
	for (const kind of TILL_SERIES_KINDS) names[kind] = text(row?.[kind], MAX_CODE);
	return names;
}

/**
 * 🔴 U-65.6 · D-W61-65: the series' tax rules field by field — one of the two taxes, a policy that is a rule, a code and a
 * rate of the catalogue's kind, a threshold in whole cents; a broken row none. The first of each tax counts (the server keeps
 * one; an older write may have left two).
 */
export function mapTillSeriesTaxes(
	view: TillSeriesTaxListView | null | undefined
): TillSeriesTaxRule[] {
	const rows = Array.isArray(view) ? view.slice(0, MAX_TAX_RULES) : [];
	const rules: TillSeriesTaxRule[] = [];
	for (const entry of rows) {
		const row = record(entry);
		const category = TAX_CATEGORIES.find((known) => known === row?.category);
		const policy = TAX_POLICIES.find((known) => known === row?.policy);
		const taxCategory = whole(row?.taxCategory, 1, MAX_TAX_CODE);
		const percent = row?.taxPercent;
		const threshold = whole(row?.thresholdGrossAmountInCents, 0, MAX_THRESHOLD_CENTS) ?? 0;
		if (!category || !policy || taxCategory === null) continue;
		if (typeof percent !== 'number' || !Number.isFinite(percent) || percent < 0 || percent > 100) {
			continue;
		}
		if (rules.some((rule) => rule.category === category)) continue;
		rules.push({ category, policy, taxCategory, percent, thresholdInCents: threshold });
	}
	return rules;
}

/** One line of the catalogue: a code, the server's words (a text of the bound), a rate — else none. */
function optionOf(value: unknown): TillTaxOption | null {
	const row = record(value);
	const code = whole(row?.taxCategory, 1, MAX_TAX_CODE);
	const label = text(row?.label, MAX_TEXT);
	const percent = row?.percent;
	if (code === null || !label) return null;
	if (typeof percent !== 'number' || !Number.isFinite(percent) || percent < 0 || percent > 100) {
		return null;
	}
	return { code, label, percent };
}

/**
 * 🔴 D-W61-6E: the server's catalogue of the two taxes — each tax's lines in the server's order and with its words, each
 * code once; a tax the answer lacks has none (its page then has nothing to choose).
 */
export function mapTillTaxCatalogue(
	view: TillTaxCatalogueView | null | undefined
): TillTaxCatalogue {
	const catalogue: TillTaxCatalogue = { WITHHOLDING_TAX: [], DIGITAL_TRANSACTION_FEE: [] };
	const categories: unknown = record(view)?.categories;
	for (const entry of Array.isArray(categories) ? categories : []) {
		const row = record(entry);
		const category = TAX_CATEGORIES.find((known) => known === row?.category);
		if (!row || !category || catalogue[category].length > 0) continue;
		const lines: unknown[] = Array.isArray(row.subcategories)
			? row.subcategories.slice(0, MAX_TAX_OPTIONS)
			: [];
		for (const line of lines) {
			const option = optionOf(line);
			if (option && !catalogue[category].some((known) => known.code === option.code)) {
				catalogue[category].push(option);
			}
		}
	}
	return catalogue;
}

/**
 * 🔴 D-W61-60: «Δημιουργία σειράς» as the server takes it — the ONE name as `series` and `abbreviation`; a description
 * only when one was written (none: the kind's words); «Προεπιλογή» only when it was switched on.
 */
export function toTillSeriesCreateBody(input: TillSeriesInput): TillSeriesCreateBody {
	return {
		financialBranchId: input.officeId,
		series: input.name,
		abbreviation: input.name,
		startNumber: input.startNumber,
		myDataType: input.kind,
		...(input.description ? { description: input.description } : {}),
		...(input.isDefault ? { isDefault: true } : {})
	};
}

// 🔴 D-W61-A0: the two kinds whose numbering goes on from another program, in the body's order.
const CONTINUED_KINDS = ['11.2', '2.1'] as const;

/**
 * 🔴 D-W61-A0 · D-W61-5E: «Δημιουργία βασικών σειρών» of one office — the office alone (as before), and with the first set-up's
 * «Συνεχίζω την αρίθμηση» the first number of its ΑΠΥ and ΤΠΥ, each only when it is a whole number of the server's bound
 * (1 … 9 999 999): a number out of it is never sent (no `startNumbers` at all when none is left).
 */
export function toTillSeriesBootstrapBody(
	officeId: string,
	startNumbers?: TillSeriesStartNumbers
): TillSeriesBootstrapBody {
	const numbers: TillSeriesStartNumbers = {};
	for (const kind of CONTINUED_KINDS) {
		const value = startNumbers?.[kind];
		if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_START) {
			numbers[kind] = value;
		}
	}
	return Object.keys(numbers).length > 0
		? { financialBranchId: officeId, startNumbers: numbers }
		: { financialBranchId: officeId };
}

/** 🔴 D-W61-63: a change as the server takes it — ONLY what changed; a new name as both `series` and `abbreviation`. */
export function toTillSeriesUpdateBody(change: TillSeriesChange): TillSeriesUpdateBody {
	return {
		...(change.name !== undefined ? { series: change.name, abbreviation: change.name } : {}),
		...(change.description !== undefined ? { description: change.description } : {}),
		...(change.startNumber !== undefined ? { startNumber: change.startNumber } : {}),
		...(change.isDefault !== undefined ? { isDefault: change.isDefault } : {})
	};
}

/** 🔴 D-W61-65: one tax as the server takes it — «Όχι» alone; the code with a rule; the threshold only with «πάνω από». */
export function toTillSeriesTaxBody(input: TillSeriesTaxInput): TillSeriesTaxBody {
	if (input.policy === 'DISABLED') return { policy: 'DISABLED' };
	if (input.policy === 'AUTO_OVER_THRESHOLD') {
		return {
			policy: input.policy,
			taxCategory: input.taxCategory,
			thresholdGrossAmountInCents: input.thresholdInCents
		};
	}
	return { policy: input.policy, taxCategory: input.taxCategory };
}
