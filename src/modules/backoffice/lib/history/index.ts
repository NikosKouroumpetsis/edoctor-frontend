import { m } from '$paraglide/messages.js';
import { addCalendarDays } from '$shared/lib/calendar-day';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { staffRoles } from '$shared/state/session';
import type {
	StaffHistoryAction,
	StaffHistoryChange,
	StaffHistoryEntry,
	StaffHistoryField,
	StaffHistoryKind,
	StaffHistorySubjectType
} from '$modules/backoffice/api/history';
import {
	staffAmount,
	staffCalendarDay,
	staffClock,
	staffCount,
	staffDayOf,
	staffLastDay,
	staffLongCalendarDay,
	staffToday
} from '$modules/backoffice/lib/format';
import { staffRoleName } from '$modules/backoffice/lib/team';

/*
 * Wave 7 · screen 143: the ONE place that says an action of the team, its fields and their values in words. The server
 * sends codes (`api-contract.md` §A); a code this page does not know has a neutral word, never the code itself.
 */

type Message = (inputs: Record<string, never>, options: { locale: SupportedLocale }) => string;
type LicenseMessage = (inputs: { license: string }, options: { locale: SupportedLocale }) => string;

/** How long the search stays quiet before it is asked. */
export const STAFF_HISTORY_SEARCH_DEBOUNCE_MS = 300;

/** «Όλα», then the kinds that 7.1 and 7.2 write: an appointment's and a payment's come with their own screens. */
export const STAFF_HISTORY_KIND_CHOICES = [
	'all',
	'DOCTOR',
	'LICENSE',
	'PACKAGE',
	'ACCOUNT',
	'TEAM'
] as const satisfies readonly ('all' | StaffHistoryKind)[];
export type StaffHistoryKindChoice = (typeof STAFF_HISTORY_KIND_CHOICES)[number];

const KIND_WORDS = {
	all: m.backoffice_history_kind_all,
	DOCTOR: m.backoffice_history_kind_doctor,
	LICENSE: m.backoffice_history_kind_license,
	PACKAGE: m.backoffice_history_kind_package,
	ACCOUNT: m.backoffice_history_kind_account,
	TEAM: m.backoffice_history_kind_team
} as const satisfies Record<StaffHistoryKindChoice, Message>;

/** The filters of «Ιστορικό», in words. */
export function staffHistoryKindTabs(
	locale: SupportedLocale
): { value: StaffHistoryKindChoice; label: string }[] {
	return STAFF_HISTORY_KIND_CHOICES.map((value) => ({
		value,
		label: KIND_WORDS[value]({}, { locale })
	}));
}

/** The kind a pressed filter asks for; «Όλα», or a word that is none of them, asks for every kind. */
export function staffHistoryKindOf(choice: string): Exclude<StaffHistoryKindChoice, 'all'> | null {
	const known = STAFF_HISTORY_KIND_CHOICES.find((value) => value === choice);
	return known && known !== 'all' ? known : null;
}

type LicenseCategory = 'marketplace' | 'payments';
const LICENSE_WORDS = {
	marketplace: m.backoffice_history_license_marketplace,
	payments: m.backoffice_history_license_payments
} as const satisfies Record<LicenseCategory, Message>;

/** The licence a field speaks of, or none (a role, an approval, an SMS package). */
const FIELD_LICENSES: Partial<Record<StaffHistoryField, LicenseCategory>> = {
	marketplaceEndsAt: 'marketplace',
	marketplaceState: 'marketplace',
	marketplaceCost: 'marketplace',
	paymentsEndsAt: 'payments',
	paymentsState: 'payments',
	paymentsCost: 'payments'
};

