import { m } from '$paraglide/messages.js';
import type {
	DoctorBookingFailure,
	DoctorBookingReadinessFacts,
	DoctorBookingRulesChange,
	DoctorBookingRulesFacts,
	DoctorConfirmationMode,
	DoctorOfficeRulesChange,
	DoctorOfficeRulesFacts
} from '$modules/doctor-dashboard/api/booking';
import type { DoctorOfficeCardFacts } from '$modules/doctor-dashboard/api/offices';
import {
	DOCTOR_CANCELLATION_HOURS,
	DOCTOR_HORIZON_DAYS,
	DOCTOR_NOTICE_HOURS
} from '$modules/doctor-dashboard/config';
import { doctorOfficeTitle } from '$modules/doctor-dashboard/lib/offices';
import type { DoctorBookingRule } from '$modules/doctor-dashboard/lib/paths';

type Locale = 'el' | 'en';

/** A rule's value: the mode's word, or a number of hours (days for the horizon). */
export type DoctorBookingValue = DoctorConfirmationMode | number;

/** The three rules the server keeps per office too (D-W53-88.1); never the horizon (D-37). */
export type DoctorOfficeBookingRule = Exclude<DoctorBookingRule, 'horizon'>;

/** One office with a schedule as the page draws it: its schedule, its title (street and number) and its three rules. */
export type DoctorBookingOffice = DoctorOfficeRulesFacts & { title: string };

/** What «Για να δέχεστε ραντεβού λείπει» lists (`sw.js` `bkHub`): the verified mobile, the hours — in that order. */
export type DoctorBookingMissing = 'phone' | 'hours';

/** One choice of a rule's page: its key (the radio's, the select's), its words and, for the mode, its line. */
export type DoctorBookingChoice = { value: string; label: string; detail?: string };

/** The key of «Όπως παραπάνω» in an office's field: `null` on the wire (D-W53-88.1). */
export const DOCTOR_BOOKING_SAME = 'same';

const LISTS: Record<Exclude<DoctorBookingRule, 'mode'>, readonly number[]> = {
	cancellation: DOCTOR_CANCELLATION_HOURS,
	notice: DOCTOR_NOTICE_HOURS,
	horizon: DOCTOR_HORIZON_DAYS
};
const MODES: readonly DoctorConfirmationMode[] = ['AUTO', 'MANUAL'];

/** A rule's title — its row's name on the hub and its page's title (`sw.js` `BK_OPT`). */
export function doctorBookingRuleTitle(rule: DoctorBookingRule, locale: Locale): string {
	const options = { locale };
	switch (rule) {
		case 'mode':
			return m.doctor_booking_mode({}, options);
		case 'cancellation':
			return m.doctor_booking_cancellation({}, options);
		case 'notice':
			return m.doctor_booking_notice({}, options);
		case 'horizon':
			return m.doctor_booking_horizon({}, options);
	}
}

/** A rule page's line under its title. */
export function doctorBookingRuleLead(rule: DoctorBookingRule, locale: Locale): string {
	const options = { locale };
	switch (rule) {
		case 'mode':
			return m.doctor_booking_mode_lead({}, options);
		case 'cancellation':
			return m.doctor_booking_cancellation_lead({}, options);
		case 'notice':
			return m.doctor_booking_notice_lead({}, options);
		case 'horizon':
			return m.doctor_booking_horizon_lead({}, options);
	}
}

/**
 * The note at a rule page's end (`sw.js` `bkPage`): the mode's («Ισχύει για τα νέα ραντεβού…») and 🔴 D-W53-88.4 the
 * cancellation's — a shorter limit holds for the visits already booked, a longer one for the new alone (the server's own
 * way, `w53-b6` §4); the other two have none.
 */
export function doctorBookingRuleNote(rule: DoctorBookingRule, locale: Locale): string | null {
	if (rule === 'mode') return m.doctor_booking_mode_note({}, { locale });
	if (rule === 'cancellation') return m.doctor_booking_cancellation_note({}, { locale });
	return null;
}

/**
 * 🔴 U-237.1 · D-W53-91: a rule's value in words (`sw.js` `BK_OPT`) — «Άμεσα» / «Με έγκριση», «Έως 8 ώρες πριν», «Μέχρι
 * την ώρα του ραντεβού» / «Τουλάχιστον 2 ώρες πριν», «Έως 60 ημέρες μπροστά»; the same words for a value outside the
 * page's list (D-W53-88.2: «Έως 3 ώρες πριν»).
 */
