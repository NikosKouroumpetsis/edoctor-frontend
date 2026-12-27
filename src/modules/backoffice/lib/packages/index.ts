import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StatusPillValue } from '$shared/ui/molecules/status-pill';
import type {
	StaffPackagesFailure,
	StaffSmsLedgerEntryFacts,
	StaffSmsPackageFacts,
	StaffSmsPackageGrant,
	StaffSmsSkipReason,
	StaffSmsTemplate
} from '$modules/backoffice/api/packages';
import { staffClock, staffCount, staffDay, staffLastDay } from '$modules/backoffice/lib/format';
import { staffUntilError } from '$modules/backoffice/lib/licenses';

/** The most units one package may hold (the server's bound) and the digits of its field. */
export const STAFF_PACKAGE_UNITS_MAX = 100_000;
export const STAFF_PACKAGE_UNITS_DIGITS = 6;

/** Where a package stands at `now` (the server's clock): it gives SMS, it is used up, it ended, it was taken back. */
export type StaffSmsPackageState = 'active' | 'used' | 'expired' | 'revoked';

/** The state of a package, the strongest word first: taken back, then ended, then used up. */
export function staffSmsPackageState(
	entry: StaffSmsPackageFacts,
	now: number
): StaffSmsPackageState {
	if (entry.revokedAt) return 'revoked';
	if (entry.expiresAt && Date.parse(entry.expiresAt) <= now) return 'expired';
	return entry.remaining === 0 ? 'used' : 'active';
}

/** «1 μονάδα», «1.000 μονάδες». */
export function staffSmsUnits(units: number, locale: SupportedLocale): string {
	const count = staffCount(units, locale);
	return units === 1
		? m.backoffice_packages_units_one({ count }, { locale })
		: m.backoffice_packages_units_other({ count }, { locale });
}

/** The balance: the SMS the doctor may still send, and under it when the first of its packages ends. */
export type StaffSmsBalance = { remaining: number; title: string; line: string };

/** 🔴 The balance is the sum of the packages that give SMS NOW: a revoked or an ended one keeps its units out of it. */
export function buildStaffSmsBalance(
	packages: readonly StaffSmsPackageFacts[],
	now: number,
	locale: SupportedLocale
): StaffSmsBalance {
	const options = { locale };
	const active = packages.filter((entry) => staffSmsPackageState(entry, now) === 'active');
	const remaining = active.reduce((sum, entry) => sum + entry.remaining, 0);
	const [firstEnd] = active
		.flatMap((entry) => (entry.expiresAt ? [entry.expiresAt] : []))
		.sort((a, b) => Date.parse(a) - Date.parse(b));
	if (remaining === 0) {
		return {
			remaining,
			title: m.backoffice_packages_balance_zero({}, options),
			line:
				packages.length === 0
					? m.backoffice_packages_balance_never({}, options)
					: m.backoffice_packages_balance_zero_line({}, options)
		};
	}
	return {
		remaining,
		title: m.backoffice_packages_balance({ count: staffCount(remaining, locale) }, options),
		line: firstEnd
			? m.backoffice_packages_balance_until({ date: staffLastDay(firstEnd, locale) }, options)
			: m.backoffice_packages_balance_endless({}, options)
	};
}

/** One package as a row of its list. */
export type StaffSmsPackageRow = {
	id: string;
	title: string;
	line: string;
	notes: string[];
	pill: StatusPillValue;
	/** Something is left to take back. */
	revocable: boolean;
};

const PILL_TONES = {
	active: 'success',
	used: 'muted',
	expired: 'muted',
	revoked: 'refused'
} as const satisfies Record<StaffSmsPackageState, StatusPillValue['tone']>;

function stateLabel(state: StaffSmsPackageState, locale: SupportedLocale): string {
	const options = { locale };
	switch (state) {
		case 'active':
			return m.backoffice_packages_state_active({}, options);
		case 'used':
			return m.backoffice_packages_state_used({}, options);
		case 'expired':
			return m.backoffice_packages_state_expired({}, options);
		case 'revoked':
			return m.backoffice_packages_state_revoked({}, options);
	}
}