type LicenseAction = Extract<StaffHistoryAction, `LICENSE_${string}`>;
const LICENSE_TITLES = {
	LICENSE_GRANTED: {
		none: m.backoffice_history_action_license_granted,
		one: m.backoffice_history_action_license_granted_one,
		both: m.backoffice_history_action_license_granted_both
	},
	LICENSE_RENEWED: {
		none: m.backoffice_history_action_license_renewed,
		one: m.backoffice_history_action_license_renewed_one,
		both: m.backoffice_history_action_license_renewed_both
	},
	LICENSE_CHANGED: {
		none: m.backoffice_history_action_license_changed,
		one: m.backoffice_history_action_license_changed_one,
		both: m.backoffice_history_action_license_changed_both
	},
	LICENSE_REVOKED: {
		none: m.backoffice_history_action_license_revoked,
		one: m.backoffice_history_action_license_revoked_one,
		both: m.backoffice_history_action_license_revoked_both
	}
} as const satisfies Record<LicenseAction, { none: Message; one: LicenseMessage; both: Message }>;

const ACTION_TITLES = {
	TEAM_INVITED: m.backoffice_history_action_team_invited,
	TEAM_INVITATION_RESENT: m.backoffice_history_action_team_invitation_resent,
	TEAM_INVITATION_CANCELLED: m.backoffice_history_action_team_invitation_cancelled,
	TEAM_JOINED: m.backoffice_history_action_team_joined,
	TEAM_ROLE_CHANGED: m.backoffice_history_action_team_role_changed,
	TEAM_SECOND_STEP_RESET: m.backoffice_history_action_team_second_step_reset,
	TEAM_SIGNED_OUT: m.backoffice_history_action_team_signed_out,
	TEAM_MEMBER_REMOVED: m.backoffice_history_action_team_member_removed,
	DOCTOR_APPROVED: m.backoffice_history_action_doctor_approved,
	DOCTOR_APPROVAL_WITHDRAWN: m.backoffice_history_action_doctor_approval_withdrawn,
	DOCTOR_REGISTRATION_STARTED: m.backoffice_history_action_doctor_registration_started,
	DOCTOR_REGISTRATION_COMPLETED: m.backoffice_history_action_doctor_registration_completed,
	DOCTOR_DETAILS_CHANGED: m.backoffice_history_action_doctor_details_changed,
	SMS_PACKAGE_GRANTED: m.backoffice_history_action_sms_package_granted,
	SMS_PACKAGE_REVOKED: m.backoffice_history_action_sms_package_revoked,
	ACCOUNT_BANNED: m.backoffice_history_action_account_banned,
	ACCOUNT_UNBANNED: m.backoffice_history_action_account_unbanned,
	ACCOUNT_DELETED: m.backoffice_history_action_account_deleted
} as const satisfies Record<Exclude<StaffHistoryAction, LicenseAction>, Message>;

const isLicenseAction = (action: StaffHistoryAction): action is LicenseAction =>
	Object.hasOwn(LICENSE_TITLES, action);

/** The licences an action touched, marketplace first, each once. */
function licensesOf(changes: readonly StaffHistoryChange[]): LicenseCategory[] {
	const touched = new Set(changes.flatMap(({ field }) => FIELD_LICENSES[field] ?? []));
	return (['marketplace', 'payments'] as const).filter((license) => touched.has(license));
}

/** A licence that had no end before the action did not exist: in a renewal of two, that one is new. */
function isNewLicense(license: LicenseCategory, changes: readonly StaffHistoryChange[]): boolean {
	const end = changes.find(({ field }) => field === `${license}EndsAt`);
	return end !== undefined && end.before === null && end.after !== null;
}

function licenseTitle(
	action: LicenseAction,
	changes: readonly StaffHistoryChange[],
	locale: SupportedLocale
): string {
	const options = { locale };
	const titles = LICENSE_TITLES[action];
	const licenses = licensesOf(changes);
	const word = (license: LicenseCategory) => LICENSE_WORDS[license]({}, options);
	if (licenses.length === 0) return titles.none({}, options);
	if (licenses.length === 1) return titles.one({ license: word(licenses[0]) }, options);
	if (action === 'LICENSE_RENEWED') {
		const granted = licenses.filter((license) => isNewLicense(license, changes));
		const renewed = licenses.filter((license) => !granted.includes(license));
		if (granted.length === 1 && renewed.length === 1) {
			return m.backoffice_history_action_license_renewed_and_granted(
				{ renewed: word(renewed[0]), granted: word(granted[0]) },
				options
			);
		}
	}
	return titles.both({}, options);
}

