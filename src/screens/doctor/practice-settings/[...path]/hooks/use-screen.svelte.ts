import { useQueryClient } from '@tanstack/svelte-query';
import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { phoneNumberOf, phoneNumberShown } from '$modules/auth/lib/identifier';
import { doctorQueryKeys } from '$modules/doctor/api/profile';
import type { DoctorOfficePhoneRule } from '$modules/doctor-dashboard/ui/office-edit';
import { profileReturnSearch, settingsSectionPath } from '$modules/profile/lib/paths';
import type { DoctorPracticeSettingsScreenData } from '../types';

/** 🔴 W8-Σ1 · D-W53-39: the sign-in's own rule for a phone, the sign-up's office's — composed here (module ↛ module). */
const PHONE: DoctorOfficePhoneRule = { compose: phoneNumberOf, show: phoneNumberShown };

/**
 * Wave 5.3 · «Ρυθμίσεις ιατρείου» and its sections (D-W53-02, D-W53-21; `/doctor/practice-settings[/offices[/new[/confirm|
 * /pin]]]`): the page's language and what the route read of the address; the rest is the module's own. 🔴 D-W53-39 / 40
 * (screen 87, `…/offices/<id>[/…]`): and what only the screen may compose from two modules — the sign-in's rule for an
 * office's phone, and a write of an office making the doctor's public page old in the same tab (the `doctor` module's
 * root of reads, `study/w53-web.md` §0 risk 4: its office is kept for ever once read).
 */
export function useDoctorPracticeSettingsScreen(data: () => DoctorPracticeSettingsScreenData) {
	const client = useQueryClient();
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const address = $derived(data().address);
	const calendar = $derived(data().calendar ?? null);
	const fromBooking = $derived(data().fromBooking === true);
	const calendarSyncReturn = $derived(data().calendarSyncReturn ?? null);
	// 🔴 D-W53-92 (screen 91, «Κινητό»): the account's own mobile flow — «Κινητό» of «Προσωπικά στοιχεία» (screen 57), opened
	// with the way back to «Ρυθμίσεις κρατήσεων»; one flow, the profile module's (a module never imports another).
	const accountPhone = $derived(
		`${resolve(localizeHref(settingsSectionPath('personal'), { locale }) as Pathname)}${profileReturnSearch('doctor-booking')}`
	);
	return {
		get locale() {
			return locale;
		},
		get address() {
			return address;
		},
		/** 🔴 D-W53-84: the calendar the hours were opened from, their way back. */
		get calendar() {
			return calendar;
		},
		/** 🔴 D-W53-90: the hours opened from «Ρυθμίσεις κρατήσεων», their way back. */
		get fromBooking() {
			return fromBooking;
		},
		/** 🔴 D-W53-92: «Κινητό» of screen 91 — the account's mobile flow, back to screen 91. */
		get accountPhone() {
			return accountPhone;
		},
		/** 🔴 D-W53-100.3: the return from a provider's consent page to the hub of screen 92, `null` none. */
		get calendarSyncReturn() {
			return calendarSyncReturn;
		},
		phone: PHONE,
		/** An office was written: the public page's reads (the profile, its offices) are read again when next shown. */
		onOfficeWrite() {
			void client.invalidateQueries({ queryKey: doctorQueryKeys.all });
		}
	};
}
