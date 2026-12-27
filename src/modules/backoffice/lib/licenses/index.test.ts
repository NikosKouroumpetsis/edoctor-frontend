import { describe, expect, it } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { mapStaffLicenses, type StaffLicensesFacts } from '$modules/backoffice/api/licenses';
import {
	SAMPLE_NOW,
	sampleLicense,
	sampleLicenseId,
	sampleLicensesView,
	sampleLicensesWithGap
} from '$modules/backoffice/api/licenses/licenses.sample';
import {
	buildStaffLicenseRow,
	keepStaffAmount,
	newStaffLicenseForm,
	staffAmountInCents,
	staffChangeEffects,
	staffChangeUntilError,
	staffGapText,
	staffLicenseGap,
	staffLicenseGroups,
	staffLicenseIds,
	staffLicensesSaved,
	staffLicensesSavedWords,
	staffLicensesFailureText,
	staffLicenseSummary,
	staffLicenseTotal,
	staffPartState,
	staffRevokeEffects,
	staffTermOf,
	staffUntilError,
	toStaffLicenseItems,
	type StaffLicensePress
} from '.';

const TODAY = '2027-01-03';

function facts(change: (view: ReturnType<typeof sampleLicensesView>) => void = () => {}) {
	const view = sampleLicensesView();
	change(view);
	return mapStaffLicenses(view) as StaffLicensesFacts;
}
const withNext = () =>
	facts((view) => {
		view.categories[0].next = sampleLicense(9, 'MARKETPLACE', {
			state: 'scheduled',
			startsAt: '2027-01-10T22:00:00.000Z',
			endsAt: '2028-01-10T21:59:59.999Z'
		});
	});

