import type { TillActiveCartView, TillOpenCartFacts } from './types';

// A receipt holds a handful of lines; more is a broken answer, cut here. A text past these is no text of a cart's.
const MAX_LINES = 50;
const MAX_TEXT = 500;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A word of the answer, trimmed, within its bound; else none. */
function text(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= MAX_TEXT ? read : null;
}

/** An amount of cents: a whole number from 0, else none. */
function cents(value: unknown): number | null {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/**
 * 🔴 D-W61-B6 · D-W61-BB · U-65.6 · U-169 (screen 96): the office's open receipt as FACTS — an ACTIVE cart with at least
 * one line (an empty one is nothing begun), its customer's name alone, its lines' descriptions and how many lines, its total;
 * `null` for none, for one in another state and for an answer that is no cart.
 */
export function mapTillOpenCart(
	view: TillActiveCartView | null | undefined
): TillOpenCartFacts | null {
	const cart = record(view);
	if (!cart || cart.status !== 'ACTIVE') return null;
	const rows = (Array.isArray(cart.lines) ? cart.lines : []).slice(0, MAX_LINES).flatMap((line) => {
		const row = record(line);
		return row ? [row] : [];
	});
	const lines = rows.flatMap((row) => {
		const description = text(row.description);
		return description ? [description] : [];
	});
	const total = cents(record(cart.totals)?.totalAmountInCents);
	if (lines.length === 0 || total === null) return null;
	const counterpart = record(cart.counterpart);
	return {
		customer: text(record(counterpart?.snapshot)?.name),
		lines,
		count: rows.length,
		totalInCents: total
	};
}
