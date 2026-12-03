import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import { useHistorySteps } from '$shared/lib/navigation';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import {
	doctorAccountPagePath,
	doctorAccountPath,
	doctorAppointmentPath,
	doctorArticlePath,
	doctorCalendarSyncPath,
	doctorMenuPath,
	doctorNotificationSettingsPath,
	doctorReviewsPath,
	doctorReviewsSearch
} from '$modules/doctor-dashboard/lib/paths';
import { doctorNotificationsPath, notificationsSearch } from '$modules/notifications/lib/paths';
import type { NotificationInboxLinks } from '$modules/notifications/ui/inbox';
import type { DoctorNotificationsScreenData } from '../types';

/**
 * Wave 5.1 · screen 75 (D-W51-89, D-W51-90): the doctor's notifications — the choice the route names, the page's
 * language, and every address the list leads to, resolved here (a module knows no route, and never another module's).
 * «←» goes to the doctor's «Μενού» (`sw.js` `nt-back`); 🔴 D-W53-104.1 (screen 93, U-239.1) the gear opens his
 * «Ειδοποιήσεις και SMS» (`/doctor/practice-settings/notifications`; in 5.1 there was none, D-W51-02); a line about an
 * appointment opens his 68 ONE step on in the history (`sw.js:989` `ap-back`: its «‹» comes back to the list);
 * 🔴 D-W52-91 a line about a review («Νέα κριτική», «Η απάντησή σας δεν δημοσιεύτηκε») opens «Κριτικές»
 * at that review (`?review=<id>`, screen 84); 🔴 D-W52-102 a line about an article («Το άρθρο σας δημοσιεύτηκε / δεν
 * δημοσιεύτηκε») opens that article (screen 85); 🔴 D-W53-100.8 a line about the calendar's connection («Ο συγχρονισμός
 * σταμάτησε») opens the hub of «Σύνδεση ημερολογίου» (screen 92), which shows how each connection stands; 🔴 D-W53-108.8
 * a line about the licence opens «Λογαριασμός γιατρού» (screen 94), and one about the insurance its «Ασφάλιση αστικής
 * ευθύνης». 🔴 D-W61-1A (screen 95, round 2): the till's licence alone has no gear — «Ειδοποιήσεις και SMS» is a section of
 * «Ρυθμίσεις ιατρείου», none of his (the application's `D-W61-14`).
 */
export function useDoctorNotificationsScreen(data: () => DoctorNotificationsScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const steps = useHistorySteps('doctorNotification');
	const standing = getDoctorStandingOptional();
	const links = $derived<NotificationInboxLinks>({
		back: href(doctorMenuPath),
		settings: standing?.tillOnly ? null : href(doctorNotificationSettingsPath),
		filter: (filter) => `${href(doctorNotificationsPath)}${notificationsSearch(filter)}`,
		target: (target) => {
			switch (target.kind) {
				case 'appointment':
					return href(doctorAppointmentPath(target.id));
				case 'review':
					return `${href(doctorReviewsPath)}${doctorReviewsSearch({ reviewId: target.id })}`;
				case 'article':
					return href(doctorArticlePath(target.id));
				case 'calendar-sync':
					return href(doctorCalendarSyncPath);
				case 'doctor-account':
					return href(doctorAccountPath);
				case 'doctor-insurance':
					return href(doctorAccountPagePath('insurance'));
				default:
					return null;
			}
		},
		open: (to) => steps.open(to, 1)
	});

	return {
		get locale() {
			return locale;
		},
		get address() {
			return data().address;
		},
		get links() {
			return links;
		},
		/** 🔴 D-W61-4Y: a till-only doctor's empty list speaks of the till. */
		get tillOnly() {
			return standing?.tillOnly === true;
		}
	};
}
