import { describe, expect, it } from 'vitest';
import type { TillBranchFacts } from '$modules/till/api/branches';
import type { TillSeriesFacts } from '$modules/till/api/series';
import type { TillOffice } from '$modules/till/lib/offices';
import {
	tillSeriesArchivedLine,
	tillSeriesCreatedText,
	tillSeriesFailureText,
	tillSeriesGroupOf,
	tillSeriesGroups,
	tillSeriesName,
	tillSeriesNextLine,
	tillSeriesOfficeChoices,
	tillSeriesOfficeOf,
	tillSeriesStart,
	tillSeriesStartChoices,
	tillSeriesTagText,
	tillSeriesTags
} from './index';

/** A made-up series: a receipt of services by default (`w61-b5` «Σχήματα»). */
const series = (id: string, extra: Partial<TillSeriesFacts> = {}): TillSeriesFacts => ({
	id,
	code: id.toUpperCase(),
	description: `Σειρά ${id}`,
	myDataType: '11.2',
	isRetail: true,
	isInvoice: false,
	isCredit: false,
	isDefault: true,
	isStart: false,
	serviceOnly: true,
	nextNumber: 1,
	busy: false,
	createdAt: '2026-11-01T10:00:00.000Z',
	archivedAt: null,
	lastDocument: null,
	...extra
});
const INVOICE = { myDataType: '2.1', isRetail: false, isInvoice: true };
const RETAIL_CREDIT = { myDataType: '11.4', isCredit: true };
const INVOICE_CREDIT = { myDataType: '5.2', isRetail: false, isInvoice: true, isCredit: true };