const waitsForDoctor = (changes: readonly StaffHistoryChange[]) =>
	changes.some(({ field, after }) => field === 'registration' && after === 'waiting-for-doctor');

/** What was done, in the prototype's words: «Ανανέωση και των δύο αδειών», «Έγκριση γιατρού», «Αλλαγή ρόλου» … */
export function staffHistoryTitle(
	entry: Pick<StaffHistoryEntry, 'action' | 'changes'>,
	locale: SupportedLocale
): string {
	const { action, changes } = entry;
	if (action === null) return m.backoffice_history_action_other({}, { locale });
	// The team's part is done and the doctor's is not: the sign-up was sent, it did not end.
	if (action === 'DOCTOR_REGISTRATION_COMPLETED' && waitsForDoctor(changes)) {
		return m.backoffice_history_action_doctor_registration_waiting({}, { locale });
	}
	return isLicenseAction(action)
		? licenseTitle(action, changes, locale)
		: ACTION_TITLES[action]({}, { locale });
}

const SUBJECT_WORDS = {
	DOCTOR: m.backoffice_history_subject_doctor,
	STAFF: m.backoffice_history_subject_staff,
	INVITATION: m.backoffice_history_subject_invitation,
	ACCOUNT: m.backoffice_history_subject_account
} as const satisfies Record<StaffHistorySubjectType, Message>;

/** Whom the action was about: the name of that moment, else what it was; `null` when the server says neither. */
export function staffHistorySubject(
	{ subject }: Pick<StaffHistoryEntry, 'subject'>,
	locale: SupportedLocale
): string | null {
	if (subject.label) return subject.label;
	return subject.type ? SUBJECT_WORDS[subject.type]({}, { locale }) : null;
}

/** Who did it, by name; a member whose name the server does not hold is «Μέλος της ομάδας». */
export function staffHistoryActorName(
	{ actor }: Pick<StaffHistoryEntry, 'actor'>,
	locale: SupportedLocale
): string {
	return actor.name ?? m.backoffice_history_actor_unnamed({}, { locale });
}

/** «Μαρία Κωστή, Back office»: the name and the role of that moment (the name alone without one). */
export function staffHistoryActor(
	entry: Pick<StaffHistoryEntry, 'actor'>,
	locale: SupportedLocale
): string {
	const name = staffHistoryActorName(entry, locale);
	const role = staffRoleName(entry.actor.role, locale);
	return role ? m.backoffice_history_actor({ name, role }, { locale }) : name;
}

/** «Σήμερα», «Χθες», «23 Δεκεμβρίου», and with its year for a day of another one. */
function dayLabel(day: string, now: number, locale: SupportedLocale): string {
	const today = staffToday(now);
	if (day === today) return m.backoffice_history_today({}, { locale });
	if (day === addCalendarDays(today, -1)) return m.backoffice_history_yesterday({}, { locale });
	return staffLongCalendarDay(day, now, locale);
}

/** «Σήμερα, 14:32», «23 Δεκεμβρίου, 10:02», on the Greek clock. */
export function staffHistoryMoment(at: string, now: number, locale: SupportedLocale): string {
	return m.backoffice_history_moment(
		{ day: dayLabel(staffDayOf(Date.parse(at)), now, locale), time: staffClock(at) },
		{ locale }
	);
}

/** One line of the list: what was done, about whom, by whom and when. */
export type StaffHistoryRow = { id: string; title: string; subject: string | null; line: string };
export type StaffHistoryDay = { day: string; label: string; rows: StaffHistoryRow[] };

/** The actions under their Greek day, in the server's order (newest first), each day once. */
export function staffHistoryDays(
	entries: readonly StaffHistoryEntry[],
	now: number,
	locale: SupportedLocale
): StaffHistoryDay[] {
	const days = new Map<string, StaffHistoryDay>();
	for (const entry of entries) {
		const day = staffDayOf(Date.parse(entry.at));
		const group = days.get(day) ?? { day, label: dayLabel(day, now, locale), rows: [] };
		days.set(day, group);
		group.rows.push({
			id: entry.id,
			title: staffHistoryTitle(entry, locale),
			subject: staffHistorySubject(entry, locale),
			line: `${staffHistoryActorName(entry, locale)} · ${staffClock(entry.at)}`
		});
	}
	return [...days.values()];
}

