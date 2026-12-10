import { describe, expect, it } from 'vitest';
import type {
	TillSeriesDetailFacts,
	TillSeriesFacts,
	TillSeriesTaxRule,
	TillTaxOption
} from '$modules/till/api/series';
import {
	isTillSeriesKind,
	isTillSeriesNameTaken,
	tillSeriesChangePlan,
	tillSeriesDefaultLine,
	tillSeriesDescriptionTyped,
	tillSeriesInputOf,
	tillSeriesIssuedText,
	tillSeriesKindChoices,
	tillSeriesKindName,
	tillSeriesNameTyped,
	tillSeriesNextText,
	tillSeriesPageFailureText,
	tillSeriesProblems,
	tillSeriesRemovedText,
	tillSeriesRemoval,
	tillSeriesSaved,
	tillSeriesStartTyped,
	tillTaxAmountTyped,
	tillTaxLine,
	tillTaxPlan,
	tillTaxPolicyChoices,
	tillTaxProblems,
	tillTaxSaved
} from './index';

// Made-up series of an office (`w61-b6` «Σχήματα»): ids of the server's shape, tied to no doctor.
const OFFICE = '0199c000-0000-7000-8000-000000000101';
const APY = '0199c000-0000-7000-8000-000000000201';
const APY_K = '0199c000-0000-7000-8000-000000000202';

const series = (extra: Partial<TillSeriesDetailFacts> = {}): TillSeriesDetailFacts => ({
	id: APY,
	code: 'ΑΠΥ-Α',
	description: 'Απόδειξη παροχής υπηρεσιών',
	myDataType: '11.2',
	isRetail: true,
	isInvoice: false,
	isCredit: false,
	isDefault: true,
	isStart: true,
	serviceOnly: true,
	nextNumber: 129,
	busy: false,
	createdAt: '2026-11-01T10:00:00.000Z',
	archivedAt: null,
	lastDocument: null,
	officeId: OFFICE,
	ownDescription: 'Απόδειξη παροχής υπηρεσιών',
	startNumber: 1,
	isTaxFee: false,
	issuedCount: 128,
	isOnlyOfKind: true,
	afterRemoval: { defaultSeries: null, startSeries: { id: APY_K, code: 'ΑΛΠ-Α' } },
	...extra
});

const OPTIONS: TillTaxOption[] = [
	{ code: 1, label: "Περιπτ. β' - Τόκοι - 15%", percent: 15 },
	{ code: 3, label: "Περιπτ. δ' - Αμοιβές συμβουλών διοίκησης - 20%", percent: 20 }
];

