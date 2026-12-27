import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { addCalendarDays } from '$shared/lib/calendar-day';
import { zonedDay } from '$shared/lib/format';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StatusPillValue } from '$shared/ui/molecules/status-pill';
import type {
	StaffLicenseCategory,
	StaffLicenseCategoryFacts,
	StaffLicenseFacts,
	StaffLicenseQuoteItem,
	StaffLicensesFailure
} from '$modules/backoffice/api/licenses';
import {
	staffAmount,
	staffCalendarDay,
	staffDay,
	staffDayOf,
	staffEndsWord,
	staffLastCalendarDay,
	staffLastDay
} from '$modules/backoffice/lib/format';
import { staffUntilError } from './form';

/** «Marketplace», «Πληρωμών». */
export function staffLicenseLabel(category: StaffLicenseCategory, locale: SupportedLocale): string {
	return category === 'MARKETPLACE'
		? m.backoffice_licenses_marketplace({}, { locale })
		: m.backoffice_licenses_payments({}, { locale });
}

/** What the licence opens for the doctor. */
export function staffLicenseOpens(category: StaffLicenseCategory, locale: SupportedLocale): string {
	return category === 'MARKETPLACE'
		? m.backoffice_licenses_marketplace_opens({}, { locale })
		: m.backoffice_licenses_payments_opens({}, { locale });
}

/** The state of a licence as its pill; `null` for a state this build cannot name (the days still say it). */
export function staffLicensePill(
	license: StaffLicenseFacts,
	now: number,
	locale: SupportedLocale
): StatusPillValue | null {
	const options = { locale };
	const when = staffEndsWord(license.endsAt, now, locale);
	switch (license.state) {
		case 'active':
			return { label: m.backoffice_licenses_state_active({}, options), tone: 'success' };
		case 'expiring':
			return {
				label: when
					? m.backoffice_licenses_ends({ when }, options)
					: m.backoffice_licenses_state_expired({}, options),
				tone: 'warning'
			};
		case 'expired':
			return { label: m.backoffice_licenses_state_expired({}, options), tone: 'muted' };
		case 'scheduled':
			return { label: m.backoffice_licenses_state_scheduled({}, options), tone: 'muted' };
		case 'revoked':
			return license.replaced
				? { label: m.backoffice_licenses_state_replaced({}, options), tone: 'muted' }
				: { label: m.backoffice_licenses_state_revoked({}, options), tone: 'refused' };
		default:
			return null;
	}
}

/** One licence as a row of its list: its days, what else is known of it, and its state. */
export type StaffLicenseRow = {
	id: string;
	range: string;
	/** «120 € · Καταχώριση: Ελένη Παππά, 11/1/2026»; `''` when nothing of it is known. */
	meta: string;
	/** The team's note and, for one taken back or changed, when and why; each its own line. */
	notes: string[];
	pill: StatusPillValue | null;
};

/** 🔴 U-65.6: a licence's words for its row, each a text the page draws as a text node. */
export function buildStaffLicenseRow(
	license: StaffLicenseFacts,
	now: number,
	locale: SupportedLocale
): StaffLicenseRow {
	const options = { locale };
	const day = license.createdAt ? staffDay(license.createdAt, locale) : '';
	const by = license.grantedByName;
	const written =
		by && day
			? m.backoffice_licenses_written_by({ name: by, date: day }, options)
			: by || day
				? m.backoffice_licenses_written({ what: by ?? day }, options)
				: '';
	const takenDay = license.revokedAt ? staffDay(license.revokedAt, locale) : '';
	const taken = takenDay
		? license.replaced
			? m.backoffice_licenses_replaced_on({ date: takenDay }, options)
			: m.backoffice_licenses_revoked_on({ date: takenDay }, options)
		: '';
	return {
		id: license.id,
		range: m.backoffice_licenses_range(
			{ from: staffDay(license.startsAt, locale), to: staffLastDay(license.endsAt, locale) },
			options
		),
		meta: [license.cost === null ? '' : staffAmount(license.cost, locale), written]
			.filter(Boolean)
			.join(' · '),
		notes: [
			license.comment ? m.backoffice_licenses_note({ text: license.comment }, options) : '',
			taken && license.revokedReason
				? m.backoffice_licenses_revoked_why({ taken, reason: license.revokedReason }, options)
				: taken
		].filter(Boolean),
		pill: staffLicensePill(license, now, locale)
	};
}

