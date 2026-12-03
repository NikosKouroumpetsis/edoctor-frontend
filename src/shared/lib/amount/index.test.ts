import { describe, expect, it } from 'vitest';
import { readAmount, readAmountInCents } from './index';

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
