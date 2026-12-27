import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { staffRoles, type StaffRole } from '$shared/state/session';
import type {
	StaffInvitationFacts,
	StaffMemberFacts,
	StaffTeamFacts,
	StaffTeamFailure
} from '$modules/backoffice/api/team';
import { staffWhen } from '$modules/backoffice/lib/format';

type Words = (inputs: Record<string, never>, options: { locale: SupportedLocale }) => string;

const ROLE_WORDS: Record<StaffRole, { name: Words; does: Words }> = {
	ADMIN: { name: m.backoffice_team_role_admin, does: m.backoffice_team_role_admin_does },
	SEMI_ADMIN: {
		name: m.backoffice_team_role_semi_admin,
		does: m.backoffice_team_role_semi_admin_does
	},
	SUPPORT: { name: m.backoffice_team_role_support, does: m.backoffice_team_role_support_does }
};

/** The bounds of a reason of the history, the server's own. */
export const STAFF_REASON_MIN_LENGTH = 3;
export const STAFF_REASON_MAX_LENGTH = 500;
/** The longest name and address an invitation takes. */
export const STAFF_NAME_MAX_LENGTH = 100;
export const STAFF_EMAIL_MAX_LENGTH = 254;

/** «Admin», «Semi admin», «Back office»; `null` for a role this build cannot name. */
export function staffRoleName(role: StaffRole | null, locale: SupportedLocale): string | null {
	return role ? ROLE_WORDS[role].name({}, { locale }) : null;
}

/** «Back office. Η καθημερινή δουλειά: …»: the role and what it does; `null` for one this build cannot name. */
export function staffRoleLine(role: StaffRole | null, locale: SupportedLocale): string | null {
	const name = staffRoleName(role, locale);
	return role && name
		? m.backoffice_member_role_line(
				{ role: name, does: ROLE_WORDS[role].does({}, { locale }) },
				{ locale }
			)
		: null;
}

/** The three roles as the rows of a choice, each with what it does. */
export function staffRoleOptions(locale: SupportedLocale) {
	return staffRoles.map((role) => ({
		value: role,
		label: ROLE_WORDS[role].name({}, { locale }),
		detail: ROLE_WORDS[role].does({}, { locale })
	}));
}

/** The chosen row as a role of the team, else none. */
export function readStaffRoleChoice(value: string): StaffRole | null {
	return staffRoles.find((role) => role === value) ?? null;
}

/** Name and surname, or the address of one the server holds no name for. */
export function staffPersonName(person: {
	firstName: string | null;
	lastName: string | null;
	email: string;
}): string {
	return [person.firstName, person.lastName].filter(Boolean).join(' ') || person.email;
}

/** A row of the team's list: the name and one quiet line under it. */
export type StaffTeamRow = { id: string; name: string; lines: string[] };

const lineOf = (parts: (string | null)[]) => parts.filter(Boolean).join(' · ');

/** «Admin · σύνδεση σήμερα στις 09:12». */
export function buildStaffMemberRow(
	member: StaffMemberFacts,
	now: number,
	locale: SupportedLocale
): StaffTeamRow {
	const when = staffWhen(member.lastSignInAt, now, locale);
	const last = when
		? m.backoffice_team_last({ when }, { locale })
		: m.backoffice_team_never({}, { locale });
	return {
		id: member.tenantUserId,
		name: staffPersonName(member),
		lines: [lineOf([staffRoleName(member.role, locale), last])]
	};
}

/** Whether the link still opens: the server's word, and the clock for one that ran out while the page was open. */
export function isStaffInvitationOpen(invitation: StaffInvitationFacts, now: number): boolean {
	return (
		invitation.state === 'PENDING' && (invitation.expiresAt === null || invitation.expiresAt > now)
	);
}

/** «Back office · λήγει αύριο στις 16:20», or «Back office · έληξε». */
export function buildStaffInvitationRow(
	invitation: StaffInvitationFacts,
	now: number,
	locale: SupportedLocale
): StaffTeamRow {
	const when = staffWhen(invitation.expiresAt, now, locale);
	const until = !isStaffInvitationOpen(invitation, now)
		? m.backoffice_team_expired({}, { locale })
		: when
			? m.backoffice_team_expires({ when }, { locale })
			: null;
	return {
		id: invitation.invitationId,
		name: staffPersonName(invitation),
		lines: [lineOf([staffRoleName(invitation.role, locale), until])]
	};
}

/** «Στάλθηκε χθες στις 16:20. Λήγει αύριο στις 16:20.»; what the server did not tell is left out. */
export function staffInvitationLine(
	invitation: StaffInvitationFacts,
	now: number,
	locale: SupportedLocale
): string {
	const sent = staffWhen(invitation.sentAt, now, locale);
	const until = staffWhen(invitation.expiresAt, now, locale);
	const ends = isStaffInvitationOpen(invitation, now)
		? m.backoffice_invitation_expires
		: m.backoffice_invitation_expired_when;
	return [
		sent && m.backoffice_invitation_sent({ when: sent }, { locale }),
		until && ends({ when: until }, { locale })
	]
		.filter(Boolean)
		.join(' ');
}

/** A reason long enough for the history; blank or two letters is none. */
export function isStaffReason(value: string): boolean {
	const length = value.trim().length;
	return length >= STAFF_REASON_MIN_LENGTH && length <= STAFF_REASON_MAX_LENGTH;
}

/** 🔴 U-65.6: an address the server may mail — one `@`, a dot after it, no space, at most 254. */
export function isStaffEmail(value: string): boolean {
	const email = value.trim();
	return email.length <= STAFF_EMAIL_MAX_LENGTH && /^[^@\s]+@[^@\s]+\.[^@\s]+$/u.test(email);
}

/**
 * Why an address may not be invited, before any request: not an address, a member's already, one that has an invitation
 * waiting; `null` for one that may go to the server.
 */
export function staffInviteEmailProblem(
	value: string,
	team: StaffTeamFacts | null,
	now: number,
	locale: SupportedLocale
): string | null {
	if (!isStaffEmail(value)) return m.backoffice_invite_email_invalid({}, { locale });
	const email = value.trim().toLowerCase();
	const same = (person: { email: string }) => person.email.toLowerCase() === email;
	if (team?.members.some(same)) return m.backoffice_invite_email_member({}, { locale });
	const waiting = team?.invitations.some(
		(invitation) => same(invitation) && isStaffInvitationOpen(invitation, now)
	);
	return waiting ? m.backoffice_invite_email_waiting({}, { locale }) : null;
}

const FAILURE_WORDS: Record<Exclude<StaffTeamFailure, 'session'>, Words> = {
	forbidden: m.backoffice_action_refused,
	taken: m.backoffice_invite_email_taken,
	gone: m.backoffice_member_missing,
	changed: m.backoffice_team_error_changed,
	'last-admin': m.backoffice_team_error_last_admin,
	'banned-email': m.backoffice_invite_email_banned,
	mail: m.backoffice_team_error_mail,
	invalid: m.backoffice_team_error_invalid,
	'rate-limited': m.backoffice_team_error_rate_limited,
	unknown: m.backoffice_team_error_unknown
};

/**
 * The page's own words for a refused write, on a member or on an invitation; `null` for the session, which the frame
 * takes to the sign-in.
 */
export function staffTeamFailureWords(
	failure: StaffTeamFailure,
	locale: SupportedLocale,
	subject: 'member' | 'invitation' = 'member'
): string | null {
	if (failure === 'session') return null;
	const words =
		failure === 'gone' && subject === 'invitation'
			? m.backoffice_invitation_missing
			: FAILURE_WORDS[failure];
	return words({}, { locale });
}
