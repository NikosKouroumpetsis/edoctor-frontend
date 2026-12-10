import { describe, expect, it } from 'vitest';
import type { AppointmentReceipt } from '$shared/lib/appointment-receipt';
import { tillAppointmentReceiptRow as rowOf, tillAppointmentReceiptView as viewOf } from '.';

/** Intl writes a no-break space before «€»: read as a space (the sibling tests' way). */
const nb = <T>(value: T): T => JSON.parse(JSON.stringify(value).replace(/\u00a0/gu, ' ')) as T;
const tillAppointmentReceiptView = (...args: Parameters<typeof viewOf>) => nb(viewOf(...args));
const tillAppointmentReceiptRow = (...args: Parameters<typeof rowOf>) => nb(rowOf(...args));

const DAY = '2026-11-14';
const CART = '0199a0d0-0000-7000-8000-000000001170';
const DOCUMENT = '0199a0d0-0000-7000-8000-000000001171';
const NONE: AppointmentReceipt = { state: 'none' };
const OPEN: AppointmentReceipt = {
	state: 'open',
	cartId: CART,
	startedAt: '2026-11-14T07:15:00.000Z'
};
const issued = (extra: Partial<Extract<AppointmentReceipt, { state: 'issued' }>> = {}) =>
	({
		state: 'issued',
		documentId: DOCUMENT,
		code: 'ΑΠΥ-Α',
		number: 129,
		totalInCents: 6000,
		method: 'cash',
		issuedAt: '2026-11-14T07:20:00.000Z',
		...extra
	}) as AppointmentReceipt;

describe('🔴 D-W62-G7 · the three forms of an appointment’s receipt (card w62-w16, screen 117, `sale.js` `apReceipt`)', () => {
	it('D-W62-G7 (none): «Απόδειξη» · «Επίσκεψη · 45,00 €. Ανοίγει με τον ασθενή και την υπηρεσία του ραντεβού.» · «Απόδειξη 45,00 €»', () => {
		expect(
			tillAppointmentReceiptView(
				{ receipt: NONE, services: ['Επίσκεψη'], totalInCents: 4500 },
				DAY,
				'el'
			)
		).toEqual({
			kind: 'none',
			title: 'Απόδειξη',
			line: 'Επίσκεψη · 45,00 €. Ανοίγει με τον ασθενή και την υπηρεσία του ραντεβού.',
			action: 'Απόδειξη 45,00 €'
		});
	});

	it('D-W62-G7 (none): two services say «τις υπηρεσίες»; in English, the texts’ words', () => {
		const two = {
			receipt: NONE,
			services: ['Επίσκεψη', 'Ηλεκτροκαρδιογράφημα'],
			totalInCents: 9000
		};
		expect(tillAppointmentReceiptView(two, DAY, 'el').line).toBe(
			'Επίσκεψη, Ηλεκτροκαρδιογράφημα · 90,00 €. Ανοίγει με τον ασθενή και τις υπηρεσίες του ραντεβού.'
		);
		expect(tillAppointmentReceiptView(two, DAY, 'en')).toMatchObject({
			title: 'Receipt',
			action: 'Receipt €90.00'
		});
		expect(tillAppointmentReceiptView(two, DAY, 'en').line).toMatch(
			/It opens with the patient and the appointment's services\.$/u
		);
	});

	it('D-W62-G7 (none, negative): without a price read — no line, «Απόδειξη» alone (never an amount made up)', () => {
		expect(
			tillAppointmentReceiptView(
				{ receipt: NONE, services: ['Επίσκεψη'], totalInCents: null },
				DAY,
				'el'
			)
		).toEqual({ kind: 'none', title: 'Απόδειξη', line: null, action: 'Απόδειξη' });
	});

	it('D-W62-G7 (open): «Η απόδειξη είναι ανοιχτή» · «Ξεκίνησε 09:15 · δεν πληρώθηκε ακόμη.» and its receipt’s id', () => {
		expect(
			tillAppointmentReceiptView({ receipt: OPEN, services: [], totalInCents: null }, DAY, 'el')
		).toEqual({
			kind: 'open',
			title: 'Η απόδειξη είναι ανοιχτή',
			line: 'Ξεκίνησε 09:15 · δεν πληρώθηκε ακόμη.',
			cartId: CART
		});
	});

	it('D-W62-G7 (issued): «Απόδειξη ΑΠΥ-Α 129 · 60,00 €» · «Μετρητά · σήμερα 09:20»; another day «Μετρητά · 13 Νοε 09:20» (96’s precedent)', () => {
		const today = tillAppointmentReceiptView(
			{ receipt: issued(), services: [], totalInCents: null },
			DAY,
			'el'
		);
		expect(today).toEqual({
			kind: 'issued',
			title: 'Απόδειξη ΑΠΥ-Α 129 · 60,00 €',
			line: 'Μετρητά · σήμερα 09:20',
			documentId: DOCUMENT
		});
		const before = tillAppointmentReceiptView(
			{
				receipt: issued({ issuedAt: '2026-11-13T07:20:00.000Z' }),
				services: [],
				totalInCents: null
			},
			DAY,
			'el'
		);
		expect(before.line).toMatch(/^Μετρητά · 13 Νοε\S* 09:20$/u);
	});

	it('🔴 U-65.6 (negative): a way of no contract word is left out; no time, the way alone', () => {
		expect(
			tillAppointmentReceiptView(
				{ receipt: issued({ method: null }), services: [], totalInCents: null },
				DAY,
				'el'
			).line
		).toBe('σήμερα 09:20');
		expect(
			tillAppointmentReceiptView(
				{ receipt: issued({ issuedAt: null }), services: [], totalInCents: null },
				DAY,
				'el'
			).line
		).toBe('Μετρητά');
	});

	it('D-W62-G7 (66): «Απόδειξη» · «Συνέχεια απόδειξης» · the number in the place of the button', () => {
		expect(tillAppointmentReceiptRow(NONE, 'el')).toEqual({ kind: 'none', words: 'Απόδειξη' });
		expect(tillAppointmentReceiptRow(OPEN, 'el')).toEqual({
			kind: 'open',
			words: 'Συνέχεια απόδειξης'
		});
		expect(tillAppointmentReceiptRow(issued(), 'el')).toEqual({
			kind: 'issued',
			words: 'Απόδειξη ΑΠΥ-Α 129 · 60,00 €'
		});
		expect(tillAppointmentReceiptRow(OPEN, 'en').words).toBe('Continue the receipt');
	});
});
