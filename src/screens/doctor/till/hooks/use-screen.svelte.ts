import { createQuery } from '@tanstack/svelte-query';
import type { Pathname } from '$app/types';
import { browser } from '$app/environment';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { readTillOffice, writeTillOffice } from '$shared/storage/till-office-storage';
import { doctorOfficeCardsQuery } from '$modules/doctor-dashboard/api/offices';
import { doctorOfficePlace } from '$modules/doctor-dashboard/lib/offices';
import {
	doctorAccountPath,
	doctorTillAttentionPath,
	doctorTillDevicesPath,
	doctorTillDocumentFixPath,
	doctorTillDocumentPath,
	doctorTillDocumentRefundPath,
	doctorTillPayPath,
	doctorTillReportsPath,
	doctorTillReportsSearch,
	doctorTillSaleCartPath,
	doctorTillSaleRunPath,
	doctorTillSeriesOfficeSearch,
	doctorTillSeriesPath,
	doctorTillSettingsSectionPath,
	doctorTillSetupPath,
	type DoctorTillSettingsSection
} from '$modules/doctor-dashboard/lib/paths';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillSettingsSectionId } from '$modules/till/lib/settings';
import type { TillHomeLinks } from '$modules/till/ui/home';

/** Each section of the till's register and the word of its address (the doctor's paths): one each way, none missing. */
const ADDRESS_OF: Record<TillSettingsSectionId, DoctorTillSettingsSection> = {
	business: 'business',
	offices: 'offices',
	provider: 'provider',
	series: 'series',
	items: 'items',
	pay: 'pay',
	terminals: 'terminals',
	devices: 'devices',
	look: 'look',
	delivery: 'delivery'
};

/**
 * Wave 6.1 · screen 96 «Ταμείο» (D-W61-B5; `/doctor/till`): the page's language and what only the screen may compose from two
 * modules (D-W61-03, the `till-settings` screen's way):
 * - the addresses — «Συνέχεια ρύθμισης» the first set-up (97), each row its section of «Ρυθμίσεις ταμείου», «Σειρές
 *   παραστατικών» and 🔴 (D-W62-15) «Τρόποι πληρωμής» with the office in their search, «Λογαριασμός γιατρού» (94); 🔴
 *   D-W62-ED: 107 of a receipt and 113 / 114 of a payment; rewritten by D-W64-2E: of 6.4 a document's page (131);
 * - the doctor's offices (screen 86's read) as the till takes them;
 * - 🔴 U-251.3 (3) · D-W61-B5: the office of THIS device — the browser's memory, read once in the browser, written by a
 *   choice and by nothing else; the server is never told (nothing is written on opening, nor by a choice).
 */
export function useDoctorTillScreen() {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);

	const offices = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	const places = $derived<TillOfficePlace[] | null>(
		offices.data ? offices.data.map(doctorOfficePlace) : null
	);

	// Read in the browser only; the server render has no offices yet, so nothing it draws depends on this.
	let remembered = $state<string | null>(browser ? readTillOffice() : null);

	const links = $derived<TillHomeLinks>({
		setup: href(doctorTillSetupPath),
		section: (id) => href(doctorTillSettingsSectionPath(ADDRESS_OF[id])),
		seriesOffice: (id) => `${href(doctorTillSeriesPath)}${doctorTillSeriesOfficeSearch(id)}`,
		payOffice: (id) => `${href(doctorTillPayPath)}${doctorTillSeriesOfficeSearch(id)}`,
		account: href(doctorAccountPath),
		// 🔴 D-W62-ED: 107 of a receipt and 113 / 114 of a payment — the sale's addresses.
		cart: (cartId) => href(doctorTillSaleCartPath(cartId)),
		run: (cartId, attemptId) => href(doctorTillSaleRunPath(cartId, attemptId)),
		// 🔴 D-W64-2E: a document's page (screen 131), from a row of 130 and from «Τελευταίες αποδείξεις».
		document: (documentId) => href(doctorTillDocumentPath(documentId)),
		// 🔴 w64-w5b (D-W64-5A): «Διόρθωση» of a refused receipt of «Θέλουν προσοχή» ⇒ 134.
		fix: (documentId) => href(doctorTillDocumentFixPath(documentId)),
		// 🔴 D-W64-6A · D-W64-67 (screen 135): «Όλα τα «Θέλουν προσοχή»», a refund's 133, «Συσκευές και εκτυπωτές» (124)
		// with the office of the row in its search.
		attention: href(doctorTillAttentionPath),
		refund: (documentId, attemptId) => href(doctorTillDocumentRefundPath(documentId, attemptId)),
		devices: (officeId) =>
			officeId
				? `${href(doctorTillDevicesPath)}${doctorTillSeriesOfficeSearch(officeId)}`
				: href(doctorTillDevicesPath),
		// 🔴 D-W64-86 (screen 137): «Αναφορές» — of 96 its month, of 130's period its own days and office.
		reports: href(doctorTillReportsPath),
		reportsOf: (address) => `${href(doctorTillReportsPath)}${doctorTillReportsSearch(address)}`
	});

	return {
		get locale() {
			return locale;
		},
		get links() {
			return links;
		},
		/** The doctor's offices as the till takes them (`null` on their way). */
		get places() {
			return places;
		},
		get placesFailed() {
			return offices.isError && offices.data === undefined;
		},
		/** 🔴 U-251.3 (3): the office this device remembers (`null` none). */
		get office() {
			return remembered;
		},
		retryPlaces() {
			void offices.refetch();
		},
		/** 🔴 D-W61-B5: another office chosen — this device's memory alone. */
		pickOffice(officeId: string) {
			remembered = officeId;
			writeTillOffice(officeId);
		}
	};
}
