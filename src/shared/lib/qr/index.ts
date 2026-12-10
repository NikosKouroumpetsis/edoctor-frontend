/*
 * 🔴 D-W62-E6 (wave 6.2, screen 115): our own QR encoder — no dependency, no image of a third party, no `eval`. ISO/IEC
 * 18004 in byte mode (the text's UTF-8 bytes), error correction level M, versions 1 … 40, the mask of the lowest penalty.
 * The penalty rules are those of the encoder the application draws with (`react-native-qrcode-svg` ⇒ `qrcode`), so the
 * same text draws the same symbol on both sides: the reference matrices of `qr-reference.fixture.json` prove it.
 */

/** A drawn symbol: its version, the mask chosen, its side in modules and its rows (`'1'` dark, `'0'` light). */
export type QrMatrix = {
	version: number;
	mask: number;
	size: number;
	rows: string[];
};

// Level M, per version (index 0 unused): the error-correction codewords of each block, and the number of blocks.
const ECC_PER_BLOCK = [
	-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28,
	28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28
];
const BLOCKS = [
	-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25,
	26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49
];
const MAX_VERSION = 40;
// The level's two bits in the format information (L 01, M 00, Q 11, H 10).
const LEVEL_M_BITS = 0;
const BYTE_MODE = 0b0100;
const PAD_BYTES = [0xec, 0x11];

/** The modules a version holds for its codewords (all but the function patterns and the format / version bits). */
function rawModules(version: number): number {
	let modules = (16 * version + 128) * version + 64;
	if (version >= 2) {
		const aligns = Math.floor(version / 7) + 2;
		modules -= (25 * aligns - 10) * aligns - 55;
		if (version >= 7) modules -= 36;
	}
	return modules;
}

const totalCodewords = (version: number) => Math.floor(rawModules(version) / 8);
const dataCodewords = (version: number) =>
	totalCodewords(version) - ECC_PER_BLOCK[version] * BLOCKS[version];
const countBits = (version: number) => (version < 10 ? 8 : 16);

/** 🔴 D-W62-E6: the smallest version that holds `bytes` at level M; `null` when even version 40 cannot. */
function versionFor(bytes: number): number | null {
	for (let version = 1; version <= MAX_VERSION; version += 1) {
		if (4 + countBits(version) + 8 * bytes <= dataCodewords(version) * 8) return version;
	}
	return null;
}

/** The version a text needs (its UTF-8 bytes at level M), `null` when it does not fit — a cheap check before drawing. */
export function qrVersionFor(text: string): number | null {
	return versionFor(new TextEncoder().encode(text).length);
}

// GF(256) with the polynomial x⁸ + x⁴ + x³ + x² + 1 (0x11D): exponents and logarithms, built once (constant tables).
const EXP: readonly number[] = (() => {
	const table: number[] = [];
	let value = 1;
	for (let index = 0; index < 255; index += 1) {
		table.push(value);
		value <<= 1;
		if (value & 0x100) value ^= 0x11d;
	}
	return [...table, ...table];
})();
const LOG: readonly number[] = (() => {
	const table = Array.from({ length: 256 }, () => 0);
	for (let index = 0; index < 255; index += 1) table[EXP[index]] = index;
	return table;
})();

const multiply = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

/** The Reed–Solomon generator of `degree` codewords: (x − α⁰)(x − α¹)…(x − α^(degree−1)), highest term first. */
function generator(degree: number): number[] {
	let poly = [1];
	for (let index = 0; index < degree; index += 1) {
		const next = Array.from({ length: poly.length + 1 }, () => 0);
		poly.forEach((coefficient, at) => {
			next[at] ^= coefficient;
			next[at + 1] ^= multiply(coefficient, EXP[index]);
		});
		poly = next;
	}
	return poly;
}

/** The error-correction codewords of one block: the remainder of its data by the generator. */
function remainder(data: readonly number[], degree: number): number[] {
	const divisor = generator(degree);
	const rest = [...data, ...Array.from({ length: degree }, () => 0)];
	for (let index = 0; index < data.length; index += 1) {
		const factor = rest[index];
		if (factor === 0) continue;
		for (let at = 1; at < divisor.length; at += 1)
			rest[index + at] ^= multiply(divisor[at], factor);
	}
	return rest.slice(data.length);
}

/** The data codewords of `bytes`: mode, count, the bytes, the terminator, the pad to a byte and the pad codewords. */
function dataOf(bytes: Uint8Array, version: number): number[] {
	const capacity = dataCodewords(version) * 8;
	const bits: number[] = [];
	const put = (value: number, length: number) => {
		for (let shift = length - 1; shift >= 0; shift -= 1) bits.push((value >>> shift) & 1);
	};
	put(BYTE_MODE, 4);
	put(bytes.length, countBits(version));
	bytes.forEach((byte) => put(byte, 8));
	if (bits.length + 4 <= capacity) put(0, 4);
	while (bits.length % 8 !== 0) bits.push(0);
	for (let pad = 0; bits.length < capacity; pad += 1) put(PAD_BYTES[pad % 2], 8);
	const words: number[] = [];
	for (let index = 0; index < bits.length; index += 8) {
		words.push(bits.slice(index, index + 8).reduce((word, bit) => (word << 1) | bit, 0));
	}
	return words;
}

