import { describe, expect, it } from 'vitest';
import { tillLicenceNote } from './index';

describe('the note of an ended licence of the till (wave 6.1, D-W61-2K, U-245.7)', () => {
	it('🔴 D-W61-2K (`till.js` `tsNote`): «Η άδεια ταμείου έληξε στις …» — its last day on the platform’s calendar — and what it means', () => {
		expect(tillLicenceNote('2026-10-31T21:59:59.000Z', 'el')).toEqual({
			title: 'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026',
			lines: ['Οι ρυθμίσεις φαίνονται, αλλά δεν αλλάζουν μέχρι να ανανεωθεί η άδεια.']
		});
		expect(tillLicenceNote('2026-10-31T21:59:59.000Z', 'en')).toEqual({
			title: 'The till licence expired on October 31, 2026',
			lines: ['You can see the settings, but they cannot change until the licence is renewed.']
		});
	});

	it('🔴 D-W61-B8 (screen 96, card w61-w11, `till.js` `tab` `expired`): on the tab’s home the same title and its own line — what an ended licence still lets him do', () => {
		expect(tillLicenceNote('2026-10-31T21:59:59.000Z', 'el', 'home')).toEqual({
			title: 'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026',
			lines: [
				'Βλέπετε και κατεβάζετε τις αποδείξεις και τις αναφορές σας. Δεν εκδίδετε νέες αποδείξεις. Για ανανέωση, γράψτε μας από το Κέντρο βοήθειας.'
			]
		});
		expect(tillLicenceNote('2026-10-31T21:59:59.000Z', 'en', 'home')?.lines).toEqual([
			'You see and download your receipts and reports. You don’t issue new receipts. To renew, write to us from the Help Centre.'
		]);
		expect(tillLicenceNote(null, 'el', 'home')).toBeNull();
	});

	it('🔴 U-245.7 (screen 130, card w64-w1, `docs.js` `docsTab` `.z-ro`): on «Παραστατικά» the same title and its own line — every document seen, printed, downloaded; nothing new', () => {
		expect(tillLicenceNote('2026-10-31T21:59:59.000Z', 'el', 'documents')).toEqual({
			title: 'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026',
			lines: [
				'Βλέπετε, τυπώνετε και κατεβάζετε τα παραστατικά σας. Νέα παραστατικά, πιστωτικά και διορθώσεις δεν γίνονται.'
			]
		});
		expect(tillLicenceNote('2026-10-31T21:59:59.000Z', 'en', 'documents')?.lines).toEqual([
			'You see, print and download your documents. New documents, credit notes and corrections are not made.'
		]);
	});

	it('(negative) no day, or a day the calendar lacks — no note', () => {
		expect(tillLicenceNote(null, 'el')).toBeNull();
		expect(tillLicenceNote('', 'el')).toBeNull();
		expect(tillLicenceNote('not a day', 'el')).toBeNull();
	});
});
