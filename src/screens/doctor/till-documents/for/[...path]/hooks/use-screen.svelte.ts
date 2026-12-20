import { createQuery } from '@tanstack/svelte-query';
import type { Pathname } from '$app/types';
import { browser } from '$app/environment';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { doctorOfficeCardsQuery } from '$modules/doctor-dashboard/api/offices';
import { doctorPatientCardQuery } from '$modules/doctor-dashboard/api/patients';
import { doctorOfficePlace } from '$modules/doctor-dashboard/lib/offices';
import { buildDoctorPatientCard } from '$modules/doctor-dashboard/lib/patients';
import {
	doctorAppointmentPath,
	doctorPatientPath,
	doctorPatientsBusinessPath,
	doctorTillDocumentCreditPath,
	doctorTillDocumentFixPath,
	doctorTillDocumentPath,
	doctorTillDocumentRefundPath,
	doctorTillPath,
	doctorTillPersonPath,
	doctorTillReportsPath,
	doctorTillReportsSearch,
	doctorTillSaleCartPath,
	doctorTillSaleRunPath,
	type DoctorPatientAddressKey
} from '$modules/doctor-dashboard/lib/paths';
import type { TillDocumentPatient } from '$modules/till/api/issued';
import { tillCustomerCardQuery } from '$modules/till/api/traders';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillDocumentPageLinks } from '$modules/till/ui/document';
import type { TillPersonLinks } from '$modules/till/ui/person';
import type { DoctorTillPersonScreenData } from '../types';

/** 🔴 D-W64-27: a patient of a document as «Οι ασθενείς μου» (73) addresses it — the account, its relative, the record. */
function patientKeyOf(patient: TillDocumentPatient) {
	if (patient.kind === 'record') return { kind: 'record' as const, id: patient.patientId };
	return patient.relativeId
		? { kind: 'relative' as const, id: patient.relativeId }
		: { kind: 'account' as const, id: patient.patientId };
}

/**
 * Wave 6.4 · screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση» (D-W64-A8; `/doctor/till-documents/for/<kind>/<id>
 * [/<documentId>]`): the page's language, whom the address names and the document it opens, and what only the screen may
 * compose from two modules (D-W61-03): 🔴 the person's NAME from its card's read — 73's for a patient (only with the
 * marketplace, D-W64-K1), 119's for a business — never from the address; the card «‹» goes back to; the list's addresses;
 * 131's addresses (as screen 131's: the patient's card and the appointment only with the marketplace); and the doctor's
 * offices. Nothing is written.
 */
export function useDoctorTillPersonScreen(data: () => DoctorTillPersonScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const person = $derived(data().person);

	const offices = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	const places = $derived<TillOfficePlace[]>(
		offices.data ? offices.data.map(doctorOfficePlace) : []
	);

	const standing = getDoctorStandingOptional();
	const marketplace = $derived((standing?.kind ?? 'none') === 'doctor');

	// 🔴 D-W64-A8: the name from the card's own read (the cache 73 / 119 just filled, else read by id).
	const patientKey = $derived<DoctorPatientAddressKey | null>(
		person.kind === 'business' ? null : { kind: person.kind, id: person.id }
	);
	const patientRead = createQuery(() => ({
		...doctorPatientCardQuery(patientKey ?? { kind: 'account', id: '' }),
		enabled: browser && patientKey !== null && marketplace
	}));
	const businessRead = createQuery(() => ({
		...tillCustomerCardQuery(person.kind === 'business' ? person.id : ''),
		enabled: browser && person.kind === 'business'
	}));
	// 🔴 Every field the page needs is READ every time (66's gotcha).
	const names = $derived({ patient: patientRead.data, business: businessRead.data });
	const name = $derived.by((): string | null => {
		if (person.kind === 'business') return names.business?.name ?? null;
		const facts = names.patient;
		return facts ? buildDoctorPatientCard(facts, readServerNow(), locale).name || null : null;
	});

	const card = $derived(
		person.kind === 'business'
			? href(doctorPatientsBusinessPath(person.id))
			: href(doctorPatientPath({ kind: person.kind, id: person.id }))
	);
	const links = $derived<TillPersonLinks>({
		list: href(doctorTillPersonPath(person)),
		document: (documentId) => href(doctorTillPersonPath(person, documentId))
	});
	const documentLinks = $derived<TillDocumentPageLinks>({
		till: href(doctorTillPath),
		reportsOf: (address) => `${href(doctorTillReportsPath)}${doctorTillReportsSearch(address)}`,
		cart: (cartId) => href(doctorTillSaleCartPath(cartId)),
		document: (documentId) => href(doctorTillDocumentPath(documentId)),
		credit: (documentId) => href(doctorTillDocumentCreditPath(documentId)),
		payment: (cartId, attemptId) => href(doctorTillSaleRunPath(cartId, attemptId)),
		refund: (documentId, attemptId) => href(doctorTillDocumentRefundPath(documentId, attemptId)),
		fix: (documentId) => href(doctorTillDocumentFixPath(documentId)),
		customer: (traderId) => href(doctorPatientsBusinessPath(traderId)),
		patient: marketplace ? (patient) => href(doctorPatientPath(patientKeyOf(patient))) : null,
		appointment: marketplace ? (appointmentId) => href(doctorAppointmentPath(appointmentId)) : null
	});

	return {
		get locale() {
			return locale;
		},
		/** Whom the documents are for: a kind and a server id. */
		get person() {
			return person;
		},
		/** The document the address opens (`null` none). */
		get documentId() {
			return data().documentId;
		},
		/** The person's name from its card (`null` on its way, or a patient to a doctor without the marketplace). */
		get name() {
			return name;
		},
		/** The card the documents are of (73 / 119), «‹» «Πίσω στην καρτέλα». */
		get card() {
			return card;
		},
		get links() {
			return links;
		},
		get documentLinks() {
			return documentLinks;
		},
		/** The doctor's offices as the till takes them (`[]` on their way). */
		get places() {
			return places;
		}
	};
}
