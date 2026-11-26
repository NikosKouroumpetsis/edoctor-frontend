import { describe, expect, it } from 'vitest';
import { mapDoctorInsurerOptions } from '$modules/doctor-dashboard/api/insurers';
import { sampleInsurerOptions } from '$modules/doctor-dashboard/api/insurers/insurers.sample';
import { mapDoctorOfficeCards } from '$modules/doctor-dashboard/api/offices';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	SAMPLE_OFFICE_C,
	sampleOfficeItem,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import {
	buildDoctorInsurerOfficeRows,
	buildDoctorInsurerPick,
	doctorInsurerOfficesOf,
	doctorInsurersCountText,
	doctorInsurersFailureText,
	doctorInsurersLead,
	doctorInsurerWhereText,
	keepDoctorInsurers,
	sameDoctorInsurers,
	setDoctorInsurerOffices,
	toggleDoctorInsurer,
	toggleDoctorInsurerOffice
} from './index';

/*
 * Wave 5.3 · screen 88 (U-234, D-W53-58): the page's rules, pure — the lists, the search, «Σε ποια ιατρεία», the words.
 * The server's own catalogue; made-up offices.
 */

const catalogue = mapDoctorInsurerOptions(sampleInsurerOptions()) ?? [];
const ids = catalogue.map((line) => line.id);
// The sample's items, typed loosely (`weekday: string`): read as the wire they stand for.
const offices = mapDoctorOfficeCards(sampleOffices() as never);
const both = [SAMPLE_OFFICE_A, SAMPLE_OFFICE_B];

const pick = (input: Partial<Parameters<typeof buildDoctorInsurerPick>[0]> = {}) =>
	buildDoctorInsurerPick({
		catalogue,
		top: [],
		chosen: [],
		query: '',
		many: true,
		locale: 'el',
		...input
	});

describe('the lists of screen 88 (D-W53-58, U-234.1, U-112)', () => {
	it('🔴 U-234.1 · D-W53-58: no words — «Οι φορείς σας» (the doctor’s, in the catalogue’s order) over «ΕΟΠΥΥ και ταμεία» and «Ιδιωτικές ασφαλιστικές» with every other one; EOPYY with its long name', () => {
		const lists = pick({ top: ['INTERAMERICAN', 'EOPYY'], chosen: ['INTERAMERICAN', 'EOPYY'] });
		if (lists.kind !== 'lists') throw new Error('lists');
		expect(lists.groups.map((group) => [group.id, group.title, group.rows.length])).toEqual([
			['yours', 'Οι φορείς σας', 2],
			['PUBLIC_FUND', 'ΕΟΠΥΥ και ταμεία', 5],
			['PRIVATE', 'Ιδιωτικές ασφαλιστικές', 10]
		]);
		expect(lists.groups[0].rows).toEqual([
			{
				value: 'EOPYY',
				label: 'ΕΟΠΥΥ',
				detail: 'Εθνικός Οργανισμός Παροχής Υπηρεσιών Υγείας',
				followed: true
			},
			{ value: 'INTERAMERICAN', label: 'Interamerican', followed: true }
		]);
		expect(lists.groups[1].rows.map((row) => row.label)).toEqual([
			'ΕΔΟΕΑΠ',
			'ΕΥΔΑΠ-ΕΤΕΑΜ',
			'Στρατιωτικών-Λιμενικών',
			'Τράπεζα της Ελλάδος',
			'ΥΕΘΑ'
		]);
	});

	it('🔴 D-W53-58 (the 82’s lesson): «Οι φορείς σας» stay as the page opened — a row pressed on the page keeps its place, ticked or not', () => {
		const lists = pick({ top: ['EOPYY'], chosen: ['GENERALI'] });
		if (lists.kind !== 'lists') throw new Error('lists');
		expect(lists.groups[0].rows).toEqual([
			expect.objectContaining({ value: 'EOPYY', followed: false })
		]);
		expect(lists.groups[2].rows.find((row) => row.value === 'GENERALI')).toEqual({
			value: 'GENERALI',
			label: 'Generali',
			followed: true
		});
	});

	it('🔴 U-234.2: with ONE office no row is followed by «Σε ποια ιατρεία»; no insurer of the doctor ⇒ no «Οι φορείς σας»', () => {
		const lists = pick({ top: [], chosen: ['EOPYY'], many: false });
		if (lists.kind !== 'lists') throw new Error('lists');
		expect(lists.groups.map((group) => group.id)).toEqual(['PUBLIC_FUND', 'PRIVATE']);
		expect(lists.groups.flatMap((group) => group.rows).some((row) => row.followed)).toBe(false);
	});

	it('🔴 D-W53-50 · D-W53-58: words — ONE list in the catalogue’s order, whatever the accents and the case: «allianz» and «πιστη» find «Allianz Ευρωπαϊκή Πίστη», «nn» the three NN, «οργανισμος» EOPYY by its long name', () => {
		const names = (query: string) => {
			const found = pick({ query, chosen: ['NN_ORANGE_HEALTH'] });
			if (found.kind !== 'search') throw new Error('search');
			return found.found.map((row) => row.label);
		};
		expect(names('allianz')).toEqual(['Allianz Ευρωπαϊκή Πίστη']);
		expect(names('ΠΙΣΤΗ')).toEqual(['Allianz Ευρωπαϊκή Πίστη']);
		expect(names('πίστη')).toEqual(['Allianz Ευρωπαϊκή Πίστη']);
		expect(names('nn')).toEqual(['NN Orange Cross', 'NN Orange Health', 'NN Πειραιώς']);
		expect(names('οργανισμος')).toEqual(['ΕΟΠΥΥ']);
		expect(names('εθνικ')).toEqual(['ΕΟΠΥΥ', 'Εθνική Ασφαλιστική']);
		expect(names('  nn   orange ')).toEqual(['NN Orange Cross', 'NN Orange Health']);
		const found = pick({ query: 'nn', chosen: ['NN_ORANGE_HEALTH'] });
		if (found.kind !== 'search') throw new Error('search');
		expect(found.found.find((row) => row.value === 'NN_ORANGE_HEALTH')?.followed).toBe(true);
		expect(found.none).toBeNull();
	});

	it('🔴 U-140 · U-65.6 (negative): words that find nothing say «Κανένας φορέας με «…».» with the words as typed — text, never markup', () => {
		const none = pick({ query: ' <b>axa</b> ' });
		expect(none).toEqual({ kind: 'search', found: [], none: 'Κανένας φορέας με «<b>axa</b>».' });
		const english = buildDoctorInsurerPick({
			catalogue,
			top: [],
			chosen: [],
			query: 'axa',
			many: false,
			locale: 'en'
		});
		expect(english).toEqual({ kind: 'search', found: [], none: 'No insurer with “axa”.' });
	});
});