export function doctorBookingValueText(
	rule: DoctorBookingRule,
	value: DoctorBookingValue,
	locale: Locale
): string {
	const options = { locale };
	if (rule === 'mode') {
		return value === 'AUTO'
			? m.doctor_booking_mode_auto({}, options)
			: m.doctor_booking_mode_manual({}, options);
	}
	const count = typeof value === 'number' ? value : 0;
	if (rule === 'cancellation') {
		return count === 1
			? m.doctor_booking_cancellation_one({}, options)
			: m.doctor_booking_cancellation_other({ hours: count }, options);
	}
	if (rule === 'notice') {
		if (count === 0) return m.doctor_booking_notice_none({}, options);
		return count === 1
			? m.doctor_booking_notice_one({}, options)
			: m.doctor_booking_notice_other({ hours: count }, options);
	}
	return m.doctor_booking_horizon_value({ days: count }, options);
}

/** A value as the key of its choice (`AUTO`, `8`), and back (`undefined` for a key of no choice). */
export function doctorBookingKey(value: DoctorBookingValue): string {
	return String(value);
}
export function readDoctorBookingKey(
	rule: DoctorBookingRule,
	key: string
): DoctorBookingValue | undefined {
	if (rule === 'mode') return MODES.find((entry) => entry === key);
	const value = Number(key);
	return /^\d{1,3}$/u.test(key) && Number.isInteger(value) ? value : undefined;
}

/**
 * 🔴 U-237.1 · D-W53-91 (`sw.js` `BK_OPT`): a rule's choices in words, one under the other (U-112) — the mode's two with
 * their line, the page's list of the others; 🔴 D-W53-88.2: a value of the server outside the list (`also`, e.g. 3 hours)
 * is its own row in its place by size, with the same words, so it can stay chosen.
 */
export function doctorBookingChoices(
	rule: DoctorBookingRule,
	locale: Locale,
	also: readonly (DoctorBookingValue | null)[] = []
): DoctorBookingChoice[] {
	const options = { locale };
	if (rule === 'mode') {
		return [
			{
				value: 'AUTO',
				label: m.doctor_booking_mode_auto({}, options),
				detail: m.doctor_booking_mode_auto_detail({}, options)
			},
			{
				value: 'MANUAL',
				label: m.doctor_booking_mode_manual({}, options),
				detail: m.doctor_booking_mode_manual_detail({}, options)
			}
		];
	}
	const extra = also.filter((value): value is number => typeof value === 'number');
	const values = [...new Set([...LISTS[rule], ...extra])].sort((a, b) => a - b);
	return values.map((value) => ({
		value: doctorBookingKey(value),
		label: doctorBookingValueText(rule, value, locale)
	}));
}

/** The doctor's own value of a rule. */
export function doctorBookingRuleValue(
	rules: DoctorBookingRulesFacts,
	rule: DoctorBookingRule
): DoctorBookingValue {
	switch (rule) {
		case 'mode':
			return rules.mode;
		case 'cancellation':
			return rules.cancellationHours;
		case 'notice':
			return rules.noticeHours;
		case 'horizon':
			return rules.horizonDays;
	}
}

/** An office's own value of a rule: `null` «Όπως παραπάνω». */
export function doctorOfficeRuleValue(
	office: DoctorOfficeRulesFacts,
	rule: DoctorOfficeBookingRule
): DoctorBookingValue | null {
	switch (rule) {
		case 'mode':
			return office.mode;
		case 'cancellation':
			return office.cancellationHours;
		case 'notice':
			return office.noticeHours;
	}
}

/**
 * 🔴 D-W53-88.1: the offices whose rules the page shows — each office WITH a schedule (the rules live on it), in the order
 * of the doctor's offices, titled by its street and number; a schedule of an office no longer the doctor's is none.
 */
export function buildDoctorBookingOffices(
	rules: readonly DoctorOfficeRulesFacts[],
	cards: readonly DoctorOfficeCardFacts[]
): DoctorBookingOffice[] {
	return cards.flatMap((card) => {
		const office = rules.find((entry) => entry.officeId === card.id);
		return office ? [{ ...office, title: doctorOfficeTitle(card) }] : [];
	});
}

/**
 * 🔴 D-W53-90 (`sw.js` `bkPage`): whether a rule's page has «Σε κάποιο ιατρείο διαφορετικά» — never the horizon (the
 * doctor's alone); with 2+ offices with a schedule; and with ONE office whose schedule keeps a value of its own for the rule
 * (an older one of the old page): that value rules the office's bookings, so the page shows it and lets it go back to
 * «Όπως παραπάνω» — never a rule that holds and cannot be seen.
 */
export function doctorBookingHasOffices(
	rule: DoctorBookingRule,
	offices: readonly DoctorBookingOffice[]
): boolean {
	if (rule === 'horizon') return false;
	return (
		offices.length > 1 || offices.some((office) => doctorOfficeRuleValue(office, rule) !== null)
	);
}

/**
 * 🔴 D-W53-90 (`sw.js` `bkOffTxt`): under a rule's value on the hub, the offices that differ — «Ερμού 101: άμεσα · …», the
 * value's words with a small first letter; `null` when none keeps a value of its own (and always for the horizon).
 */
