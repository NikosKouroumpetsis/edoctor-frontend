import { untrack } from 'svelte';
import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import type { Pathname } from '$app/types';
import { browser } from '$app/env';
import { afterNavigate, goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { phoneNumberShown } from '$modules/auth/lib/identifier';
import { doctorQueryKeys } from '$modules/doctor/api/profile';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { doctorOfficeCardsQuery, doctorOfficeQuery } from '$modules/doctor-dashboard/api/offices';
import { doctorOfficePlace } from '$modules/doctor-dashboard/lib/offices';
import { doctorTillPath, doctorTillSettingsPath } from '$modules/doctor-dashboard/lib/paths';
import { doctorHomePath } from '$modules/doctor-dashboard/lib/till-only';
import { tillIssuerQuery } from '$modules/till/api/issuer';
import { tillBusinessPrefill } from '$modules/till/lib/business';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillSetupLinks } from '$modules/till/ui/setup';

/**
 * Wave 6.1 · screen 97 «Οδηγός πρώτης ρύθμισης» (D-W61-A6; `/doctor/till-setup`): the page's language and what only the screen
 * may compose from two modules (D-W61-03, the `till-settings` screen's way):
 * - the addresses — «Βοήθεια» (the help centre, as the sign-up's), «Στο ταμείο» (screen 96's tab, D-W61-AD), the mark's home
 *   (the doctor's, `doctorHomePath`), and no «Νέα απόδειξη» while the web has no receipt (D-W61-08, 6.2 brings it);
 * - «Αποθήκευση και έξοδος» / «Έξοδος»: back to the page of the site the doctor came from, else «Στο ταμείο»;
 * - 🔴 D-W61-A6: an ended licence opens «Ρυθμίσεις ταμείου» (98) in the wizard's place (it reads, it changes nothing);
 * - 🔴 U-250.2 the first time (no issuer yet), never for the till's licence alone (U-250.3): the name and the specialty of the
 *   standing's card and the main office's phone, as «Στοιχεία επιχείρησης» takes them;
 * - 🔴 D-W61-A8: the doctor's offices (screen 86's read) as the till takes them;
 * - a write of the till makes the doctor's readiness old; a till added makes the public page's reads old.
 */
export function useDoctorTillSetupScreen() {
	const client = useQueryClient();
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);

	const standing = getDoctorStandingOptional();
	const tillOnly = $derived(standing?.tillOnly ?? false);
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	const card = $derived(standing?.card ?? null);

	// 🔴 D-W61-A6: an ended licence reads, it never sets up — «Ρυθμίσεις ταμείου» in the wizard's place.
	$effect(() => {
		if (!readOnly || !standing?.known) return;
		untrack(() => void goto(href(doctorTillSettingsPath), { replace: true }));
	});

	let cameFromSite = false;
	afterNavigate(({ from, shallow }) => {
		if (from && !shallow) cameFromSite = true;
	});

	const issuer = createQuery(() => ({
		...tillIssuerQuery(),
		enabled: browser && !tillOnly && !readOnly
	}));
	const firstTime = $derived(!tillOnly && issuer.data === null);
	const offices = createQuery(() => ({
		...doctorOfficeCardsQuery(),
		enabled: browser && !readOnly
	}));
	const mainOffice = $derived.by(() => {
		const cards = offices.data ?? [];
		return cards.find((office) => office.isPrimary) ?? cards[0] ?? null;
	});
	const phoneOf = $derived(firstTime ? (mainOffice?.id ?? null) : null);
	const office = createQuery(() => ({
		...doctorOfficeQuery(phoneOf ?? ''),
		enabled: browser && phoneOf !== null
	}));
	const phone = $derived(office.data?.phone ? phoneNumberShown(office.data.phone) : null);
	const prefill = $derived(
		tillOnly
			? null
			: tillBusinessPrefill({
					firstName: card?.firstName ?? null,
					lastName: card?.lastName ?? null,
					specialty: card?.specialtyName ?? null,
					phone
				})
	);
	const places = $derived<TillOfficePlace[] | null>(
		offices.data ? offices.data.map(doctorOfficePlace) : null
	);
	const links = $derived<TillSetupLinks>({
		help: href('/help'),
		till: href(doctorTillPath),
		newReceipt: null
	});

	return {
		get locale() {
			return locale;
		},
		get links() {
			return links;
		},
		/** The mark of the steps' top bar from 744: the doctor's home (his «Μενού» with the till's licence alone). */
		get homeHref() {
			return href(doctorHomePath(standing?.kind ?? 'doctor'));
		},
		/** An ended licence: nothing is drawn while «Ρυθμίσεις ταμείου» opens. */
		get readOnly() {
			return readOnly;
		},
		/** 🔴 U-250.2: the profile's values of the first time; `null` for the till's licence alone. */
		get prefill() {
			return prefill;
		},
		get specialty() {
			return tillOnly ? null : (card?.specialtyName ?? null);
		},
		get places() {
			return places;
		},
		get placesFailed() {
			return offices.isError && offices.data === undefined;
		},
		retryPlaces() {
			void offices.refetch();
		},
		/** Back to the page of the site the doctor came from; opened from outside, «Στο ταμείο». */
		leave() {
			if (cameFromSite) {
				history.back();
				return;
			}
			// The address, already resolved above in the page's language.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(links.till, { replace: true });
		},
		/** A write of the till: the doctor's readiness (and a till added: the public page's reads) is read again. */
		onWrite() {
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.readiness() });
			void client.invalidateQueries({ queryKey: doctorQueryKeys.all });
		}
	};
}
