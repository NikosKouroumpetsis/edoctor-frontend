import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { deLocalizeHref, localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { readOtpFailure } from '$modules/auth/lib/failures';
import { phoneNumberOf, phoneNumberShown } from '$modules/auth/lib/identifier';
import { doctorPath } from '$modules/backoffice/lib/paths';
import { DOCTOR_ONBOARDING_PATH } from '$modules/doctor-onboarding/lib/steps';
import type { DoctorOnboardingContext } from '$modules/doctor-onboarding/ui/steps';
import type { BackofficeRegistrationScreenData } from '../types';

/**
 * Wave 7.2 · screen 150 (`/backoffice/doctors/<id>/registration/**`): the doctor's own sign-up, walked by the team — the same
 * context as the doctor's screen composes (`screens/doctor/onboarding`), with every address of the sign-up under the
 * doctor's card. 🔴 The ONE place that maps them is `pathOf`, given to the pages as their `href`.
 */
export function useBackofficeRegistrationScreen(data: () => BackofficeRegistrationScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const base = $derived(doctorPath(data().doctorId, 'registration'));
	const resolved = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const pathOf = (path: string) =>
		path === DOCTOR_ONBOARDING_PATH || path.startsWith(`${DOCTOR_ONBOARDING_PATH}/`)
			? `${base}${path.slice(DOCTOR_ONBOARDING_PATH.length)}`
			: path;
	const href = (path: string) => resolved(pathOf(path));
	const cardHref = $derived(resolved(doctorPath(data().doctorId)));
	return {
		get locale() {
			return locale;
		},
		get doctorId() {
			return data().doctorId;
		},
		get screen() {
			return data().screen;
		},
		get cardHref() {
			return cardHref;
		},
		pathOf,
		/** Whether an address is still a step of this doctor's sign-up. */
		isInside(url: URL) {
			const path = deLocalizeHref(url.pathname);
			return path === base || path.startsWith(`${base}/`);
		},
		get context(): DoctorOnboardingContext {
			return {
				locale,
				href,
				helpHref: href('/help'),
				homeHref: cardHref,
				profileHref: cardHref,
				behalf: { cardHref },
				readCodeFailure: readOtpFailure,
				toPhoneNumber: phoneNumberOf,
				showPhoneNumber: phoneNumberShown
			};
		}
	};
}
