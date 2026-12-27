import { describe, expect, it } from 'vitest';
import {
	accountPath,
	backofficePaths,
	doctorLicenseChangePath,
	doctorPath,
	doctorsSearch,
	historyEntryPath,
	historySearch,
	isBackofficeDoctorsTab,
	isBackofficeMenuTab,
	isBackofficePushedPage,
	newDoctorPath,
	newLicenseSearch,
	newTeamMemberPath,
	readBackofficeAccountAddress,
	readBackofficeDoctorsAddress,
	readBackofficeHistoryAddress,
	readBackofficeTeamAddress,
	signInSearch,
	teamInvitationPath,
	teamMemberPath
} from '.';

const ID = '0193d000-0000-7000-8000-0000000000d1';
const OTHER = '0193d000-0000-7000-8000-0000000000d2';
const query = (search = '') => new URLSearchParams(search);
/** What the route's `[...path]` receives for an address the builders wrote. */
const restOf = (path: string, base: string) => path.slice(base.length + 1);

describe('backoffice/lib/paths (wave 7, `api-contract.md` «Οθόνες web»)', () => {
	const plain = { filter: 'all', q: '' } as const;
	const doctors = (rest: string, search = '') => readBackofficeDoctorsAddress(rest, query(search));

	it('145 to 148: every address the builders write is read back as its page', () => {
		const rest = (path: string) => restOf(path, backofficePaths.doctors);
		expect(doctors('')).toEqual({ view: 'list', list: plain });
		expect(readBackofficeDoctorsAddress(undefined, query())).toEqual({ view: 'list', list: plain });
		expect(doctors(rest(doctorPath(ID)))).toEqual({ view: 'doctor', doctorId: ID, list: plain });
		expect(doctors(rest(doctorPath(ID, 'licenses')))).toEqual({
			view: 'licenses',
			doctorId: ID,
			list: plain
		});
		expect(doctors(rest(doctorPath(ID, 'licenses/new')), newLicenseSearch('both'))).toEqual({
			view: 'new-license',
			doctorId: ID,
			target: 'both',
			list: plain
		});
		// «Κάλυψη κενού»: of one licence; any other word, or both licences, is the plain form.
		const newLicense = (search: string) => doctors(rest(doctorPath(ID, 'licenses/new')), search);
		expect(newLicense(newLicenseSearch('payments', true))).toMatchObject({
			target: 'payments',
			cover: true
		});
		for (const plainForm of ['?for=both&cover=1', '?cover=1', '?for=payments&cover=yes']) {
			expect(newLicense(plainForm)).not.toHaveProperty('cover');
		}
		expect(doctors(rest(doctorLicenseChangePath(ID, OTHER)))).toEqual({
			view: 'change-license',
			doctorId: ID,
			licenseId: OTHER,
			list: plain
		});
		expect(doctors(rest(doctorPath(ID, 'sms')))).toEqual({
			view: 'sms',
			doctorId: ID,
			list: plain
		});
		expect(doctors(rest(doctorPath(ID, 'sms/new')))).toEqual({
			view: 'new-sms',
			doctorId: ID,
			list: plain
		});
	});

	it('145: the tab and the search travel with the list and with the doctor opened from it', () => {
		const search = doctorsSearch({ filter: 'waiting', q: ' Παπαδοπούλου & Σία ' });
		const list = { filter: 'waiting', q: 'Παπαδοπούλου & Σία' };
		expect(doctors('', search)).toEqual({ view: 'list', list });
		expect(doctors(ID, search)).toEqual({ view: 'doctor', doctorId: ID, list });
		expect(doctorsSearch({ filter: 'all', q: '' })).toBe('');
	});

	it('🔴 U-65.6 (negative): a tab, a target or a search out of its list reads as none, never a word of its own', () => {
		expect(doctors('', '?view=<script>')).toEqual({ view: 'list', list: plain });
		expect(doctors(`${ID}/licenses/new`, '?for=everything')).toMatchObject({ target: null });
		expect(doctors('', `?q=${'α'.repeat(500)}`)?.list.q).toHaveLength(100);
	});

	it('150: «Νέα εγγραφή γιατρού», the list beside it as it was; the doctor’s own pages under the card', () => {
		expect(doctors('new', '?view=waiting')).toEqual({
			view: 'new-doctor',
			list: { filter: 'waiting', q: '' }
		});
		expect(newDoctorPath).toBe('/backoffice/doctors/new');
		expect(doctorPath(ID, 'registration')).toBe(`/backoffice/doctors/${ID}/registration`);
		expect(doctorPath(ID, 'setup')).toBe(`/backoffice/doctors/${ID}/setup`);
	});

	it('🔴 U-65.6 (negative): anything out of the doctors’ list is no page', () => {
		for (const rest of [
			'1',
			'new/x',
			`${ID}/`,
			`${ID}/x`,
			`${ID}/licenses/x`,
			`${ID}/licenses/new/x`,
			`${ID}/licenses/${OTHER}`,
			`${ID}/licenses/${OTHER}/revoke`,
			`${ID}/licenses/${OTHER}/change/x`,
			`${ID}/sms/${OTHER}`,
			`${ID}/sms/new/x`,
			'%3Cscript%3E'
		]) {
			expect(doctors(rest), rest).toBeNull();
		}
	});

	it('142: the team, a new member, one member, the role, one invitation', () => {
		const team = (path: string) => readBackofficeTeamAddress(restOf(path, backofficePaths.team));
		expect(readBackofficeTeamAddress(undefined)).toEqual({ view: 'list' });
		expect(team(newTeamMemberPath)).toEqual({ view: 'new' });
		expect(team(teamMemberPath(ID))).toEqual({ view: 'member', tenantUserId: ID });
		expect(team(teamMemberPath(ID, 'role'))).toEqual({ view: 'role', tenantUserId: ID });
		expect(team(teamInvitationPath(ID))).toEqual({ view: 'invitation', invitationId: ID });
	});

	it('🔴 U-65.6 (negative): anything out of the team’s list is no page', () => {
		for (const rest of [
			'x',
			'new/x',
			`${ID}/x`,
			`${ID}/role/x`,
			'invitations',
			'invitations/x',
			`invitations/${ID}/x`
		]) {
			expect(readBackofficeTeamAddress(rest), rest).toBeNull();
		}
	});

	it('143: the list by its kind and its search, and one line that keeps both', () => {
		const search = historySearch({ kind: 'LICENSE', q: 'Ράπτης' });
		const list = { kind: 'LICENSE', q: 'Ράπτης' };
		expect(readBackofficeHistoryAddress('', query(search))).toEqual({ view: 'list', list });
		expect(
			readBackofficeHistoryAddress(
				restOf(historyEntryPath(ID), backofficePaths.history),
				query(search)
			)
		).toEqual({ view: 'entry', entryId: ID, list });
		expect(historySearch({ kind: null, q: '' })).toBe('');
	});

	it('🔴 U-65.6 (negative): a kind the server does not have reads every kind; a line that is no id is no page', () => {
		for (const kind of ['x', 'TEAM', 'constructor', '__proto__']) {
			expect(readBackofficeHistoryAddress('', query(`?kind=${kind}`))?.list.kind, kind).toBeNull();
		}
		expect(readBackofficeHistoryAddress('x', query())).toBeNull();
		expect(readBackofficeHistoryAddress(`${ID}/x`, query())).toBeNull();
	});

	it('144: the account and its three pages; anything else is no page', () => {
		expect(readBackofficeAccountAddress(undefined)).toEqual({ view: 'account' });
		for (const step of ['password', 'phone', 'recovery-codes'] as const) {
			expect(
				readBackofficeAccountAddress(restOf(accountPath(step), backofficePaths.account))
			).toEqual({ view: step });
		}
		for (const rest of ['x', 'account', 'password/x', 'phone/'])
			expect(readBackofficeAccountAddress(rest), rest).toBeNull();
	});

	it('141: which tab is the current one, and which pages cover the capsule below 744', () => {
		const { home, menu, doctors, team, history, account } = backofficePaths;
		const inDoctors = [doctors, doctorPath(ID), doctorPath(ID, 'licenses/new')];
		const inMenu = [menu, team, teamMemberPath(ID), history, historyEntryPath(ID), account];
		for (const path of inDoctors) expect(isBackofficeDoctorsTab(path), path).toBe(true);
		for (const path of [home, ...inMenu, `${doctors}-x`])
			expect(isBackofficeDoctorsTab(path), path).toBe(false);
		for (const path of inMenu) expect(isBackofficeMenuTab(path), path).toBe(true);
		for (const path of [home, ...inDoctors]) expect(isBackofficeMenuTab(path), path).toBe(false);
		for (const path of [home, menu, doctors, team, history, account])
			expect(isBackofficePushedPage(path), path).toBe(false);
		for (const path of [doctorPath(ID), teamMemberPath(ID, 'role'), accountPath('password')])
			expect(isBackofficePushedPage(path), path).toBe(true);
	});

	it('the way to the sign-in carries where to come back to, escaped, and the idle time when that was why', () => {
		const next = `${doctorPath(ID)}?view=waiting&q=α`;
		expect(new URLSearchParams(signInSearch({ next })).get('next')).toBe(next);
		expect(signInSearch({ next })).not.toContain('reason');
		expect(new URLSearchParams(signInSearch({ next, idle: true })).get('reason')).toBe('idle');
		expect(signInSearch({ next: null })).toBe('');
	});
});