describe('the choice of screen 88 (D-W53-54 / 55 / 58)', () => {
	it('🔴 U-234.2: a press puts an insurer in at EVERY office (`[]`), a second takes it out', () => {
		const one = toggleDoctorInsurer([], 'EOPYY');
		expect(one).toEqual([{ id: 'EOPYY', officeIds: [] }]);
		expect(toggleDoctorInsurer(one, 'EOPYY')).toEqual([]);
		expect(
			toggleDoctorInsurer([{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] }], 'GENERALI')
		).toEqual([
			{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] },
			{ id: 'GENERALI', officeIds: [] }
		]);
	});

	it('🔴 D-W53-54 (`sw.js` `fo-wok`): «Εντάξει» keeps the offices in their order; all of them is every office (`[]`); an insurer not chosen is left as it is', () => {
		const choice = [
			{ id: 'EOPYY', officeIds: [] },
			{ id: 'GENERALI', officeIds: [] }
		];
		expect(setDoctorInsurerOffices(choice, 'EOPYY', [SAMPLE_OFFICE_B], both)).toEqual([
			{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_B] },
			{ id: 'GENERALI', officeIds: [] }
		]);
		expect(
			setDoctorInsurerOffices(choice, 'EOPYY', [SAMPLE_OFFICE_B, SAMPLE_OFFICE_A], both)
		).toEqual(choice);
		const three = [SAMPLE_OFFICE_A, SAMPLE_OFFICE_B, SAMPLE_OFFICE_C];
		expect(
			setDoctorInsurerOffices(choice, 'GENERALI', [SAMPLE_OFFICE_C, SAMPLE_OFFICE_A], three)[1]
		).toEqual({ id: 'GENERALI', officeIds: [SAMPLE_OFFICE_A, SAMPLE_OFFICE_C] });
		expect(setDoctorInsurerOffices(choice, 'METLIFE', [SAMPLE_OFFICE_A], both)).toEqual(choice);
	});

	it('🔴 D-W53-58: «Σε ποια ιατρεία;» opens with the insurer’s offices — every office ticked when it holds at all; a press takes one out or puts it in', () => {
		expect(doctorInsurerOfficesOf({ id: 'EOPYY', officeIds: [] }, both)).toEqual(both);
		expect(doctorInsurerOfficesOf({ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_B] }, both)).toEqual([
			SAMPLE_OFFICE_B
		]);
		expect(toggleDoctorInsurerOffice(both, SAMPLE_OFFICE_A)).toEqual([SAMPLE_OFFICE_B]);
		expect(toggleDoctorInsurerOffice([], SAMPLE_OFFICE_A)).toEqual([SAMPLE_OFFICE_A]);
	});

	it('🔴 D-W53-55 (mirrored before a save): only the catalogue’s ids and the doctor’s offices are sent — an insurer held ONLY at offices that are gone goes with them, never «every office»; the catalogue’s order', () => {
		expect(
			keepDoctorInsurers(
				[
					{ id: 'NN_PIRAEUS', officeIds: [] },
					{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A, SAMPLE_OFFICE_C] },
					{ id: 'GENERALI', officeIds: [SAMPLE_OFFICE_C] },
					{ id: 'AXA', officeIds: [] }
				],
				ids,
				both
			)
		).toEqual([
			{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] },
			{ id: 'NN_PIRAEUS', officeIds: [] }
		]);
	});

	it('«Αποθήκευση» waits for a change: the same insurers at the same offices, in any order, are the same choice', () => {
		const one = [
			{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A, SAMPLE_OFFICE_B] },
			{ id: 'GENERALI', officeIds: [] }
		];
		expect(
			sameDoctorInsurers(one, [
				{ id: 'GENERALI', officeIds: [] },
				{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_B, SAMPLE_OFFICE_A] }
			])
		).toBe(true);
		expect(sameDoctorInsurers(one, [one[0]])).toBe(false);
		expect(
			sameDoctorInsurers(one, [
				{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] },
				{ id: 'GENERALI', officeIds: [] }
			])
		).toBe(false);
		expect(
			sameDoctorInsurers(one, [
				{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A, SAMPLE_OFFICE_B] },
				{ id: 'METLIFE', officeIds: [] }
			])
		).toBe(false);
		expect(sameDoctorInsurers([], [])).toBe(true);
	});
});