export function doctorBookingOfficeLine(
	rule: DoctorBookingRule,
	offices: readonly DoctorBookingOffice[],
	locale: Locale
): string | null {
	if (rule === 'horizon') return null;
	const parts = offices.flatMap((office) => {
		const value = doctorOfficeRuleValue(office, rule);
		if (value === null) return [];
		const words = doctorBookingValueText(rule, value, locale);
		const lowered = `${words.charAt(0).toLocaleLowerCase(locale)}${words.slice(1)}`;
		return [m.doctor_booking_office_value({ office: office.title, value: lowered }, { locale })];
	});
	return parts.length > 0 ? parts.join(' · ') : null;
}

/**
 * 🔴 D-W53-91 (`w53-b6` §8.3): what is missing for online bookings — the verified login mobile (`facts.loginPhone.verified`
 * says `false`), the hours (`NO_ENABLED_AVAILABILITY`, D-W53-89.2). No other blocker of the readiness is the page's.
 */
export function doctorBookingMissing(
	readiness: DoctorBookingReadinessFacts
): DoctorBookingMissing[] {
	const missing: DoctorBookingMissing[] = [];
	if (readiness.phoneVerified === false) missing.push('phone');
	if (readiness.hoursMissing) missing.push('hours');
	return missing;
}

/**
 * 🔴 D-W53-90 (`sw.js` `bkHub`): «Δέχεστε ραντεβού online» is on only when the doctor turned it on AND nothing is missing;
 * with something missing it shows off and is held.
 */
export function doctorBookingOnline(
	rules: DoctorBookingRulesFacts,
	missing: readonly DoctorBookingMissing[]
): boolean {
	return rules.online && missing.length === 0;
}

/** A rule page's own state until «Αποθήκευση»: the doctor's choice and each office's, by key (`same` «Όπως παραπάνω»). */
export type DoctorBookingDraft = { value: string; offices: Record<string, string> };

/** The writes of a save: the doctor's rule (or none) and each office's that changed, `null` «Όπως παραπάνω». */
export type DoctorBookingSave = {
	doctor: DoctorBookingRulesChange | null;
	offices: { scheduleId: string; change: DoctorOfficeRulesChange }[];
};

const DOCTOR_FIELDS: Record<DoctorBookingRule, keyof DoctorBookingRulesFacts> = {
	mode: 'mode',
	cancellation: 'cancellationHours',
	notice: 'noticeHours',
	horizon: 'horizonDays'
};
const OFFICE_FIELDS: Record<DoctorOfficeBookingRule, keyof DoctorOfficeRulesChange> = {
	mode: 'mode',
	cancellation: 'cancellationHours',
	notice: 'noticeHours'
};

/**
 * 🔴 D-W53-91 («Αποθήκευση» only with the field that changed): what a rule page's save writes — the doctor's rule only when
 * the choice differs from what the server keeps, and each office (with a schedule) only when its choice differs, `null`
 * for «Όπως παραπάνω»; a key of no choice writes nothing. Nothing at all ⇒ both empty (the button waits for a change).
 */
export function buildDoctorBookingSave(input: {
	rule: DoctorBookingRule;
	draft: DoctorBookingDraft;
	rules: DoctorBookingRulesFacts;
	offices: readonly DoctorBookingOffice[];
}): DoctorBookingSave {
	const { rule, draft, rules, offices } = input;
	const chosen = readDoctorBookingKey(rule, draft.value);
	const doctor =
		chosen !== undefined && chosen !== doctorBookingRuleValue(rules, rule)
			? ({ [DOCTOR_FIELDS[rule]]: chosen } as DoctorBookingRulesChange)
			: null;
	if (rule === 'horizon' || !doctorBookingHasOffices(rule, offices)) return { doctor, offices: [] };
	const changed = offices.flatMap((office) => {
		const key = draft.offices[office.officeId];
		if (key === undefined) return [];
		const next = key === DOCTOR_BOOKING_SAME ? null : readDoctorBookingKey(rule, key);
		if (next === undefined || next === doctorOfficeRuleValue(office, rule)) return [];
		return [
			{
				scheduleId: office.scheduleId,
				change: { [OFFICE_FIELDS[rule]]: next } as DoctorOfficeRulesChange
			}
		];
	});
	return { doctor, offices: changed };
}

/**
 * 🔴 D-W53-91 (422 / 403 ⇒ the page's words): the mobile the switch needs (its line of «λείπει»), an office without a phone
 * (89's words), too many writes, else «Η αλλαγή δεν αποθηκεύτηκε…».
 */
export function doctorBookingFailureText(
	failure: Exclude<DoctorBookingFailure, 'session'>,
	locale: Locale
): string {
	const options = { locale };
	switch (failure) {
		case 'phone-unverified':
			return m.doctor_booking_missing_phone({}, options);
		case 'office-phone-required':
			return m.doctor_hours_no_phone({}, options);
		case 'rate-limited':
			return m.doctor_reason_rate_limited({}, options);
		default:
			return m.doctor_my_specializations_error_failed({}, options);
	}
}
