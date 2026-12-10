import { describe, expect, it } from 'vitest';
import type { TillCustomerFacts } from '$modules/till/api/traders';
import {
	TILL_EU_COUNTRIES,
	tillCountryName,
	tillCustomerArchivedLine,
	tillCustomerDay,
	tillCustomerPlace,
	tillCustomersNoneText,
	tillCustomersSearch,
	tillCustomersTyped,
	tillCustomerTaxText,
	tillCustomerUseLine,
	tillCustomerWhereLine
} from './index';

/*
 * Wave 6.2 · screen 118 «Πελατολόγιο» · «Επιχειρήσεις» (D-W62-48; `sale.js` `cuRows`, `custsBody`): the words of the list,
 * «now» Friday 4 December 2026, 12:00 Athens. Made-up businesses and synthetic tax numbers only.
 */
const NOW = Date.parse('2026-12-04T10:00:00.000Z');

const business = (patch: Partial<TillCustomerFacts> = {}): TillCustomerFacts => ({
	id: '0199a0d0-0000-7000-8000-000000000101',
	name: 'Φαρμακευτική Αττικής Α.Ε.',
	taxTail: '0152',
	country: 'GR',
	city: 'Αθήνα',
	patient: false,
	check: 'registry',
	invoices: 3,
	lastInvoiceAt: '2026-11-14T10:00:00.000Z',
	archivedAt: null,
	...patch
});

describe('🔴 D-W62-48 · a row of «Επιχειρήσεις» in words', () => {
	it('the first line: «ΑΦΜ •••••0152 · Αθήνα»; abroad «ΑΦΜ ΕΕ •••••4471 · München, Γερμανία» (the country by its name)', () => {
		expect(tillCustomerWhereLine(business(), 'el')).toBe('ΑΦΜ •••••0152 · Αθήνα');
		const eu = business({ country: 'DE', taxTail: '4471', city: 'München' });
		expect(tillCustomerWhereLine(eu, 'el')).toBe('ΑΦΜ ΕΕ •••••4471 · München, Γερμανία');
		expect(tillCustomerWhereLine(eu, 'en')).toBe('EU VAT •••••4471 · München, Germany');
		expect(tillCustomerWhereLine(business(), 'en')).toBe('VAT •••••0152 · Αθήνα');
		expect(tillCustomerTaxText(business({ taxTail: '' }), 'el')).toBe('ΑΦΜ •••••');
		// Without a city: the country alone abroad, nothing at home.
		expect(tillCustomerPlace(business({ city: null }), 'el')).toBeNull();
		expect(tillCustomerPlace(business({ city: null, country: 'FR' }), 'el')).toBe('Γαλλία');
		expect(tillCustomerWhereLine(business({ city: null }), 'el')).toBe('ΑΦΜ •••••0152');
	});

	it('the second line: «3 τιμολόγια · τελευταίο 14 Νοεμβρίου» (one: «1 τιμολόγιο · …»), then «και ασθενής σας» / «ελέγχθηκε στο VIES» / «χωρίς έλεγχο στο μητρώο»; without an invoice the word alone; neither ⇒ no line', () => {
		expect(tillCustomerUseLine(business(), NOW, 'el')).toBe('3 τιμολόγια · τελευταίο 14 Νοεμβρίου');
		expect(
			tillCustomerUseLine(
				business({ invoices: 1, lastInvoiceAt: '2026-10-28T10:00:00.000Z', patient: true }),
				NOW,
				'el'
			)
		).toBe('1 τιμολόγιο · τελευταίο 28 Οκτωβρίου · και ασθενής σας');
		expect(
			tillCustomerUseLine(business({ invoices: 0, lastInvoiceAt: null, check: 'vies' }), NOW, 'el')
		).toBe('ελέγχθηκε στο VIES');
		expect(
			tillCustomerUseLine(business({ invoices: 0, lastInvoiceAt: null, check: 'none' }), NOW, 'el')
		).toBe('χωρίς έλεγχο στο μητρώο');
		expect(
			tillCustomerUseLine(business({ invoices: 0, lastInvoiceAt: null }), NOW, 'el')
		).toBeNull();
		// The patient first (`sale.js` `tag`): one word, never two.
		expect(
			tillCustomerUseLine(
				business({ patient: true, check: 'none', invoices: 0, lastInvoiceAt: null }),
				NOW,
				'el'
			)
		).toBe('και ασθενής σας');
		expect(tillCustomerUseLine(business({ check: 'vies' }), NOW, 'en')).toBe(
			'3 invoices · last November 14 · checked in VIES'
		);
		expect(tillCustomerUseLine(business({ invoices: 1, check: 'none' }), NOW, 'en')).toBe(
			'1 invoice · last November 14 · not checked in the registry'
		);
	});

	it('a day of another year wears its year; on the platform’s calendar (Athens) — 22:30 UTC of the 31st is the 1st', () => {
		expect(tillCustomerDay('2025-12-30T10:00:00.000Z', NOW, 'el')).toBe('30 Δεκεμβρίου 2025');
		expect(tillCustomerDay('2026-10-31T22:30:00.000Z', NOW, 'el')).toBe('1 Νοεμβρίου');
		expect(tillCustomerDay('x', NOW, 'el')).toBeNull();
	});

	it('🔴 D-W62-42: an archived one — «ΑΦΜ •••••1203 · Αθήνα · δεν προτείνεται πια στα τιμολόγια · τελευταίο 14 Μαρτίου»; never invoiced, without the last', () => {
		const archived = business({
			name: 'Δομική Κατασκευαστική Α.Ε.',
			taxTail: '1203',
			invoices: 1,
			lastInvoiceAt: '2026-03-14T10:00:00.000Z',
			archivedAt: '2026-08-06T10:00:00.000Z'
		});
		expect(tillCustomerArchivedLine(archived, NOW, 'el')).toBe(
			'ΑΦΜ •••••1203 · Αθήνα · δεν προτείνεται πια στα τιμολόγια · τελευταίο 14 Μαρτίου'
		);
		expect(
			tillCustomerArchivedLine({ ...archived, invoices: 0, lastInvoiceAt: null }, NOW, 'en')
		).toBe('VAT •••••1203 · Αθήνα · no longer suggested on invoices');
	});

	it('nobody found: «Κανένας πελάτης για «{κείμενο}».»', () => {
		expect(tillCustomersNoneText('094123456', 'el')).toBe('Κανένας πελάτης για «094123456».');
		expect(tillCustomersNoneText('xyz', 'en')).toBe('No customer for “xyz”.');
	});

	it('the application’s rule and words: a state of the EU by its name (its 27, the backend’s), one outside by its code — and it keeps «ΑΦΜ», never «ΑΦΜ ΕΕ»', () => {
		expect(tillCountryName('DE', 'el')).toBe('Γερμανία');
		expect(tillCountryName('NL', 'el')).toBe('Ολλανδία');
		expect(tillCountryName('NL', 'en')).toBe('Netherlands');
		expect(TILL_EU_COUNTRIES).toHaveLength(27);
		expect(tillCountryName('US', 'el')).toBe('US');
		expect(tillCountryName('1', 'el')).toBe('1');
		const abroad = business({ country: 'US', city: 'New York', taxTail: '7788' });
		expect(tillCustomerWhereLine(abroad, 'el')).toBe('ΑΦΜ •••••7788 · New York, US');
		expect(
			tillCustomerWhereLine(business({ country: 'CY', taxTail: '800V', city: 'Λευκωσία' }), 'el')
		).toBe('ΑΦΜ ΕΕ •••••800V · Λευκωσία, Κύπρος');
	});
});

