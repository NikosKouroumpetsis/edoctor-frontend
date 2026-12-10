import { describe, expect, it } from 'vitest';
import type { TillCustomerCard } from '$modules/till/api/traders';
import {
	isTillCustomerOfTaxNumber,
	tillCustomerAddressLine,
	tillCustomerDocumentRow,
	tillCustomerEmailProblem,
	tillCustomerEmailTyped,
	tillCustomerHolderText,
	tillCustomerManualChange,
	tillCustomerManualProblems,
	tillCustomerPhoneProblem,
	tillCustomerPhoneProblemText,
	tillCustomerPhoneSent,
	tillCustomerPhoneTyped,
	tillCustomerPostalCode,
	tillCustomerSourceNote,
	tillCustomerStats,
	tillCustomerTags,
	tillCustomerTaxNumberTyped,
	tillCustomerTaxProblem,
	tillCustomerTaxSearch,
	tillCustomerTyped,
	tillRegistryAnsweredAt
} from './index';

/*
 * Wave 6.2 · screen 119 «Ο πελάτης» (D-W62-55 … 5F; card w62-w5): the card's words, as the prototype writes them
 * (`sale.js` `cuCard`, `cuSub`, `cuNew`). «now» Friday 4 December 2026, 12:00 Athens. Made-up businesses only.
 */

const NOW = Date.parse('2026-12-04T10:00:00.000Z');
// `Intl` keeps the amount and «€» together with a no-break space; the prototype writes a plain one.
const plain = (text: string) => text.replace(/\u00a0/gu, ' ');

const card = (patch: Partial<TillCustomerCard> = {}): TillCustomerCard => ({
	id: '0199a0d0-0000-7000-8000-000000000101',
	name: 'Φαρμακευτική Αττικής Α.Ε.',
	taxTail: '0152',
	country: 'GR',
	address: 'Λεωφ. Κηφισίας 12',
	postalCode: '11526',
	city: 'Αθήνα',
	taxOffice: 'ΔΟΥ ΦΑΕ Αθηνών',
	activity: 'Χονδρικό εμπόριο φαρμακευτικών προϊόντων',
	phone: '2106901200',
	emailMasked: 'l***o@example.test',
	check: 'registry',
	checkedAt: '2026-11-14T10:00:00.000Z',
	patientId: null,
	archivedAt: null,
	invoices: {
		count: 3,
		totalCents: 36000,
		firstAt: '2026-03-02T10:00:00.000Z',
		lastAt: '2026-11-14T10:00:00.000Z',
		documents: 3,
		recent: []
	},
	...patch
});