/** The codewords in their order on the symbol: the blocks' data interleaved, then their error correction interleaved. */
function codewordsOf(data: readonly number[], version: number): number[] {
	const total = totalCodewords(version);
	const blocks = BLOCKS[version];
	const ecc = ECC_PER_BLOCK[version];
	const shortLength = Math.floor(total / blocks);
	const shortBlocks = blocks - (total % blocks);
	const groups: { data: number[]; ecc: number[] }[] = [];
	let offset = 0;
	for (let block = 0; block < blocks; block += 1) {
		const length = shortLength - ecc + (block < shortBlocks ? 0 : 1);
		const words = data.slice(offset, offset + length);
		offset += length;
		groups.push({ data: words, ecc: remainder(words, ecc) });
	}
	const out: number[] = [];
	for (let index = 0; index <= shortLength - ecc; index += 1) {
		for (const group of groups) if (index < group.data.length) out.push(group.data[index]);
	}
	for (let index = 0; index < ecc; index += 1)
		for (const group of groups) out.push(group.ecc[index]);
	return out;
}

/** The centres of the alignment patterns on each axis (none for version 1). */
function alignments(version: number): number[] {
	if (version === 1) return [];
	const count = Math.floor(version / 7) + 2;
	const size = version * 4 + 17;
	const step = size === 145 ? 26 : Math.ceil((size - 13) / (2 * count - 2)) * 2;
	const positions = [size - 7];
	for (let index = 1; index < count - 1; index += 1) positions.push(positions[index - 1] - step);
	positions.push(6);
	return positions.reverse();
}

/** Whether mask `mask` flips the module at (`row`, `col`). */
function flips(mask: number, row: number, col: number): boolean {
	switch (mask) {
		case 0:
			return (row + col) % 2 === 0;
		case 1:
			return row % 2 === 0;
		case 2:
			return col % 3 === 0;
		case 3:
			return (row + col) % 3 === 0;
		case 4:
			return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
		case 5:
			return ((row * col) % 2) + ((row * col) % 3) === 0;
		case 6:
			return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
		default:
			return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
	}
}

/** One symbol being drawn: its modules and which of them the function patterns hold. */
class QrSymbol {
	readonly size: number;
	readonly dark: boolean[][];
	readonly reserved: boolean[][];

	constructor(readonly version: number) {
		this.size = version * 4 + 17;
		this.dark = Array.from({ length: this.size }, () =>
			Array.from({ length: this.size }, () => false)
		);
		this.reserved = Array.from({ length: this.size }, () =>
			Array.from({ length: this.size }, () => false)
		);
	}

	fix(row: number, col: number, dark: boolean) {
		this.dark[row][col] = dark;
		this.reserved[row][col] = true;
	}

	/** The three finder patterns with their light separators, the timing lines and the alignment patterns. */
	drawPatterns() {
		const { size } = this;
		for (const [top, left] of [
			[0, 0],
			[size - 7, 0],
			[0, size - 7]
		]) {
			for (let r = -1; r <= 7; r += 1) {
				for (let c = -1; c <= 7; c += 1) {
					const row = top + r;
					const col = left + c;
					if (row < 0 || row >= size || col < 0 || col >= size) continue;
					const ring =
						(r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
						(c >= 0 && c <= 6 && (r === 0 || r === 6));
					const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
					this.fix(row, col, ring || core);
				}
			}
		}
		for (let index = 8; index < size - 8; index += 1) {
			this.fix(index, 6, index % 2 === 0);
			this.fix(6, index, index % 2 === 0);
		}
		const centres = alignments(this.version);
		for (const row of centres) {
			for (const col of centres) {
				const finder =
					(row === 6 && col === 6) ||
					(row === 6 && col === size - 7) ||
					(row === size - 7 && col === 6);
				if (finder) continue;
				for (let r = -2; r <= 2; r += 1) {
					for (let c = -2; c <= 2; c += 1) {
						this.fix(
							row + r,
							col + c,
							Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)
						);
					}
				}
			}
		}
	}

	/** The format information of level M with `mask` (BCH 15,5, masked by 0x5412), both copies, and the dark module. */
	drawFormat(mask: number) {
		const { size } = this;
		const data = (LEVEL_M_BITS << 3) | mask;
		let rest = data;
		for (let index = 0; index < 10; index += 1) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
		const bits = ((data << 10) | rest) ^ 0x5412;
		for (let index = 0; index < 15; index += 1) {
			const dark = ((bits >>> index) & 1) === 1;
			if (index < 6) this.fix(index, 8, dark);
			else if (index < 8) this.fix(index + 1, 8, dark);
			else this.fix(size - 15 + index, 8, dark);
			if (index < 8) this.fix(8, size - index - 1, dark);
			else if (index < 9) this.fix(8, 15 - index, dark);
			else this.fix(8, 14 - index, dark);
		}
		this.fix(size - 8, 8, true);
	}