describe('🔴 U-65.6 · D-W62-48 · D-W62-49 · «Επωνυμία ή ΑΦΜ»', () => {
	it('as typed, at most the server’s 200 — never through an emoji', () => {
		expect(tillCustomersTyped('φαρμ')).toBe('φαρμ');
		expect(tillCustomersTyped('α'.repeat(250))).toHaveLength(200);
		expect(tillCustomersTyped(`${'α'.repeat(199)}🩺`)).toHaveLength(199);
	});

	it('(negative) the words asked: no hidden character (the server’s 422 — control, zero-width, bidi), the spaces folded, trimmed, at most 200; nothing ⇒ every business', () => {
		expect(tillCustomersSearch('  φαρμ  ')).toBe('φαρμ');
		expect(tillCustomersSearch('φαρ\u200Bμ')).toBe('φαρμ');
		expect(tillCustomersSearch('\u202Eφαρμ\u0007')).toBe('φαρμ');
		expect(tillCustomersSearch('094\t123\n456')).toBe('094 123 456');
		expect(tillCustomersSearch('\u0000\u200F\uFEFF')).toBe('');
		expect(tillCustomersSearch('')).toBe('');
		expect(tillCustomersSearch(`${'α'.repeat(210)}`)).toHaveLength(200);
		// Markup is words to search, nothing more (the server finds nobody).
		expect(tillCustomersSearch('<script>')).toBe('<script>');
	});
});
