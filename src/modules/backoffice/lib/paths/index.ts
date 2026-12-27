import type { ReadonlyURLSearchParams } from '$app/state';
import { isUuid } from '$shared/lib/ids';

/**
 * Wave 7 (`api-contract.md` «Οθόνες web»): the pages of the backoffice, one word each. Everything under them is read against a
 * closed list below, so an address the backoffice does not know is a 404 before anything is asked of the server (U-65.6).
 */
export const backofficePaths = {
	home: '/backoffice',
	menu: '/backoffice/menu',
	doctors: '/backoffice/doctors',
	team: '/backoffice/team',
	history: '/backoffice/history',
	account: '/backoffice/account'
} as const;

/** Whether `basePath` (no language, no slash at its end) is a page of `section`, or one under it. */
const isUnder = (basePath: string, section: string) =>
	basePath === section || basePath.startsWith(`${section}/`);

/** «Γιατροί» of the bar and of the capsule is the current tab on the list and on everything under it (screen 141). */
export function isBackofficeDoctorsTab(basePath: string): boolean {
	return isUnder(basePath, backofficePaths.doctors);
}

/** «Μενού» of the capsule is the current tab on its own page and on every page its rows open (screen 141). */
export function isBackofficeMenuTab(basePath: string): boolean {
	return [
		backofficePaths.menu,
		backofficePaths.team,
		backofficePaths.history,
		backofficePaths.account
	].some((section) => isUnder(basePath, section));
}

/**
 * Below 744 what a list opens covers the capsule (the approved prototype, `m-member.png`): a doctor, a member, a line of the
 * history and every page under them; the five sections themselves keep it.
 */
export function isBackofficePushedPage(basePath: string): boolean {
	return basePath.split('/').length > 3;
}

/** An address without the words of a search (a name, a tax number, a mobile): they never stay in the sign-in's address. */
export function withoutSearchWords(path: string, search: string): string {
	const rest = new URLSearchParams(search);
	rest.delete('q');
	return rest.size ? `${path}?${rest}` : path;
}

/** Where a visit without a session goes: the sign-in, with the page to come back to, and why when it was the idle time. */
export function signInSearch(way: { next: string | null; idle?: boolean }): string {
	return searchOf({ reason: way.idle ? 'idle' : null, next: way.next });
}

const NEW_WORD = 'new';
const SEARCH_MAX = 100;

/** What was typed in a list's search, as its address carries it: trimmed, never longer than a search may be. */
function readSearchWords(search: ReadonlyURLSearchParams): string {
	return (search.get('q') ?? '').trim().slice(0, SEARCH_MAX);
}

/** A list's search after its path: only what was chosen, so the plain list has a bare address. */
function searchOf(entries: Record<string, string | null | undefined>): string {
	const search = new URLSearchParams();
	for (const [name, value] of Object.entries(entries)) if (value) search.set(name, value);
	const query = search.toString();
	return query ? `?${query}` : '';
}

/** The words of the route's rest (`[...path]`), none for the page itself. */
const wordsOf = (rest: string | undefined) => (rest ? rest.split('/') : []);

/** The tabs of the doctors' list (screen 145), as `?view=` names them; `all` leaves the address bare. */
export const backofficeDoctorsFilters = [
	'all',
	'waiting',
	'expiring',
	'expired',
	'banned'
] as const;
export type BackofficeDoctorsFilter = (typeof backofficeDoctorsFilters)[number];

/** What the doctors' list shows on the left, kept in the address of every doctor opened from it. */
export type BackofficeDoctorsList = { filter: BackofficeDoctorsFilter; q: string };

/** Which licence a new one is for (`?for=`, screen 147). */
export const backofficeLicenseTargets = ['marketplace', 'payments', 'both'] as const;
export type BackofficeLicenseTarget = (typeof backofficeLicenseTargets)[number];

/** The pages under one doctor's card (screens 147, 148, and the doctor's own pages for the team: 150, 151). */
export type BackofficeDoctorSection =
	| 'licenses'
	| 'licenses/new'
	| 'sms'
	| 'sms/new'
	| 'registration'
	| 'setup';

