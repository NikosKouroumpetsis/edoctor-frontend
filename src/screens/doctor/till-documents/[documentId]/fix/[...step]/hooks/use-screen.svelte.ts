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
	doctorTillDocumentFixPath,
	doctorTillDocumentPath,
	doctorTillPath,
	doctorTillReportsPath,
	doctorTillReportsSearch
} from '$modules/doctor-dashboard/lib/paths';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillFixLinks } from '$modules/till/ui/fix';
import type { DoctorTillFixScreenData } from '../types';

/**
 * Wave 6.4 · screen 134 «Διόρθωση απορριφθέντος» (D-W64-5A; `/doctor/till-documents/<documentId>/fix[/customer[/new]]`):
 * the page's language, the document's id and the page the address names, and what only the screen may compose from two
 * modules (D-W61-03) — the addresses in that language («Ταμείο» of the list's pill, a document's 131, its «Διόρθωση» and
 * «Άλλος πελάτης» / «Νέος πελάτης με ΑΦΜ») and the doctor's offices (screen 86's read) as the till takes them. Nothing is
 * written here.
 */
export function useDoctorTillFixScreen(data: () => DoctorTillFixScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);

	const offices = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	const places = $derived<TillOfficePlace[]>(
		offices.data ? offices.data.map(doctorOfficePlace) : []
	);

	const links = $derived<TillFixLinks>({
		till: href(doctorTillPath),
		// 🔴 D-W64-8C (w64-w8b Ε2): «Αναφορές» of the list's period total beside this page (from 1128).
		reportsOf: (address) => `${href(doctorTillReportsPath)}${doctorTillReportsSearch(address)}`,
		document: (documentId) => href(doctorTillDocumentPath(documentId)),
		fix: (documentId, step) => href(doctorTillDocumentFixPath(documentId, step))
	});

	return {
		get locale() {
			return locale;
		},
		get documentId() {
			return data().documentId;
		},
		get step() {
			return data().step;
		},
		get links() {
			return links;
		},
		/** The doctor's offices as the till takes them (`[]` on their way). */
		get places() {
			return places;
		}
	};
}
