import { createQuery } from '@tanstack/svelte-query';
import type { Pathname } from '$app/types';
import { browser } from '$app/environment';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { doctorOfficeCardsQuery } from '$modules/doctor-dashboard/api/offices';
import { doctorOfficePlace } from '$modules/doctor-dashboard/lib/offices';
import {
	doctorAppointmentPath,
	doctorPatientPath,
	doctorPatientsBusinessPath,
	doctorTillDocumentCreditPath,
	doctorTillDocumentFixPath,
	doctorTillDocumentPath,
	doctorTillDocumentRefundPath,
	doctorTillPath,
	doctorTillReportsPath,
	doctorTillReportsSearch,
	doctorTillSaleCartPath,
	doctorTillSaleRunPath
} from '$modules/doctor-dashboard/lib/paths';
import type { TillDocumentPatient } from '$modules/till/api/issued';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillDocumentPageLinks } from '$modules/till/ui/document';
import type { DoctorTillDocumentScreenData } from '../types';

/** 🔴 D-W64-27: a patient of a document as «Οι ασθενείς μου» (73) addresses it — the account, its relative, the record. */
function patientKeyOf(patient: TillDocumentPatient) {
	if (patient.kind === 'record') return { kind: 'record' as const, id: patient.patientId };
	return patient.relativeId
		? { kind: 'relative' as const, id: patient.relativeId }
		: { kind: 'account' as const, id: patient.patientId };
}

/**
 * Wave 6.4 · screen 131 «Το παραστατικό» (D-W64-2E, 2H; `/doctor/till-documents/<documentId>`): the page's language, the
 * document's id the address names, and what only the screen may compose from two modules (D-W61-03) — the addresses in
 * that language: «Ταμείο» (96, the list's pill), 107, 113 of the payment that runs, 133 of a credit note's card refund
 * (D-W64-4F), another document, its «Πιστωτικό» (132, D-W64-38), its «Διόρθωση» (134, D-W64-5A), the business (119);
 * 🔴 D-W64-K1 · D-W64-2K (U-324): the patient's card (73) and the appointment (68) only with the marketplace's licence;
 * and the doctor's offices (screen 86's read) as the till takes them. Nothing is written.
 */
export function useDoctorTillDocumentScreen(data: () => DoctorTillDocumentScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);

	const offices = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	const places = $derived<TillOfficePlace[]>(
		offices.data ? offices.data.map(doctorOfficePlace) : []
	);

	const standing = getDoctorStandingOptional();
	const marketplace = $derived((standing?.kind ?? 'none') === 'doctor');

	const links = $derived<TillDocumentPageLinks>({
		till: href(doctorTillPath),
		// 🔴 D-W64-8C (w64-w8b Ε2): «Αναφορές» of the list's period total beside this page (from 1128).
		reportsOf: (address) => `${href(doctorTillReportsPath)}${doctorTillReportsSearch(address)}`,
		cart: (cartId) => href(doctorTillSaleCartPath(cartId)),
		document: (documentId) => href(doctorTillDocumentPath(documentId)),
		// 🔴 D-W64-38: «Έκδοση πιστωτικού» ⇒ 132 of the document.
		credit: (documentId) => href(doctorTillDocumentCreditPath(documentId)),
		payment: (cartId, attemptId) => href(doctorTillSaleRunPath(cartId, attemptId)),
		// 🔴 D-W64-4F: «Δείτε την επιστροφή» of a credit note ⇒ 133 of its card refund.
		refund: (documentId, attemptId) => href(doctorTillDocumentRefundPath(documentId, attemptId)),
		// 🔴 D-W64-5A: «Διόρθωση» of a refused document ⇒ 134.
		fix: (documentId) => href(doctorTillDocumentFixPath(documentId)),
		customer: (traderId) => href(doctorPatientsBusinessPath(traderId)),
		patient: marketplace ? (patient) => href(doctorPatientPath(patientKeyOf(patient))) : null,
		appointment: marketplace ? (appointmentId) => href(doctorAppointmentPath(appointmentId)) : null
	});

	return {
		get locale() {
			return locale;
		},
		get documentId() {
			return data().documentId;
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
