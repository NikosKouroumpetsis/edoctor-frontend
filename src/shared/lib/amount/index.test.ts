import { describe, expect, it } from 'vitest';
import {
	AMOUNT_BACKSPACE,
	keepAmountTyped,
	readAmount,
	readAmountInCents,
	typeAmountKey
} from './index';

describe('🔴 D-W61-6G · the one reader of an amount typed (moved from the doctor’s charges, the same rule)', () => {
	it('🔴 U-65.6 · D-W51-44: a comma or a dot, at most two decimals, 0 to the bound — never rounded', () => {
		expect(readAmount('75', 99_999_999)).toBe(75);
		expect(readAmount(' 70,5 ', 99_999_999)).toBe(70.5);
		expect(readAmount('70.05', 99_999_999)).toBe(70.05);
		expect(readAmount('0', 99_999_999)).toBe(0);
		expect(readAmount('99999999', 99_999_999)).toBe(99_999_999);
		expect(readAmount('99999999,99', 99_999_999)).toBeNull();
	});

	it('(negative) U-65.6: anything else is none — empty, a third decimal, a sign, an exponent, a lone sign, a currency, a grouping, markup, a ninth digit', () => {
		for (const text of [
			'',
			'75,505',
			'-5',
			'1e3',
			'7,',
			',5',
			'75 €',
			'1.000,00',
			'<b>5</b>',
			'100000000'
		]) {
			expect(readAmount(text, 99_999_999), text).toBeNull();
			expect(readAmountInCents(text, 9_999_999_900), text).toBeNull();
		}
	});

	it('in cents, whole: «300» 30000, «300,5» 30050, «0,01» 1; past the bound in cents none (a column of `Int`: 2147483647)', () => {
		expect(readAmountInCents('300', 2_147_483_647)).toBe(30_000);
		expect(readAmountInCents('300,5', 2_147_483_647)).toBe(30_050);
		expect(readAmountInCents('0,01', 2_147_483_647)).toBe(1);
		expect(readAmountInCents('21474836,47', 2_147_483_647)).toBe(2_147_483_647);
		expect(readAmountInCents('21474836,48', 2_147_483_647)).toBeNull();
		// No float of a sum: 0,07 + its cents is exactly 7.
		expect(readAmountInCents('1,07', 2_147_483_647)).toBe(107);
	});
});

describe('U-273 · D-W62-78: an amount typed key by key (a keypad), and the same rules over a field', () => {
	const RULES = { separator: ',', maxDigits: 7, maxDecimals: 2 };
	const typed = (keys: string[], rules = RULES) =>
		keys.reduce((value, key) => typeAmountKey(value, key, rules), '');

	it('D-W62-78 (`sale.js:1585-1590`): digits, the comma once, two decimals, at most 7 digits, ⌫ takes the last', () => {
		expect(typed(['8', '0'])).toBe('80');
		expect(typed(['8', '0', ',', '5', '0'])).toBe('80,50');
		expect(typed(['8', ',', ',', '5'])).toBe('8,5');
		expect(typed(['8', ',', '5', '5', '5'])).toBe('8,55');
		expect(typed(['1', '2', '3', '4', '5', '6', '7', '8'])).toBe('1234567');
		expect(typed(['1', '2', '3', '4', '5', ',', '6', '7', '8'])).toBe('12345,67');
		expect(typed(['8', '0', AMOUNT_BACKSPACE])).toBe('8');
		expect(typed([AMOUNT_BACKSPACE])).toBe('');
	});

	it('D-W62-78: the comma first is «0,»; a lone 0 gives way to the next digit and takes no second 0', () => {
		expect(typed([','])).toBe('0,');
		expect(typed([',', '5'])).toBe('0,5');
		expect(typed(['0', '0'])).toBe('0');
		expect(typed(['0', '7'])).toBe('7');
		expect(typed(['0', ',', '0', '5'])).toBe('0,05');
	});

	it('(negative) U-65.6: anything but a digit, the sign or ⌫ changes nothing; the dot is the sign only where the rules say so', () => {
		for (const key of ['a', '-', '+', 'e', ' ', '€', '10', '.']) {
			expect(typeAmountKey('12', key, RULES), key).toBe('12');
		}
		expect(typeAmountKey('12', '.', { ...RULES, separator: '.' })).toBe('12.');
		expect(typeAmountKey('12', ',', { ...RULES, maxDecimals: 0 })).toBe('12');
	});

	it('D-W62-78: a field keeps the same amounts — a comma or a dot is the sign, anything else is left out', () => {
		expect(keepAmountTyped('80,5', RULES)).toBe('80,5');
		expect(keepAmountTyped('80.55', RULES)).toBe('80,55');
		expect(keepAmountTyped('1.000,00', RULES)).toBe('1,00');
		expect(keepAmountTyped('-12a3 €', RULES)).toBe('123');
		expect(keepAmountTyped('99999999', RULES)).toBe('9999999');
		expect(keepAmountTyped('005', RULES)).toBe('5');
		expect(keepAmountTyped('<b>5</b>', RULES)).toBe('5');
		expect(keepAmountTyped('7.25', { ...RULES, separator: '.' })).toBe('7.25');
	});
});
