import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import {
	appointmentDateLabel,
	appointmentMonthKey,
	appointmentMonthLabel
} from '$shared/lib/appointment-when';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { formatClock, readZonedParts, zonedDay } from '$shared/lib/format';
import type { StatusPillValue } from '$shared/ui/molecules/status-pill';
import type {
	DoctorSmsAccountFacts,
	DoctorSmsLedgerEntryFacts,
	DoctorSmsPackageFacts,
	DoctorSmsStatus,
	DoctorSmsSwitch,
	DoctorSmsSwitchesChange,
	DoctorSmsSwitchesFacts,
	DoctorSmsTemplateKey
} from '$modules/doctor-dashboard/api/sms';

type Locale = 'el' | 'en';
type Options = { locale: Locale };

const numbersOf = (locale: Locale) => new Intl.NumberFormat(locale === 'el' ? 'el-GR' : 'en-GB');

/**
 * 🔴 D-W53-104.3 (`sw.js:856` `w-ntbal`): the balance as the page says it — `null` with no unit left («Χωρίς υπόλοιπο SMS»);
 * else «Υπόλοιπο: N SMS» over «R από T μονάδες, έως Δ · αυτόν τον μήνα: S SMS, U μονάδες» — N = R the units left, T the
 * units of the ACTIVE packages, Δ the nearest end of an active package that still has units (in Athens; none ⇒ no
 * «έως»), the month the server's own (Athens, D-W53-102.8).
 */
export function buildDoctorSmsBalance(
	account: DoctorSmsAccountFacts,
	locale: Locale
): { title: string; line: string } | null {
	if (account.remaining === 0) return null;
	const options: Options = { locale };
	const numbers = numbersOf(locale);
	const total = account.active.reduce((sum, entry) => sum + entry.units, 0);
	const count = { remaining: numbers.format(account.remaining), total: numbers.format(total) };
	const units =
		total === 1
			? m.doctor_sms_balance_units_one(count, options)
			: m.doctor_sms_balance_units_other(count, options);
	const ends = account.active
		.filter((entry) => entry.remaining > 0 && entry.expiresAt !== null)
		.map((entry) => entry.expiresAt as string)
		.sort((a, b) => Date.parse(a) - Date.parse(b));
	const until = ends[0] ? appointmentDateLabel(ends[0], locale, PLATFORM_TIME_ZONE) : '';
	const month = {
		sent: numbers.format(account.sentThisMonth),
		charged: numbers.format(account.unitsThisMonth)
	};
	return {
		title: m.doctor_sms_balance({ count: numbers.format(account.remaining) }, options),
		line: m.doctor_sms_balance_line(
			{
				units: until ? m.doctor_sms_balance_until({ units, date: until }, options) : units,
				month:
					account.unitsThisMonth === 1
						? m.doctor_sms_balance_month_one(month, options)
						: m.doctor_sms_balance_month_other(month, options)
			},
			options
		)
	};
}

/** One of the four switches as its row says it (`sw.js:836-837` `NT_SMS`): its name and its line. */
export function doctorSmsSwitchWords(
	id: DoctorSmsSwitch,
	locale: Locale
): { title: string; line: string } {
	const options: Options = { locale };
	switch (id) {
		case 'confirmed':
			return {
				title: m.doctor_sms_confirmed({}, options),
				line: m.doctor_sms_confirmed_line({}, options)
			};
		case 'rescheduled':
			return {
				title: m.doctor_sms_rescheduled({}, options),
				line: m.doctor_sms_rescheduled_line({}, options)
			};
		case 'rejectedOrExpired':
			return {
				title: m.doctor_sms_rejected({}, options),
				line: m.doctor_sms_rejected_line({}, options)
			};
		case 'canceledByDoctor':
			return {
				title: m.doctor_sms_canceled({}, options),
				line: m.doctor_sms_canceled_line({}, options)
			};
	}
}

/** «24 ώρες πριν», «1 ώρα πριν». */
function hoursBefore(hours: number, locale: Locale): string {
	return hours === 1
		? m.doctor_sms_reminder_hours_one({ hours }, { locale })
		: m.doctor_sms_reminder_hours_other({ hours }, { locale });
}

/**
 * 🔴 D-W53-104.3 · D-W53-102.7: the reminder's rows — ONLY the hours the server offers (`reminderOffsetOptionsHours`),
 * the longest first (the prototype's «24 ώρες πριν» over «3 ώρες πριν»), each «{n} ώρες πριν»; the chosen ones the hours
 * it keeps among them (one, several or none).
 */
