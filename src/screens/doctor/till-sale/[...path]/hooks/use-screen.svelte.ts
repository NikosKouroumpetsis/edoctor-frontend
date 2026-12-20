import { createInfiniteQuery, createQuery } from '@tanstack/svelte-query';
import type { Pathname } from '$app/types';
import { browser } from '$app/environment';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { useDebouncedValue } from '$shared/lib/debounce';
import { isUuid } from '$shared/lib/ids';
import { readServerNow } from '$shared/lib/server-clock';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { doctorOfficeCardsQuery } from '$modules/doctor-dashboard/api/offices';
import { doctorPatientsQuery } from '$modules/doctor-dashboard/api/patients';
import { clampDoctorPatientSearch } from '$modules/doctor-dashboard/lib/new';
import { doctorOfficePlace } from '$modules/doctor-dashboard/lib/offices';
import { buildDoctorPatientListRow } from '$modules/doctor-dashboard/lib/patients';
import {
	doctorTillDocumentFixPath,
	doctorTillPath,
	doctorTillSaleAddPath,
	doctorTillSaleCartPath,
	doctorTillSaleCustomerPath,
	doctorTillSaleDonePath,
	doctorTillSaleLinePath,
	doctorTillSalePayPath,
	doctorTillSaleRunPath,
	doctorTillSettingsSectionPath
} from '$modules/doctor-dashboard/lib/paths';
import { TILL_SALE_CUSTOMER_SEARCH_DEBOUNCE_MS } from '$modules/till/config';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import { tillSaleHeldAddress } from '$modules/till/lib/sale-fail';
import {
	tillSaleCustomerSearch,
	type TillSaleCustomerTab,
	type TillSalePatientChoice
} from '$modules/till/lib/sale-customer';
import type { TillSaleDoneLinks } from '$modules/till/ui/done';
import type { TillSaleRunLinks } from '$modules/till/ui/run';
import type { TillSaleAddTab, TillSaleLinks, TillSalePatients } from '$modules/till/ui/sale';
import type { DoctorTillSaleScreenData } from '../types';

/**
 * Screens 107 … 109, 111 «Πελάτης», 112 «Πληρωμή», 113 «Κάρτα σε εξέλιξη», 114 «Η πληρωμή δεν ολοκληρώθηκε» and 115
 * «Εκδόθηκε» (D-W62-66, 75, 84, A7, B7, C5, D4, E4): the page's language, the receipt (and 113 / 114's payment, with 🔴
 * D-W62-D4 `?from` — another receipt's uuid alone; 115's issued document instead of a receipt) and the page the address
 * names, the addresses only the screen composes in that language, the
 * doctor's offices and 🔴 D-W62-A8 the doctor's patients (73's read, never for the till's licence alone, D-W62-45) as the
 * till takes them. Nothing is written.
 */