describe('🔴 D-W62-55 · the head of the card (`sale.js` `cuCard`)', () => {
	it('«3 τιμολόγια · 360,00 € · πρώτο 2 Μαρτίου 2026», one «1 τιμολόγιο · …», none «Κανένα τιμολόγιο ακόμη»; English', () => {
		expect(plain(tillCustomerStats(card(), 'el'))).toBe(
			'3 τιμολόγια · 360,00 € · πρώτο 2 Μαρτίου 2026'
		);
		expect(
			plain(
				tillCustomerStats(
					card({ invoices: { ...card().invoices, count: 1, totalCents: 6000 } }),
					'el'
				)
			)
		).toBe('1 τιμολόγιο · 60,00 € · πρώτο 2 Μαρτίου 2026');
		expect(
			tillCustomerStats(card({ invoices: { ...card().invoices, count: 0, firstAt: null } }), 'el')
		).toBe('Κανένα τιμολόγιο ακόμη');
		expect(plain(tillCustomerStats(card(), 'en'))).toBe(
			'3 invoices · €360.00 · first March 2, 2026'
		);
	});

	it('the tags: where it was checked, and «Και ασθενής σας» for one linked to a patient', () => {
		expect(tillCustomerTags(card(), 'el').map((tag) => tag.label)).toEqual([
			'Από το μητρώο της ΑΑΔΕ'
		]);
		expect(
			tillCustomerTags(card({ check: 'vies', patientId: 'x' }), 'el').map((tag) => tag.label)
		).toEqual(['Ελέγχθηκε στο VIES', 'Και ασθενής σας']);
		expect(tillCustomerTags(card({ check: 'none' }), 'el')[0].label).toBe(
			'Χωρίς έλεγχο στο μητρώο'
		);
	});

	it('the source of the details: the registry with its day, VIES, by hand; the address in one line, a Greek postal code in its groups', () => {
		expect(tillCustomerSourceNote(card(), 'el')).toBe(
			'Από το μητρώο της ΑΑΔΕ, έλεγχος 14 Νοεμβρίου 2026. Αλλάζουν μόνο με ενημέρωση από το μητρώο· τα τιμολόγια που έχουν κοπεί μένουν όπως είναι.'
		);
		expect(tillCustomerSourceNote(card({ check: 'vies' }), 'el')).toMatch(
			/^Από το VIES, έλεγχος 14 Νοεμβρίου 2026\./u
		);
		expect(tillCustomerSourceNote(card({ check: 'none', checkedAt: null }), 'el')).toMatch(
			/^Γράφτηκαν με το χέρι/u
		);
		expect(tillCustomerAddressLine(card())).toBe('Λεωφ. Κηφισίας 12, 115 26 Αθήνα');
		expect(
			tillCustomerAddressLine(
				card({ country: 'DE', address: 'Leopoldstraße 44', postalCode: '80802', city: 'München' })
			)
		).toBe('Leopoldstraße 44, 80802 München');
		expect(
			tillCustomerAddressLine(card({ address: null, postalCode: null, city: null }))
		).toBeNull();
		expect(tillCustomerPostalCode('115 26', 'GR')).toBe('115 26');
		expect(tillCustomerPostalCode('1152', 'GR')).toBe('1152');
	});
});

describe('🔴 D-W62-55 · D-W62-5A · a document of the card', () => {
	it('«ΤΠΥ-Α 39 · Δευτέρα 2 Νοεμβρίου» and its amount; a credit note «Πιστωτικό του ΤΠΥ-Α 35 · -60,00 €»; each state’s pill', () => {
		const issued = tillCustomerDocumentRow(
			{
				id: 'a',
				label: 'ΤΠΥ-Α 39',
				issuedAt: '2026-11-02T10:00:00.000Z',
				amountCents: 36000,
				state: 'issued',
				creditOf: null
			},
			NOW,
			'el'
		);
		expect({ ...issued, subtitle: plain(issued.subtitle) }).toEqual({
			id: 'a',
			title: 'ΤΠΥ-Α 39 · Δευτέρα 2 Νοεμβρίου',
			subtitle: '360,00 €',
			pill: { label: 'Εκδόθηκε', tone: 'success' }
		});
		const credit = tillCustomerDocumentRow(
			{
				id: 'b',
				label: 'ΠΤΥ-Α 2',
				issuedAt: '2026-10-22T10:00:00.000Z',
				amountCents: 6000,
				state: 'credit',
				creditOf: 'ΤΠΥ-Α 35'
			},
			NOW,
			'el'
		);
		expect(plain(credit.subtitle)).toBe('Πιστωτικό του ΤΠΥ-Α 35 · -60,00 €');
		expect(credit.pill).toEqual({ label: 'Πιστωτικό', tone: 'muted' });
		expect(
			tillCustomerDocumentRow(
				{
					id: 'c',
					label: 'ΤΠΥ-Α 35',
					issuedAt: '2025-10-20T10:00:00.000Z',
					amountCents: 6000,
					state: 'cancelled',
					creditOf: null
				},
				NOW,
				'el'
			)
		).toMatchObject({
			title: 'ΤΠΥ-Α 35 · Δευτέρα 20 Οκτωβρίου 2025',
			pill: { label: 'Ακυρώθηκε με πιστωτικό', tone: 'muted' }
		});
	});
});

