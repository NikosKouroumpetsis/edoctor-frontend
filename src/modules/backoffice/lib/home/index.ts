import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { readZonedParts } from '$shared/lib/format';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffDoctorRow } from '$modules/backoffice/api/doctors';
import type { StaffSummary, StaffSummaryGroup } from '$modules/backoffice/api/summary';
import { buildStaffDoctorListRow, type StaffDoctorListRow } from '$modules/backoffice/lib/doctors';
import { staffWeekday } from '$modules/backoffice/lib/format';

/** «Καλημέρα» from 4 in the morning until noon on the platform's clock (D-118), «Καλησπέρα» after it. */
const MORNING = { from: 4, to: 12 };

/**
 * A first name as Greek calls somebody by it: as it is without a final «ς» (Ελένη), without it for «-ης» and «-ας» (Γιάννη,
 * Κώστα). Any other «ς» has no one rule (Νίκο but Αλέξανδρε), so there is none and the greeting stands alone.
 */
export function greetingName(
	firstName: string | null | undefined,
	locale: SupportedLocale
): string | null {
	const name = firstName?.trim() ?? '';
	if (!name) return null;
	if (locale !== 'el' || !name.endsWith('ς')) return name;
	return /[ηήαά]ς$/u.test(name) ? name.slice(0, -1) : null;
}

/** «Καλημέρα, Ελένη». */
export function backofficeGreeting(
	firstName: string | null | undefined,
	now: number,
	locale: SupportedLocale
): string {
	const options = { locale };
	const name = greetingName(firstName, locale);
	const { hour } = readZonedParts(now, PLATFORM_TIME_ZONE);
	if (hour >= MORNING.from && hour < MORNING.to) {
		return name
			? m.backoffice_home_morning_name({ name }, options)
			: m.backoffice_home_morning({}, options);
	}
	return name
		? m.backoffice_home_evening_name({ name }, options)
		: m.backoffice_home_evening({}, options);
}

/** «Σάββατο 26 Δεκεμβρίου», the platform's today. */
export const backofficeToday = staffWeekday;

export type BackofficeHomeCard = {
	key: 'waiting' | 'expiring';
	title: string;
	count: number;
	/** Each doctor with one line: why the doctor is on this card. */
	rows: StaffDoctorListRow[];
	/** «Δείτε και τα 5»: only when more wait than the card shows. */
	all: string | null;
};

/** The doctors' list says the same thing of the same doctor (`buildStaffDoctorListRow`); a card has one line for it. */
function rowOf(
	doctor: StaffDoctorRow,
	key: BackofficeHomeCard['key'],
	now: number,
	locale: SupportedLocale
): StaffDoctorListRow {
	const row = buildStaffDoctorListRow(doctor, { view: key, now, locale });
	const line = [key === 'waiting' ? doctor.specialty : null, row.note].filter(Boolean).join(' · ');
	return { ...row, lines: line ? [line] : [], note: null };
}

/** The cards that have something in them, «Γιατροί για έγκριση» first; none ⇒ «Τίποτα δεν περιμένει». */
export function buildBackofficeHomeCards(
	summary: StaffSummary,
	now: number,
	locale: SupportedLocale
): BackofficeHomeCard[] {
	const options = { locale };
	const card = (
		key: BackofficeHomeCard['key'],
		title: string,
		{ count, items }: StaffSummaryGroup
	): BackofficeHomeCard => ({
		key,
		title,
		count,
		rows: items.map((doctor) => rowOf(doctor, key, now, locale)),
		all: count > items.length ? m.backoffice_home_all({ count }, options) : null
	});
	return [
		card('waiting', m.backoffice_home_waiting({}, options), summary.waiting),
		card('expiring', m.backoffice_home_expiring({}, options), summary.expiring)
	].filter((entry) => entry.count > 0);
}