/** «Νέα εγγραφή γιατρού» (screen 150): whose account it is for. The email or the mobile typed there is in no address. */
export const newDoctorPath = `${backofficePaths.doctors}/${NEW_WORD}`;

/** One doctor's card, or a page under it (screens 146 to 148). */
export function doctorPath(doctorId: string, section?: BackofficeDoctorSection): string {
	const card = `${backofficePaths.doctors}/${encodeURIComponent(doctorId)}`;
	return section ? `${card}/${section}` : card;
}

/** «Αλλαγή» of one licence of a doctor (screen 147). */
export function doctorLicenseChangePath(doctorId: string, licenseId: string): string {
	return `${doctorPath(doctorId, 'licenses')}/${encodeURIComponent(licenseId)}/change`;
}

/** The search of the doctors' list, and of every doctor opened from it (`?view=&q=`). */
export function doctorsSearch(list: Partial<BackofficeDoctorsList>): string {
	return searchOf({ view: list.filter === 'all' ? null : list.filter, q: list.q?.trim() });
}

/** The search of «Νέα άδεια» (`?for=`); `cover`: it opens on the days before the next licence (`&cover=1`). */
export function newLicenseSearch(target: BackofficeLicenseTarget, cover = false): string {
	return searchOf({ for: target, cover: cover ? '1' : null });
}

export type BackofficeDoctorsAddress = { list: BackofficeDoctorsList } & (
	| { view: 'list' }
	| { view: 'new-doctor' }
	| { view: 'doctor'; doctorId: string }
	| { view: 'licenses'; doctorId: string }
	| {
			view: 'new-license';
			doctorId: string;
			target: BackofficeLicenseTarget | null;
			/** «Κάλυψη κενού»: only of one licence. */
			cover?: true;
	  }
	| { view: 'change-license'; doctorId: string; licenseId: string }
	| { view: 'sms'; doctorId: string }
	| { view: 'new-sms'; doctorId: string }
);

/**
 * `/backoffice/doctors/[...path]` (screens 145 to 148, and the start of 150): the list, «Νέα εγγραφή γιατρού», one doctor
 * and the pages under the card, each id the server's; `null` for anything else, a 404. A `?view=` or a `?for=` out of its closed list reads as none.
 */
export function readBackofficeDoctorsAddress(
	rest: string | undefined,
	search: ReadonlyURLSearchParams
): BackofficeDoctorsAddress | null {
	const filter = backofficeDoctorsFilters.find((word) => word === search.get('view')) ?? 'all';
	const list = { filter, q: readSearchWords(search) };
	const [doctorId, section, third, fourth, ...deeper] = wordsOf(rest);
	if (doctorId === undefined) return { view: 'list', list };
	if (doctorId === NEW_WORD) return section === undefined ? { view: 'new-doctor', list } : null;
	if (!isUuid(doctorId) || deeper.length > 0) return null;
	if (section === undefined) return { view: 'doctor', doctorId, list };
	if (section === 'licenses') {
		if (third === undefined) return { view: 'licenses', doctorId, list };
		if (third === NEW_WORD && fourth === undefined) {
			const target = backofficeLicenseTargets.find((word) => word === search.get('for')) ?? null;
			const cover = search.get('cover') === '1' && target !== null && target !== 'both';
			return { view: 'new-license', doctorId, target, ...(cover && { cover }), list };
		}
		return isUuid(third) && fourth === 'change'
			? { view: 'change-license', doctorId, licenseId: third, list }
			: null;
	}
	if (section !== 'sms' || fourth !== undefined) return null;
	if (third === undefined) return { view: 'sms', doctorId, list };
	return third === NEW_WORD ? { view: 'new-sms', doctorId, list } : null;
}

/** «Νέο μέλος» (screen 142). */
export const newTeamMemberPath = `${backofficePaths.team}/${NEW_WORD}`;

/** One member of the team, or the change of the member's role (screen 142). */
export function teamMemberPath(tenantUserId: string, step?: 'role'): string {
	const member = `${backofficePaths.team}/${encodeURIComponent(tenantUserId)}`;
	return step ? `${member}/${step}` : member;
}

