import { createInfiniteQuery, createQuery } from '@tanstack/svelte-query';
import type { Pathname } from '$app/types';
import { browser } from '$app/environment';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import { useDebouncedValue } from '$shared/lib/debounce';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import {
	doctorPatientCardQuery,
	doctorPatientsQuery
} from '$modules/doctor-dashboard/api/patients';
import { DOCTOR_PATIENT_SEARCH_DEBOUNCE_MS } from '$modules/doctor-dashboard/config';
import { clampDoctorPatientSearch } from '$modules/doctor-dashboard/lib/new';
import {
	buildDoctorPatientCard,
	buildDoctorPatientListRow
} from '$modules/doctor-dashboard/lib/patients';
import {
	doctorAppointmentPath,
	doctorAppointmentsSearch,
	doctorMenuPath,
	doctorNewAppointmentPath,
	doctorNewAppointmentSearch,
	doctorPatientPath,
	doctorPatientsBusinessesPath,
	doctorPatientsBusinessPath,
	doctorPatientsBusinessStepPath,
	doctorPatientsNewBusinessPath,
	doctorPatientsPath,
	doctorPatientStepPath,
	doctorTillPersonPath,
	type DoctorPatientAddressKey
} from '$modules/doctor-dashboard/lib/paths';
import type { DoctorMergeLinks } from '$modules/doctor-dashboard/ui/merge';
import type { DoctorPatientLinks } from '$modules/doctor-dashboard/ui/patient';
import type { DoctorPatientsLinks } from '$modules/doctor-dashboard/ui/patients';
import type { DoctorRecordLinks } from '$modules/doctor-dashboard/ui/record';
import { tillCustomerCardQuery } from '$modules/till/api/traders';
import { tillPersonReceiptsShown } from '$modules/till/lib/person';
import {
	TillCustomerMemory,
	type TillCustomerLinkedPatient,
	type TillCustomerLinks,
	type TillCustomerPage,
	type TillCustomerPatientChoice,
	type TillCustomerPatients
} from '$modules/till/ui/customer';
import type { TillCustomersLinks, TillCustomersView } from '$modules/till/ui/customers';
import type { TillPersonLinks } from '$modules/till/ui/person';
import {
	doctorConversationPath,
	doctorNewConversationPath,
	doctorNewConversationSearch
} from '$modules/messages/lib/paths';
import type { DoctorPatientsScreenData } from '../types';

/**
 * Wave 5.1 · screen 73 «Οι ασθενείς μου» (D-W51-73; `/doctor/patients[/<kind>/<id>[/edit|merge]]`): the page the route
 * names, its language, and every address it leads to — in the page's language and resolved here (a module knows no
 * route): «‹» to «Μενού», one card, a record's two screens, an appointment's 68 (with the pill of 67 it lives in),
 * «Νέο ραντεβού» (screen 72 with the patient chosen, `?from=patient`), «Μήνυμα»'s conversation (U-193.1). 🔴 Wave 6.2 ·
 * screen 118 «Πελατολόγιο» (D-W62-44 … 47): the two pills' addresses, «Ασθενείς» and «Επιχειρήσεις».
 */
