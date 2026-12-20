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
	doctorTillDevicesPath,
	doctorTillDocumentFixPath,
	doctorTillDocumentPath,
	doctorTillDocumentRefundPath,
	doctorTillPath,
	doctorTillSaleRunPath,
	doctorTillSeriesOfficeSearch,
	doctorTillSettingsSectionPath
} from '$modules/doctor-dashboard/lib/paths';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillAttentionLinks } from '$modules/till/ui/attention';

/**
 * Wave 6.4 · screen 135 «Θέλουν προσοχή» (D-W64-6A; `/doctor/till-attention`): the page's language and what only the
 * screen may compose from two modules (D-W61-03, 96's way) — the addresses (96, 135 itself, 101, 124 with an office in
 * its search, 131, 134, 113 / 114, 133) and the doctor's offices (screen 86's read, as 96 takes them).
 */
export function useDoctorTillAttentionScreen() {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);

	const offices = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	const places = $derived<TillOfficePlace[] | null>(
		offices.data ? offices.data.map(doctorOfficePlace) : null
	);

	const links = $derived<TillAttentionLinks>({
		till: href(doctorTillPath),
		attention: href(doctorTillAttentionPath),
		provider: href(doctorTillSettingsSectionPath('provider')),
		devices: (officeId) =>
			officeId
				? `${href(doctorTillDevicesPath)}${doctorTillSeriesOfficeSearch(officeId)}`
				: href(doctorTillDevicesPath),
		document: (documentId) => href(doctorTillDocumentPath(documentId)),
		fix: (documentId) => href(doctorTillDocumentFixPath(documentId)),
		run: (cartId, attemptId) => href(doctorTillSaleRunPath(cartId, attemptId)),
		refund: (documentId, attemptId) => href(doctorTillDocumentRefundPath(documentId, attemptId))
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
		}
	};
}
