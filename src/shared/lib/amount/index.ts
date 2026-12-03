// Whole euros (at most eight digits), then a comma or a dot and one or two decimals; nothing else.
const AMOUNT = /^(\d{1,8})(?:[.,](\d{1,2}))?$/u;

/**
 * 🔴 U-65.6 · D-W51-44 · D-W61-6G (the one reader of an amount typed in the site, moved here from the doctor's charges): an
 * amount read strictly, in cents — euros with a comma or a dot and AT MOST two decimals, 0 to `maxCents` — or `null` for
 * anything else (empty, a third decimal, a sign, a letter, a grouping). Spaces are not read. Never rounded.
 */
export function readAmountInCents(text: string, maxCents: number): number | null {
	const match = AMOUNT.exec(text.replace(/\s/gu, ''));
	if (!match) return null;
	const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
	return cents <= maxCents ? cents : null;
}

/** The same amount in euros (0 to `max`), `null` for anything else: the reader above, a hundredth of its cents. */
export function readAmount(text: string, max: number): number | null {
	const cents = readAmountInCents(text, Math.round(max * 100));
	return cents === null ? null : cents / 100;
}
