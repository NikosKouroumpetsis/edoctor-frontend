import { describe, expect, it } from 'vitest';
import {
	mapStaffInvitation,
	mapStaffTeam,
	type StaffInvitationFacts,
	type StaffTeamFacts
} from '$modules/backoffice/api/team';
import {
	SAMPLE_TEAM_NOW,
	sampleInvitation,
	sampleMembers
} from '$modules/backoffice/api/team/team.sample';
import {
	buildStaffInvitationRow,
	buildStaffMemberRow,
	isStaffEmail,
	isStaffReason,
	readStaffRoleChoice,
	staffInvitationLine,
	staffInviteEmailProblem,
	staffRoleLine,
	staffRoleName,
	staffRoleOptions,
	staffTeamFailureWords
} from '.';

const NOW = SAMPLE_TEAM_NOW;
const HOUR = 3_600_000;
const team = mapStaffTeam({
	members: sampleMembers(),
	invitations: [sampleInvitation(1)]
}) as StaffTeamFacts;
const invitation = (patch = {}) =>
	mapStaffInvitation(sampleInvitation(1, patch)) as StaffInvitationFacts;

describe('backoffice::lib::team · the rows and the roles', () => {
	it('a member: the name and «role · last sign-in»; one with no name is told by the address, one who never came in says so', () => {
		const rows = team.members.map((member) => buildStaffMemberRow(member, NOW, 'el'));
		expect(rows.map(({ name, lines }) => [name, ...lines])).toEqual([
			['Ελένη Παππά', 'Admin · σύνδεση σήμερα στις 09:12'],
			['Μάνος Ρήγας', 'Semi admin · σύνδεση σήμερα στις 08:55'],
			['Μαρία Κωστή', 'Back office · σύνδεση χθες στις 17:30'],
			['aris@example.gr', 'Back office · δεν έχει συνδεθεί ακόμη']
		]);
	});

	it('an invitation: until when it opens; one that ran out reads «έληξε», also while the page stays open', () => {
		expect(buildStaffInvitationRow(invitation(), NOW, 'el').lines).toEqual([
			'Back office · λήγει αύριο στις 16:20'
		]);
		expect(buildStaffInvitationRow(invitation(), NOW + 48 * HOUR, 'el').lines).toEqual([
			'Back office · έληξε'
		]);
		expect(buildStaffInvitationRow(invitation({ state: 'EXPIRED' }), NOW, 'el').lines).toEqual([
			'Back office · έληξε'
		]);
		expect(staffInvitationLine(invitation(), NOW, 'el')).toBe(
			'Στάλθηκε χθες στις 16:20. Λήγει αύριο στις 16:20.'
		);
		expect(staffInvitationLine(invitation(), NOW + 48 * HOUR, 'el')).toBe(
			'Στάλθηκε στις 25 Δεκεμβρίου, 16:20. Έληξε χθες στις 16:20.'
		);
	});

	it('the three roles with what each does; one this build cannot name has no words', () => {
		expect(staffRoleOptions('el').map((role) => role.label)).toEqual([
			'Admin',
			'Semi admin',
			'Back office'
		]);
		expect(staffRoleLine('SUPPORT', 'el')).toMatch(/^Back office\. Η καθημερινή δουλειά: /u);
		expect(staffRoleName(null, 'el')).toBeNull();
		expect(staffRoleLine(null, 'el')).toBeNull();
		expect(readStaffRoleChoice('ADMIN')).toBe('ADMIN');
		expect(readStaffRoleChoice('DOCTOR')).toBeNull();
	});
});

describe('backoffice::lib::team · the page’s own checks', () => {
	it('a reason has 3 to 500 characters, spaces aside', () => {
		expect(isStaffReason('  αβ  ')).toBe(false);
		expect(isStaffReason('αβγ')).toBe(true);
		expect(isStaffReason('α'.repeat(500))).toBe(true);
		expect(isStaffReason('α'.repeat(501))).toBe(false);
	});

	it('an address: its shape, a member’s already, one that has an invitation waiting — an expired one may go again', () => {
		expect(isStaffEmail('a@b.gr')).toBe(true);
		for (const bad of ['', 'a@b', 'a b@c.gr', 'a@@b.gr', `${'a'.repeat(250)}@b.gr`]) {
			expect(isStaffEmail(bad), bad).toBe(false);
		}
		const problem = (email: string, now = NOW) => staffInviteEmailProblem(email, team, now, 'el');
		expect(problem('x')).toBe('Το email δεν είναι σωστό.');
		expect(problem(' MANOS@example.gr ')).toBe('Αυτό το email υπάρχει ήδη στην ομάδα.');
		expect(problem('thanos@example.gr')).toMatch(/^Αυτό το email έχει ήδη πρόσκληση\./u);
		expect(problem('thanos@example.gr', NOW + 48 * HOUR)).toBeNull();
		expect(problem('nikos@example.gr')).toBeNull();
	});

	it('every refusal has the page’s own words, and the session none', () => {
		expect(staffTeamFailureWords('session', 'el')).toBeNull();
		expect(staffTeamFailureWords('changed', 'el')).toMatch(/^Κάποιος άλλος το άλλαξε μόλις τώρα/u);
		expect(staffTeamFailureWords('gone', 'el')).toBe('Αυτό το μέλος δεν είναι πια στην ομάδα');
		expect(staffTeamFailureWords('gone', 'el', 'invitation')).toBe(
			'Αυτή η πρόσκληση δεν περιμένει πια'
		);
		expect(staffTeamFailureWords('last-admin', 'el')).toMatch(/τουλάχιστον ένας admin/u);
		expect(staffTeamFailureWords('forbidden', 'el')).toBe(
			'Η ενέργεια δεν έγινε. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.'
		);
		expect(staffTeamFailureWords('banned-email', 'el')).toMatch(
			/^Αυτό το email είναι αποκλεισμένο/u
		);
	});
});
