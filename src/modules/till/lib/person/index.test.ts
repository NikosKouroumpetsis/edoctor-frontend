import { describe, expect, it } from 'vitest';
import type { TillDocumentFacts, TillDocumentsSummary } from '$modules/till/api/documents';
import {
	tillPersonAllText,
	tillPersonDocumentOfCard,
	tillPersonDocumentOfList,
	tillPersonDocumentRow,
	tillPersonEyebrow,
	tillPersonReceiptsShown,
	tillPersonSide,
	tillPersonTotalsText
} from './index';

/*
 * Wave 6.4 · screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση» (card w64-w10; D-W64-A4 … A9, D-W64-AF, D-W64-8D): the
 * words of the documents of ONE person, as the prototype writes them (`docs.js:812-850` `pstate`, `whoSum`, `ptDocs`,
 * `whoHead`) — every count and sum the server's. «now» Friday 4 December 2026, 12:00 Athens. Made-up ids only.
 */

const NOW = Date.parse('2026-12-04T10:00:00.000Z');
// `Intl` keeps the amount and «€» together with a no-break space; the prototype writes a plain one.
const plain = (text: string | null) => text?.replace(/\u00a0/gu, ' ') ?? null;

const summary = (patch: Partial<TillDocumentsSummary> = {}): TillDocumentsSummary => ({
	count: 6,
	takingsInCents: 26000,
	creditsInCents: 6000,
	netInCents: 20000,
	salesCount: 5,
	creditCount: 1,
	...patch
});

const facts = (patch: Partial<TillDocumentFacts> = {}): TillDocumentFacts => ({
	id: '0199a0d0-0000-7000-8000-000000000117',
	officeId: null,
	at: '2026-11-12T17:00:00.000Z',
	customer: 'Ιωάννα Καρρά',
	number: 'ΑΠΥ-Α 117',
	kind: 'receipt',
	method: 'pos',
	totalInCents: 6000,
	stage: 'issued',
	cardState: null,
	aade: null,
	canceledBy: null,
	creditOf: null,
	canceledByYou: false,
	device: null,
	rejection: null,
	...patch
});

describe('🔴 D-W64-A4 · D-W64-A7 · D-W64-A8 · the ONE line of a person’s money (`docs.js` `whoSum`)', () => {
	it('«5 αποδείξεις · 260,00 € · 1 πιστωτικό −60,00 €» — the server’s sales and credit notes; one «1 απόδειξη», more credit notes «πιστωτικά»; a business «τιμολόγια»; English', () => {
		expect(plain(tillPersonTotalsText(summary(), 'patient', 'el'))).toBe(
			'5 αποδείξεις · 260,00 € · 1 πιστωτικό −60,00 €'
		);
		expect(
			plain(
				tillPersonTotalsText(
					summary({ salesCount: 1, takingsInCents: 4000, creditCount: 0, creditsInCents: 0 }),
					'patient',
					'el'
				)
			)
		).toBe('1 απόδειξη · 40,00 €');
		expect(
			plain(
				tillPersonTotalsText(summary({ creditCount: 2, creditsInCents: 9000 }), 'patient', 'el')
			)
		).toBe('5 αποδείξεις · 260,00 € · 2 πιστωτικά −90,00 €');
		expect(
			plain(
				tillPersonTotalsText(
					summary({ salesCount: 3, takingsInCents: 41000, creditCount: 0, creditsInCents: 0 }),
					'business',
					'el'
				)
			)
		).toBe('3 τιμολόγια · 410,00 €');
		expect(plain(tillPersonTotalsText(summary({ salesCount: 1 }), 'business', 'el'))).toBe(
			'1 τιμολόγιο · 260,00 € · 1 πιστωτικό −60,00 €'
		);
		expect(plain(tillPersonTotalsText(summary(), 'patient', 'en'))).toBe(
			'5 receipts · €260.00 · 1 credit note −€60.00'
		);
	});

	it('🔴 D-W64-8D: the credit notes’ sum with ONE minus, U+2212 (never the hyphen); none at all without a credit note', () => {
		const line = tillPersonTotalsText(summary(), 'patient', 'el') ?? '';
		expect(line).toContain('−');
		expect(line).not.toMatch(/-\d/u);
		expect(tillPersonTotalsText(summary({ creditCount: 0 }), 'patient', 'el')).not.toMatch(
			/πιστωτικ/u
		);
	});

	it('🔴 D-W64-AF (U-309): the count is the server’s `salesCount`, never its `count` (a refused one is no sale, D-W61-B2) — and nothing without it', () => {
		// The list has 6 documents (`count`, the «(ν)»), the server counts 5 sales: the line says 5.
		expect(tillPersonTotalsText(summary(), 'patient', 'el')).toMatch(/^5 αποδείξεις/u);
		expect(tillPersonTotalsText(summary({ salesCount: undefined }), 'patient', 'el')).toBeNull();
		expect(tillPersonTotalsText(summary({ creditCount: undefined }), 'patient', 'el')).toBeNull();
		expect(tillPersonTotalsText(null, 'business', 'el')).toBeNull();
	});

	it('🔴 D-W64-A4: «Όλες οι αποδείξεις (6)» / «Όλα τα τιμολόγια (7)» — the list’s `total`; none with nothing', () => {
		expect(tillPersonAllText(6, 'patient', 'el')).toBe('Όλες οι αποδείξεις (6)');
		expect(tillPersonAllText(7, 'business', 'el')).toBe('Όλα τα τιμολόγια (7)');
		expect(tillPersonAllText(1, 'business', 'en')).toBe('All invoices (1)');
		expect(tillPersonAllText(0, 'patient', 'el')).toBeNull();
		expect(tillPersonAllText(null, 'patient', 'el')).toBeNull();
	});

	it('🔴 D-W64-A8 (`docs.js` `whoHead`): «Ασθενής» for each key of 73’s card, «Πελάτης» for a business', () => {
		for (const kind of ['account', 'relative', 'record'] as const) {
			expect(tillPersonSide({ kind, id: 'x' })).toBe('patient');
		}
		expect(tillPersonSide({ kind: 'business', id: 'x' })).toBe('business');
		expect(tillPersonEyebrow('patient', 'el')).toBe('Ασθενής');
		expect(tillPersonEyebrow('business', 'el')).toBe('Πελάτης');
	});
});