/** A category as its page lists it: what is in force, what waits to start (the first first), and what is over. */
export type StaffLicenseGroups = {
	running: StaffLicenseFacts[];
	waiting: StaffLicenseFacts[];
	older: StaffLicenseFacts[];
};

/**
 * The licences of a category by what the doctor has of them. The server names ONE in force and ONE next; a second one of
 * either (a renewal of a renewal, two that overlap) is in its history, with its state.
 */
export function staffLicenseGroups(facts: StaffLicenseCategoryFacts): StaffLicenseGroups {
	const { current, next, history } = facts;
	const runs = (license: StaffLicenseFacts) =>
		license.state === 'active' || license.state === 'expiring';
	const waits = (license: StaffLicenseFacts) => license.state === 'scheduled';
	return {
		running: [...(current ? [current] : []), ...history.filter(runs)],
		waiting: [...(next ? [next] : []), ...history.filter(waits)].sort(
			(a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)
		),
		older: history.filter((license) => !runs(license) && !waits(license))
	};
}

/** The days of a category with no licence before the next one starts (`YYYY-MM-DD`, both of them without one). */
export type StaffLicenseGap = { from: string; to: string; nextStartsAt: string };

/** The days between the last one covered and the day a licence starts; `null` when they touch. */
function gapBefore(covered: string, nextStartsAt: string): StaffLicenseGap | null {
	const from = addCalendarDays(covered, 1);
	const to = addCalendarDays(staffDayOf(Date.parse(nextStartsAt)), -1);
	return from && to && from <= to ? { from, to, nextStartsAt } : null;
}

const later = (a: string, b: string) => (a > b ? a : b);

/**
 * 🔴 The first days from today on that a licence waiting to start leaves uncovered: after the one in force, or from today
 * when none is. The team covers them with «Μέχρι» (the server ends such a licence the day before the next one).
 */
export function staffLicenseGap(
	facts: StaffLicenseCategoryFacts,
	now: number
): StaffLicenseGap | null {
	const { running, waiting } = staffLicenseGroups(facts);
	let covered = running
		.map((license) => staffLastCalendarDay(license.endsAt))
		.reduce(later, zonedDay(now, PLATFORM_TIME_ZONE, -1));
	for (const license of waiting) {
		const gap = gapBefore(covered, license.startsAt);
		if (gap) return gap;
		covered = later(covered, staffLastCalendarDay(license.endsAt));
	}
	return null;
}

/** «Από 7/1/2027 έως 10/1/2027 δεν έχει άδεια.», or its one day. */
export function staffGapText(gap: StaffLicenseGap, locale: SupportedLocale): string {
	const from = staffCalendarDay(gap.from, locale);
	return gap.from === gap.to
		? m.backoffice_licenses_gap_day({ date: from }, { locale })
		: m.backoffice_licenses_gap({ from, to: staffCalendarDay(gap.to, locale) }, { locale });
}