const FIELD_WORDS = {
	role: m.backoffice_history_field_role,
	approval: m.backoffice_history_field_approval,
	marketplaceEndsAt: m.backoffice_history_field_marketplace_ends_at,
	paymentsEndsAt: m.backoffice_history_field_payments_ends_at,
	marketplaceState: m.backoffice_history_field_marketplace_state,
	paymentsState: m.backoffice_history_field_payments_state,
	marketplaceCost: m.backoffice_history_field_marketplace_cost,
	paymentsCost: m.backoffice_history_field_payments_cost,
	smsUnits: m.backoffice_history_field_sms_units,
	smsExpiresAt: m.backoffice_history_field_sms_expires_at,
	accountState: m.backoffice_history_field_account_state,
	registration: m.backoffice_history_field_registration,
	name: m.backoffice_history_field_name,
	contact: m.backoffice_history_field_contact,
	specialty: m.backoffice_history_field_specialty,
	'practice-licence': m.backoffice_history_field_practice_licence,
	description: m.backoffice_history_field_description,
	photos: m.backoffice_history_field_photos,
	cv: m.backoffice_history_field_cv,
	languages: m.backoffice_history_field_languages,
	networks: m.backoffice_history_field_networks,
	services: m.backoffice_history_field_services,
	prices: m.backoffice_history_field_prices,
	offices: m.backoffice_history_field_offices,
	hours: m.backoffice_history_field_hours,
	vacations: m.backoffice_history_field_vacations,
	insurers: m.backoffice_history_field_insurers,
	liability: m.backoffice_history_field_liability,
	booking: m.backoffice_history_field_booking,
	intent: m.backoffice_history_field_intent,
	articles: m.backoffice_history_field_articles,
	notifications: m.backoffice_history_field_notifications
} as const satisfies Record<StaffHistoryField, Message>;

/** What «nothing» means for each field: no role, no licence, no amount, no package, no end. */
const EMPTY_WORDS = {
	role: m.backoffice_history_value_no_role,
	approval: m.backoffice_history_value_none,
	marketplaceEndsAt: m.backoffice_history_value_no_license,
	paymentsEndsAt: m.backoffice_history_value_no_license,
	marketplaceState: m.backoffice_history_value_no_license,
	paymentsState: m.backoffice_history_value_no_license,
	marketplaceCost: m.backoffice_history_value_no_amount,
	paymentsCost: m.backoffice_history_value_no_amount,
	smsUnits: m.backoffice_history_value_no_package,
	smsExpiresAt: m.backoffice_history_value_no_end,
	accountState: m.backoffice_history_value_none,
	registration: m.backoffice_history_value_none,
	name: m.backoffice_history_value_missing,
	contact: m.backoffice_history_value_missing,
	specialty: m.backoffice_history_value_missing,
	'practice-licence': m.backoffice_history_value_missing,
	description: m.backoffice_history_value_missing,
	photos: m.backoffice_history_value_none,
	cv: m.backoffice_history_value_none,
	languages: m.backoffice_history_value_none,
	networks: m.backoffice_history_value_none,
	services: m.backoffice_history_value_none,
	prices: m.backoffice_history_value_no_amount,
	offices: m.backoffice_history_value_none,
	hours: m.backoffice_history_value_missing,
	vacations: m.backoffice_history_value_none,
	insurers: m.backoffice_history_value_none,
	liability: m.backoffice_history_value_missing,
	booking: m.backoffice_history_value_missing,
	intent: m.backoffice_history_value_missing,
	articles: m.backoffice_history_value_none,
	notifications: m.backoffice_history_value_none
} as const satisfies Record<StaffHistoryField, Message>;