describe('«Σειρές παραστατικών» — the groups, the tags, the lines (wave 6.1 · screen 102, D-W61-5C … 5E)', () => {
	it('🔴 D-W61-5D: what a series is for comes from the server’s fields — a credit one is a credit note (a retail credit too), an invoice an invoice, the rest a receipt', () => {
		expect(tillSeriesGroupOf(series('apy'))).toBe('receipts');
		expect(tillSeriesGroupOf(series('alp', { myDataType: '11.1' }))).toBe('receipts');
		expect(tillSeriesGroupOf(series('tpy', INVOICE))).toBe('invoices');
		expect(tillSeriesGroupOf(series('psl', RETAIL_CREDIT))).toBe('credits');
		expect(tillSeriesGroupOf(series('ptms', INVOICE_CREDIT))).toBe('credits');
		// The server's own kind of a series that is neither (`resolveDocumentSeriesDocumentKind`): a receipt.
		expect(tillSeriesGroupOf(series('x', { myDataType: '', isRetail: false }))).toBe('receipts');
		// (negative) the myDATA code alone does not decide it: an 11.4 the server calls no credit is no credit.
		expect(tillSeriesGroupOf(series('y', { myDataType: '11.4', isCredit: false }))).toBe(
			'receipts'
		);
	});

	it('🔴 D-W61-5D (`till.js` `SR_KINDS`): three groups in order with their words, a group without series not written; in a group the six defaults’ order, two of a type by when they were made — never the server’s order', () => {
		const list = [
			series('ptms', { ...INVOICE_CREDIT, createdAt: '2026-11-02T10:00:00.000Z' }),
			series('apyk', { isDefault: false, createdAt: '2026-11-20T10:00:00.000Z' }),
			series('alp', { myDataType: '11.1' }),
			series('psl', RETAIL_CREDIT),
			series('apy', { createdAt: '2026-11-01T09:00:00.000Z' })
		];
		const groups = tillSeriesGroups(list, 'el');
		expect(groups.map((group) => [group.id, group.title, group.hint])).toEqual([
			['receipts', 'Αποδείξεις', 'Για ιδιώτες.'],
			['credits', 'Πιστωτικά', 'Ακυρώνουν μια απόδειξη ή ένα τιμολόγιο.']
		]);
		expect(groups.map((group) => group.series.map((entry) => entry.id))).toEqual([
			['apy', 'apyk', 'alp'],
			['psl', 'ptms']
		]);
		const all = tillSeriesGroups([...list, series('tpy', INVOICE)], 'en');
		expect(all.map((group) => [group.title, group.hint])).toEqual([
			['Receipts', 'For individuals.'],
			['Invoices', 'For businesses and professionals.'],
			['Credit notes', 'They cancel a receipt or an invoice.']
		]);
		expect(tillSeriesGroups([], 'el')).toEqual([]);
	});

	it('🔴 D-W61-5C · U-258.1: «Ανοίγει πρώτη» on the start series; «Προεπιλογή» only with two series or more of its type', () => {
		const apy = series('apy', { isStart: true });
		const apyk = series('apyk', { isDefault: false });
		const alp = series('alp', { myDataType: '11.1' });
		expect(tillSeriesTags(apy, [apy, alp])).toEqual(['start']);
		expect(tillSeriesTags(alp, [apy, alp])).toEqual([]);
		expect(tillSeriesTags(apy, [apy, apyk, alp])).toEqual(['start', 'default']);
		expect(tillSeriesTags(apyk, [apy, apyk, alp])).toEqual([]);
		expect(tillSeriesTagText('start', 'el')).toBe('Ανοίγει πρώτη');
		expect(tillSeriesTagText('default', 'el')).toBe('Προεπιλογή');
		expect(tillSeriesTagText('start', 'en')).toBe('Opens first');
	});

	it('🔴 D-W61-5C: the start series is the server’s flag; its window offers every series but the credit ones, in the page’s order', () => {
		const list = [
			series('tpy', INVOICE),
			series('psl', { ...RETAIL_CREDIT, isStart: true }),
			series('apy', { isStart: true }),
			series('alp', { myDataType: '11.1' })
		];
		expect(tillSeriesStart(list)?.id).toBe('apy');
		expect(tillSeriesStartChoices(list).map((entry) => entry.id)).toEqual(['apy', 'alp', 'tpy']);
		expect(tillSeriesName(series('apy', { code: 'ΑΠΥ-Α', description: 'Απόδειξη' }))).toBe(
			'ΑΠΥ-Α · Απόδειξη'
		);
		// (negative) a credit series never opens «Νέα απόδειξη», whatever its flag; none flagged is none.
		expect(tillSeriesStart([series('psl', { ...RETAIL_CREDIT, isStart: true })])).toBeNull();
		expect(tillSeriesStart([series('apy')])).toBeNull();
		expect(tillSeriesStartChoices([series('psl', RETAIL_CREDIT)])).toEqual([]);
	});

	it('🔴 D-W61-52: «Επόμενος αριθμός {ν}», and while a card payment holds one «Περιμένει μια πληρωμή με κάρτα · επόμενος αριθμός {ν}»', () => {
		expect(tillSeriesNextLine(series('apy', { nextNumber: 129 }), 'el')).toBe(
			'Επόμενος αριθμός 129'
		);
		expect(tillSeriesNextLine(series('apy', { nextNumber: 41, busy: true }), 'el')).toBe(
			'Περιμένει μια πληρωμή με κάρτα · επόμενος αριθμός 41'
		);
		expect(tillSeriesNextLine(series('apy', { nextNumber: 41, busy: true }), 'en')).toBe(
			'Waiting for a card payment · next number 41'
		);
	});

	it('🔴 D-W61-5E: an archived series «Δεν κόβει πια · τελευταία απόδειξη 30 Δεκεμβρίου 2025» — the kind of its last document, its WHOLE date on Greece’s calendar', () => {
		const at = (kind: 'receipt' | 'invoice' | 'credit', issuedAt: string) =>
			tillSeriesArchivedLine(series('old', { lastDocument: { kind, issuedAt } }), 'el');
		expect(at('receipt', '2025-12-30T10:00:00.000Z')).toBe(
			'Δεν κόβει πια · τελευταία απόδειξη 30 Δεκεμβρίου 2025'
		);
		expect(at('invoice', '2025-12-12T10:00:00.000Z')).toBe(
			'Δεν κόβει πια · τελευταίο τιμολόγιο 12 Δεκεμβρίου 2025'
		);
		expect(at('credit', '2025-11-03T10:00:00.000Z')).toBe(
			'Δεν κόβει πια · τελευταίο πιστωτικό 3 Νοεμβρίου 2025'
		);
		// 22:30 UTC on the 31st of December is already the 1st of January in Athens (D-118: the platform's day).
		expect(at('receipt', '2025-12-31T22:30:00.000Z')).toBe(
			'Δεν κόβει πια · τελευταία απόδειξη 1 Ιανουαρίου 2026'
		);
		expect(tillSeriesArchivedLine(series('old'), 'el')).toBe('Δεν κόβει πια');
		expect(tillSeriesArchivedLine(series('old'), 'en')).toBe('No longer issues');
	});

	it('🔴 D-W61-5E (the 100’s way): «Φτιάχτηκαν 6 σειρές παραστατικών», one in its own words, none made says nothing', () => {
		expect(tillSeriesCreatedText(6, 'el')).toBe('Φτιάχτηκαν 6 σειρές παραστατικών');
		expect(tillSeriesCreatedText(1, 'el')).toBe('Φτιάχτηκε 1 σειρά παραστατικών');
		expect(tillSeriesCreatedText(6, 'en')).toBe('6 document series were created');
		expect(tillSeriesCreatedText(0, 'el')).toBeNull();
	});

	it('🔴 D-W61-5E: a refusal in the page’s words — a name another series took in its own sentence, too many, anything else the settings’ words; never the server’s', () => {
		expect(tillSeriesFailureText('name-taken', 'el')).toBe(
			'Υπάρχει ήδη ενεργή σειρά με αυτό το όνομα σε αυτό το ιατρείο.'
		);
		expect(tillSeriesFailureText('rate-limited', 'el')).toBe(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		for (const failure of [
			'credit',
			'archived',
			'raced',
			'gone',
			'forbidden',
			'unknown'
		] as const) {
			expect(tillSeriesFailureText(failure, 'el'), failure).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			);
		}
	});
});