describe('🔴 U-65.6 · D-W62-57 · what a field keeps and what the server would refuse', () => {
	it('the phone: digits, spaces and a «+», 20; Greece ten digits, elsewhere 5 to 20; sent without spaces', () => {
		expect(tillCustomerPhoneTyped('210 690-1200<b>')).toBe('210 6901200');
		expect(tillCustomerPhoneTyped('1'.repeat(30))).toHaveLength(20);
		expect(tillCustomerPhoneProblem('', 'GR')).toBe(false);
		expect(tillCustomerPhoneProblem('210 690 1200', 'GR')).toBe(false);
		expect(tillCustomerPhoneProblem('210 690 12', 'GR')).toBe(true);
		expect(tillCustomerPhoneProblem('+30 210 690 1200', 'GR')).toBe(true);
		expect(tillCustomerPhoneProblem('+49 89 123', 'DE')).toBe(false);
		expect(tillCustomerPhoneProblem('1234', 'DE')).toBe(true);
		expect(tillCustomerPhoneSent(' 210 690 1200 ')).toBe('2106901200');
		expect(tillCustomerPhoneSent('   ')).toBeNull();
		expect(tillCustomerPhoneProblemText('GR', 'el')).toBe('Γράψτε 10 ψηφία, π.χ. 210 690 1200.');
		expect(tillCustomerPhoneProblemText('DE', 'el')).toBe('Γράψτε από 5 έως 20 ψηφία.');
	});

	it('the email: no space, no hidden character, 254; `local@domain.tld` in ASCII', () => {
		expect(tillCustomerEmailTyped(' a b@exa​mple.test ')).toBe('ab@example.test');
		expect(tillCustomerEmailTyped('a'.repeat(300))).toHaveLength(254);
		expect(tillCustomerEmailProblem('')).toBe(false);
		expect(tillCustomerEmailProblem('logistirio@example.test')).toBe(false);
		for (const bad of [
			'logistirio',
			'a@b',
			'a@b.c',
			'λ@example.test',
			'@example.test',
			`${'a'.repeat(250)}@x.test`
		]) {
			expect(tillCustomerEmailProblem(bad), bad).toBe(true);
		}
	});

	it('🔴 D-W62-5C: the tax number — nine digits whose last checks the rest for Greece; Latin capitals and digits for the EU', () => {
		expect(tillCustomerTaxNumberTyped('094 123 456x', 'GR')).toBe('094123456');
		expect(tillCustomerTaxNumberTyped('1234567890', 'GR')).toBe('123456789');
		expect(tillCustomerTaxNumberTyped('de 814-474 471', 'DE')).toBe('DE814474471');
		expect(tillCustomerTaxProblem('12345678', 'GR')).toBe('length');
		expect(tillCustomerTaxProblem('094123450', 'GR')).toBe('invalid');
		expect(tillCustomerTaxProblem('090000045', 'GR')).toBeNull();
		expect(tillCustomerTaxProblem('DE814474471', 'DE')).toBeNull();
		expect(tillCustomerTaxProblem('814474471', 'DE')).toBeNull();
		expect(tillCustomerTaxProblem('DE', 'DE')).toBe('eu');
		expect(tillCustomerTaxProblem('DE1234567890123', 'DE')).toBe('eu');
	});

	it('a detail typed by hand: no hidden character (a tab, a bidi mark), within its bound; the four an invoice needs', () => {
		expect(tillCustomerTyped('Σύλ‮λογος\t', 255)).toBe('Σύλλογος');
		expect(tillCustomerTyped('α'.repeat(300), 255)).toHaveLength(255);
		expect(
			tillCustomerManualProblems(
				{ name: ' ', address: '', postalCode: '', city: '', taxOffice: '', activity: '' },
				'el'
			)
		).toEqual({
			name: 'Γράψτε την επωνυμία.',
			address: 'Γράψτε τη διεύθυνση.',
			postalCode: 'Γράψτε τον Τ.Κ.',
			city: 'Γράψτε την πόλη.'
		});
	});

	it('🔴 D-W62-52: «Αποθήκευση» sends only what changed — an emptied optional one as none; nothing changed ⇒ nothing', () => {
		const typed = card({ check: 'none' });
		const same = {
			name: typed.name,
			address: typed.address ?? '',
			postalCode: typed.postalCode ?? '',
			city: typed.city ?? '',
			taxOffice: typed.taxOffice ?? '',
			activity: typed.activity ?? ''
		};
		expect(tillCustomerManualChange(typed, same)).toBeNull();
		expect(
			tillCustomerManualChange(typed, { ...same, address: ' Παπακυριαζή 22 ', taxOffice: '' })
		).toEqual({ address: 'Παπακυριαζή 22', taxOffice: null });
	});
});