const APPROVAL_WORDS: Record<string, Message> = {
	incomplete: m.backoffice_history_approval_incomplete,
	waiting: m.backoffice_history_approval_waiting,
	approved: m.backoffice_history_approval_approved,
	withdrawn: m.backoffice_history_approval_withdrawn
};
/** The words of the doctor's licences themselves (screen 147), so one state never has two names. */
const LICENSE_STATE_WORDS: Record<string, Message> = {
	active: m.backoffice_licenses_state_active,
	expiring: m.backoffice_history_state_expiring,
	expired: m.backoffice_licenses_state_expired,
	scheduled: m.backoffice_licenses_state_scheduled,
	revoked: m.backoffice_licenses_state_revoked
};
/** A changed licence gives its place to another one: the one that left «Άλλαξε», nobody revoked it. */
const CHANGED_LICENSE_STATE_WORDS: Record<string, Message> = {
	...LICENSE_STATE_WORDS,
	revoked: m.backoffice_licenses_state_replaced
};
const ACCOUNT_STATE_WORDS: Record<string, Message> = {
	active: m.backoffice_history_account_active,
	banned: m.backoffice_history_account_banned,
	deleted: m.backoffice_history_account_deleted
};

/** Where a sign-up the team walked stands (screen 150). */
const REGISTRATION_WORDS: Record<string, Message> = {
	'in-progress': m.backoffice_history_registration_in_progress,
	'waiting-for-doctor': m.backoffice_history_registration_waiting,
	completed: m.backoffice_history_registration_completed,
	locked: m.backoffice_history_registration_locked,
	unlocked: m.backoffice_history_registration_unlocked
};
/** Where a doctor's article stands, in the words the doctor reads. */
const ARTICLE_WORDS: Record<string, Message> = {
	draft: m.doctor_my_articles_state_draft,
	'in-review': m.doctor_my_articles_state_review,
	published: m.doctor_my_articles_state_published,
	rejected: m.doctor_my_articles_state_rejected
};
/** A section whose words the history never keeps: only whether it held any. */
const PRESENCE_WORDS: Record<string, Message> = {
	missing: m.backoffice_history_value_missing,
	set: m.backoffice_history_value_set
};
const CONTACT_WORDS: Record<string, Message> = {
	missing: m.backoffice_history_value_missing,
	unverified: m.backoffice_history_contact_unverified,
	pending: m.backoffice_history_contact_pending,
	verified: m.backoffice_history_contact_verified
};

type ValueReader = (value: string, locale: SupportedLocale) => string | null;

/** A coded state in its word, whatever its capitals; one the page does not know is none. */
const wordFrom =
	(words: Record<string, Message>): ValueReader =>
	(value, locale) => {
		const code = value.toLowerCase();
		return Object.hasOwn(words, code) ? words[code]({}, { locale }) : null;
	};

/** «10/1/2027»: the last day of an end, or a day alone; every day of a change is the end of something. */
const readEndDay: ValueReader = (value, locale) => {
	if (!/^\d{4}-\d{2}-\d{2}/u.test(value)) return null;
	const alone = /^\d{4}-\d{2}-\d{2}$/u.test(value);
	return (alone ? staffCalendarDay(value, locale) : staffLastDay(value, locale)) || null;
};

const PLAIN_NUMBER = /^\d{1,9}(?:\.\d{1,4})?$/u;

const readMoney: ValueReader = (value, locale) =>
	PLAIN_NUMBER.test(value) ? staffAmount(Number(value), locale) : null;

const readCount: ValueReader = (value, locale) =>
	/^\d{1,9}$/u.test(value) ? staffCount(Number(value), locale) : null;

/** A name or a specialty as the server wrote it, only text. */
const readText: ValueReader = (value) => value.trim() || null;

/** The roles outside the team, as the server names them: its `MEMBER` is a patient of the site. */
const OTHER_ROLE_WORDS: Record<string, Message> = {
	DOCTOR: m.backoffice_history_role_doctor,
	MEMBER: m.backoffice_history_role_patient
};

/** The roles of an account, the main one first (the server writes more than one as `SUPPORT+DOCTOR`). */
const readRole: ValueReader = (value, locale) => {
	const words = value.split('+').map((code) => {
		const known = staffRoles.find((role) => role === code) ?? null;
		if (known) return staffRoleName(known, locale);
		return Object.hasOwn(OTHER_ROLE_WORDS, code) ? OTHER_ROLE_WORDS[code]({}, { locale }) : null;
	});
	return words.includes(null) ? null : [...new Set(words)].join(', ');
};