describe('«Η σειρά» — the kinds and the form (wave 6.1 · screen 103, D-W61-6B / 6C / 6F)', () => {
	it('🔴 D-W61-6B · U-173: the six kinds in the prototype’s order — ONE name each («Απόδειξη λιανικής πώλησης», «Πιστωτικό στοιχείο λιανικής»), and under it «{εξήγηση} · {πρόθεμα} · myDATA {κωδικός}»', () => {
		expect(tillSeriesKindChoices('el')).toEqual([
			{
				value: '11.2',
				label: 'Απόδειξη παροχής υπηρεσιών',
				note: 'Για ιδιώτες · ΑΠΥ · myDATA 11.2'
			},
			{
				value: '11.1',
				label: 'Απόδειξη λιανικής πώλησης',
				note: 'Αγαθά σε ιδιώτη, π.χ. αναλώσιμα · ΑΛΠ · myDATA 11.1'
			},
			{
				value: '2.1',
				label: 'Τιμολόγιο παροχής υπηρεσιών',
				note: 'Για επιχειρήσεις και επαγγελματίες · ΤΠΥ · myDATA 2.1'
			},
			{ value: '1.1', label: 'Τιμολόγιο πώλησης', note: 'Αγαθά σε επιχείρηση · ΤΙΠ · myDATA 1.1' },
			{
				value: '11.4',
				label: 'Πιστωτικό στοιχείο λιανικής',
				note: 'Ακυρώνει απόδειξη · ΠΣΛ · myDATA 11.4'
			},
			{ value: '5.2', label: 'Πιστωτικό τιμολόγιο', note: 'Ακυρώνει τιμολόγιο · ΠΤΜΣ · myDATA 5.2' }
		]);
		expect(tillSeriesKindChoices('en')[0]).toEqual({
			value: '11.2',
			label: 'Service receipt',
			note: 'For individuals · ΑΠΥ · myDATA 11.2'
		});
		expect(tillSeriesKindName('1.2', 'el')).toBeNull();
		expect(isTillSeriesKind('11.2')).toBe(true);
		expect(isTillSeriesKind('1.2')).toBe(false);
	});

	it('🔴 U-65.6: what each field keeps as typed — no control character, the server’s lengths; the start number digits only, seven at most', () => {
		expect(tillSeriesNameTyped('ΑΠΥ\u0000-\tΚ')).toBe('ΑΠΥ-Κ');
		expect(tillSeriesNameTyped('x'.repeat(60))).toHaveLength(50);
		expect(tillSeriesDescriptionTyped(`Κατ’ οίκον\u0007${'x'.repeat(300)}`)).toHaveLength(255);
		expect(tillSeriesDescriptionTyped('<b>Κατ’ οίκον</b>')).toBe('<b>Κατ’ οίκον</b>');
		expect(tillSeriesStartTyped('12a-3.4e5')).toBe('12345');
		expect(tillSeriesStartTyped('123456789')).toBe('1234567');
	});

	it('🔴 D-W61-6F (`seDup`): a name another series of the office has — the case and the spaces aside; never the series itself, never empty', () => {
		const list = [series(), series({ id: APY_K, code: 'ΑΠΥ-Κ' })] as TillSeriesFacts[];
		expect(isTillSeriesNameTaken(' απυ-κ ', list, null)).toBe(true);
		expect(isTillSeriesNameTaken('ΑΠΥ-Α', list, APY)).toBe(false);
		expect(isTillSeriesNameTaken('ΑΠΥ-Γ', list, null)).toBe(false);
		expect(isTillSeriesNameTaken('  ', list, null)).toBe(false);
	});

	it('🔴 D-W61-6F: a taken name at once; an empty name and a start below 1 only once tried; the words of each', () => {
		const values = { name: '', description: '', start: '0', isDefault: false };
		expect(tillSeriesProblems(values, { tried: false, taken: false, startShown: true })).toEqual({
			name: null,
			start: null
		});
		expect(tillSeriesProblems(values, { tried: true, taken: false, startShown: true })).toEqual({
			name: 'missing',
			start: 'low'
		});
		expect(tillSeriesProblems(values, { tried: true, taken: false, startShown: false })).toEqual({
			name: 'missing',
			start: null
		});
		expect(
			tillSeriesProblems(
				{ ...values, name: 'ΑΠΥ-Α', start: '' },
				{ tried: false, taken: true, startShown: true }
			)
		).toEqual({ name: 'taken', start: null });
		expect(
			tillSeriesProblems(
				{ ...values, name: 'x', start: '9999999' },
				{ tried: true, taken: false, startShown: true }
			)
		).toEqual({ name: null, start: null });
	});

	it('🔴 D-W61-63: ONLY what changed — the name and the number only while it issued nothing; a description written away is `null`; «Προεπιλογή» only beside another of its kind', () => {
		const used = series();
		const saved = tillSeriesSaved(used);
		expect(saved).toEqual({
			name: 'ΑΠΥ-Α',
			description: 'Απόδειξη παροχής υπηρεσιών',
			start: '1',
			isDefault: true
		});
		expect(tillSeriesChangePlan(used, saved, saved)).toBeNull();
		expect(
			tillSeriesChangePlan(used, saved, { ...saved, name: 'ΑΠΥ-Ζ', start: '5', description: '  ' })
		).toEqual({ description: null });
		const open = series({ issuedCount: 0, isOnlyOfKind: false });
		expect(
			tillSeriesChangePlan(open, saved, {
				name: ' ΑΠΥ-Ζ ',
				description: ' Κατ’ οίκον ',
				start: '12',
				isDefault: false
			})
		).toEqual({ name: 'ΑΠΥ-Ζ', description: 'Κατ’ οίκον', startNumber: 12, isDefault: false });
		expect(tillSeriesChangePlan(used, saved, { ...saved, isDefault: false })).toBeNull();
		expect(tillSeriesSaved(series({ ownDescription: null })).description).toBe('');
	});

	it('🔴 D-W61-60: «Δημιουργία σειράς» — ONE name, a description only when written, «Προεπιλογή» only while its switch is shown', () => {
		const values = { name: ' ΑΠΥ-Γ ', description: '  ', start: '1', isDefault: true };
		expect(tillSeriesInputOf(OFFICE, '11.2', values, false)).toEqual({
			officeId: OFFICE,
			kind: '11.2',
			name: 'ΑΠΥ-Γ',
			description: null,
			startNumber: 1,
			isDefault: false
		});
		expect(
			tillSeriesInputOf(OFFICE, '11.2', { ...values, description: 'Κατ’ οίκον' }, true)
		).toMatchObject({ description: 'Κατ’ οίκον', isDefault: true });
	});

	it('🔴 D-W61-6C: the card of what it issued — 0, 1 and many in their words; «Επόμενος αριθμός: {σειρά} {ν}.», a card payment first', () => {
		expect(tillSeriesIssuedText(0, 'el')).toBe('Δεν έχει κόψει ακόμη παραστατικό');
		expect(tillSeriesIssuedText(1, 'el')).toBe('Έχει κόψει 1 παραστατικό');
		expect(tillSeriesIssuedText(14, 'el')).toBe('Έχει κόψει 14 παραστατικά');
		expect(tillSeriesIssuedText(14, 'en')).toBe('It has issued 14 documents');
		expect(tillSeriesNextText(series(), 'el')).toBe('Επόμενος αριθμός: ΑΠΥ-Α 129.');
		expect(tillSeriesNextText(series({ busy: true }), 'el')).toBe(
			'Περιμένει μια πληρωμή με κάρτα. Επόμενος αριθμός: ΑΠΥ-Α 129.'
		);
	});

	it('🔴 U-251: what «Προεπιλογή σε αυτό το ιατρείο» means — a kind in small letters; a credit one is what a cancellation issues', () => {
		expect(tillSeriesDefaultLine('11.2', 'el')).toBe(
			'Όταν χρειάζεται απόδειξη παροχής υπηρεσιών, μπαίνει αυτή η σειρά. Η άλλη μένει για να τη διαλέγετε εσείς.'
		);
		expect(tillSeriesDefaultLine('2.1', 'en')).toBe(
			'When a service invoice is needed, this series goes in. The other stays for you to choose.'
		);
		expect(tillSeriesDefaultLine('11.4', 'el')).toBe(
			'Η ακύρωση βγάζει το πιστωτικό σε αυτή τη σειρά, χωρίς να ρωτήσει.'
		);
	});
});

