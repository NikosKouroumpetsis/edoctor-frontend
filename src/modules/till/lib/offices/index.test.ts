import { describe, expect, it } from 'vitest';
import type { TillBranchFacts } from '$modules/till/api/branches';
import {
	isTillBranchNumberTaken,
	joinTillOffices,
	tillBranchFailureText,
	tillBranchNumberTyped,
	tillNextBranchNumber,
	tillOfficeAddedText,
	tillOfficeChanged,
	tillOfficeLine,
	tillOfficeProblems,
	tillOfficeSaved,
	tillOfficeSavePlan,
	tillNewSeriesLine,
	type TillOfficePlace
} from './index';

// Made-up offices of the prototype (`till.js` `OFS`), ids of the server's shape.
const KIFISIAS: TillOfficePlace = {
	id: '0199c000-0000-7000-8000-000000000101',
	title: 'Λεωφ. Κηφισίας 120',
	town: '115 26 Αθήνα',
	address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα'
};
const PATISION: TillOfficePlace = {
	id: '0199c000-0000-7000-8000-000000000102',
	title: 'Πατησίων 45',
	town: '106 81 Αθήνα',
	address: 'Πατησίων 45, 106 81 Αθήνα'
};
const IROON: TillOfficePlace = {
	id: '0199c000-0000-7000-8000-000000000103',
	title: 'Ηρώων Πολυτεχνείου 8',
	town: '185 36 Πειραιάς',
	address: 'Ηρώων Πολυτεχνείου 8, 185 36 Πειραιάς'
};
const branch = (
	officeId: string,
	number: number,
	extra: Partial<TillBranchFacts> = {}
): TillBranchFacts => ({
	officeId,
	number,
	taxOffice: 'ΚΕ.ΦΟ.Δ.Ε. Αττικής',
	seat: number === 0,
	phone: null,
	officeOpen: true,
	...extra
});
const THREE = joinTillOffices(
	[KIFISIAS, PATISION, IROON],
	[branch(KIFISIAS.id, 0), branch(PATISION.id, 1, { phone: '210 823 1177' })]
);
const [seat, second, third] = THREE;

