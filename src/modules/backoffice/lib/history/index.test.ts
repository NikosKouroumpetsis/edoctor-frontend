import { describe, expect, it } from 'vitest';
import {
	mapStaffHistoryEntry,
	type StaffHistoryChange,
	type StaffHistoryEntry
} from '$modules/backoffice/api/history';
import {
	SAMPLE_HISTORY_NOW,
	sampleHistoryEntries,
	sampleHistoryEntry
} from '$modules/backoffice/api/history/history.sample';
import {
	staffHistoryActor,
	staffHistoryChangeRows,
	staffHistoryDays,
	staffHistoryKindOf,
	staffHistoryKindTabs,
	staffHistoryMoment,
	staffHistorySubject,
	staffHistoryTarget,
	staffHistoryTitle
} from '.';

const entryOf = (patch: Record<string, unknown> = {}) =>
	mapStaffHistoryEntry(sampleHistoryEntry(1, patch)) as StaffHistoryEntry;
const change = (
	field: StaffHistoryChange['field'],
	before: string | null,
	after: string | null
) => ({ field, before, after });
/** `Intl` writes a no-break space before «€»: the assertions read it as a space. */
const plain = (text: string) => text.replace(/\u00a0/gu, ' ');
const said = (...changes: StaffHistoryChange[]) =>
	staffHistoryChangeRows({ action: null, changes }, 'el').map((row) => [
		row.label,
		plain(row.before),
		plain(row.after)
	]);

describe('backoffice/lib/history, the action in words (screen 143)', () => {
	it('the licences by what changed: one, both, and a new one beside a renewed one', () => {
		const title = (action: string, changes: StaffHistoryChange[]) =>
			staffHistoryTitle(entryOf({ action, changes }), 'el');
		const marketplace = change('marketplaceEndsAt', '2027-01-10T21:59:59Z', '2028-01-10T21:59:59Z');
		const payments = change('paymentsEndsAt', '2027-01-25T21:59:59Z', '2028-01-25T21:59:59Z');
		const newPayments = change('paymentsEndsAt', null, '2028-01-25T21:59:59Z');

		expect(title('LICENSE_RENEWED', [marketplace, payments])).toBe('Ανανέωση και των δύο αδειών');
		expect(title('LICENSE_RENEWED', [marketplace])).toBe('Ανανέωση άδειας Marketplace');
		expect(title('LICENSE_RENEWED', [marketplace, newPayments])).toBe(
			'Ανανέωση άδειας Marketplace και νέα άδεια Πληρωμών'
		);
		expect(title('LICENSE_GRANTED', [newPayments])).toBe('Νέα άδεια Πληρωμών');
		expect(title('LICENSE_REVOKED', [change('marketplaceState', 'active', 'revoked')])).toBe(
			'Ανάκληση άδειας Marketplace'
		);
		expect(title('LICENSE_CHANGED', [])).toBe('Αλλαγή άδειας');
	});

	it('(negative) an action of a newer server has a neutral word, never its code', () => {
		const entry = entryOf({ action: 'INVOICE_VOIDED', changes: [] });
		expect(staffHistoryTitle(entry, 'el')).toBe('Άλλη ενέργεια');
		expect(staffHistoryTitle(entry, 'en')).toBe('Another action');
	});

	it('who and about whom: the names of that moment, and a word when the server keeps none', () => {
		expect(staffHistoryActor(entryOf(), 'el')).toBe('Μαρία Κωστή, Back office');
		expect(staffHistoryActor(entryOf({ actor: { name: '', role: 'ADMIN' } }), 'el')).toBe(
			'Μέλος της ομάδας, Admin'
		);
		expect(staffHistorySubject(entryOf(), 'el')).toBe('Δρ Νίκος Αλεξίου');
		// The name of a deleted account is not kept (D-125).
		expect(staffHistorySubject(entryOf({ subject: { type: 'ACCOUNT', label: '' } }), 'el')).toBe(
			'Λογαριασμός'
		);
	});
});