describe('«Η σειρά» — the window of a removal (wave 6.1 · screen 103, U-255, D-W61-6D)', () => {
	it('🔴 D-W61-6D (`m-del.png`): a series that issued — archived; the only one of its kind says so; never the server’s words', () => {
		expect(
			tillSeriesRemoval(
				series({
					code: 'ΤΠΥ-Α',
					myDataType: '2.1',
					issuedCount: 14,
					isStart: false,
					afterRemoval: { defaultSeries: null, startSeries: null }
				}),
				'el'
			)
		).toEqual({
			title: 'Αρχειοθέτηση σειράς;',
			body: 'Η ΤΠΥ-Α δεν θα κόβει πια. Τα 14 παραστατικά της μένουν όπως είναι, και την επαναφέρετε όποτε θέλετε από τις «Αρχειοθετημένες». Είναι η μόνη σειρά για «τιμολόγιο παροχής υπηρεσιών» στο ιατρείο: μέχρι να φτιάξετε άλλη, δεν θα κόβεται τέτοιο παραστατικό εδώ.',
			action: 'Αρχειοθέτηση σειράς'
		});
	});

	it('🔴 D-W61-6D (`m-delstart.png`): the start series — which one «Νέα απόδειξη» opens with after it, from `afterRemoval` alone; one document in its own words', () => {
		expect(tillSeriesRemoval(series({ issuedCount: 1 }), 'el').body).toBe(
			'Η ΑΠΥ-Α δεν θα κόβει πια. Το 1 παραστατικό της μένει όπως είναι, και την επαναφέρετε όποτε θέλετε από τις «Αρχειοθετημένες». Είναι η μόνη σειρά για «απόδειξη παροχής υπηρεσιών» στο ιατρείο: μέχρι να φτιάξετε άλλη, δεν θα κόβεται τέτοιο παραστατικό εδώ. Η «Νέα απόδειξη» θα ανοίγει με την ΑΛΠ-Α.'
		);
	});

	it('🔴 D-W61-6D: another of its kind — the default it leaves to (the server’s); a series that issued nothing — deleted for good', () => {
		const two = series({
			id: APY_K,
			code: 'ΑΠΥ-Κ',
			issuedCount: 0,
			isDefault: false,
			isStart: false,
			isOnlyOfKind: false,
			afterRemoval: {
				defaultSeries: { id: APY, code: 'ΑΠΥ-Α' },
				startSeries: { id: APY, code: 'ΑΠΥ-Α' }
			}
		});
		expect(tillSeriesRemoval(two, 'el')).toEqual({
			title: 'Διαγραφή σειράς;',
			body: 'Η ΑΠΥ-Κ δεν έχει κόψει παραστατικό, άρα σβήνεται οριστικά. Προεπιλογή γίνεται η ΑΠΥ-Α.',
			action: 'Διαγραφή σειράς'
		});
		expect(tillSeriesRemoval(two, 'en').body).toBe(
			'ΑΠΥ-Κ has not issued a document, so it is deleted for good. ΑΠΥ-Α becomes the default.'
		);
		expect(tillSeriesRemovedText(two, 'el')).toBe('Η σειρά ΑΠΥ-Κ διαγράφηκε');
		expect(tillSeriesRemovedText(series(), 'el')).toBe('Η σειρά ΑΠΥ-Α αρχειοθετήθηκε');
	});

	it('(negative) D-W61-6D: the start series whose place none takes says nothing of «Νέα απόδειξη»; a series that is not the start never does', () => {
		const lone = series({ afterRemoval: { defaultSeries: null, startSeries: null } });
		expect(tillSeriesRemoval(lone, 'el').body).not.toContain('Νέα απόδειξη');
		const notStart = series({ isStart: false });
		expect(tillSeriesRemoval(notStart, 'el').body).not.toContain('Νέα απόδειξη');
	});
});

