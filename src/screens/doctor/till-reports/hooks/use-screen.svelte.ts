import { untrack } from 'svelte';
import { createQuery } from '@tanstack/svelte-query';
import type { Pathname } from '$app/types';
import { browser } from '$app/environment';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { readTillOffice } from '$shared/storage/till-office-storage';
import { doctorOfficeCardsQuery } from '$modules/doctor-dashboard/api/offices';
import { doctorOfficePlace } from '$modules/doctor-dashboard/lib/offices';
import {
	doctorTillExportPath,
	doctorTillExportSearch,
	doctorTillPath,
	readDoctorTillReportsSearch
} from '$modules/doctor-dashboard/lib/paths';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillReportAddress } from '$modules/till/lib/reports';
import type { TillReportsLinks } from '$modules/till/ui/reports';

/** 🔴 D-W64-88: the heading of 96's «Ραντεβού χωρίς απόδειξη» (`till-home-<id>-title`), where its link lands. */
const UNBILLED_ANCHOR = '#till-home-unbilled-title';

/**
 * Wave 6.4 · screen 137 «Αναφορές» (D-W64-86; `/doctor/till-reports`): the page's language and what only the screen may
 * compose from two modules (D-W61-03, 135's way) —
 * - 🔴 D-W64-86 · U-65.6: what the search asks for (a period's word, its two days, one office), read as the page opens;
 * - the addresses: 96 (the way back opened directly), 96's «Ραντεβού χωρίς απόδειξη» (its section) and 🔴 D-W64-96 138 on a
 *   period («Εξαγωγή για τον λογιστή»);
 * - the doctor's offices (screen 86's read) as the till takes them, and 🔴 U-251.3 the office this device remembers (96's).
 */
export function useDoctorTillReportsScreen() {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);

	const address = untrack<TillReportAddress>(() =>
		readDoctorTillReportsSearch(page.url.searchParams)
	);

	const offices = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	const places = $derived<TillOfficePlace[] | null>(
		offices.data ? offices.data.map(doctorOfficePlace) : null
	);
	// Read in the browser only (96's way): the server render draws no report.
	const remembered = browser ? readTillOffice() : null;

	const links = $derived<TillReportsLinks>({
		till: href(doctorTillPath),
		unbilled: `${href(doctorTillPath)}${UNBILLED_ANCHOR}`,
		export: (search) => `${href(doctorTillExportPath)}${doctorTillExportSearch(search)}`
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
		},
		/** 🔴 U-251.3 (3): the office this device remembers (`null` none). */
		get office() {
			return remembered;
		}
	};
}
