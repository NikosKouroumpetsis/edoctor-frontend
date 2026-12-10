import { describe, expect, it } from 'vitest';
import { encodeQr, qrVersionFor } from './index';
import reference from './qr-reference.fixture.json';

type Reference = { text: string; version: number; mask: number; size: number; rows: string[] };

/** A finder pattern's 7 × 7 at (`top`, `left`): its ring and its 3 × 3 core dark, the ring between light. */
function finderAt(rows: string[], top: number, left: number): boolean {
	for (let r = 0; r < 7; r += 1) {
		for (let c = 0; c < 7; c += 1) {
			const ring = r === 0 || r === 6 || c === 0 || c === 6;
			const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
			if ((rows[top + r][left + c] === '1') !== (ring || core)) return false;
		}
	}
	return true;
}

describe('🔴 D-W62-E6 · the QR encoder of the web (no dependency)', () => {
	it('D-W62-E6: the 12 reference texts draw the SAME symbol, cell by cell — size, version, mask and every row', () => {
		const cases = reference as Reference[];
		expect(cases).toHaveLength(12);
		for (const { text, version, mask, size, rows } of cases) {
			expect(encodeQr(text), text).toEqual({ version, mask, size, rows });
		}
	});

	it('D-W62-E6: bytes of UTF-8 at level M — Greek and «€» take their bytes, the version grows with them', () => {
		expect(qrVersionFor('A')).toBe(1);
		expect(qrVersionFor('a'.repeat(14))).toBe(1);
		expect(qrVersionFor('a'.repeat(15))).toBe(2);
		// 27 characters, 41 bytes: version 3 (a version 2 holds 26 bytes).
		expect(qrVersionFor('Απόδειξη ΑΠΥ 129 · 100,00 €')).toBe(3);
		const symbol = encodeQr('https://example.test/r/1');
		expect(symbol?.size).toBe(25);
		expect(symbol?.rows.every((row) => /^[01]{25}$/u.test(row))).toBe(true);
	});

	it('D-W62-E6 · D-W62-EH: a link of 300 characters fits (version 13), and so does one of the server’s 1 000', () => {
		const link = (length: number) => `https://example.test/${'a'.repeat(length - 21)}`;
		expect(qrVersionFor(link(300))).toBe(13);
		expect(encodeQr(link(300))?.size).toBe(69);
		expect(qrVersionFor(link(1000))).toBe(26);
	});

	it('D-W62-E6 (negative): a text that no version holds draws NO symbol — never half of one', () => {
		expect(qrVersionFor('a'.repeat(2331))).toBe(40);
		expect(qrVersionFor('a'.repeat(2332))).toBeNull();
		expect(encodeQr('a'.repeat(2332))).toBeNull();
		expect(encodeQr('€'.repeat(778))).toBeNull();
	});

	it('D-W62-E6: every symbol has its three finder patterns, its timing lines and its dark module', () => {
		for (const text of ['A', 'https://example.test/receipt/q1?SIG=3A18F6D4B2907E5C3A18F6D4']) {
			const symbol = encodeQr(text);
			if (!symbol) throw new Error('no symbol');
			const { rows, size } = symbol;
			expect(finderAt(rows, 0, 0)).toBe(true);
			expect(finderAt(rows, 0, size - 7)).toBe(true);
			expect(finderAt(rows, size - 7, 0)).toBe(true);
			for (let index = 8; index < size - 8; index += 1) {
				expect(rows[6][index]).toBe(index % 2 === 0 ? '1' : '0');
				expect(rows[index][6]).toBe(index % 2 === 0 ? '1' : '0');
			}
			expect(rows[size - 8][8]).toBe('1');
		}
	});

	it('D-W62-E6: the same text draws the same symbol every time (a pure function)', () => {
		const text = 'https://example.test/receipt/q1?SIG=3A18F6D4';
		expect(encodeQr(text)).toEqual(encodeQr(text));
	});
});