const VALUE_READERS: Record<StaffHistoryField, ValueReader> = {
	role: readRole,
	approval: wordFrom(APPROVAL_WORDS),
	marketplaceEndsAt: readEndDay,
	paymentsEndsAt: readEndDay,
	marketplaceState: wordFrom(LICENSE_STATE_WORDS),
	paymentsState: wordFrom(LICENSE_STATE_WORDS),
	marketplaceCost: readMoney,
	paymentsCost: readMoney,
	smsUnits: readCount,
	smsExpiresAt: readEndDay,
	accountState: wordFrom(ACCOUNT_STATE_WORDS),
	registration: wordFrom(REGISTRATION_WORDS),
	name: readText,
	contact: wordFrom(CONTACT_WORDS),
	specialty: readText,
	'practice-licence': wordFrom(PRESENCE_WORDS),
	description: wordFrom(PRESENCE_WORDS),
	photos: readCount,
	cv: readCount,
	languages: readCount,
	networks: readCount,
	services: readCount,
	prices: readMoney,
	offices: readCount,
	hours: wordFrom(PRESENCE_WORDS),
	vacations: readCount,
	insurers: readCount,
	liability: wordFrom(PRESENCE_WORDS),
	booking: wordFrom(PRESENCE_WORDS),
	intent: wordFrom(PRESENCE_WORDS),
	articles: wordFrom(ARTICLE_WORDS),
	notifications: readCount
};
const CHANGED_LICENSE_READERS: Record<StaffHistoryField, ValueReader> = {
	...VALUE_READERS,
	marketplaceState: wordFrom(CHANGED_LICENSE_STATE_WORDS),
	paymentsState: wordFrom(CHANGED_LICENSE_STATE_WORDS)
};

/** One line of «Πριν / Μετά», every word ready to draw. */
export type StaffHistoryChangeRow = {
	field: StaffHistoryField;
	label: string;
	before: string;
	after: string;
};

/**
 * «Τι άλλαξε» line by line: each value in its words, «nothing» in the field's own, and a value this page cannot read as
 * «Άλλη τιμή». A package that did not exist (or no longer does) had no end either, so its end says the same.
 */
export function staffHistoryChangeRows(
	{ action, changes }: Pick<StaffHistoryEntry, 'action' | 'changes'>,
	locale: SupportedLocale
): StaffHistoryChangeRow[] {
	const options = { locale };
	const readers = action === 'LICENSE_CHANGED' ? CHANGED_LICENSE_READERS : VALUE_READERS;
	const units = changes.find(({ field }) => field === 'smsUnits');
	const say = ({ field, ...values }: StaffHistoryChange, side: 'before' | 'after') => {
		const value = values[side];
		// Filled in before and after: what the words were is not kept, that they changed is.
		if (side === 'after' && value === 'set' && values.before === 'set') {
			return m.backoffice_history_value_changed({}, options);
		}
		if (value !== null) {
			return readers[field](value, locale) ?? m.backoffice_history_value_other({}, options);
		}
		const noPackage = field === 'smsExpiresAt' && units !== undefined && units[side] === null;
		return EMPTY_WORDS[noPackage ? 'smsUnits' : field]({}, options);
	};
	return changes.map((change) => ({
		field: change.field,
		label: FIELD_WORDS[change.field]({}, options),
		before: say(change, 'before'),
		after: say(change, 'after')
	}));
}

/** Where an action leads: its doctor, else the team; nowhere for an account that was deleted. */
export type StaffHistoryTarget = { kind: 'doctor'; doctorId: string } | { kind: 'team' } | null;

export function staffHistoryTarget(
	entry: Pick<StaffHistoryEntry, 'action' | 'kind' | 'doctorId'>
): StaffHistoryTarget {
	if (entry.action === 'ACCOUNT_DELETED') return null;
	if (entry.doctorId) return { kind: 'doctor', doctorId: entry.doctorId };
	return entry.kind === 'TEAM' ? { kind: 'team' } : null;
}