describe('backoffice/lib/licenses (wave 7.2 · screen 147)', () => {
	it('«μέχρι»: a day from today on; a year half typed or a day the calendar lacks is not written yet', () => {
		expect(staffUntilError('2027-01-03', TODAY)).toBeNull();
		expect(staffUntilError('2027-01-02', TODAY)).toBe('past');
		for (const typed of ['', '0002-01-10', '0202-01-10', '2027-02-31', '20270-01-01']) {
			expect(staffUntilError(typed, TODAY)).toBe('missing');
		}
		expect(staffTermOf({ choice: 'until', until: '2027-02-01', cost: '' }, TODAY)).toEqual({
			until: '2027-02-01'
		});
		expect(staffTermOf({ choice: '24', until: '', cost: '' }, TODAY)).toEqual({ months: 24 });
		expect(staffTermOf({ choice: null, until: '2027-02-01', cost: '' }, TODAY)).toBeNull();
	});

	it('🔴 an amount in the Greek form: the comma for the cents, a whole one pasted with its thousands never misread', () => {
		expect(keepStaffAmount('120,50', 'el')).toBe('120,50');
		expect(keepStaffAmount('120.5', 'el')).toBe('120,5');
		expect(keepStaffAmount('1.234,50 €', 'el')).toBe('1234,50');
		expect(keepStaffAmount('1.234', 'el')).toBe('1234');
		expect(keepStaffAmount('1,234.50', 'en')).toBe('1234.50');
		expect(keepStaffAmount('12α0,555', 'el')).toBe('120,55');
		expect([staffAmountInCents('120,50'), staffAmountInCents('120,')]).toEqual([12050, 12000]);
		expect(staffAmountInCents('')).toBeNull();
		expect(staffAmountInCents('100000')).toBeUndefined();
	});

	it('🔴 Ε1β: each licence keeps its own length and amount; the total is the sum of the ones chosen, in cents', () => {
		const values = newStaffLicenseForm('both');
		values.drafts.MARKETPLACE = { choice: '12', until: '', cost: '120,10' };
		values.drafts.PAYMENTS = { choice: 'until', until: '2027-06-30', cost: '60,20' };
		expect(staffLicenseTotal(values)).toBe(180.3);
		expect(toStaffLicenseItems(values, facts(), TODAY, 'with-amounts')).toEqual([
			{
				category: 'MARKETPLACE',
				term: { months: 12 },
				cost: 120.1,
				basedOnLicenseId: sampleLicenseId(1)
			},
			{
				category: 'PAYMENTS',
				term: { until: '2027-06-30' },
				cost: 60.2,
				basedOnLicenseId: sampleLicenseId(3)
			}
		]);
		expect(
			toStaffLicenseItems(values, facts(), TODAY, 'days-only')?.map((item) => item.cost)
		).toEqual([null, null]);
		values.target = 'payments';
		expect(staffLicenseTotal(values)).toBe(60.2);
		expect(toStaffLicenseItems(values, facts(), TODAY, 'days-only')).toHaveLength(1);
	});

	it('(negative) nothing is asked for while a licence of the choice has no length, or none is chosen', () => {
		expect(toStaffLicenseItems(newStaffLicenseForm(null), facts(), TODAY, 'days-only')).toBeNull();
		const values = newStaffLicenseForm('both');
		values.drafts.MARKETPLACE.choice = '6';
		expect(toStaffLicenseItems(values, facts(), TODAY, 'days-only')).toBeNull();
		expect(staffLicenseTotal(values)).toBeNull();
	});

	it('a licence’s row: its days, amount, who and when, the note, why it was taken back, its state on the server’s clock', () => {
		const { MARKETPLACE, PAYMENTS } = facts();
		expect(buildStaffLicenseRow(MARKETPLACE.current!, SAMPLE_NOW, 'el')).toEqual({
			id: sampleLicenseId(1),
			range: '11/1/2026 – 10/1/2027',
			meta: '120\u00a0€ · Καταχώριση: Μάνος Ρήγας, 10/1/2026',
			notes: [],
			pill: { label: 'Λήγει σε 7 ημέρες', tone: 'warning' }
		});
		expect(buildStaffLicenseRow(MARKETPLACE.history[0], SAMPLE_NOW, 'el')).toMatchObject({
			meta: 'Καταχώριση: Μάνος Ρήγας, 10/1/2026',
			notes: ['Σημείωση: Πληρώθηκε με κατάθεση', 'Ανακλήθηκε στις 2/6/2025: Το ζήτησε ο γιατρός'],
			pill: { label: 'Ανακλήθηκε', tone: 'refused' }
		});
		expect(buildStaffLicenseRow(PAYMENTS.history[0], SAMPLE_NOW, 'el').meta).toContain(
			'60,50\u00a0€'
		);
	});

	it('the card’s line of each category: in force, followed by the next, ended, none', () => {
		const { MARKETPLACE, PAYMENTS } = facts();
		expect(staffLicenseSummary(MARKETPLACE, SAMPLE_NOW, 'el').line).toBe('Έως 10/1/2027');
		expect(staffLicenseSummary(withNext().MARKETPLACE, SAMPLE_NOW, 'el').line).toBe(
			'Έως 10/1/2027, μετά η επόμενη έως 10/1/2028'
		);
		expect(staffLicenseSummary(PAYMENTS, SAMPLE_NOW, 'el')).toEqual({
			line: 'Έληξε στις 30/11/2026',
			pill: { label: 'Έληξε', tone: 'muted' }
		});
		expect(staffLicenseSummary({ ...PAYMENTS, history: [] }, SAMPLE_NOW, 'el')).toEqual({
			line: 'Δεν έχει άδεια',
			pill: null
		});
	});

	it('🔴 what a revocation does is said by what it opens, and by what follows or stays', () => {
		const { MARKETPLACE } = withNext();
		const current = staffRevokeEffects(MARKETPLACE, sampleLicenseId(1), 'el').join(' ');
		expect(current).toContain('Ο γιατρός φεύγει αμέσως από την αναζήτηση');
		expect(current).toContain('Στις 11/1/2027 ξεκινά η επόμενη άδεια');
		const next = staffRevokeEffects(MARKETPLACE, sampleLicenseId(9), 'el').join(' ');
		expect(next).toBe(
			'Η επόμενη άδεια δεν θα ξεκινήσει στις 11/1/2027. Η τωρινή ισχύει κανονικά έως 10/1/2027.'
		);
	});

	it('🔴 a second renewal waits too and a second licence in force counts: neither is among the older ones, and a revocation says what stays', () => {
		const { MARKETPLACE } = facts((view) => {
			const [search] = view.categories;
			search.next = sampleLicense(9, 'MARKETPLACE', {
				state: 'scheduled',
				startsAt: '2027-01-10T22:00:00.000Z',
				endsAt: '2028-01-10T21:59:59.999Z'
			});
			search.history = [
				sampleLicense(10, 'MARKETPLACE', {
					state: 'scheduled',
					startsAt: '2028-01-10T22:00:00.000Z',
					endsAt: '2029-01-10T21:59:59.999Z'
				}),
				sampleLicense(11, 'MARKETPLACE', { state: 'active', endsAt: '2027-01-05T21:59:59.999Z' }),
				...search.history
			];
		});
		const groups = staffLicenseGroups(MARKETPLACE);
		expect(groups.running.map((entry) => entry.id)).toEqual([1, 11].map(sampleLicenseId));
		expect(groups.waiting.map((entry) => entry.id)).toEqual([9, 10].map(sampleLicenseId));
		expect(groups.older.map((entry) => entry.id)).toEqual([sampleLicenseId(2)]);
		expect(staffLicenseSummary(MARKETPLACE, SAMPLE_NOW, 'el').line).toBe(
			'Έως 10/1/2027, μετά η επόμενη έως 10/1/2029'
		);
		expect(staffRevokeEffects(MARKETPLACE, sampleLicenseId(11), 'el').join(' ')).toContain(
			'Ισχύει και άλλη ίδια άδεια έως 10/1/2027'
		);
	});

	it('🔴 the days nothing covers before the next licence: after the one in force, from today with none, one alone, none when they touch', () => {
		const { MARKETPLACE } = mapStaffLicenses(sampleLicensesWithGap()) as StaffLicensesFacts;
		const gap = staffLicenseGap(MARKETPLACE, SAMPLE_NOW);
		expect(gap).toMatchObject({ from: '2027-01-07', to: '2027-01-10' });
		expect(gap && staffGapText(gap, 'el')).toBe('Από 7/1/2027 έως 10/1/2027 δεν έχει άδεια.');
		expect(staffLicenseSummary(MARKETPLACE, SAMPLE_NOW, 'el').line).toBe(
			'Έως 6/1/2027. Από 7/1/2027 έως 10/1/2027 δεν έχει άδεια.'
		);
		expect(staffLicenseGap({ ...MARKETPLACE, current: null }, SAMPLE_NOW)).toMatchObject({
			from: '2027-01-03',
			to: '2027-01-10'
		});
		const day = { from: '2027-01-10', to: '2027-01-10', nextStartsAt: '' };
		expect(staffGapText(day, 'el')).toBe('Στις 10/1/2027 δεν έχει άδεια.');
		expect(staffLicenseGap(withNext().MARKETPLACE, SAMPLE_NOW)).toBeNull();
		expect(staffLicenseGap(facts().PAYMENTS, SAMPLE_NOW)).toBeNull();
	});

	it('🔴 M1: a press is kept only when a licence that was not there ends the day it was shown and costs what it said', () => {
		const press: StaffLicensePress = {
			items: [
				{
					category: 'MARKETPLACE',
					term: { months: 12 },
					cost: 120,
					basedOnLicenseId: sampleLicenseId(1)
				}
			],
			days: [
				{
					category: 'MARKETPLACE',
					action: 'renew',
					startsAt: '2027-01-10T22:00:00.000Z',
					endsAt: '2028-01-10T21:59:59.999Z'
				}
			],
			known: staffLicenseIds(facts())
		};
		expect(staffLicensesSaved(facts(), press)).toBe(false);
		expect(staffLicensesSaved(withNext(), press)).toBe(true);
		expect(staffLicensesSaved(withNext(), { ...press, known: staffLicenseIds(withNext()) })).toBe(
			false
		);
		const [item] = press.items;
		expect(staffLicensesSaved(withNext(), { ...press, items: [{ ...item, cost: null }] })).toBe(
			false
		);
		expect(staffLicensesSavedWords(press, 'el')).toEqual({
			title: 'Η άδεια έχει ήδη ανανεωθεί έως 10/1/2028',
			lines: []
		});
	});

	it('🔴 a licence that was changed reads «Άλλαξε», never «Ανακλήθηκε»: another one stands in its place', () => {
		const { MARKETPLACE } = facts((view) => {
			view.categories[0].history[0].replacedByLicenseId = sampleLicenseId(1);
		});
		expect(buildStaffLicenseRow(MARKETPLACE.history[0], SAMPLE_NOW, 'el')).toMatchObject({
			notes: ['Σημείωση: Πληρώθηκε με κατάθεση', 'Άλλαξε στις 2/6/2025: Το ζήτησε ο γιατρός'],
			pill: { label: 'Άλλαξε', tone: 'muted' }
		});
	});

	it('🔴 «Αλλαγή λήξης»: a day before today, past the next licence or unchanged is refused; sooner says what stops', () => {
		const { MARKETPLACE } = withNext();
		const error = (until: string, same = false) =>
			staffChangeUntilError(until, { today: TODAY, facts: MARKETPLACE, same }, 'el');
		expect(error('2027-01-08')).toBeNull();
		expect(error('2027-01-10')).toBeNull();
		expect(error('2027-01-11')).toBe('Στις 11/1/2027 ξεκινά η επόμενη άδεια. Διαλέξτε νωρίτερα.');
		expect(error('2027-01-01')).toBe('Διαλέξτε τη σημερινή ή μεταγενέστερη ημερομηνία.');
		expect(error('')).toBe('Διαλέξτε ημερομηνία.');
		expect(error('2027-01-10', true)).toBe('Αυτή είναι η τωρινή λήξη. Διαλέξτε άλλη ημερομηνία.');
		expect(staffChangeEffects(facts().MARKETPLACE, '2027-01-08', 'el')).toEqual({
			was: '10/1/2027',
			will: '8/1/2027',
			note: 'Λήγει νωρίτερα. Μετά τις 8/1/2027 ο γιατρός φεύγει από την αναζήτηση.',
			gap: null
		});
		expect(staffChangeEffects(facts().MARKETPLACE, '2027-03-01', 'el')?.note).toBe(
			'Ισχύει περισσότερο, χωρίς διακοπή.'
		);
	});

	it('🔴 a shorter licence before the next one: the days with no licence are named, one day alone too, none when they touch', () => {
		const { MARKETPLACE } = withNext();
		const gap = (until: string) => staffChangeEffects(MARKETPLACE, until, 'el')?.gap;
		expect(gap('2027-01-05')).toEqual({
			title: 'Από 6/1/2027 έως 10/1/2027 ο γιατρός δεν θα έχει άδεια Marketplace.',
			line: 'Η επόμενη άδεια ξεκινά στις 11/1/2027.'
		});
		expect(gap('2027-01-09')?.title).toBe(
			'Στις 10/1/2027 ο γιατρός δεν θα έχει άδεια Marketplace.'
		);
		expect(gap('2027-01-10')).toBeNull();
	});

	it('🔴 409 and 422 in the page’s words; an ended session is the frame’s', () => {
		expect(staffLicensesFailureText({ kind: 'conflict' }, 'el')).toContain(
			'Κάποιος άλλος άλλαξε την άδεια μόλις τώρα.'
		);
		expect(
			staffLicensesFailureText(
				{
					kind: 'ends-later',
					category: 'PAYMENTS',
					currentEndsAt: '2027-05-31T20:59:59.999Z'
				},
				'el'
			)
		).toBe('Η άδεια Πληρωμών ισχύει ήδη έως 31/5/2027. Διαλέξτε μεταγενέστερη ημερομηνία.');
		expect(staffLicensesFailureText({ kind: 'too-far', latestUntil: '2037-01-03' }, 'el')).toBe(
			'Η ημερομηνία είναι πολύ μακριά. Διαλέξτε το πολύ έως 3/1/2037.'
		);
		expect(staffLicensesFailureText({ kind: 'session' }, 'el')).toBeNull();
		expect(staffLicensesFailureText({ kind: 'forbidden' }, 'el')).toBe(
			'Η ενέργεια δεν έγινε. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.'
		);
		expect(staffLicensesFailureText({ kind: 'own-account' }, 'el')).toMatch(
			/^Αυτός είναι ο δικός σας λογαριασμός γιατρού\./u
		);
	});

	it('what a part draws of its read: facts stay through a failed read, 401 waits for the frame', () => {
		const state = (status: number, data?: unknown) =>
			staffPartState({ data, isError: true, error: new ApiError('x', status, '/x') });
		expect([401, 403, 404, 500, 0].map((status) => state(status))).toEqual([
			'loading',
			'denied',
			'missing',
			'failed',
			'failed'
		]);
		expect(state(500, {})).toBe('ready');
		expect(staffPartState({ data: undefined, isError: false, error: null })).toBe('loading');
	});
});