/** 🔴 U-65.6: a package's words for its row: what is left of what was given, until when, who gave it, the note. */
export function buildStaffSmsPackageRow(
	entry: StaffSmsPackageFacts,
	now: number,
	locale: SupportedLocale
): StaffSmsPackageRow {
	const options = { locale };
	const state = staffSmsPackageState(entry, now);
	const granted = staffDay(entry.grantedAt, locale);
	const taken = entry.revokedAt ? staffDay(entry.revokedAt, locale) : '';
	return {
		id: entry.id,
		title: m.backoffice_packages_left(
			{
				left: staffCount(entry.remaining, locale),
				units: staffSmsUnits(entry.units, locale)
			},
			options
		),
		line: [
			entry.expiresAt
				? state === 'expired'
					? m.backoffice_licenses_ended({ date: staffLastDay(entry.expiresAt, locale) }, options)
					: m.backoffice_licenses_until({ date: staffLastDay(entry.expiresAt, locale) }, options)
				: m.backoffice_packages_endless({}, options),
			entry.grantedByName
				? m.backoffice_licenses_written_by({ name: entry.grantedByName, date: granted }, options)
				: m.backoffice_licenses_written({ what: granted }, options)
		].join(' · '),
		notes: [
			entry.note ? m.backoffice_licenses_note({ text: entry.note }, options) : '',
			taken
				? entry.revokedByName
					? m.backoffice_packages_revoked_by({ date: taken, name: entry.revokedByName }, options)
					: m.backoffice_licenses_revoked_on({ date: taken }, options)
				: ''
		].filter(Boolean),
		pill: { label: stateLabel(state, locale), tone: PILL_TONES[state] },
		revocable: state === 'active'
	};
}

const TEMPLATE_WORDS = {
	APPOINTMENT_CONFIRMED_PATIENT: m.doctor_sms_template_confirmed,
	APPOINTMENT_RESCHEDULED_PATIENT: m.doctor_sms_template_rescheduled,
	APPOINTMENT_REJECTED_PATIENT: m.doctor_sms_template_rejected,
	APPOINTMENT_EXPIRED_PATIENT: m.doctor_sms_template_expired,
	APPOINTMENT_CANCELED_BY_DOCTOR_PATIENT: m.doctor_sms_template_canceled_by_doctor,
	APPOINTMENT_REMINDER_PATIENT: m.doctor_sms_template_reminder,
	APPOINTMENT_REQUESTED_DOCTOR: m.doctor_sms_template_requested,
	APPOINTMENT_CANCELED_BY_PATIENT_DOCTOR: m.doctor_sms_template_canceled_by_patient,
	ERP_RECEIPT_PATIENT: m.doctor_sms_template_receipt
} as const satisfies Record<StaffSmsTemplate, unknown>;

const REASON_WORDS = {
	NO_SMS_UNITS: m.backoffice_packages_reason_no_units,
	DOCTOR_PHONE_UNVERIFIED: m.backoffice_packages_reason_phone_unverified,
	RECIPIENT_ADDRESS_MISSING: m.backoffice_packages_reason_no_phone,
	SMS_SUBJECT_DAILY_LIMIT: m.backoffice_packages_reason_daily_limit,
	SMS_PATIENT_DAILY_LIMIT: m.backoffice_packages_reason_daily_limit,
	RECIPIENT_OPTED_OUT: m.backoffice_packages_reason_opted_out,
	REMINDER_EXPIRED: m.backoffice_packages_reason_visit_started
} as const satisfies Record<StaffSmsSkipReason, unknown>;

/** One line of «Κινήσεις»: what was sent, when and to whom as the server hides it, how it ended and what it cost. */
export type StaffSmsLedgerRow = {
	id: string;
	title: string;
	line: string;
	reason: string | null;
	pill: StatusPillValue;
	units: string;
};