describe('«Η σειρά» — the invoice’s taxes (wave 6.1 · screen 103, D-W61-65 / 6E)', () => {
	const rule = (extra: Partial<TillSeriesTaxRule> = {}): TillSeriesTaxRule => ({
		category: 'WITHHOLDING_TAX',
		policy: 'AUTO_OVER_THRESHOLD',
		taxCategory: 3,
		percent: 20,
		thresholdInCents: 30000,
		...extra
	});

	it('🔴 D-W61-6C (`seTaxLine`): a tax’s line — «Όχι», or the server’s rate with «ρωτά στην πληρωμή» / «πάντα» / «πάνω από {ποσό} €», the amount with its two decimals (D-W61-0A)', () => {
		expect(tillTaxLine(null, 'el')).toBe('Όχι');
		expect(tillTaxLine(rule(), 'el')).toBe('20% · πάνω από 300,00 €');
		expect(tillTaxLine(rule({ thresholdInCents: 1500050 }), 'el')).toBe(
			'20% · πάνω από 15.000,50 €'
		);
		expect(tillTaxLine(rule({ policy: 'ASK_AT_PAYMENT' }), 'el')).toBe('20% · ρωτά στην πληρωμή');
		expect(tillTaxLine(rule({ policy: 'AUTO', percent: 1.2 }), 'el')).toBe('1,2% · πάντα');
		expect(tillTaxLine(rule(), 'en')).toBe('20% · above €300.00');
	});

	it('🔴 D-W61-6E (`SE_POL`): the four policies, «Όχι» in this tax’s words', () => {
		expect(tillTaxPolicyChoices('withholding', 'el')).toEqual([
			{ value: 'DISABLED', label: 'Όχι', note: 'Η σειρά δεν παρακρατεί φόρο.' },
			{
				value: 'ASK_AT_PAYMENT',
				label: 'Να με ρωτά στην πληρωμή',
				note: 'Αποφασίζετε σε κάθε τιμολόγιο.'
			},
			{ value: 'AUTO', label: 'Πάντα', note: 'Μπαίνει σε κάθε τιμολόγιο της σειράς.' },
			{
				value: 'AUTO_OVER_THRESHOLD',
				label: 'Μόνο πάνω από ένα ποσό',
				note: 'Μπαίνει μόνη της όταν το τιμολόγιο το ξεπερνά.'
			}
		]);
		expect(tillTaxPolicyChoices('fee', 'el')[0].note).toBe('Η σειρά δεν βάζει τέλος.');
	});

	it('🔴 U-214 · U-259: what a tax’s page starts from — the series’ rule, else «Όχι» with NO code and NO amount chosen for the doctor', () => {
		expect(tillTaxSaved(null, 'el')).toEqual({ policy: 'DISABLED', taxCategory: null, amount: '' });
		expect(tillTaxSaved(rule(), 'el')).toEqual({
			policy: 'AUTO_OVER_THRESHOLD',
			taxCategory: 3,
			amount: '300,00'
		});
		expect(tillTaxSaved(rule({ thresholdInCents: 150050 }), 'en').amount).toBe('1500.50');
		expect(tillTaxSaved(rule({ policy: 'AUTO', thresholdInCents: 0 }), 'el').amount).toBe('');
	});

	it('🔴 D-W61-6E / 6F: once tried — a line of the catalogue (one it has) for every policy but «Όχι», an amount above 0 for «πάνω από»', () => {
		const ask = { policy: 'ASK_AT_PAYMENT' as const, taxCategory: null, amount: '' };
		expect(tillTaxProblems(ask, OPTIONS, false)).toEqual({ pick: false, amount: false });
		expect(tillTaxProblems(ask, OPTIONS, true)).toEqual({ pick: true, amount: false });
		expect(tillTaxProblems({ ...ask, taxCategory: 9 }, OPTIONS, true).pick).toBe(true);
		const over = { policy: 'AUTO_OVER_THRESHOLD' as const, taxCategory: 3, amount: '0' };
		expect(tillTaxProblems(over, OPTIONS, true)).toEqual({ pick: false, amount: true });
		for (const amount of ['', '0,00', '-5', '1,005', '1e3', '21474836,48', 'abc']) {
			expect(tillTaxProblems({ ...over, amount }, OPTIONS, true).amount, amount).toBe(true);
		}
		expect(tillTaxProblems({ ...over, amount: '0,01' }, OPTIONS, true).amount).toBe(false);
		expect(
			tillTaxProblems({ policy: 'DISABLED', taxCategory: null, amount: '' }, OPTIONS, true)
		).toEqual({ pick: false, amount: false });
	});

	it('🔴 D-W61-65: what «Αποθήκευση» sends — «Όχι» alone, a rule with its code, «πάνω από» with its amount in cents; nothing while a problem stands', () => {
		expect(tillTaxPlan({ policy: 'DISABLED', taxCategory: 3, amount: '300' }, OPTIONS)).toEqual({
			policy: 'DISABLED'
		});
		expect(tillTaxPlan({ policy: 'AUTO', taxCategory: 1, amount: '300' }, OPTIONS)).toEqual({
			policy: 'AUTO',
			taxCategory: 1
		});
		expect(
			tillTaxPlan({ policy: 'AUTO_OVER_THRESHOLD', taxCategory: 3, amount: '300,5' }, OPTIONS)
		).toEqual({ policy: 'AUTO_OVER_THRESHOLD', taxCategory: 3, thresholdInCents: 30050 });
		expect(tillTaxPlan({ policy: 'AUTO', taxCategory: null, amount: '' }, OPTIONS)).toBeNull();
		expect(
			tillTaxPlan({ policy: 'AUTO_OVER_THRESHOLD', taxCategory: 3, amount: '0' }, OPTIONS)
		).toBeNull();
	});

	it('🔴 D-W61-0A: the amount as typed — digits and a comma or a dot, the field’s length', () => {
		expect(tillTaxAmountTyped('3a0-0,5€', 11)).toBe('300,5');
		expect(tillTaxAmountTyped('1'.repeat(20), 11)).toHaveLength(11);
	});
});

