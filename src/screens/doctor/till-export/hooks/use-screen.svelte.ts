import { untrack } from 'svelte';
import { createQuery } from '@tanstack/svelte-query';
import type { Pathname } from '$app/types';
import { browser } from '$app/environment';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { doctorOfficeCardsQuery } from '$modules/doctor-dashboard/api/offices';
import { doctorOfficePlace } from '$modules/doctor-dashboard/lib/offices';
import {
	doctorTillAttentionPath,
	doctorTillReportsPath,
	readDoctorTillExportSearch
} from '$modules/doctor-dashboard/lib/paths';
import type { TillExportAddress } from '$modules/till/lib/export';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillExportLinks } from '$modules/till/ui/export';

/**
 * Wave 6.4 · screen 138 «Εξαγωγή για τον λογιστή» (D-W64-96; `/doctor/till-export`): the page's language and what only the
 * screen may compose from two modules (D-W61-03, 137's way) —
 * - 🔴 D-W64-93 · D-W64-96 · U-65.6: what the search asks for (a period's word, its two days, one office: 137's month, the
 *   link of 136's lines and emails), read as the page opens;
 * - the addresses: 137 (the way back opened directly) and 135 («Θέλουν προσοχή» of what waits);
 * - the doctor's offices (screen 86's read) as the till takes them.
 */
export function useDoctorTillExportScreen() {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);

	const address = untrack<TillExportAddress>(() =>
		readDoctorTillExportSearch(page.url.searchParams)
	);

	const offices = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	const places = $derived<TillOfficePlace[] | null>(
		offices.data ? offices.data.map(doctorOfficePlace) : null
	);

	const links = $derived<TillExportLinks>({
		reports: href(doctorTillReportsPath),
		attention: href(doctorTillAttentionPath)
	});

	return {
		get locale() {
			return locale;
		},
		get links() {
			return links;
		},
		get address() {
			return address;
		},
		/** The doctor's offices as the till takes them (`null` on their way). */
		get places() {
			return places;
		}
	};
}