/** 🔴 U-169: a line's words; the recipient only as the server hides it, an unknown kind is «SMS». */
export function buildStaffSmsLedgerRow(
	entry: StaffSmsLedgerEntryFacts,
	locale: SupportedLocale
): StaffSmsLedgerRow {
	const options = { locale };
	const when = m.backoffice_packages_when(
		{ date: staffDay(entry.sentAt, locale), time: staffClock(entry.sentAt) },
		options
	);
	const pills = {
		SENT: { label: m.doctor_sms_status_sent({}, options), tone: 'muted' },
		FAILED: { label: m.doctor_sms_status_failed({}, options), tone: 'refused' },
		SKIPPED: { label: m.doctor_sms_status_skipped({}, options), tone: 'muted' }
	} as const;
	return {
		id: entry.id,
		title: entry.template
			? TEMPLATE_WORDS[entry.template]({}, options)
			: m.doctor_sms_template_other({}, options),
		line: [when, entry.recipient].filter(Boolean).join(' · '),
		reason: entry.reason ? REASON_WORDS[entry.reason]({}, options) : null,
		pill: pills[entry.status],
		units:
			entry.units === 0
				? m.backoffice_packages_units_none({}, options)
				: staffSmsUnits(entry.units, locale)
	};
}

/** The form of a new package as it is written. */
export type StaffPackageFormValues = {
	units: string;
	endless: boolean;
	until: string;
	note: string;
};

/** The units as a whole number of 1 to the server's most; `null` for anything else. */
export function readStaffPackageUnits(text: string): number | null {
	if (!/^\d{1,6}$/u.test(text)) return null;
	const units = Number(text);
	return units >= 1 && units <= STAFF_PACKAGE_UNITS_MAX ? units : null;
}

/** What the form asks for; `null` while the units or the day it ends are not whole. */
export function toStaffPackageGrant(
	values: StaffPackageFormValues,
	today: string
): StaffSmsPackageGrant | null {
	const units = readStaffPackageUnits(values.units);
	if (units === null) return null;
	if (!values.endless && staffUntilError(values.until, today)) return null;
	return { units, until: values.endless ? null : values.until, note: values.note.trim() || null };
}

/** Why the packages were not written, in the page's words; `null` for an ended session (the frame speaks). */
export function staffPackagesFailureText(
	failure: StaffPackagesFailure,
	locale: SupportedLocale
): string | null {
	const options = { locale };
	switch (failure) {
		case 'session':
			return null;
		case 'forbidden':
			return m.backoffice_action_refused({}, options);
		case 'own-account':
			return m.backoffice_action_own_account({}, options);
		case 'gone':
			return m.backoffice_packages_error_gone({}, options);
		case 'conflict':
			return m.backoffice_packages_error_conflict({}, options);
		case 'in-progress':
			return m.backoffice_packages_error_in_progress({}, options);
		case 'key-reused':
			return m.backoffice_packages_error_again({}, options);
		case 'invalid':
			return m.backoffice_packages_error_invalid({}, options);
		case 'rate-limited':
			return m.backoffice_part_error_busy({}, options);
		default:
			return m.backoffice_packages_error_unanswered({}, options);
	}
}

/** 🔴 What taking a package back does, said before it is done: the units lost, and that none are left when it is the last. */
export function staffPackageRevokeEffects(
	packages: readonly StaffSmsPackageFacts[],
	packageId: string,
	now: number,
	locale: SupportedLocale
): string {
	const options = { locale };
	const entry = packages.find((item) => item.id === packageId);
	if (!entry) return '';
	const others = packages.some(
		(item) => item.id !== packageId && staffSmsPackageState(item, now) === 'active'
	);
	return [
		m.backoffice_packages_revoke_body({ left: staffSmsUnits(entry.remaining, locale) }, options),
		others ? '' : m.backoffice_packages_revoke_last({}, options)
	]
		.filter(Boolean)
		.join(' ');
}
