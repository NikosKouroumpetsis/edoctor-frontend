import { describe, expect, it } from 'vitest';
import type { TillSaleAppointment } from '$modules/till/api/cart';
import type { TillItemFacts } from '$modules/till/api/items';
import {
	tillSaleAppointmentLine,
	tillSaleMissingBox as boxOf,
	tillSaleMissingServices,
	tillSaleServiceAddedText,
	tillSaleServiceItemChoices as choicesOf
} from '.';

/** Intl writes a no-break space before «€»: read as a space (the sibling tests' way). */
const nb = <T>(value: T): T => JSON.parse(JSON.stringify(value).replace(/\u00a0/gu, ' ')) as T;
const tillSaleMissingBox = (...args: Parameters<typeof boxOf>) => nb(boxOf(...args));
const tillSaleServiceItemChoices = (...args: Parameters<typeof choicesOf>) =>
	nb(choicesOf(...args));

const DAY = '2026-11-14';
const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const APPOINTMENT: TillSaleAppointment = {
	id: id(1),
	startTime: '2026-11-14T07:00:00.000Z',
	services: [
		{ serviceId: id(2), title: 'Επίσκεψη', amountInCents: 6000, itemId: id(9), missingItem: false },
		{
			serviceId: id(3),
			title: 'Ηλεκτροκαρδιογράφημα',
			amountInCents: 3000,
			itemId: null,
			missingItem: true
		}
	]
};
const item = (
	n: number,
	description: string,
	extra: Partial<TillItemFacts> = {}
): TillItemFacts => ({
	id: id(n),
	description,
	type: 'service',
	vatRate: 0,
	article22: false,
	totalInCents: 6000,
	archivedAt: null,
	profileService: null,
	...extra
});

describe('🔴 D-W62-G9 · GA · a receipt from an appointment on 107 (card w62-w16, screen 117)', () => {
	it('D-W62-G9 (`apRow`): «Σήμερα 09:00 · Επίσκεψη, Ηλεκτροκαρδιογράφημα»; another day its date first (96’s precedent)', () => {
		expect(tillSaleAppointmentLine(APPOINTMENT, DAY, 'el')).toBe(
			'Σήμερα 09:00 · Επίσκεψη, Ηλεκτροκαρδιογράφημα'
		);
		expect(tillSaleAppointmentLine(APPOINTMENT, DAY, 'en')).toBe(
			'Today 09:00 · Επίσκεψη, Ηλεκτροκαρδιογράφημα'
		);
		expect(
			tillSaleAppointmentLine({ ...APPOINTMENT, startTime: '2026-11-13T07:00:00.000Z' }, DAY, 'el')
		).toMatch(/^13 Νοε\S* 09:00 · Επίσκεψη, Ηλεκτροκαρδιογράφημα$/u);
	});

	it('D-W62-GA (`apMissCards`): the services waiting for an item, and each one’s box', () => {
		const missing = tillSaleMissingServices({ appointment: APPOINTMENT });
		expect(missing.map((service) => service.title)).toEqual(['Ηλεκτροκαρδιογράφημα']);
		expect(tillSaleMissingServices({ appointment: null })).toEqual([]);
		expect(tillSaleMissingBox(missing[0], 'el')).toEqual({
			title: 'Η «Ηλεκτροκαρδιογράφημα» δεν έχει είδος',
			body: 'Διαλέξτε με ποιο είδος κόβεται. Μένει η τιμή του ραντεβού, 30,00 €.'
		});
	});

	it('D-W62-GA (`apMissSheet`): services alone, each its price (or «Χωρίς σταθερή τιμή») and its VAT; archived ones and goods never', () => {
		expect(
			tillSaleServiceItemChoices(
				[
					item(10, 'Ιατρική επίσκεψη'),
					item(11, 'Τηλεϊατρική συνεδρία', { totalInCents: 0 }),
					item(12, 'Ιατρική υπηρεσία εκτός απαλλαγής', { vatRate: 24, totalInCents: 3720 }),
					item(13, 'Ιατρικά αναλώσιμα', { type: 'good' }),
					item(14, 'Παλιό', { archivedAt: '2026-11-01T00:00:00.000Z' })
				],
				'el'
			)
		).toEqual([
			{ value: id(10), label: 'Ιατρική επίσκεψη', detail: '60,00 € · Χωρίς ΦΠΑ' },
			{ value: id(11), label: 'Τηλεϊατρική συνεδρία', detail: 'Χωρίς σταθερή τιμή · Χωρίς ΦΠΑ' },
			{
				value: id(12),
				label: 'Ιατρική υπηρεσία εκτός απαλλαγής',
				detail: '37,20 € · ΦΠΑ 24 %'
			}
		]);
	});

	it('D-W62-GA (`q-apmok`): «θα κόβεται πάντα» only when tied, else «Προστέθηκε: {είδος}»', () => {
		expect(tillSaleServiceAddedText('Υπέρηχος καρδιάς', 'Ιατρική επίσκεψη', true, 'el')).toBe(
			'Η «Υπέρηχος καρδιάς» θα κόβεται πάντα ως «Ιατρική επίσκεψη»'
		);
		expect(tillSaleServiceAddedText('Υπέρηχος καρδιάς', 'Ιατρική επίσκεψη', false, 'el')).toBe(
			'Προστέθηκε: Ιατρική επίσκεψη'
		);
		expect(tillSaleServiceAddedText('Echo', 'Visit', true, 'en')).toBe(
			'“Echo” will always be issued as “Visit”'
		);
	});
});