/** What the card says of a category in one line, with its pill: in force, waiting to start, ended, taken back, none. */
export function staffLicenseSummary(
	facts: StaffLicenseCategoryFacts,
	now: number,
	locale: SupportedLocale
): { line: string; pill: StatusPillValue | null } {
	const options = { locale };
	const { current } = facts;
	const { waiting, older } = staffLicenseGroups(facts);
	if (current) {
		const until = m.backoffice_licenses_until(
			{ date: staffLastDay(current.endsAt, locale) },
			options
		);
		const last = waiting.at(-1);
		const gap = staffLicenseGap(facts, now);
		return {
			line: gap
				? m.backoffice_licenses_until_gap({ until, gap: staffGapText(gap, locale) }, options)
				: last
					? m.backoffice_licenses_until_next(
							{ until, date: staffLastDay(last.endsAt, locale) },
							options
						)
					: until,
			pill: staffLicensePill(current, now, locale)
		};
	}
	if (waiting[0]) {
		return {
			line: m.backoffice_licenses_starts({ date: staffDay(waiting[0].startsAt, locale) }, options),
			pill: staffLicensePill(waiting[0], now, locale)
		};
	}
	// The newest of the past, as the server counts it: one that was changed gave its place to another.
	const last = older.find((license) => !license.replaced);
	if (!last) return { line: m.backoffice_licenses_none({}, options), pill: null };
	return {
		line:
			last.state === 'revoked' && last.revokedAt
				? m.backoffice_licenses_revoked_on({ date: staffDay(last.revokedAt, locale) }, options)
				: m.backoffice_licenses_ended({ date: staffLastDay(last.endsAt, locale) }, options),
		pill: staffLicensePill(last, now, locale)
	};
}

/** Whether a new licence of the category goes on from one that runs (or waits): «Ανανέωση», else «Νέα άδεια». */
export const staffLicenseRuns = (facts: StaffLicenseCategoryFacts): boolean =>
	facts.current !== null || facts.next !== null;

/** 🔴 What taking a licence back does, said before it is done: at once for one in force, never started for one that waits. */
export function staffRevokeEffects(
	facts: StaffLicenseCategoryFacts,
	licenseId: string,
	locale: SupportedLocale
): string[] {
	const options = { locale };
	const { running, waiting } = staffLicenseGroups(facts);
	const stays = running.find((license) => license.id !== licenseId);
	const waits = waiting.find((license) => license.id === licenseId);
	if (waits) {
		return [
			m.backoffice_licenses_revoke_next({ date: staffDay(waits.startsAt, locale) }, options),
			...(stays
				? [
						m.backoffice_licenses_revoke_next_current(
							{ date: staffLastDay(stays.endsAt, locale) },
							options
						)
					]
				: [])
		];
	}
	if (stays) {
		return [
			m.backoffice_licenses_revoke_other_runs({ date: staffLastDay(stays.endsAt, locale) }, options)
		];
	}
	return [
		facts.category === 'MARKETPLACE'
			? m.backoffice_licenses_revoke_marketplace({}, options)
			: m.backoffice_licenses_revoke_payments({}, options),
		...(waiting[0]
			? [
					m.backoffice_licenses_revoke_then_next(
						{ date: staffDay(waiting[0].startsAt, locale) },
						options
					)
				]
			: [])
	];
}

/** «από 11/1/2027 έως 10/7/2027», the days the server answered. */
export function staffQuoteSpan(item: StaffLicenseQuoteItem, locale: SupportedLocale): string {
	return m.backoffice_license_form_span(
		{ from: staffDay(item.startsAt, locale), to: staffLastDay(item.endsAt, locale) },
		{ locale }
	);
}

/** Why the licences were not written, in the page's words; `null` for an ended session (the frame speaks). */
export function staffLicensesFailureText(
	failure: StaffLicensesFailure,
	locale: SupportedLocale
): string | null {
	const options = { locale };
	switch (failure.kind) {
		case 'session':
			return null;
		case 'ends-later':
			return m.backoffice_licenses_error_ends_later(
				{
					license: staffLicenseLabel(failure.category, locale),
					date: staffLastDay(failure.currentEndsAt, locale)
				},
				options
			);
		case 'past':
			return m.backoffice_part_day_past({}, options);
		case 'too-far':
			return m.backoffice_licenses_error_too_far(
				{ date: staffCalendarDay(failure.latestUntil, locale) },
				options
			);
		case 'past-next':
			return m.backoffice_license_change_past_next(
				{ date: staffDay(failure.nextStartsAt, locale) },
				options
			);
		case 'conflict':
			return m.backoffice_licenses_error_conflict({}, options);
		case 'forbidden':
			return m.backoffice_action_refused({}, options);
		case 'own-account':
			return m.backoffice_action_own_account({}, options);
		case 'gone':
			return m.backoffice_licenses_error_gone({}, options);
		case 'invalid':
			return m.backoffice_licenses_error_invalid({}, options);
		case 'rate-limited':
			return m.backoffice_part_error_busy({}, options);
		default:
			return m.backoffice_licenses_error_unanswered({}, options);
	}
}

