import type { TillNextNumber, TillNextNumberView } from './types';

// A document's number past this is no number of a series (the server's own bound of a series' counter).
const MAX_NUMBER = 999_999_999;

/**
 * 🔴 D-W64-51 · U-65.6 (screen 134 «Αλλαγή αριθμού»): the series' next free number — a whole number from 1 within its
 * bound, else none — and whether a card payment holds the series now (its document and station are dropped: the page
 * says only that it waits).
 */
export function mapTillNextNumber(
	view: TillNextNumberView | null | undefined
): TillNextNumber | null {
	const read = typeof view === 'object' && view !== null ? (view as Record<string, unknown>) : null;
	const number = read?.nextNumber;
	if (typeof number !== 'number' || !Number.isSafeInteger(number) || number < 1) return null;
	if (number > MAX_NUMBER) return null;
	const busy = read?.busy;
	return { number, busy: typeof busy === 'object' && busy !== null };
}