export function useDoctorPatientsScreen(data: () => DoctorPatientsScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const address = $derived(data().address);
	const openKey = $derived<DoctorPatientAddressKey | null>(
		address.view === 'card' ? address.key : null
	);
	const card = (key: DoctorPatientAddressKey) => href(doctorPatientPath(key));
	const listLinks = $derived<DoctorPatientsLinks>({
		menu: href(doctorMenuPath),
		card,
		newAppointment: href(doctorNewAppointmentPath),
		list: href(doctorPatientsPath),
		businesses: href(doctorPatientsBusinessesPath)
	});
	const cardLinks = $derived<DoctorPatientLinks>({
		back: href(doctorPatientsPath),
		appointment: (appointmentId, section) =>
			`${href(doctorAppointmentPath(appointmentId))}${doctorAppointmentsSearch(
				section === 'upcoming' ? 'upcoming' : 'history',
				null
			)}`,
		newAppointment: openKey
			? `${href(doctorNewAppointmentPath)}${doctorNewAppointmentSearch({ from: 'patient', patient: openKey })}`
			: href(doctorNewAppointmentPath),
		conversation: (conversationId) => href(doctorConversationPath(conversationId)),
		// 🔴 U-193.1 (D-W51-87): the doctor writes first to an account or a relative (a record has no conversation).
		newConversation:
			openKey && openKey.kind !== 'record'
				? `${href(doctorNewConversationPath)}${doctorNewConversationSearch({ kind: openKey.kind, id: openKey.id })}`
				: null,
		step: (step) =>
			openKey ? href(doctorPatientStepPath(openKey, step)) : href(doctorPatientsPath)
	});
	// 🔴 D-W51-76 · U-198.2: «Στοιχεία ασθενή» and the join lead back to the card they were opened from.
	const stepLinks = $derived<DoctorRecordLinks & DoctorMergeLinks>({
		card: openKey ? card(openKey) : href(doctorPatientsPath)
	});
	// 🔴 Wave 6.2 · screen 119 «Ο πελάτης» (D-W62-58 … 5F): what the screen composes of two modules for the businesses.
	const standing = getDoctorStandingOptional();
	// 🔴 D-W62-45 / 5D: the doctor's patients only with the marketplace (the till's licence alone reads none).
	const marketplace = $derived((standing?.kind ?? 'none') === 'doctor');
	const hasTill = $derived(standing?.hasTill ?? false);
	const businessLinks = $derived<TillCustomersLinks>({
		card: (traderId) => href(doctorPatientsBusinessPath(traderId)),
		newCustomer: href(doctorPatientsNewBusinessPath)
	});
	const customerLinks = $derived<TillCustomerLinks>({
		list: href(doctorPatientsBusinessesPath),
		card: (traderId) => href(doctorPatientsBusinessPath(traderId)),
		step: (traderId, step) => href(doctorPatientsBusinessStepPath(traderId, step)),
		patient: (patientId) => card({ kind: 'account', id: patientId }),
		// 🔴 D-W64-A7 · D-W64-A8 (screen 139): «Όλα τα τιμολόγια» and each invoice — the business's list for one, in the till.
		documents: (traderId) => href(doctorTillPersonPath({ kind: 'business', id: traderId })),
		document: (traderId, documentId) =>
			href(doctorTillPersonPath({ kind: 'business', id: traderId }, documentId))
	});
	// 🔴 D-W64-A6 · D-W64-A9 (screen 139): 73's «Αποδείξεις» only with both licences — the patient of the card by its key, and
	// the list for one / a receipt in the till (ids and a kind alone in the address, never the name).
	const receipts = $derived.by(
		(): { key: DoctorPatientAddressKey; links: TillPersonLinks } | null => {
			if (!openKey || !tillPersonReceiptsShown({ kind: standing?.kind ?? 'none', hasTill }))
				return null;
			const key = openKey;
			return {
				key,
				links: {
					list: href(doctorTillPersonPath(key)),
					document: (documentId) => href(doctorTillPersonPath(key, documentId))
				}
			};
		}
	);
	const customerPage = $derived.by((): TillCustomerPage => {
		if (address.view === 'new-business') return { kind: 'new' };
		if (address.view !== 'business') return { kind: 'choose' };
		return address.step === null
			? { kind: 'card', traderId: address.traderId }
			: { kind: address.step, traderId: address.traderId };
	});
	const traderId = $derived(address.view === 'business' ? address.traderId : null);
	// 🔴 D-W62-5B: what a page of change saved, for the card it goes back to (another card forgets it).
	const memory = new TillCustomerMemory();
	$effect(() => {
		memory.keepOnly(traderId);
	});
	// 🔴 D-W62-58: «Νέος πελάτης με ΑΦΜ …» — the tax number in the page's memory, never in the address.
	let prefill = $state('');
	let businessesView = $state<TillCustomersView>('loading');

	// 🔴 D-W62-5D: the patient a business is — its card's id (the till's read, the same one the card makes) and 73's words.
	const cardRead = createQuery(() => ({
		...tillCustomerCardQuery(traderId ?? ''),
		enabled: browser && traderId !== null && hasTill && marketplace
	}));
	const linkedId = $derived(cardRead.data?.patientId ?? null);
	const linkedRead = createQuery(() => ({
		...doctorPatientCardQuery({ kind: 'account', id: linkedId ?? '' }),
		enabled: browser && linkedId !== null && marketplace
	}));
	const linked = $derived.by((): TillCustomerLinkedPatient | null => {
		const facts = linkedRead.data;
		if (!facts || !linkedId) return null;
		const content = buildDoctorPatientCard(facts, readServerNow(), locale);
		return content.name ? { name: content.name, line: content.stats } : null;
	});

	// 🔴 D-W62-5D «Σύνδεση με ασθενή»: screen 73's search (40 at most, quiet a moment), read only while the window is open;
	// accounts only (D-W62-53: the server proves the link by an account's appointments).
	let pickerTyped = $state('');
	let pickerOpen = $state(false);
	const pickerWords = useDebouncedValue(
		() => clampDoctorPatientSearch(pickerTyped).trim(),
		DOCTOR_PATIENT_SEARCH_DEBOUNCE_MS
	);
	const pickerRead = createInfiniteQuery(() => ({
		...doctorPatientsQuery(pickerWords.current),
		enabled: browser && pickerOpen && marketplace
	}));
	const pickerFacts = $derived({
		data: pickerRead.data,
		isError: pickerRead.isError
	});
	const choices = $derived.by((): TillCustomerPatientChoice[] => {
		const rows = pickerFacts.data?.pages[0]?.items ?? [];
		const now = readServerNow();
		return rows
			.filter((row) => row.key.kind === 'account')
			.map((row) => {
				const built = buildDoctorPatientListRow(row, now, locale);
				return { patientId: row.key.id, name: built.name, line: built.lines[0] ?? null };
			});
	});
	const patients: TillCustomerPatients = {
		get typed() {
			return pickerTyped;
		},
		get state() {
			if (pickerFacts.data !== undefined) return 'ready';
			return pickerFacts.isError ? 'failed' : 'loading';
		},
		get choices() {
			return choices;
		},
		search(typed) {
			pickerTyped = typed;
		},
		open(next) {
			pickerOpen = next;
			if (!next) pickerTyped = '';
		},
		retry() {
			void pickerRead.refetch();
		}
	};

	return {
		get locale() {
			return locale;
		},
		/** 🔴 D-W62-58: the list of businesses — each card, «Νέος πελάτης». */
		get businessLinks() {
			return businessLinks;
		},
		/** 🔴 D-W62-58: where «Ο πελάτης» leads. */
		get customerLinks() {
			return customerLinks;
		},
		/** 🔴 D-W62-58: what the address names of a business (the card, a page of change, the new one, nothing chosen). */
		get customerPage() {
			return customerPage;
		},
		/** The business open beside the list (from 1128 its row filled). */
		get selectedBusiness() {
			return traderId;
		},
		get memory() {
			return memory;
		},
		get prefill() {
			return prefill;
		},
		/** «Νέος πελάτης (με ΑΦΜ …)» pressed in the list: the tax number it brings (none: `''`). */
		newBusiness(taxNumber: string) {
			prefill = taxNumber;
		},
		get businessesView() {
			return businessesView;
		},
		set businessesView(next: TillCustomersView) {
			businessesView = next;
		},
		/** 🔴 D-W62-5D: the doctor's patients for «Σύνδεση με ασθενή» — none for the till's licence alone. */
		get patients() {
			return marketplace ? patients : null;
		},
		get linked() {
			return linked;
		},
		/** 🔴 D-W64-A6 (screen 139): 73's «Αποδείξεις» — the patient's key and where it leads; `null` without both licences. */
		get receipts() {
			return receipts;
		},
		/** 🔴 D-W62-5F: 73's card shows the business the patient is — only with a licence of the till, an account only. */
		get businessOfPatient() {
			return hasTill && openKey?.kind === 'account' ? openKey.id : null;
		},
		get address() {
			return address;
		},
		/** The list's own addresses (D-W51-74): «‹» to «Μενού», a card, «Νέο ραντεβού»; 🔴 D-W62-47 the two pills. */
		get listLinks() {
			return listLinks;
		},
		/** The card's own addresses (D-W51-75). */
		get cardLinks() {
			return cardLinks;
		},
		/** «Στοιχεία ασθενή»'s and the join's one address (D-W51-76): the card. */
		get stepLinks() {
			return stepLinks;
		}
	};
}