export function doctorSmsReminderRows(
	switches: DoctorSmsSwitchesFacts,
	locale: Locale
): { options: { value: string; label: string }[]; values: string[] } {
	return {
		options: [...switches.reminderOptions]
			.sort((a, b) => b - a)
			.map((hours) => ({ value: String(hours), label: hoursBefore(hours, locale) })),
		values: switches.reminderHours.map(String)
	};
}

/**
 * 🔴 D-W53-104.3 (`sw.js:2427` `nt-rem`): a press on a reminder's row — the same set with that hour out, or in; an hour the
 * server does not offer changes nothing (`null`: nothing is written).
 */
export function nextDoctorSmsReminder(
	switches: DoctorSmsSwitchesFacts,
	pressed: string
): number[] | null {
	const hours = switches.reminderOptions.find((entry) => String(entry) === pressed);
	if (hours === undefined) return null;
	const next = switches.reminderHours.includes(hours)
		? switches.reminderHours.filter((entry) => entry !== hours)
		: [...switches.reminderHours, hours];
	return next.sort((a, b) => a - b);
}

/** 🔴 D-W53-104.6: the switches with the presses still out already in their place (the 59's way, D-W45-24). */
export function applyDoctorSmsChanges(
	switches: DoctorSmsSwitchesFacts,
	changes: readonly DoctorSmsSwitchesChange[]
): DoctorSmsSwitchesFacts {
	return changes.reduce<DoctorSmsSwitchesFacts>((facts, change) => {
		const next = { ...facts };
		if (change.field === 'reminderHours') {
			next.reminderHours = change.hours.filter((hours) => facts.reminderOptions.includes(hours));
		} else {
			next[change.field] = change.on;
		}
		return next;
	}, switches);
}

/** The name of an SMS of the history (D-W53-104.4, the closed list of `w53-b8` §7); one out of it is «SMS». */
export function doctorSmsTemplateLabel(
	template: DoctorSmsTemplateKey | null,
	locale: Locale
): string {
	const options: Options = { locale };
	switch (template) {
		case 'APPOINTMENT_CONFIRMED_PATIENT':
			return m.doctor_sms_template_confirmed({}, options);
		case 'APPOINTMENT_RESCHEDULED_PATIENT':
			return m.doctor_sms_template_rescheduled({}, options);
		case 'APPOINTMENT_REJECTED_PATIENT':
			return m.doctor_sms_template_rejected({}, options);
		case 'APPOINTMENT_EXPIRED_PATIENT':
			return m.doctor_sms_template_expired({}, options);
		case 'APPOINTMENT_CANCELED_BY_DOCTOR_PATIENT':
			return m.doctor_sms_template_canceled_by_doctor({}, options);
		case 'APPOINTMENT_REMINDER_PATIENT':
			return m.doctor_sms_template_reminder({}, options);
		case 'APPOINTMENT_REQUESTED_DOCTOR':
			return m.doctor_sms_template_requested({}, options);
		case 'APPOINTMENT_CANCELED_BY_PATIENT_DOCTOR':
			return m.doctor_sms_template_canceled_by_patient({}, options);
		case 'ERP_RECEIPT_PATIENT':
			return m.doctor_sms_template_receipt({}, options);
		default:
			return m.doctor_sms_template_other({}, options);
	}
}

/** How a line ended, as its pill (`sw.css` `.a-st`, `.a-st.no`): «Απέτυχε» in the accent's outline, the rest neutral. */
export function doctorSmsStatusPill(status: DoctorSmsStatus, locale: Locale): StatusPillValue {
	const options: Options = { locale };
	switch (status) {
		case 'SENT':
			return { label: m.doctor_sms_status_sent({}, options), tone: 'muted' };
		case 'FAILED':
			return { label: m.doctor_sms_status_failed({}, options), tone: 'refused' };
		case 'SKIPPED':
			return { label: m.doctor_sms_status_skipped({}, options), tone: 'muted' };
	}
}

/** «1 μονάδα», «2 μονάδες», «χωρίς χρέωση» (0). */
export function doctorSmsUnitsLabel(units: number, locale: Locale): string {
	const options: Options = { locale };
	if (units === 0) return m.doctor_sms_free({}, options);
	const count = numbersOf(locale).format(units);
	return units === 1
		? m.doctor_sms_units_one({ count }, options)
		: m.doctor_sms_units_other({ count }, options);
}

