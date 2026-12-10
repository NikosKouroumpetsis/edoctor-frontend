import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import {
	doctorAccountPath,
	doctorAppointmentPath,
	doctorAppointmentsPath,
	doctorAppointmentsSearch,
	doctorAppointmentStepPath,
	doctorHoursPath,
	doctorNewAppointmentPath,
	doctorNewAppointmentSearch,
	doctorTillSaleCartPath,
	doctorTillSaleDonePath,
	type DoctorAppointmentStep,
	type DoctorAppointmentsTab
} from '$modules/doctor-dashboard/lib/paths';
import type { TillAppointmentReceiptLinks } from '$modules/till/ui/appointment-receipt';

/**
 * Wave 5.1 · «Σήμερα» of the doctor (D-W51-16, `/doctor`): the page's language, where «Όλα τα ραντεβού» leads (screen
 * 67, D-W51-31: `/doctor/appointments` in the page's language) and where a card leads (screen 68, D-W51-36:
 * `/doctor/appointments/<id>` with the pill of 67 it lives in; screen 69, D-W51-49: a request's «Απόρριψη» at
 * `/doctor/appointments/<id>/reject`; screen 72, D-W51-69: «+» at `/doctor/appointments/new?from=today`). 🔴 D-W53-69:
 * and «Ορίστε τις ώρες σας» to screen 89 (`/doctor/practice-settings/hours`, the main office's hours). 🔴 D-W53-108.8: and
 * «Λογαριασμός γιατρού» of the licence's notice to screen 94 (`/doctor/practice-settings/account`).
 */
export function useDoctorTodayScreen() {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	return {
		get locale() {
			return locale;
		},
		get appointmentsHref() {
			return href(doctorAppointmentsPath);
		},
		/** 🔴 D-W53-69: «Ορίστε τις ώρες σας» opens screen 89. */
		get hoursHref() {
			return href(doctorHoursPath);
		},
		/** 🔴 D-W53-108.8: «Λογαριασμός γιατρού» of the licence's notice opens screen 94. */
		get accountHref() {
			return href(doctorAccountPath);
		},
		/** 🔴 D-W51-69: «+» opens screen 72 alone in the middle (`?from=today`). */
		get newAppointmentHref() {
			return `${href(doctorNewAppointmentPath)}${doctorNewAppointmentSearch({ from: 'today' })}`;
		},
		/** 🔴 D-W62-G8 (screen 117): a completed card's «Απόδειξη» — 107 of its receipt, 115 of its document. */
		get receiptLinks(): TillAppointmentReceiptLinks {
			return {
				cart: (cartId) => href(doctorTillSaleCartPath(cartId)),
				done: (documentId) => href(doctorTillSaleDonePath(documentId))
			};
		},
		appointmentHref: (appointmentId: string, tab: DoctorAppointmentsTab) =>
			`${href(doctorAppointmentPath(appointmentId))}${doctorAppointmentsSearch(tab, null)}`,
		appointmentStepHref: (
			appointmentId: string,
			step: DoctorAppointmentStep,
			tab: DoctorAppointmentsTab
		) =>
			`${href(doctorAppointmentStepPath(appointmentId, step))}${doctorAppointmentsSearch(tab, null)}`
	};
}