	/** The version information from version 7 (BCH 18,6), both copies. */
	drawVersion() {
		if (this.version < 7) return;
		let rest = this.version;
		for (let index = 0; index < 12; index += 1) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25);
		const bits = (this.version << 12) | rest;
		for (let index = 0; index < 18; index += 1) {
			const dark = ((bits >>> index) & 1) === 1;
			const near = Math.floor(index / 3);
			const far = (index % 3) + this.size - 11;
			this.fix(near, far, dark);
			this.fix(far, near, dark);
		}
	}

	/** The codewords' bits in the zigzag of two columns, from the bottom right, around the patterns. */
	drawData(codewords: readonly number[]) {
		const { size } = this;
		const bits = codewords.length * 8;
		let index = 0;
		// The pair's right column, from the last; the vertical timing line (column 6) is stepped over.
		for (let pair = size - 1; pair >= 1; pair -= 2) {
			const last = pair === 6 ? pair - 1 : pair;
			pair = last;
			const upward = ((last + 1) & 2) === 0;
			for (let step = 0; step < size; step += 1) {
				const row = upward ? size - 1 - step : step;
				for (let side = 0; side < 2; side += 1) {
					const col = last - side;
					if (this.reserved[row][col]) continue;
					if (index < bits) {
						this.dark[row][col] = ((codewords[index >>> 3] >>> (7 - (index & 7))) & 1) === 1;
					}
					index += 1;
				}
			}
		}
	}

	/** Flips the data modules `mask` names (twice is none). */
	applyMask(mask: number) {
		for (let row = 0; row < this.size; row += 1) {
			for (let col = 0; col < this.size; col += 1) {
				if (!this.reserved[row][col] && flips(mask, row, col))
					this.dark[row][col] = !this.dark[row][col];
			}
		}
	}

	/** The penalty of the symbol as it stands (runs, 2 × 2 blocks, finder-like patterns, the share of dark modules). */
	penalty(): number {
		const { size, dark } = this;
		const at = (row: number, col: number) => (dark[row][col] ? 1 : 0);
		let points = 0;
		for (let row = 0; row < size; row += 1) {
			let lastRow: number | null = null;
			let lastCol: number | null = null;
			let runRow = 0;
			let runCol = 0;
			let windowRow = 0;
			let windowCol = 0;
			for (let col = 0; col < size; col += 1) {
				const across = at(row, col);
				const down = at(col, row);
				if (across === lastRow) runRow += 1;
				else {
					if (runRow >= 5) points += 3 + runRow - 5;
					lastRow = across;
					runRow = 1;
				}
				if (down === lastCol) runCol += 1;
				else {
					if (runCol >= 5) points += 3 + runCol - 5;
					lastCol = down;
					runCol = 1;
				}
				windowRow = ((windowRow << 1) & 0x7ff) | across;
				windowCol = ((windowCol << 1) & 0x7ff) | down;
				if (col >= 10 && (windowRow === 0x5d0 || windowRow === 0x05d)) points += 40;
				if (col >= 10 && (windowCol === 0x5d0 || windowCol === 0x05d)) points += 40;
			}
			if (runRow >= 5) points += 3 + runRow - 5;
			if (runCol >= 5) points += 3 + runCol - 5;
		}
		let darkCount = 0;
		for (let row = 0; row < size; row += 1) {
			for (let col = 0; col < size; col += 1) {
				darkCount += at(row, col);
				if (row === size - 1 || col === size - 1) continue;
				const block = at(row, col) + at(row, col + 1) + at(row + 1, col) + at(row + 1, col + 1);
				if (block === 0 || block === 4) points += 3;
			}
		}
		return points + Math.abs(Math.ceil((darkCount * 100) / (size * size) / 5) - 10) * 10;
	}
}

/**
 * 🔴 D-W62-E6: `text` as a QR symbol — its UTF-8 bytes, level M, the smallest version that holds them and the mask of the
 * lowest penalty; `null` when it does not fit even version 40 (2 331 bytes) — never half a symbol. A pure function.
 */
export function encodeQr(text: string): QrMatrix | null {
	const bytes = new TextEncoder().encode(text);
	const version = versionFor(bytes.length);
	if (version === null) return null;
	const symbol = new QrSymbol(version);
	symbol.drawPatterns();
	symbol.drawFormat(0);
	symbol.drawVersion();
	symbol.drawData(codewordsOf(dataOf(bytes, version), version));
	let mask = 0;
	let lowest = Number.POSITIVE_INFINITY;
	for (let candidate = 0; candidate < 8; candidate += 1) {
		symbol.drawFormat(candidate);
		symbol.applyMask(candidate);
		const penalty = symbol.penalty();
		symbol.applyMask(candidate);
		if (penalty < lowest) {
			lowest = penalty;
			mask = candidate;
		}
	}
	symbol.applyMask(mask);
	symbol.drawFormat(mask);
	return {
		version,
		mask,
		size: symbol.size,
		rows: symbol.dark.map((row) => row.map((dark) => (dark ? '1' : '0')).join(''))
	};
}
