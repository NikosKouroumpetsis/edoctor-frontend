import { describe, expect, it } from 'vitest';
import {
	mapStaffSmsLedgerPage,
	mapStaffSmsPackages,
	type StaffSmsPackageFacts
} from '$modules/backoffice/api/packages';
import {
	samplePackageId,
	samplePackages,
	sampleSmsLine
} from '$modules/backoffice/api/packages/packages.sample';
import {
	buildStaffSmsBalance,
	buildStaffSmsLedgerRow,
	buildStaffSmsPackageRow,
	readStaffPackageUnits,
	staffPackageRevokeEffects,
	staffPackagesFailureText,
	staffSmsPackageState,
	toStaffPackageGrant
} from '.';

const NOW = Date.parse('2027-01-03T10:00:00.000Z');
const packages = mapStaffSmsPackages(samplePackages()) as StaffSmsPackageFacts[];
const byId = (index: number) =>
	packages.find((entry) => entry.id === samplePackageId(index)) as StaffSmsPackageFacts;

describe('backoffice/lib/packages (wave 7.2 · screen 148)', () => {
	it('🔴 the balance is what gives SMS now: a revoked and an ended package keep their units out of it', () => {
		expect([1, 2, 3, 4, 5].map((index) => staffSmsPackageState(byId(index), NOW))).toEqual([
			'active',
			'active',
			'expired',
			'revoked',
			'used'
		]);
		expect(buildStaffSmsBalance(packages, NOW, 'el')).toEqual({
			remaining: 1340,
			title: 'Υπόλοιπο: 1.340 SMS',
			line: 'Το πρώτο πακέτο λήγει στις 2/11/2027.'
		});
		expect(buildStaffSmsBalance([byId(2)], NOW, 'el').line).toBe('Χωρίς ημερομηνία λήξης.');
		expect(buildStaffSmsBalance([byId(4)], NOW, 'el')).toMatchObject({
			remaining: 0,
			title: 'Χωρίς υπόλοιπο SMS'
		});
		expect(buildStaffSmsBalance([], NOW, 'el').line).toBe('Δεν έχει δοθεί ακόμη πακέτο.');
	});

	it('a package’s row: what is left of what was given, until when, who gave it, the note; only one with units goes back', () => {
		expect(buildStaffSmsPackageRow(byId(2), NOW, 'el')).toEqual({
			id: samplePackageId(2),
			title: '1.000 από 1.000 μονάδες',
			line: 'Χωρίς λήξη · Καταχώριση: Ελένη Παππά, 1/12/2026',
			notes: ['Σημείωση: Δώρο εγγραφής'],
			pill: { label: 'Ισχύει', tone: 'success' },
			revocable: true
		});
		expect(buildStaffSmsPackageRow(byId(4), NOW, 'el')).toMatchObject({
			notes: ['Ανακλήθηκε στις 6/2/2025 από Μάνος Ρήγας'],
			revocable: false
		});
		expect(buildStaffSmsPackageRow(byId(5), NOW, 'el')).toMatchObject({
			title: '0 από 1 μονάδα',
			revocable: false
		});
	});

	it('🔴 a revocation says how many units are lost, and that none are left when it is the last package with any', () => {
		expect(staffPackageRevokeEffects(packages, samplePackageId(1), NOW, 'el')).toBe(
			'Χάνονται αμέσως όσες μονάδες έμειναν: 340 μονάδες. Όσα SMS έχουν ήδη σταλεί μένουν στις κινήσεις.'
		);
		expect(staffPackageRevokeEffects([byId(1), byId(3)], samplePackageId(1), NOW, 'el')).toContain(
			'Είναι το μόνο πακέτο με υπόλοιπο'
		);
	});

	it('a line of «Κινήσεις»: its kind, when in Greece, the hidden recipient, why it never left, what it cost', () => {
		const [sent, skipped] =
			mapStaffSmsLedgerPage({
				items: [
					sampleSmsLine(1),
					sampleSmsLine(2, { status: 'SKIPPED', error: 'RECIPIENT_OPTED_OUT', unitsCharged: 0 })
				]
			})?.items ?? [];
		expect(buildStaffSmsLedgerRow(sent, 'el')).toMatchObject({
			line: '2/1/2027, 12:41 · ***78',
			reason: null,
			units: '1 μονάδα'
		});
		expect(buildStaffSmsLedgerRow(skipped, 'el')).toMatchObject({
			reason: 'Ο παραλήπτης έχει κλείσει αυτά τα SMS.',
			units: 'χωρίς χρέωση'
		});
	});

	it('the form: 1 to 100.000 whole units, a last day only when one is asked for, the note trimmed', () => {
		expect(['1', '100000', '0', '100001', '', '1.5'].map(readStaffPackageUnits)).toEqual([
			1,
			100000,
			null,
			null,
			null,
			null
		]);
		const values = { units: '500', endless: true, until: '', note: '  Δώρο ' };
		expect(toStaffPackageGrant(values, '2027-01-03')).toEqual({
			units: 500,
			until: null,
			note: 'Δώρο'
		});
		expect(toStaffPackageGrant({ ...values, endless: false }, '2027-01-03')).toBeNull();
		expect(
			toStaffPackageGrant({ ...values, endless: false, until: '2027-01-02' }, '2027-01-03')
		).toBeNull();
	});

	it('a refusal in the page’s words; with no answer the press may be repeated, an ended session is the frame’s', () => {
		expect(staffPackagesFailureText('unknown', 'el')).toBe(
			'Δεν πήραμε απάντηση. Ελέγξτε τη σύνδεσή σας και πατήστε ξανά.'
		);
		expect(staffPackagesFailureText('session', 'el')).toBeNull();
		expect(staffPackagesFailureText('forbidden', 'el')).toBe(
			'Η ενέργεια δεν έγινε. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.'
		);
		expect(staffPackagesFailureText('own-account', 'el')).toBe(
			'Αυτός είναι ο δικός σας λογαριασμός γιατρού. Η απόφαση ανήκει σε άλλο μέλος της ομάδας.'
		);
	});
});