describe('🔴 D-W62-5C · the holder of a tax number, the registry’s hour', () => {
	it('«{επωνυμία} · ΑΦΜ •••••{4}. Ένας ΑΦΜ είναι ένας πελάτης.» / the archived one’s words; «Από το μητρώο της ΑΑΔΕ, σήμερα 12:40.»', () => {
		expect(tillCustomerHolderText(card(), false, 'el')).toBe(
			'Φαρμακευτική Αττικής Α.Ε. · ΑΦΜ •••••0152. Ένας ΑΦΜ είναι ένας πελάτης.'
		);
		expect(
			tillCustomerHolderText(
				card({ name: 'Δομική Κατασκευαστική Α.Ε.', taxTail: '1203' }),
				true,
				'el'
			)
		).toBe(
			'Δομική Κατασκευαστική Α.Ε. · ΑΦΜ •••••1203. Με την επαναφορά προτείνεται ξανά στα τιμολόγια, με τα παλιά του τιμολόγια.'
		);
		expect(tillRegistryAnsweredAt('registry', '2026-12-04T10:40:00.000Z', 'el')).toBe(
			'Από το μητρώο της ΑΑΔΕ, σήμερα 12:40.'
		);
		expect(tillRegistryAnsweredAt('vies', '2026-12-04T10:40:00.000Z', 'el')).toBe(
			'Από το VIES, σήμερα 12:40.'
		);
		expect(tillRegistryAnsweredAt('registry', null, 'el')).toBeNull();
	});
});

describe('🔴 D-W62-5K (α) · the doctor’s business of a typed number (the application’s `isTraderOfTaxNumber`)', () => {
	it('the number searched: a Greek one as typed, an EU one without its country’s prefix', () => {
		expect(tillCustomerTaxSearch('100093307', 'GR')).toBe('100093307');
		expect(tillCustomerTaxSearch('DE814474471', 'DE')).toBe('814474471');
		expect(tillCustomerTaxSearch('814474471', 'DE')).toBe('814474471');
	});

	it('his when the last four the mask shows are what was typed last; (negative) another tail, a number too short, never', () => {
		expect(isTillCustomerOfTaxNumber({ taxTail: '3307' }, '100093307', 'GR')).toBe(true);
		expect(isTillCustomerOfTaxNumber({ taxTail: '4471' }, 'DE814474471', 'DE')).toBe(true);
		expect(isTillCustomerOfTaxNumber({ taxTail: 'ab12' }, 'ATU123AB12', 'AT')).toBe(true);
		expect(isTillCustomerOfTaxNumber({ taxTail: '0152' }, '100093307', 'GR')).toBe(false);
		expect(isTillCustomerOfTaxNumber({ taxTail: '' }, '100093307', 'GR')).toBe(false);
		expect(isTillCustomerOfTaxNumber({ taxTail: '3307' }, '3307', 'GR')).toBe(false);
	});
});
