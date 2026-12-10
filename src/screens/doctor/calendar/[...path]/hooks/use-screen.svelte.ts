import type { Pathname } from '$app/types';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import {
	doctorCalendarAppointmentPath,
	doctorCalendarAppointmentStepPath,
	doctorCalendarNewPath,
	doctorCalendarPath,
	doctorCalendarReturnSearch,
	doctorCalendarSearch,
	doctorHoursOfficePath,
	doctorHoursPagePath,
	doctorHoursPath,
	doctorPatientPath,
	doctorReviewsPath,
	doctorReviewsSearch,
	doctorTillSaleCartPath,
	doctorTillSaleDonePath,
	type DoctorCalendarState
} from '$modules/doctor-dashboard/lib/paths';
import type { DoctorAppointmentLinks } from '$modules/doctor-dashboard/ui/appointment';
import type { DoctorCalendarLinks } from '$modules/doctor-dashboard/ui/calendar';
import type { DoctorMoveLinks } from '$modules/doctor-dashboard/ui/move';
import type { DoctorNewLinks } from '$modules/doctor-dashboard/ui/new';
import type { DoctorReasonLinks } from '$modules/doctor-dashboard/ui/reason';
import type { TillAppointmentReceiptLinks } from '$modules/till/ui/appointment-receipt';
import {
	doctorConversationPath,
	doctorNewConversationPath,
	doctorNewConversationSearch
} from '$modules/messages/lib/paths';
import type { DoctorCalendarScreenData } from '../types';

/**
 * Wave 5.3 · screen 90 «Ημερολόγιο» (D-W53-82 … 84; `/doctor/calendar[/new|/<id>[/<step>]]`): the page the route names, its
 * language, and every address it leads to — in the page's language and resolved here (a module knows no route): the
 * calendar with another view, day or office (written in place), screen 68 and its steps INSIDE the tab (D-W53-82) with
 * the calendar's state kept for the way back, 72 for the day chosen, and 89 («Ώρες», «Αλλαγή» of a day) with
 * `?from=calendar`, so its way back is the calendar on that day (D-W53-84).
 */
export function useDoctorCalendarScreen(data: () => DoctorCalendarScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const address = $derived(data().address);
	const state = $derived(address.state);
	const calendar = (next: DoctorCalendarState) =>
		`${href(doctorCalendarPath)}${doctorCalendarSearch(next)}`;
	const appointment = (appointmentId: string) =>
		`${href(doctorCalendarAppointmentPath(appointmentId))}${doctorCalendarSearch(state)}`;

	const links = $derived<DoctorCalendarLinks>({
		calendar,
		appointment,
		newAppointment: (date) =>
			`${href(doctorCalendarNewPath)}${doctorCalendarSearch({ ...state, date: date ?? state.date })}`,
		hours: `${href(doctorHoursPath)}${doctorCalendarReturnSearch(state)}`,
		day: (officeId, date) =>
			`${href(doctorHoursPagePath(officeId, { view: 'date', date }))}${doctorCalendarReturnSearch({ ...state, date })}`,
		// 🔴 D-W53-85.7: «Αλλαγή» of an office without hours — its hours (89), never one day of a week it does not have.
		office: (officeId, date) =>
			`${href(doctorHoursOfficePath(officeId))}${doctorCalendarReturnSearch({ ...state, date })}`
	});
	const openId = $derived(address.view === 'appointment' ? address.appointmentId : '');
	const step = (appointmentId: string, name: Parameters<DoctorAppointmentLinks['step']>[0]) =>
		`${href(doctorCalendarAppointmentStepPath(appointmentId, name))}${doctorCalendarSearch(state)}`;
	// 🔴 D-W53-82: screen 68 inside the tab — «‹» back to the calendar as it was, its steps under the calendar too.
	const appointmentLinks = $derived<DoctorAppointmentLinks>({
		back: calendar(state),
		conversation: (conversationId) => href(doctorConversationPath(conversationId)),
		newConversation: (patient) =>
			`${href(doctorNewConversationPath)}${doctorNewConversationSearch(patient)}`,
		step: (name) => step(openId, name),
		patient: (key) => href(doctorPatientPath(key)),
		review: (ratingId) => `${href(doctorReviewsPath)}${doctorReviewsSearch({ reviewId: ratingId })}`
	});
	const stepLinks = $derived<DoctorMoveLinks>({ appointment: appointment(openId) });
	const reasonLinks = $derived<DoctorReasonLinks>({
		appointment: appointment(openId),
		time: step(openId, 'time')
	});
	// 🔴 D-W53-84: 72 opened from the calendar goes back to it, and opens what it booked inside the tab.
	const newLinks = $derived<DoctorNewLinks>({ back: calendar(state), appointment });

	return {
		get locale() {
			return locale;
		},
		get address() {
			return address;
		},
		get links() {
			return links;
		},
		get appointmentLinks() {
			return appointmentLinks;
		},
		get stepLinks() {
			return stepLinks;
		},
		get reasonLinks() {
			return reasonLinks;
		},
		get newLinks() {
			return newLinks;
		},
		/** 🔴 D-W62-G8 (screen 117): the appointment's «Απόδειξη» — 107 of its receipt, 115 of its issued document. */
		get receiptLinks(): TillAppointmentReceiptLinks {
			return {
				cart: (cartId) => href(doctorTillSaleCartPath(cartId)),
				done: (documentId) => href(doctorTillSaleDonePath(documentId))
			};
		},
		/** A choice of the calendar, written into the address in place (no step of the history, no scroll). */
		choose(next: DoctorCalendarState) {
			// The calendar's own address, already resolved in the page's language above.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			return goto(calendar(next), { replaceState: true, noScroll: true, keepFocus: true });
		}
	};
}