describe('«Η σειρά» — a refused write in the page’s words (D-W61-6F)', () => {
	it('🔴 D-W61-6F: a document issued meanwhile (on a change and on a deletion), a card payment, a taken name, too many; anything else the till’s words', () => {
		const locked =
			'Κόπηκε παραστατικό σε αυτή τη σειρά στο μεταξύ· το όνομα και ο αριθμός κλείδωσαν.';
		expect(tillSeriesPageFailureText('series-locked', 'el')).toBe(locked);
		expect(tillSeriesPageFailureText('has-documents', 'el')).toBe(locked);
		expect(tillSeriesPageFailureText('busy', 'el')).toBe(
			'Η σειρά περιμένει μια πληρωμή με κάρτα. Αρχειοθετείται μόλις ολοκληρωθεί ή ακυρωθεί η πληρωμή.'
		);
		expect(tillSeriesPageFailureText('name-taken', 'el')).toBe(
			'Υπάρχει ήδη σειρά με αυτό το όνομα σε αυτό το ιατρείο.'
		);
		expect(tillSeriesPageFailureText('rate-limited', 'el')).toBe(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		for (const failure of ['forbidden', 'unknown', 'gone', 'archived', 'default-raced'] as const) {
			expect(tillSeriesPageFailureText(failure, 'el'), failure).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			);
		}
	});
});