describe('🔴 D-W64-A9 (U-323 / U-324) · 73’s «Αποδείξεις» by the doctor’s licences', () => {
	it('only the marketplace AND the till (active or ended): Α (the marketplace alone) none, Β / Δ (the till alone) none, Γ yes; no licence none', () => {
		const table = (
			[
				['Α · marketplace alone', 'doctor', false, false],
				['Β · till alone', 'payments', true, false],
				['Δ · till alone, ended', 'payments', true, false],
				['Γ · both', 'doctor', true, true],
				['Γ · both, the till ended', 'doctor', true, true],
				['pending', 'pending', false, false],
				['none', 'none', false, false]
			] as const
		).map(([who, kind, hasTill]) => [who, tillPersonReceiptsShown({ kind, hasTill })]);
		expect(table).toEqual([
			['Α · marketplace alone', false],
			['Β · till alone', false],
			['Δ · till alone, ended', false],
			['Γ · both', true],
			['Γ · both, the till ended', true],
			['pending', false],
			['none', false]
		]);
	});
});

describe('🔴 D-W64-A6 · D-W64-A7 · one row of a person (`docs.js` `ptDocs` `row`, `pstate`)', () => {
	it('«ΑΠΥ-Α 117 · Πέμπτη 12 Νοεμβρίου», «60,00 € · Κάρτα», «Εκδόθηκε» green; a credit note below 0 with U+2212; a day of another year with its year', () => {
		const issued = tillPersonDocumentRow(tillPersonDocumentOfList(facts()), NOW, 'el');
		expect({ ...issued, subtitle: plain(issued.subtitle) }).toEqual({
			id: '0199a0d0-0000-7000-8000-000000000117',
			title: 'ΑΠΥ-Α 117 · Πέμπτη 12 Νοεμβρίου',
			subtitle: '60,00 € · Κάρτα',
			pill: { label: 'Εκδόθηκε', tone: 'success' }
		});
		const credit = tillPersonDocumentRow(
			tillPersonDocumentOfList(
				facts({ kind: 'credit', number: 'ΠΣΛ-Α 3', method: 'cash', creditOf: 'ΑΠΥ-Α 103' })
			),
			NOW,
			'el'
		);
		expect(plain(credit.subtitle)).toBe('−60,00 € · Μετρητά');
		expect(credit.subtitle).toContain('−');
		expect(credit.pill).toEqual({ label: 'Πιστωτικό', tone: 'muted' });
		expect(
			tillPersonDocumentRow(
				tillPersonDocumentOfList(facts({ at: '2025-03-03T08:50:00.000Z', method: null })),
				NOW,
				'el'
			)
		).toMatchObject({ title: 'ΑΠΥ-Α 117 · Δευτέρα 3 Μαρτίου 2025' });
	});

	it('every state of `pstate`: cancelled by a credit note, refused (the accent), not issued «Ακυρώθηκε», a card running «Σε εξέλιξη» (warm)', () => {
		const pill = (patch: Partial<TillDocumentFacts>) =>
			tillPersonDocumentRow(tillPersonDocumentOfList(facts(patch)), NOW, 'el').pill;
		expect(pill({ canceledBy: 'ΠΣΛ-Α 3' })).toEqual({
			label: 'Ακυρώθηκε με πιστωτικό',
			tone: 'muted'
		});
		expect(pill({ aade: 'rejected' })).toEqual({ label: 'Δεν τη δέχτηκε η ΑΑΔΕ', tone: 'refused' });
		expect(pill({ stage: 'canceled' })).toEqual({ label: 'Ακυρώθηκε', tone: 'muted' });
		expect(pill({ stage: 'card', number: null })).toEqual({
			label: 'Σε εξέλιξη',
			tone: 'warning'
		});
		// A deferred one is issued: «Εκδόθηκε».
		expect(pill({ aade: 'deferred' })).toEqual({ label: 'Εκδόθηκε', tone: 'success' });
	});

	it('🔴 D-W64-A7: 119’s invoice reads the SAME row as 73’s receipt (one rule, the server’s state)', () => {
		const fromCard = tillPersonDocumentRow(
			tillPersonDocumentOfCard({
				id: 'a',
				label: 'ΑΠΥ-Α 117',
				issuedAt: '2026-11-12T17:00:00.000Z',
				amountCents: 6000,
				state: 'issued',
				creditOf: null,
				method: 'pos'
			}),
			NOW,
			'el'
		);
		const fromList = tillPersonDocumentRow(tillPersonDocumentOfList(facts({ id: 'a' })), NOW, 'el');
		expect(fromCard).toEqual(fromList);
	});
});