describe('the words of screen 88 (U-140, `88-insurers.html` «Νέα κείμενα»)', () => {
	it('🔴 D-W53-58: «Σε όλα τα ιατρεία» for every office (or all of them by name), else «Μόνο: …» with the offices’ titles in their order', () => {
		expect(doctorInsurerWhereText({ id: 'EOPYY', officeIds: [] }, offices, 'el')).toBe(
			'Σε όλα τα ιατρεία'
		);
		expect(doctorInsurerWhereText({ id: 'EOPYY', officeIds: both }, offices, 'el')).toBe(
			'Σε όλα τα ιατρεία'
		);
		expect(
			doctorInsurerWhereText({ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] }, offices, 'el')
		).toBe('Μόνο: Λεωφ. Κηφισίας 120');
		const three = mapDoctorOfficeCards([
			...sampleOffices(),
			sampleOfficeItem({
				id: SAMPLE_OFFICE_C,
				street: 'Ερμού',
				streetNumber: '8',
				city: 'Αθήνα',
				postalCode: '10563'
			})
		] as never);
		expect(
			doctorInsurerWhereText(
				{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_C, SAMPLE_OFFICE_A] },
				three,
				'en'
			)
		).toBe('Only: Λεωφ. Κηφισίας 120, Ερμού 8');
	});

	it('🔴 D-W53-58 (`sw.js` `foSheet`): the offices of «Σε ποια ιατρεία;» — the title and «115 26 Αθήνα» under it', () => {
		expect(buildDoctorInsurerOfficeRows(offices)).toEqual([
			{ value: SAMPLE_OFFICE_A, label: 'Λεωφ. Κηφισίας 120', detail: '115 26 Αθήνα' },
			{ value: SAMPLE_OFFICE_B, label: 'Πατησίων 45', detail: '106 81 Αθήνα' }
		]);
	});

	it('🔴 U-140: the line with one office and with more; the count (one, many, none)', () => {
		expect(doctorInsurersLead(1, 'el')).toBe('Διαλέξτε με ποιους είστε συμβεβλημένοι.');
		expect(doctorInsurersLead(0, 'el')).toBe('Διαλέξτε με ποιους είστε συμβεβλημένοι.');
		expect(doctorInsurersLead(2, 'el')).toBe(
			'Διαλέξτε με ποιους είστε συμβεβλημένοι. Αν δεν ισχύει σε όλα σας τα ιατρεία, διαλέξτε σε ποια.'
		);
		expect(doctorInsurersCountText(1, 'el')).toBe('Διαλέξατε 1 φορέα.');
		expect(doctorInsurersCountText(3, 'el')).toBe('Διαλέξατε 3 φορείς.');
		expect(doctorInsurersCountText(0, 'el')).toBe(
			'Κανένας φορέας: οι ασθενείς σας κλείνουν μόνο ιδιωτικό ραντεβού.'
		);
		expect(doctorInsurersCountText(3, 'en')).toBe('You chose 3 insurers.');
	});

	it('🔴 D-W53-54: a refusal in the page’s words — the catalogue changed, too many writes, else not saved', () => {
		expect(doctorInsurersFailureText('not-in-catalogue', 'el')).toBe(
			'Ο κατάλογος άλλαξε. Διαλέξτε ξανά και αποθηκεύστε.'
		);
		expect(doctorInsurersFailureText('rate-limited', 'el')).toBe(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		for (const failure of ['invalid', 'forbidden', 'unknown'] as const) {
			expect(doctorInsurersFailureText(failure, 'el')).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			);
		}
	});
});