describe('«Έδρα και ιατρεία» — the offices and their tills (wave 6.1 · screen 100, D-W61-38 / 39)', () => {
	it('🔴 D-W61-38: two reads, one picture — every office in its own order with the till of its office; one without, «Χωρίς ταμείο»', () => {
		expect(THREE.map((office) => [office.title, office.branch?.number ?? null])).toEqual([
			['Λεωφ. Κηφισίας 120', 0],
			['Πατησίων 45', 1],
			['Ηρώων Πολυτεχνείου 8', null]
		]);
	});

	it('🔴 D-W61-3D (negative): a till whose office is no longer the doctor’s (a seat that waits) belongs to no office', () => {
		const [office] = joinTillOffices([PATISION], [branch(PATISION.id, 0, { officeOpen: false })]);
		expect(office.branch).toBeNull();
	});

	it('🔴 D-W61-39 (`till.js` `ofcLine`): the card’s third line — the tax office and the number; the tax office missing, pink; no till, pink', () => {
		expect(tillOfficeLine(seat, 'el')).toEqual({
			text: 'Δ.Ο.Υ. ΚΕ.ΦΟ.Δ.Ε. Αττικής · Εγκατάσταση 0',
			attention: false
		});
		expect(tillOfficeLine(third, 'el')).toEqual({
			text: 'Χωρίς ταμείο: δεν κόβετε αποδείξεις εδώ',
			attention: true
		});
		const [noTaxOffice] = joinTillOffices([PATISION], [branch(PATISION.id, 1, { taxOffice: '' })]);
		expect(tillOfficeLine(noTaxOffice, 'el')).toEqual({ text: 'Λείπει η Δ.Ο.Υ.', attention: true });
		expect(tillOfficeLine(second, 'en').text).toBe(
			'Tax office ΚΕ.ΦΟ.Δ.Ε. Αττικής · Establishment 1'
		);
	});

	it('🔴 D-W61-3B (`till.js` `ofcNextBr`): the next number — the largest of the offices with a till plus one, 0 for the first; past three digits the smallest free one', () => {
		expect(tillNextBranchNumber(THREE)).toBe(2);
		expect(tillNextBranchNumber(joinTillOffices([KIFISIAS], []))).toBe(0);
		expect(
			tillNextBranchNumber(
				joinTillOffices(
					[KIFISIAS, PATISION, IROON],
					[branch(KIFISIAS.id, 0), branch(PATISION.id, 7)]
				)
			)
		).toBe(8);
		expect(
			tillNextBranchNumber(
				joinTillOffices(
					[KIFISIAS, PATISION, IROON],
					[branch(KIFISIAS.id, 0), branch(PATISION.id, 999)]
				)
			)
		).toBe(1);
	});

	it('🔴 D-W61-3B: the saved values — a till as kept; without one the seat’s tax office, the next number, the office’s own phone, grouped as the receipt writes it (D-W61-4W); D-W61-2O · 3F: an ended licence prefills nothing', () => {
		const start = {
			seatTaxOffice: 'ΚΕ.ΦΟ.Δ.Ε. Αττικής',
			nextNumber: 2,
			phone: '2104175520',
			readOnly: false
		};
		expect(tillOfficeSaved(second, start)).toEqual({
			taxOffice: 'ΚΕ.ΦΟ.Δ.Ε. Αττικής',
			number: '1',
			phone: '210 823 1177'
		});
		expect(tillOfficeSaved(seat, start).phone).toBe('');
		expect(tillOfficeSaved(third, start)).toEqual({
			taxOffice: 'ΚΕ.ΦΟ.Δ.Ε. Αττικής',
			number: '2',
			phone: '210 417 5520'
		});
		expect(tillOfficeSaved(third, { ...start, seatTaxOffice: null, phone: null })).toEqual({
			taxOffice: '',
			number: '2',
			phone: ''
		});
		expect(tillOfficeSaved(third, { ...start, readOnly: true })).toEqual({
			taxOffice: '',
			number: '',
			phone: ''
		});
		// A till keeps what it has with an ended licence too.
		expect(tillOfficeSaved(second, { ...start, readOnly: true }).number).toBe('1');
	});

	it('🔴 D-W61-3B: the number as typed — digits alone, three at most (a letter or markup never reaches the field)', () => {
		expect(tillBranchNumberTyped('12a3')).toBe('123');
		expect(tillBranchNumberTyped('0001')).toBe('000');
		expect(tillBranchNumberTyped('<b>1</b>')).toBe('1');
		expect(tillBranchNumberTyped('')).toBe('');
	});

	it('🔴 D-W61-3B: a number another office’s till holds is taken as it is typed — never its own, never an empty field', () => {
		expect(isTillBranchNumberTaken('1', THREE, third.id)).toBe(true);
		expect(isTillBranchNumberTaken('01', THREE, third.id)).toBe(true);
		expect(isTillBranchNumberTaken('1', THREE, second.id)).toBe(false);
		expect(isTillBranchNumberTaken('2', THREE, third.id)).toBe(false);
		expect(isTillBranchNumberTaken('', THREE, third.id)).toBe(false);
	});

	it('(`till.js` `ofcErr`) a taken number at once; an empty tax office or number only after the button; «Άκυρο · Αποθήκευση» wait for a change', () => {
		const empty = { taxOffice: ' ', number: '', phone: '' };
		expect(tillOfficeProblems(empty, { tried: false, taken: false })).toEqual({
			taxOffice: null,
			number: null
		});
		expect(tillOfficeProblems(empty, { tried: true, taken: false })).toEqual({
			taxOffice: 'missing',
			number: 'missing'
		});
		expect(
			tillOfficeProblems({ ...empty, number: '1' }, { tried: false, taken: true }).number
		).toBe('taken');
		const saved = { taxOffice: 'Α', number: '1', phone: '' };
		expect(tillOfficeChanged(saved, { ...saved, taxOffice: ' Α ' })).toBe(false);
		expect(tillOfficeChanged(saved, { ...saved, number: '2' })).toBe(true);
		expect(tillOfficeChanged(saved, { ...saved, phone: '210' })).toBe(true);
	});

	it('🔴 D-W61-32: «Προσθήκη ταμείου» sends the whole till (an empty phone none); a till sends ONLY what changed; nothing changed, nothing', () => {
		const start = {
			seatTaxOffice: 'ΚΕ.ΦΟ.Δ.Ε. Αττικής',
			nextNumber: 2,
			phone: null,
			readOnly: false
		};
		const added = tillOfficeSaved(third, start);
		expect(tillOfficeSavePlan(third, added, { ...added, taxOffice: ' Α΄ Πειραιά ' })).toEqual({
			kind: 'create',
			input: { officeId: third.id, number: 2, taxOffice: 'Α΄ Πειραιά', phone: null }
		});
		const kept = tillOfficeSaved(second, start);
		expect(tillOfficeSavePlan(second, kept, { ...kept, number: '3' })).toEqual({
			kind: 'update',
			change: { number: 3 }
		});
		expect(tillOfficeSavePlan(second, kept, { ...kept, phone: '' })).toEqual({
			kind: 'update',
			change: { phone: null }
		});
		expect(tillOfficeSavePlan(second, kept, kept)).toBeNull();
	});

	it('🔴 D-W61-32: the note names the series by the server’s prefixes — never a letter the server has not chosen (the prototype’s «-Γ» is its third office’s)', () => {
		expect(tillNewSeriesLine('el')).toBe(
			'ΑΠΥ, ΤΠΥ και οι υπόλοιπες, από το 1. Τις αλλάζετε στις «Σειρές παραστατικών».'
		);
		expect(tillNewSeriesLine('en')).toBe(
			'ΑΠΥ, ΤΠΥ and the rest, starting from 1. You change them in “Document series”.'
		);
		expect(tillNewSeriesLine('el')).not.toMatch(/-[Α-Ω]/u);
	});

	it('🔴 D-W61-3C: what «Προσθήκη ταμείου» says — the series it made, one in its own words, none the first part alone', () => {
		expect(tillOfficeAddedText(6, 'el')).toBe(
			'Το ταμείο προστέθηκε · φτιάχτηκαν 6 σειρές παραστατικών'
		);
		expect(tillOfficeAddedText(1, 'el')).toBe(
			'Το ταμείο προστέθηκε · φτιάχτηκε 1 σειρά παραστατικών'
		);
		expect(tillOfficeAddedText(0, 'el')).toBe('Το ταμείο προστέθηκε');
		expect(tillOfficeAddedText(6, 'en')).toBe(
			'The till was added · 6 document series were created'
		);
	});

	it('🔴 D-W61-34: a refused write in the page’s words — a payment in progress, the seat’s rule, the bound; anything else the 5.3 forms’ words', () => {
		expect(tillBranchFailureText('checkout', 'el')).toBe(
			'Υπάρχει πληρωμή σε εξέλιξη σε αυτό το ιατρείο. Ολοκληρώστε την και δοκιμάστε ξανά.'
		);
		expect(tillBranchFailureText('seat', 'el')).toBe(
			'Για να αφαιρέσετε το ταμείο από την έδρα, ορίστε πρώτα άλλο ιατρείο ως έδρα.'
		);
		expect(tillBranchFailureText('rate-limited', 'el')).not.toBe(
			tillBranchFailureText('unknown', 'el')
		);
		for (const failure of [
			'exists',
			'gone',
			'invalid',
			'forbidden',
			'locked',
			'unknown'
		] as const) {
			expect(tillBranchFailureText(failure, 'el')).toBe(tillBranchFailureText('unknown', 'el'));
		}
	});
});