/** «14 Νοε, 12:41» (a line) or «3 Νοε» (a package): a day of the platform's calendar, with its time when asked. */
function shortWhen(instant: string, locale: Locale, withTime: boolean): string {
	const parsed = Date.parse(instant);
	const day = formatCalendarDay(zonedDay(parsed, PLATFORM_TIME_ZONE), locale, {
		day: 'numeric',
		month: 'short'
	});
	if (!day) return '';
	if (!withTime) return day;
	const { hour, minute } = readZonedParts(parsed, PLATFORM_TIME_ZONE);
	const time = formatClock(hour * 60 + minute);
	return time ? m.doctor_sms_history_when({ day, time }, { locale }) : day;
}

/** One row of «Ιστορικό SMS»: an SMS of the doctor's package, or a package the team gave. */
export type DoctorSmsHistoryRow =
	| {
			kind: 'sms';
			id: string;
			title: string;
			/** «14 Νοε, 12:41 · ***21» (the recipient as the server hides it, when it said one). */
			meta: string;
			status: StatusPillValue;
			units: string;
	  }
	| {
			kind: 'package';
			id: string;
			title: string;
			meta: string;
			units: string;
			/** «Ανακλήθηκε», `null` for a package the team did not take back. */
			revoked: string | null;
	  };

/** One month of the history, in Athens: its key (`YYYY-MM`), its name («Νοέμβριος 2026») and its rows, newest first. */
export type DoctorSmsHistoryMonth = { key: string; title: string; rows: DoctorSmsHistoryRow[] };

type Dated = { at: number; month: string; row: DoctorSmsHistoryRow };

function smsRow(entry: DoctorSmsLedgerEntryFacts, locale: Locale): Dated | null {
	const month = appointmentMonthKey(entry.sentAt, PLATFORM_TIME_ZONE);
	if (!month) return null;
	const when = shortWhen(entry.sentAt, locale, true);
	return {
		at: Date.parse(entry.sentAt),
		month,
		row: {
			kind: 'sms',
			id: entry.id,
			title: doctorSmsTemplateLabel(entry.template, locale),
			meta: entry.recipient
				? m.doctor_sms_history_meta({ when, recipient: entry.recipient }, { locale })
				: when,
			status: doctorSmsStatusPill(entry.status, locale),
			units: doctorSmsUnitsLabel(entry.units, locale)
		}
	};
}

function packageRow(entry: DoctorSmsPackageFacts, locale: Locale): Dated | null {
	const month = appointmentMonthKey(entry.grantedAt, PLATFORM_TIME_ZONE);
	if (!month) return null;
	const options: Options = { locale };
	const count = numbersOf(locale).format(entry.units);
	return {
		at: Date.parse(entry.grantedAt),
		month,
		row: {
			kind: 'package',
			id: entry.id,
			title: m.doctor_sms_package({}, options),
			meta: shortWhen(entry.grantedAt, locale, false),
			units:
				entry.units === 1
					? m.doctor_sms_package_units_one({ count }, options)
					: m.doctor_sms_package_units_other({ count }, options),
			revoked: entry.revokedAt ? m.doctor_sms_package_revoked({}, options) : null
		}
	};
}

/**
 * 🔴 D-W53-104.4 (`sw.js:842-851` `ntLedgerPage`): «Ιστορικό SMS» as months of the platform's calendar (Athens), newest
 * first, each line and each package by its instant, newest first. A package joins when its day is inside what has been
 * read — not before the oldest line read — and, with no page left to read, every one does (an older package would else
 * stand between lines not read yet). Each line and each package once.
 */
export function buildDoctorSmsHistory(
	entries: readonly DoctorSmsLedgerEntryFacts[],
	packages: readonly DoctorSmsPackageFacts[],
	more: boolean,
	locale: Locale
): DoctorSmsHistoryMonth[] {
	const lines = entries.flatMap((entry) => smsRow(entry, locale) ?? []);
	const oldest = lines.reduce((least, line) => Math.min(least, line.at), Infinity);
	const shown = packages
		.filter((entry) => !more || (lines.length > 0 && Date.parse(entry.grantedAt) >= oldest))
		.flatMap((entry) => packageRow(entry, locale) ?? []);
	const seen = new Set<string>();
	const dated = [...lines, ...shown]
		.filter((entry) => {
			const key = `${entry.row.kind}:${entry.row.id}`;
			if (seen.has(key)) return false;
			seen.add(key);
			return true;
		})
		.sort((a, b) => b.at - a.at);
	const months: DoctorSmsHistoryMonth[] = [];
	for (const entry of dated) {
		const last = months[months.length - 1];
		if (last?.key === entry.month) {
			last.rows.push(entry.row);
			continue;
		}
		months.push({
			key: entry.month,
			title: appointmentMonthLabel(new Date(entry.at).toISOString(), locale, PLATFORM_TIME_ZONE),
			rows: [entry.row]
		});
	}
	return months;
}