describe('backoffice/lib/history, «Πριν / Μετά»', () => {
	it('days, amounts, roles and states in the words of the page', () => {
		expect(
			said(
				change('marketplaceEndsAt', '2027-01-10T21:59:59.000Z', '2028-01-10T21:59:59.000Z'),
				change('paymentsCost', null, '120'),
				change('paymentsState', 'expired', 'scheduled'),
				change('role', null, 'SEMI_ADMIN'),
				change('approval', 'waiting', 'approved'),
				change('accountState', 'active', 'BANNED')
			)
		).toEqual([
			['Marketplace, λήξη', '10/1/2027', '10/1/2028'],
			['Πληρωμών, ποσό', 'Χωρίς ποσό', '120 €'],
			['Πληρωμών, κατάσταση', 'Έληξε', 'Δεν ξεκίνησε ακόμη'],
			['Ρόλος', 'Κανένας', 'Semi admin'],
			['Κατάσταση', 'Περιμένει έγκριση', 'Εγκεκριμένος'],
			['Λογαριασμός', 'Ενεργός', 'Αποκλεισμένος']
		]);
	});

	it('an account with more than one role says them all; one with a role this page cannot name says none', () => {
		expect(said(change('role', 'SUPPORT', 'SEMI_ADMIN+DOCTOR'))).toEqual([
			['Ρόλος', 'Back office', 'Semi admin, Γιατρός']
		]);
		// 🔴 m9: the server's word for a patient of the site is `MEMBER`.
		expect(said(change('role', 'DOCTOR+MEMBER', 'SUPPORT+MEMBER'))).toEqual([
			['Ρόλος', 'Γιατρός, Ασθενής', 'Back office, Ασθενής']
		]);
		expect(said(change('role', 'MEMBER', 'ADMIN+OWNER'))).toEqual([
			['Ρόλος', 'Ασθενής', 'Άλλη τιμή']
		]);
	});

	it('🔴 a changed licence says «Άλλαξε» of the one that left; only a revocation says «Ανακλήθηκε»', () => {
		const after = (
			action: 'LICENSE_CHANGED' | 'LICENSE_REVOKED',
			field: StaffHistoryChange['field']
		) =>
			staffHistoryChangeRows({ action, changes: [change(field, 'active', 'revoked')] }, 'el').map(
				(row) => [row.before, row.after]
			);
		for (const field of ['marketplaceState', 'paymentsState'] as const) {
			expect(after('LICENSE_CHANGED', field)).toEqual([['Ισχύει', 'Άλλαξε']]);
			expect(after('LICENSE_REVOKED', field)).toEqual([['Ισχύει', 'Ανακλήθηκε']]);
		}
	});

	it('the day is the Greek one: the last second of 10 January in Athens is 10 January', () => {
		expect(said(change('paymentsEndsAt', '2027-07-10T20:59:59.999Z', '2027-07-11'))).toEqual([
			['Πληρωμών, λήξη', '10/7/2027', '11/7/2027']
		]);
	});

	it('a new SMS package had neither units nor an end before; one with no end says so', () => {
		expect(said(change('smsUnits', null, '1500'), change('smsExpiresAt', null, null))).toEqual([
			['SMS στο πακέτο', 'Κανένα πακέτο', '1.500'],
			['Λήξη πακέτου', 'Κανένα πακέτο', 'Χωρίς λήξη']
		]);
	});

	it('(negative) a value this page cannot read is «Άλλη τιμή», never the code', () => {
		expect(
			said(
				change('role', 'OWNER', 'toString'),
				change('marketplaceState', 'FROZEN', 'constructor'),
				change('marketplaceCost', '1e9', '-5'),
				change('marketplaceEndsAt', 'soon', '2027-13-45T00:00:00Z'),
				change('smsUnits', '12.5', 'many')
			).flatMap(([, before, after]) => [before, after])
		).toEqual(Array.from({ length: 10 }, () => 'Άλλη τιμή'));
	});

	it('the English names the month, so a day is never read as a month', () => {
		const [row] = staffHistoryChangeRows(
			{
				action: 'LICENSE_RENEWED',
				changes: [change('marketplaceEndsAt', '2027-01-10T21:59:59Z', null)]
			},
			'en'
		);
		expect(row).toMatchObject({ before: 'Jan 10, 2027', after: 'No licence' });
	});
});

describe('backoffice/lib/history, the days and the filters', () => {
	const entries = sampleHistoryEntries().map(
		(view) => mapStaffHistoryEntry(view) as StaffHistoryEntry
	);

	it('the prototype’s days on the Greek clock, each with its lines in the server’s order', () => {
		const days = staffHistoryDays(entries, SAMPLE_HISTORY_NOW, 'el');
		expect(days.map((day) => [day.label, day.rows.map((row) => row.title)])).toEqual([
			['Σήμερα', ['Ανανέωση και των δύο αδειών', 'Ανάκληση άδειας Marketplace']],
			['Χθες', ['Πρόσκληση στην ομάδα', 'Έγκριση γιατρού']],
			['23 Δεκεμβρίου', ['Αλλαγή ρόλου']]
		]);
		expect(days[0].rows[0]).toMatchObject({
			subject: 'Δρ Νίκος Αλεξίου',
			line: 'Μαρία Κωστή · 14:32'
		});
	});

	it('00:30 in Athens belongs to the new day; a day of another year says the year', () => {
		const label = (at: string) =>
			staffHistoryDays([entryOf({ at })], SAMPLE_HISTORY_NOW, 'el')[0].label;
		expect(label('2026-12-25T22:30:00.000Z')).toBe('Σήμερα');
		expect(label('2025-12-23T08:00:00.000Z')).toBe('23 Δεκεμβρίου 2025');
		expect(staffHistoryMoment('2026-12-25T10:10:00.000Z', SAMPLE_HISTORY_NOW, 'el')).toBe(
			'Χθες, 12:10'
		);
	});

	it('the filters are what 7.1 and 7.2 write; a word that is none of them asks for everything', () => {
		expect(staffHistoryKindTabs('el').map((tab) => tab.label)).toEqual([
			'Όλα',
			'Γιατροί',
			'Άδειες',
			'Πακέτα',
			'Λογαριασμοί',
			'Ομάδα'
		]);
		expect(['TEAM', 'all', 'PAYMENT', 'x'].map(staffHistoryKindOf)).toEqual([
			'TEAM',
			null,
			null,
			null
		]);
	});

	it('an action leads to its doctor, else to the team; a deleted account leads nowhere', () => {
		expect(staffHistoryTarget(entryOf())).toMatchObject({ kind: 'doctor' });
		expect(staffHistoryTarget(entryOf({ kind: 'TEAM', doctorId: null }))).toEqual({ kind: 'team' });
		expect(staffHistoryTarget(entryOf({ kind: 'ACCOUNT', doctorId: null }))).toBeNull();
		expect(staffHistoryTarget(entryOf({ action: 'ACCOUNT_DELETED' }))).toBeNull();
	});
});