export function useDoctorTillSaleScreen(data: () => DoctorTillSaleScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);

	const offices = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	const places = $derived<TillOfficePlace[] | null>(
		offices.data ? offices.data.map(doctorOfficePlace) : null
	);
	// 🔴 D-W62-E4: 115 names an issued document and no receipt of a sale — the sale's addresses are never drawn there.
	const address = $derived(data().address);
	const cartId = $derived(address.page === 'done' ? '' : address.cartId);
	const documentId = $derived(address.page === 'done' ? address.documentId : null);
	const doneLinks = $derived<TillSaleDoneLinks>({
		till: href(doctorTillPath),
		cart: (newCartId: string) => href(doctorTillSaleCartPath(newCartId)),
		// 🔴 w64-w5b (D-W64-5A): «Διόρθωση» of a refused receipt ⇒ 134.
		fix: (issuedId: string) => href(doctorTillDocumentFixPath(issuedId))
	});
	const from = $derived.by(() => {
		const id = page.url.searchParams.get('from');
		return id && isUuid(id) ? id : null;
	});
	const links = $derived.by((): TillSaleLinks => {
		const add = href(doctorTillSaleAddPath(cartId));
		const customer = href(doctorTillSaleCustomerPath(cartId));
		return {
			customer,
			customerBusiness: `${customer}?tab=business`,
			customerNew: href(doctorTillSaleCustomerPath(cartId, 'new')),
			pay: href(doctorTillSalePayPath(cartId)),
			till: href(doctorTillPath),
			provider: href(doctorTillSettingsSectionPath('provider')),
			// 🔴 D-W63-52: «Αποστολή με email και SMS» (128), from 112's «Αυτή η συσκευή δεν τυπώνει…».
			delivery: href(doctorTillSettingsSectionPath('delivery')),
			cart: href(doctorTillSaleCartPath(cartId)),
			add,
			amount: `${add}?tab=amount`,
			series: href(doctorTillSettingsSectionPath('series')),
			line: (lineNumber: number) => href(doctorTillSaleLinePath(cartId, lineNumber)),
			run: (attemptId: string) => href(doctorTillSaleRunPath(cartId, attemptId)),
			// 🔴 D-W62-EC: 115 of the issued document, once 112 / 113 / 114 end in «Εκδόθηκε».
			done: (issuedId: string) => href(doctorTillSaleDonePath(issuedId)),
			// 🔴 D-W62-D4: the earlier payment that holds the terminal, with this receipt as `?from`.
			held: (heldCartId: string, attemptId: string) =>
				tillSaleHeldAddress(href(doctorTillSaleRunPath(heldCartId, attemptId)), cartId)
		};
	});
	const runLinks = $derived<TillSaleRunLinks>({
		...links,
		fromPay: from ? href(doctorTillSalePayPath(from)) : null
	});
	const tab = $derived<TillSaleAddTab>(
		page.url.searchParams.get('tab') === 'amount' ? 'amount' : 'items'
	);
	const customerTab = $derived<TillSaleCustomerTab>(
		page.url.searchParams.get('tab') === 'business' ? 'business' : 'private'
	);

	const standing = getDoctorStandingOptional();
	const marketplace = $derived((standing?.kind ?? 'none') === 'doctor');
	let patientTyped = $state('');
	const patientWords = useDebouncedValue(
		() => tillSaleCustomerSearch(clampDoctorPatientSearch(patientTyped)),
		TILL_SALE_CUSTOMER_SEARCH_DEBOUNCE_MS
	);
	const patientsRead = createInfiniteQuery(() => ({
		...doctorPatientsQuery(patientWords.current),
		enabled:
			browser && marketplace && data().address.page === 'customer' && customerTab === 'private'
	}));
	const patientFacts = $derived({ data: patientsRead.data, isError: patientsRead.isError });
	const choices = $derived.by((): TillSalePatientChoice[] => {
		const now = readServerNow();
		return (patientFacts.data?.pages[0]?.items ?? []).map((row) => ({
			key: row.key,
			name: buildDoctorPatientListRow(row, now, locale).name,
			nextAt: row.next?.startTime ?? null,
			arrived: row.next?.arrived === true,
			lastVisitAt: row.visits.lastAt
		}));
	});
	const patients: TillSalePatients = {
		get typed() {
			return patientTyped;
		},
		get words() {
			return patientWords.current;
		},
		get state() {
			if (patientFacts.data !== undefined) return 'ready';
			return patientFacts.isError ? 'failed' : 'loading';
		},
		get choices() {
			return choices;
		},
		search(typed) {
			patientTyped = clampDoctorPatientSearch(typed);
		},
		retry() {
			void patientsRead.refetch();
		}
	};

	return {
		get locale() {
			return locale;
		},
		get cartId() {
			return cartId;
		},
		get page() {
			return data().address.page;
		},
		/** 🔴 D-W62-84: the line 109 shows (`null` on 107 / 108). */
		get lineNumber() {
			const address = data().address;
			return address.page === 'line' ? address.lineNumber : null;
		},
		/** 🔴 D-W62-C5: the payment 113 shows (`null` on every other page of the sale). */
		get attemptId() {
			const address = data().address;
			return address.page === 'run' ? address.attemptId : null;
		},
		/** 🔴 D-W62-E4: the issued receipt 115 shows (`null` on every page of a sale). */
		get documentId() {
			return documentId;
		},
		/** 115's addresses: «Ταμείο» and 107 of a new receipt (D-W62-EA), in the page's language. */
		get doneLinks() {
			return doneLinks;
		},
		/** 🔴 D-W62-D4: `?from` of 114 — the receipt that waits open (a uuid), else none. */
		get from() {
			return from;
		},
		/** 113 / 114's addresses: the sale's, and 112 of `?from`. */
		get runLinks() {
			return runLinks;
		},
		get tab() {
			return tab;
		},
		/** 🔴 D-W62-A7: «Ιδιώτης» or «Επιχείρηση» of 111 (`?tab=business`). */
		get customerTab() {
			return customerTab;
		},
		/** 🔴 D-W62-A8 · D-W62-45: the doctor's patients for «Ιδιώτης» — none for the till's licence alone. */
		get patients() {
			return marketplace ? patients : null;
		},
		get links() {
			return links;
		},
		get places() {
			return places;
		}
	};
}
