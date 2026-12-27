import { describe, expect, it } from 'vitest';
import {
	mapStaffHistoryEntry,
	type StaffHistoryChange,
	type StaffHistoryEntry
} from '$modules/backoffice/api/history';
import { sampleHistoryEntry } from '$modules/backoffice/api/history/history.sample';
import { staffHistoryChangeRows, staffHistoryTitle } from '.';

/* Wave 7.2 · screens 150, 151: what the team did on a doctor's own pages, in words (`be-setup-parts.md` §4). */

const entryOf = (action: string, changes: [string, string | null, string | null][] = []) =>
	mapStaffHistoryEntry(
		sampleHistoryEntry(1, {
			action,
			changes: changes.map(([field, before, after]) => ({ field, before, after }))
		})
	) as StaffHistoryEntry;
const said = (...changes: [string, string | null, string | null][]) =>
	staffHistoryChangeRows(entryOf('DOCTOR_DETAILS_CHANGED', changes), 'el').map(
		({ label, before, after }) => [
			label,
			before.replace(/\u00a0/gu, ' '),
			after.replace(/\u00a0/gu, ' ')
		]
	);

describe('the doctor’s own pages in the history', () => {
	it('the three actions; a sign-up that waits for the doctor is not one that ended', () => {
		expect(staffHistoryTitle(entryOf('DOCTOR_REGISTRATION_STARTED'), 'el')).toBe(
			'Έναρξη εγγραφής γιατρού'
		);
		expect(
			staffHistoryTitle(
				entryOf('DOCTOR_REGISTRATION_COMPLETED', [['registration', 'in-progress', 'completed']]),
				'el'
			)
		).toBe('Ολοκλήρωση εγγραφής γιατρού');
		expect(
			staffHistoryTitle(
				entryOf('DOCTOR_REGISTRATION_COMPLETED', [
					['registration', 'in-progress', 'waiting-for-doctor']
				]),
				'el'
			)
		).toBe('Η εγγραφή στάλθηκε στον γιατρό');
		expect(staffHistoryTitle(entryOf('DOCTOR_DETAILS_CHANGED'), 'el')).toBe(
			'Αλλαγή στοιχείων γιατρού'
		);
	});

	it('a value, a count, a price and a state each in its words', () => {
		expect(
			said(
				['name', 'Νίκος Αλεξίου', 'Νικόλαος Αλεξίου'],
				['specialty', null, 'Καρδιολόγος'],
				['photos', '3', '4'],
				['prices', '50.00', '60.00'],
				['contact', 'missing', 'pending']
			)
		).toEqual([
			['Όνομα', 'Νίκος Αλεξίου', 'Νικόλαος Αλεξίου'],
			['Ειδικότητα', 'Κενό', 'Καρδιολόγος'],
			['Φωτογραφίες', '3', '4'],
			['Τιμή', '50 €', '60 €'],
			['Email επικοινωνίας', 'Κενό', 'Περιμένει επιβεβαίωση']
		]);
	});

	it('a section filled in before and after says that it changed', () => {
		expect(said(['description', 'set', 'set'], ['hours', 'missing', 'set'])).toEqual([
			['Περιγραφή', 'Συμπληρωμένο', 'Άλλαξε'],
			['Ώρες', 'Κενό', 'Συμπληρωμένο']
		]);
	});

	it('an article, the notifications and an unlocked sign-up say what became of them', () => {
		expect(
			said(
				['articles', 'in-review', 'published'],
				['articles', 'rejected', null],
				['notifications', '3', '4'],
				['registration', 'locked', 'unlocked']
			)
		).toEqual([
			['Άρθρο', 'Σε έλεγχο', 'Δημοσιευμένο'],
			['Άρθρο', 'Δεν δημοσιεύτηκε', 'Κανένα'],
			['Ειδοποιήσεις ανοιχτές', '3', '4'],
			['Εγγραφή', 'Κλειδωμένη', 'Ξεκλειδώθηκε']
		]);
	});

	it('every section of the contract has its own words, in both languages', () => {
		const FIELDS: StaffHistoryChange['field'][] = [
			'registration',
			'name',
			'contact',
			'specialty',
			'practice-licence',
			'description',
			'photos',
			'cv',
			'languages',
			'networks',
			'services',
			'prices',
			'offices',
			'hours',
			'vacations',
			'insurers',
			'liability',
			'booking',
			'intent',
			'articles',
			'notifications'
		];
		for (const locale of ['el', 'en'] as const) {
			const entry = entryOf(
				'DOCTOR_DETAILS_CHANGED',
				FIELDS.map((field) => [field, null, null])
			);
			const labels = staffHistoryChangeRows(entry, locale).map((row) => row.label);
			expect(new Set(labels).size).toBe(FIELDS.length);
		}
	});
});
