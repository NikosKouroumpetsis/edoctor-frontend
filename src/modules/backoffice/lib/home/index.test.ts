import { describe, expect, it } from 'vitest';
import { mapStaffSummary, type StaffSummary } from '$modules/backoffice/api/summary';
import { staffSummarySample } from '$modules/backoffice/api/summary/summary.sample';
import { backofficeGreeting, backofficeToday, buildBackofficeHomeCards, greetingName } from '.';

const at = (instant: string) => Date.parse(instant);
const NOW = at('2026-12-26T08:00:00Z');
const summary = () => mapStaffSummary(staffSummarySample()) as StaffSummary;

describe('backoffice/lib/home (screen 141)', () => {
	it('the greeting follows the clock of Greece, winter and summer', () => {
		const greet = (instant: string) => backofficeGreeting('Ελένη', at(instant), 'el');
		expect(greet('2026-12-26T08:00:00Z')).toBe('Καλημέρα, Ελένη');
		expect(greet('2026-12-26T09:59:00Z')).toBe('Καλημέρα, Ελένη');
		expect(greet('2026-12-26T10:00:00Z')).toBe('Καλησπέρα, Ελένη');
		expect(greet('2026-12-26T01:59:00Z')).toBe('Καλησπέρα, Ελένη');
		expect(greet('2026-12-26T02:00:00Z')).toBe('Καλημέρα, Ελένη');
		expect(greet('2026-07-01T09:00:00Z')).toBe('Καλησπέρα, Ελένη');
		expect(backofficeGreeting('Eleni', NOW, 'en')).toBe('Good morning, Eleni');
	});

	it('🔴 a name is called as Greek calls it, or not at all: never «Καλημέρα, Μάνος»', () => {
		expect(greetingName('Ελένη', 'el')).toBe('Ελένη');
		expect(greetingName(' Γιάννης ', 'el')).toBe('Γιάννη');
		expect(greetingName('Κώστας', 'el')).toBe('Κώστα');
		expect(greetingName('Λουκάς', 'el')).toBe('Λουκά');
		for (const name of ['Μάνος', 'Αλέξανδρος', 'Άρτεμις', '', null, undefined])
			expect(greetingName(name, 'el'), String(name)).toBeNull();
		expect(greetingName('Μάνος', 'en')).toBe('Μάνος');
		expect(backofficeGreeting('Μάνος', NOW, 'el')).toBe('Καλημέρα');
	});

	it('the day is the platform’s, not the device’s', () => {
		expect(backofficeToday(NOW, 'el')).toBe('Σάββατο 26 Δεκεμβρίου');
		expect(backofficeToday(at('2026-12-26T22:30:00Z'), 'el')).toBe('Κυριακή 27 Δεκεμβρίου');
	});

	it('the cards: who waits and since when, whose licence ends and in how many days, and the way to the rest', () => {
		const [waiting, expiring] = buildBackofficeHomeCards(summary(), NOW, 'el');
		expect(waiting).toMatchObject({
			title: 'Γιατροί για έγκριση',
			count: 4,
			all: 'Δείτε και τα 4'
		});
		expect(waiting.rows[0]).toMatchObject({
			name: 'Δήμητρα Κόκκινου',
			named: true,
			lines: ['Δερματολόγος · Περιμένει από 23/12'],
			note: null
		});
		expect(expiring).toMatchObject({ title: 'Άδειες που λήγουν', count: 1, all: null });
		expect(expiring.rows[0].lines).toEqual(['Marketplace λήγει σε 7 ημέρες']);
	});

	it('(negative) a card with nothing in it does not exist', () => {
		const none = { count: 0, items: [] };
		const { expiring } = summary();
		expect(
			buildBackofficeHomeCards({ waiting: none, expiring }, NOW, 'el').map((card) => card.key)
		).toEqual(['expiring']);
		expect(buildBackofficeHomeCards({ waiting: none, expiring: none }, NOW, 'el')).toEqual([]);
	});
});
