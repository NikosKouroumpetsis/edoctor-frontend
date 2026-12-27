import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type {
	StaffLicenseItem,
	StaffLicenseQuoteItem,
	StaffLicensesFacts
} from '$modules/backoffice/api/licenses';
import { staffLastCalendarDay, staffLastDay } from '$modules/backoffice/lib/format';
import { staffLicenseGroups, staffLicenseLabel } from './words';

/** One press of «Αποθήκευση»: what it asked for, the days it was shown, and the licences the doctor had until then. */
export type StaffLicensePress = {
	items: StaffLicenseItem[];
	days: StaffLicenseQuoteItem[];
	known: string[];
};

/** Every licence of the doctor by its id. */
export function staffLicenseIds(licenses: StaffLicensesFacts): string[] {
	return Object.values(licenses).flatMap(({ current, next, history }) =>
		[current, next, ...history].flatMap((license) => (license ? [license.id] : []))
	);
}

/**
 * 🔴 Whether the doctor already HAS what a press asked for, each licence of it: one that was not there before, that ends the
 * day the press was shown and costs what it said. Its answer was lost, or somebody else asked for the very same: either way
 * a second write would add the months and the amount again.
 */
export function staffLicensesSaved(
	licenses: StaffLicensesFacts,
	press: StaffLicensePress
): boolean {
	return press.items.every((item) => {
		const day = press.days.find((entry) => entry.category === item.category);
		if (!day) return false;
		const { running, waiting } = staffLicenseGroups(licenses[item.category]);
		return [...running, ...waiting].some(
			(license) =>
				!press.known.includes(license.id) &&
				staffLastCalendarDay(license.endsAt) === staffLastCalendarDay(day.endsAt) &&
				license.cost === item.cost
		);
	});
}

/** «Η άδεια έχει ήδη ανανεωθεί έως 10/1/2028», said as the success it is. */
export function staffLicensesSavedWords(
	press: StaffLicensePress,
	locale: SupportedLocale
): { title: string; lines: string[] } {
	const options = { locale };
	const [day, ...others] = press.days;
	if (others.length > 0 || !day) {
		return {
			title: m.backoffice_license_form_already_both({}, options),
			lines: press.days.map((entry) =>
				m.backoffice_license_form_already_line(
					{
						license: staffLicenseLabel(entry.category, locale),
						date: staffLastDay(entry.endsAt, locale)
					},
					options
				)
			)
		};
	}
	const date = staffLastDay(day.endsAt, locale);
	return {
		title:
			day.action === 'renew'
				? m.backoffice_license_form_already_renewed({ date }, options)
				: m.backoffice_license_form_already_given({ date }, options),
		lines: []
	};
}
