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

export type AmountKeyRules = { separator: string; maxDigits: number; maxDecimals: number };

export const AMOUNT_BACKSPACE = 'backspace';

/**
 * An amount typed one key at a time: a digit, the decimal sign or `backspace`. A digit past the digits allowed (every
 * digit counted) or past the decimals is not taken; the sign once («0,» when first); a lone «0» gives way to a digit.
 */
export function typeAmountKey(value: string, key: string, rules: AmountKeyRules): string {
	if (key === AMOUNT_BACKSPACE) return value.slice(0, -1);
	if (key === rules.separator) {
		if (rules.maxDecimals < 1 || value.includes(rules.separator)) return value;
		return `${value || '0'}${rules.separator}`;
	}
	if (!/^\d$/u.test(key)) return value;
	const [, decimals] = value.split(rules.separator);
	if (decimals !== undefined && decimals.length >= rules.maxDecimals) return value;
	if (value.replace(rules.separator, '').length >= rules.maxDigits) return value;
	if (value === '0') return key;
	return value + key;
}

/**
 * The same rules over a whole text (pasted or typed in a field): each digit and each comma or dot (the decimal sign)
 * taken in turn as a key, anything else left out — so a field and a keypad keep the same amounts.
 */
export function keepAmountTyped(raw: string, rules: AmountKeyRules): string {
	let value = '';
	for (const char of raw) {
		if (char === ',' || char === '.') value = typeAmountKey(value, rules.separator, rules);
		else value = typeAmountKey(value, char, rules);
	}
	return value;
}