/**
 * What is wrong with the new last day of the licence in force, in the page's words: none, one before today, one that
 * reaches the licence that follows, or nothing changed at all (`same`).
 */
export function staffChangeUntilError(
	until: string,
	rules: { today: string; facts: StaffLicenseCategoryFacts; same: boolean },
	locale: SupportedLocale
): string | null {
	const options = { locale };
	const error = staffUntilError(until, rules.today);
	if (error === 'missing') return m.backoffice_part_day_missing({}, options);
	if (rules.same) return m.backoffice_license_change_same({}, options);
	if (error === 'past') return m.backoffice_part_day_past({}, options);
	const { next } = rules.facts;
	return next && until >= staffDayOf(Date.parse(next.startsAt))
		? m.backoffice_license_change_past_next({ date: staffDay(next.startsAt, locale) }, options)
		: null;
}

/** What a change of the last day does, in the page's words: what it was, what it will be, and what follows. */
export type StaffChangeEffects = {
	was: string;
	will: string;
	note: string;
	/** 🔴 The days with no licence at all before the next one starts, and when that is; `null` when there are none. */
	gap: { title: string; line: string } | null;
};

/**
 * The days the doctor stays without the licence: from the day after `last` to the day before the next one starts. The
 * server takes such a change (`be-licences` §6), so the page says it before the press.
 */
function gapBeforeNext(
	last: string,
	next: StaffLicenseFacts | undefined,
	license: string,
	locale: SupportedLocale
): StaffChangeEffects['gap'] {
	const gap = next ? gapBefore(last, next.startsAt) : null;
	if (!gap) return null;
	const { from, to } = gap;
	const options = { locale };
	return {
		title:
			from === to
				? m.backoffice_license_change_gap_day(
						{ date: staffCalendarDay(from, locale), license },
						options
					)
				: m.backoffice_license_change_gap(
						{ from: staffCalendarDay(from, locale), to: staffCalendarDay(to, locale), license },
						options
					),
		line: m.backoffice_license_change_gap_next(
			{ date: staffDay(gap.nextStartsAt, locale) },
			options
		)
	};
}

/** 🔴 What another last day does, said before it is written: longer, the same day, or sooner with what stops after it. */
export function staffChangeEffects(
	facts: StaffLicenseCategoryFacts,
	until: string,
	locale: SupportedLocale
): StaffChangeEffects | null {
	const { category, current } = facts;
	if (!current) return null;
	const options = { locale };
	const { running, waiting } = staffLicenseGroups(facts);
	const last = staffLastCalendarDay(current.endsAt);
	// A second licence in force may outlast the new day: what stops, stops after the later of the two.
	const covered = running
		.filter((license) => license.id !== current.id)
		.map((license) => staffLastCalendarDay(license.endsAt))
		.reduce(later, until);
	const stops = { date: staffCalendarDay(covered, locale) };
	const sooner = () =>
		category === 'MARKETPLACE'
			? m.backoffice_license_change_sooner_marketplace(stops, options)
			: m.backoffice_license_change_sooner_payments(stops, options);
	return {
		was: staffCalendarDay(last, locale),
		will: staffCalendarDay(until, locale),
		note:
			until === last
				? m.backoffice_license_change_same_day({}, options)
				: until > last
					? m.backoffice_license_change_later({}, options)
					: sooner(),
		gap: gapBeforeNext(covered, waiting[0], staffLicenseLabel(category, locale), locale)
	};
}