/** One invitation that waits (screen 142). */
export function teamInvitationPath(invitationId: string): string {
	return `${backofficePaths.team}/invitations/${encodeURIComponent(invitationId)}`;
}

export type BackofficeTeamAddress =
	| { view: 'list' }
	| { view: 'new' }
	| { view: 'member'; tenantUserId: string }
	| { view: 'role'; tenantUserId: string }
	| { view: 'invitation'; invitationId: string };

/** `/backoffice/team/[...path]` (screen 142) against its closed list; `null` for anything else, a 404. */
export function readBackofficeTeamAddress(rest: string | undefined): BackofficeTeamAddress | null {
	const [first, second, ...deeper] = wordsOf(rest);
	if (first === undefined) return { view: 'list' };
	if (deeper.length > 0) return null;
	if (first === NEW_WORD) return second === undefined ? { view: 'new' } : null;
	if (first === 'invitations') {
		return second !== undefined && isUuid(second)
			? { view: 'invitation', invitationId: second }
			: null;
	}
	if (!isUuid(first)) return null;
	if (second === undefined) return { view: 'member', tenantUserId: first };
	return second === 'role' ? { view: 'role', tenantUserId: first } : null;
}

/** The kinds of «Ιστορικό» by the word `?kind=` carries (screen 143): the word of the address, the server's kind. */
const HISTORY_KINDS = {
	doctor: 'DOCTOR',
	license: 'LICENSE',
	package: 'PACKAGE',
	appointment: 'APPOINTMENT',
	payment: 'PAYMENT',
	team: 'TEAM',
	account: 'ACCOUNT'
} as const;
export type BackofficeHistoryKind = (typeof HISTORY_KINDS)[keyof typeof HISTORY_KINDS];

/** What «Ιστορικό» shows on the left, kept in the address of every line opened from it; `null` is every kind. */
export type BackofficeHistoryList = { kind: BackofficeHistoryKind | null; q: string };

/** One line of «Ιστορικό» (screen 143). */
export function historyEntryPath(entryId: string): string {
	return `${backofficePaths.history}/${encodeURIComponent(entryId)}`;
}

/** The search of «Ιστορικό», and of every line opened from it (`?kind=&q=`). */
export function historySearch(list: Partial<BackofficeHistoryList>): string {
	return searchOf({ kind: list.kind?.toLowerCase(), q: list.q?.trim() });
}

export type BackofficeHistoryAddress = { list: BackofficeHistoryList } & (
	| { view: 'list' }
	| { view: 'entry'; entryId: string }
);

/** `/backoffice/history/[...path]` (screen 143): the list or one line of it; `null` for anything else, a 404. */
export function readBackofficeHistoryAddress(
	rest: string | undefined,
	search: ReadonlyURLSearchParams
): BackofficeHistoryAddress | null {
	const word = search.get('kind') ?? '';
	const kind = Object.hasOwn(HISTORY_KINDS, word)
		? HISTORY_KINDS[word as keyof typeof HISTORY_KINDS]
		: null;
	const list = { kind, q: readSearchWords(search) };
	const [entryId, ...deeper] = wordsOf(rest);
	if (entryId === undefined) return { view: 'list', list };
	return isUuid(entryId) && deeper.length === 0 ? { view: 'entry', entryId, list } : null;
}

/** The pages of «Ο λογαριασμός μου» (screen 144). */
export const backofficeAccountSteps = ['password', 'phone', 'recovery-codes'] as const;
export type BackofficeAccountStep = (typeof backofficeAccountSteps)[number];

/** «Ο λογαριασμός μου», or one page of it (screen 144). */
export function accountPath(step?: BackofficeAccountStep): string {
	return step ? `${backofficePaths.account}/${step}` : backofficePaths.account;
}

export type BackofficeAccountAddress = { view: 'account' } | { view: BackofficeAccountStep };

/** `/backoffice/account/[...path]` (screen 144) against its closed list; `null` for anything else, a 404. */
export function readBackofficeAccountAddress(
	rest: string | undefined
): BackofficeAccountAddress | null {
	if (!rest) return { view: 'account' };
	const step = backofficeAccountSteps.find((word) => word === rest);
	return step ? { view: step } : null;
}