const PIRAEUS = '0199c000-0000-7000-8000-000000000101';
const ATHENS = '0199c000-0000-7000-8000-000000000102';
const GLYFADA = '0199c000-0000-7000-8000-000000000103';
const branch = (officeId: string, number: number): TillBranchFacts => ({
	officeId,
	number,
	taxOffice: 'Α΄ Πειραιά',
	seat: number === 0,
	phone: null,
	officeOpen: true
});
const office = (
	id: string,
	title: string,
	town: string,
	till: TillBranchFacts | null
): TillOffice => ({
	id,
	title,
	town,
	address: `${title}, ${town}`,
	branch: till
});

describe('«Ιατρείο» of «Σειρές παραστατικών» (D-W61-5A, D-W61-59)', () => {
	const offices = [
		office(ATHENS, 'Πατησίων 45', '106 81 Αθήνα', branch(ATHENS, 1)),
		office(PIRAEUS, 'Λεωφ. Κηφισίας 120', '115 26 Αθήνα', branch(PIRAEUS, 0)),
		office(GLYFADA, 'Ηρώων Πολυτεχνείου 8', '', null)
	];

	it('🔴 D-W61-5A (`till.js` `srOffices`): every office of the doctor’s in their order — the street, under it the town with «έδρα» or «χωρίς ταμείο»', () => {
		expect(tillSeriesOfficeChoices(offices, 'el')).toEqual([
			{ value: ATHENS, label: 'Πατησίων 45', detail: '106 81 Αθήνα' },
			{ value: PIRAEUS, label: 'Λεωφ. Κηφισίας 120', detail: '115 26 Αθήνα · έδρα' },
			{ value: GLYFADA, label: 'Ηρώων Πολυτεχνείου 8', detail: 'χωρίς ταμείο' }
		]);
		expect(tillSeriesOfficeChoices(offices, 'en')[1].detail).toBe('115 26 Αθήνα · seat');
	});

	it('🔴 D-W61-59: the office its address names when it is the doctor’s — with a till or without', () => {
		expect(tillSeriesOfficeOf(ATHENS, offices)?.id).toBe(ATHENS);
		expect(tillSeriesOfficeOf(GLYFADA, offices)?.id).toBe(GLYFADA);
	});

	it('(negative) U-65.6 · D-W61-59: none, another doctor’s, or anything else — the first: the seat with its till, else the first with a till, else the first office', () => {
		for (const requested of [null, '0199c000-0000-7000-8000-000000000999', 'x', '']) {
			expect(tillSeriesOfficeOf(requested, offices)?.id, String(requested)).toBe(PIRAEUS);
		}
		const noSeat = [offices[2], { ...offices[0], branch: { ...branch(ATHENS, 1) } }];
		expect(tillSeriesOfficeOf(null, noSeat)?.id).toBe(ATHENS);
		expect(tillSeriesOfficeOf(null, [offices[2]])?.id).toBe(GLYFADA);
		expect(tillSeriesOfficeOf(ATHENS, [])).toBeNull();
	});
});
