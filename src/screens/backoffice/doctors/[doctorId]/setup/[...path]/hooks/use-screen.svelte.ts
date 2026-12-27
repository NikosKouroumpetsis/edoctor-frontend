import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { m } from '$paraglide/messages.js';
import { deLocalizeHref, localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { phoneNumberOf, phoneNumberShown } from '$modules/auth/lib/identifier';
import { doctorPath } from '$modules/backoffice/lib/paths';
import type { DoctorWorkArea } from '$modules/backoffice/ui/doctor-work';
import { extractParagraphs } from '$modules/doctor/api/profile';
import {
	doctorPracticeSettingsPath,
	doctorProfileAboutPath,
	doctorProfilePath,
	doctorProfileSpecialtyPath,
	doctorSetupPath
} from '$modules/doctor-dashboard/lib/paths';
import type { DoctorOfficePhoneRule } from '$modules/doctor-dashboard/ui/office-edit';
import type { BackofficeSetupScreenData } from '../types';

/** The sign-in's own rule for a phone, as the doctor's screen composes it (module ↛ module). */
const PHONE: DoctorOfficePhoneRule = { compose: phoneNumberOf, show: phoneNumberShown };

/**
 * Wave 7.2 · screen 151 (`/backoffice/doctors/<id>/setup/**`): «Το προφίλ μου» and «Ρυθμίσεις ιατρείου» of a doctor, opened by
 * the team. 🔴 The ONE place that maps their addresses is `pathOf` (`doctorSetupPath`), which the pages read from the visit:
 * what the team has no page for leads to the card, never to `/doctor/…`.
 */
export function useBackofficeSetupScreen(data: () => BackofficeSetupScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const card = $derived(doctorPath(data().doctorId));
	const base = $derived(doctorPath(data().doctorId, 'setup'));
	const resolved = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const pathOf = (path: string) => doctorSetupPath(path, { base, home: card });
	const areas = $derived<DoctorWorkArea[]>([
		{
			key: 'profile',
			label: m.backoffice_setup_profile_title({}, { locale }),
			href: resolved(pathOf(doctorProfilePath)),
			current: data().setup.area === 'profile'
		},
		{
			key: 'practice-settings',
			label: m.doctor_practice_settings_title({}, { locale }),
			href: resolved(pathOf(doctorPracticeSettingsPath)),
			current: data().setup.area === 'practice-settings'
		}
	]);
	return {
		get locale() {
			return locale;
		},
		get doctorId() {
			return data().doctorId;
		},
		get setup() {
			return data().setup;
		},
		get fromBooking() {
			return data().fromBooking;
		},
		get cardHref() {
			return resolved(card);
		},
		get areas() {
			return areas;
		},
		pathOf,
		/** The section under the correction the address names: where the form goes back to. */
		get sectionHref() {
			const { setup } = data();
			const about = setup.area === 'profile' && setup.address.section === 'about';
			return resolved(pathOf(about ? doctorProfileAboutPath : doctorProfileSpecialtyPath));
		},
		isInside(url: URL) {
			const path = deLocalizeHref(url.pathname);
			return path === base || path.startsWith(`${base}/`);
		},
		phone: PHONE,
		readDescription: extractParagraphs
	};
}
