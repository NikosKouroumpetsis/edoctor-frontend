import { untrack } from 'svelte';
import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import type { Pathname } from '$app/types';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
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
import { buildDoctorOfficeCard, doctorOfficePlace } from '$modules/doctor-dashboard/lib/offices';
import {
	doctorAccountPagePath,
	doctorAccountPath,
	doctorMenuPath,
	doctorNotificationSettingsPath,
	doctorTillDevicePath,
	doctorTillDevicesPath,
	doctorTillLookPath,
	doctorPatientsBusinessesPath,
	doctorProfileServicesPath,
	doctorTillFromServicesPath,
	doctorTillItemPagePath,
	doctorTillItemsPath,
	doctorTillNewItemPath,
	doctorTillNewOfficeStepPath,
	doctorTillOfficeAddressPath,
	doctorTillOfficePath,
	doctorTillOfficesPath,
	doctorTillPayPath,
	doctorTillTerminalsPath,
	doctorTillNewSeriesPath,
	doctorTillNewWebEcrPath,
	doctorTillProviderFormPath,
	doctorTillSaleRunPath,
	doctorTillSeriesOfficeSearch,
	doctorTillSeriesPagePath,
	doctorTillSeriesPath,
	doctorTillSeriesTaxPath,
	doctorTillSettingsPath,
	doctorTillSettingsSectionPath,
	doctorTillWebEcrPath,
	doctorTillWebEcrStepPath,
	readDoctorTillSeriesOffice,
	type DoctorNewOfficeStep,
	type DoctorTillSettingsSection
} from '$modules/doctor-dashboard/lib/paths';
import type { DoctorNewOfficeLinks } from '$modules/doctor-dashboard/ui/new-office';
import { tillBranchesQuery } from '$modules/till/api/branches';
import { tillIssuerQuery } from '$modules/till/api/issuer';
import { tillBusinessPrefill } from '$modules/till/lib/business';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillSettingsSectionId } from '$modules/till/lib/settings';
import type { TillWebEcrPage } from '$modules/till/lib/webecr';
import type { TillItemsPage } from '$modules/till/ui/items';
import type { TillSeriesPage } from '$modules/till/ui/series';
import type { TillSettingsLinks } from '$modules/till/ui/settings';
import type { DoctorTillSettingsScreenData } from '../types';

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
const SECTION_OF: Record<DoctorTillSettingsSection, TillSettingsSectionId> = {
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

/** 🔴 D-W61-3E: the steps of an address the address names — of «Νέο ιατρείο», or of one office's «Αλλαγή διεύθυνσης». */
export type DoctorTillOfficeFlow =
	| { kind: 'new'; step: DoctorNewOfficeStep }
	| { kind: 'address'; officeId: string; step: DoctorNewOfficeStep };

/**
 * Wave 6.1 · «Ρυθμίσεις ταμείου» and its sections (D-W61-2G … 2K, 38 … 3F; `/doctor/till-settings[/business|/offices[/…]]`):
 * the page's language, the section the route read, and what only the screen may compose from two modules (D-W61-03, the
 * `notifications` way in «Ρυθμίσεις ιατρείου»):
 * - the addresses, the doctor's paths (the till's module knows no route);
 * - 🔴 U-250.2 the first time (no issuer yet), and never for the till's licence alone (U-250.3): the name and the specialty
 *   of the standing's card, and the main office's phone (the doctor's offices, read only then), as the sign-in shows one;
 * - 🔴 D-W61-38 (screen 100): the doctor's offices (screen 86's read) as the till takes them, screen 86's card of each, and
 *   the open office's own phone while it has no till (D-W61-3B; never with an ended licence, D-W61-2O);
 * - 🔴 D-W61-3E: the steps of an address for the till's licence alone (screen 86's flow); anyone else on such an address —
 *   a doctor with «Ρυθμίσεις ιατρείου», an ended licence — goes back to «Έδρα και ιατρεία»;
 * - 🔴 D-W61-4E (screen 101): the form of «Σύνδεση με τον πάροχο» the address names, and each form's address;
 * - 🔴 D-W61-59 · D-W61-5A (screen 102): the office of «Σειρές παραστατικών» its search names (`?office=<id>`, a server id
 *   or none) and the doctor's offices (screen 86's read, as screen 100's), and the section's address with one office;
 * - 🔴 D-W61-69 (screen 103): the page under it the address names — «Νέα σειρά» (its office in the search too; never with
 *   an ended licence: back to the section), one series, one of its taxes — and each one's address;
 * - 🔴 D-W61-78 (screen 104): «Είδη και τιμές» — the doctor's, not an office's: nothing of the offices is read for it;
 * - 🔴 D-W61-87 (screen 105): the page under it the address names — «Νέο είδος» (never with an ended licence: back to the
 *   section), one item — and each one's address;
 * - 🔴 D-W61-93 (screen 106): «Από τις υπηρεσίες μου» (never with an ended licence nor for the till's licence alone: back
 *   to the section), and «Υπηρεσίες και τιμές» of the profile (screen 83) for a profile without services;
 * - 🔴 D-W62-14 (screen 120): the office of «Τρόποι πληρωμής» its search names (`?office=<id>`, 102's search) and the
 *   doctor's offices (screen 86's read, as 102's), and the section's address with one office; 🔴 D-W62-2D (screen 121)
 *   the same for «Τερματικά καρτών»; 🔴 D-W62-38 (screen 122) its WebECR page the address names — «Νέο τερματικό WebECR»,
 *   one terminal, its «Ενεργοποίηση» / «Διόρθωση στοιχείων» (never with an ended licence: back to 121 / the terminal) — and
 *   each one's address with 121's office in its search;
 * - 🔴 D-W63-11 (screen 124): the office of «Συσκευές και εκτυπωτές» its search names (`?office=<id>`, 102's search) and
 *   the doctor's offices (screen 86's read, as 121's), and the section's address with one office; 🔴 D-W63-25 (screen 125)
 *   the device's page the address names, its address with 124's office in its search, and 114's address (D-W63-26);
 * - 🔴 D-W63-40 (screen 127): the office of «Εμφάνιση απόδειξης» its search names (`?office=<id>`, 102's search) and the
 *   doctor's offices (screen 86's read, as 124's), and the section's address with one office;
 * - 🔴 D-W63-58 (screen 128): «Αποστολή με email και SMS» — the doctor's offices (screen 86's read, as 127's: the office of
 *   its preview and its test), 🔴 D-W63-57 «Ειδοποιήσεις και SMS» (93) only when it is the doctor's (never for the till's
 *   licence alone, D-W61-1A) and 🔴 D-W63-55 «Email επικοινωνίας» of the account;
 * - a write of the till makes the doctor's readiness old («Σήμερα», «Ρυθμίσεις κρατήσεων»); a written office its public
 *   page (the `doctor` module's root of reads, as in «Ρυθμίσεις ιατρείου»).
 */
export function useDoctorTillSettingsScreen(data: () => DoctorTillSettingsScreenData) {
	const client = useQueryClient();
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	// 🔴 D-W62-38: a WebECR page's address with 121's office in its search (102's), when there is one.
	const withOffice = (path: string, officeId: string | null) =>
		officeId ? `${path}${doctorTillSeriesOfficeSearch(officeId)}` : path;
	const address = $derived(data().address);
	const section = $derived.by((): TillSettingsSectionId | null => {
		const word = address.section;
		return word === null ? null : SECTION_OF[word];
	});
	const officeId = $derived(address.section === 'offices' ? address.officeId : null);
	// 🔴 D-W61-4E (screen 101): the form of «Σύνδεση με τον πάροχο» the address names (`null` the page of its state).
	const providerForm = $derived(address.section === 'provider' ? address.form : null);
	// 🔴 D-W61-59: the office «Σειρές παραστατικών» shows, as its search names it (the module checks it is the doctor's).
	const seriesOffice = $derived(
		address.section === 'series' ? readDoctorTillSeriesOffice(page.url.searchParams) : null
	);
	// 🔴 D-W62-14: the office «Τρόποι πληρωμής» shows, the same search (the module checks it is the doctor's).
	const payOffice = $derived(
		address.section === 'pay' ? readDoctorTillSeriesOffice(page.url.searchParams) : null
	);
	// 🔴 D-W62-2D: the office «Τερματικά καρτών» shows, the same search.
	const terminalsOffice = $derived(
		address.section === 'terminals' ? readDoctorTillSeriesOffice(page.url.searchParams) : null
	);
	// 🔴 D-W63-11: the office «Συσκευές και εκτυπωτές» shows, the same search.
	const devicesOffice = $derived(
		address.section === 'devices' ? readDoctorTillSeriesOffice(page.url.searchParams) : null
	);
	// 🔴 D-W63-40: the office «Εμφάνιση απόδειξης» shows, the same search.
	const lookOffice = $derived(
		address.section === 'look' ? readDoctorTillSeriesOffice(page.url.searchParams) : null
	);
	// 🔴 D-W63-25: the device's page under «Συσκευές και εκτυπωτές» the address names (`null` the section, 124).
	const deviceStation = $derived(address.section === 'devices' ? address.stationId : null);
	// 🔴 D-W62-38: the WebECR page under «Τερματικά καρτών» the address names (`null` the section, 121).
	const terminalsPage = $derived.by((): TillWebEcrPage | null => {
		if (address.section !== 'terminals' || address.page === null) return null;
		const under = address.page;
		if (under.kind === 'new') return { kind: 'new' };
		const terminalId = under.terminalId;
		return under.step === null
			? { kind: 'terminal', terminalId }
			: { kind: under.step, terminalId };
	});
	// 🔴 D-W61-69: the page under «Σειρές παραστατικών» the address names (`null` the section).
	const seriesPage = $derived.by((): TillSeriesPage | null => {
		if (address.section !== 'series' || address.page === null) return null;
		const under = address.page;
		return under.kind === 'new'
			? { kind: 'new' }
			: { kind: 'series', seriesId: under.seriesId, tax: under.tax };
	});
	// 🔴 D-W61-87: the page under «Είδη και τιμές» the address names (`null` the section).
	const itemsPage = $derived.by((): TillItemsPage | null => {
		if (address.section !== 'items' || address.page === null) return null;
		const under = address.page;
		if (under.kind === 'item') return { kind: 'item', itemId: under.itemId };
		return { kind: under.kind };
	});
	const flow = $derived.by((): DoctorTillOfficeFlow | null => {
		if (address.section !== 'offices' || address.step === null) return null;
		return address.officeId === null
			? { kind: 'new', step: address.step }
			: { kind: 'address', officeId: address.officeId, step: address.step };
	});

	const standing = getDoctorStandingOptional();
	const tillOnly = $derived(standing?.tillOnly ?? false);
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	const card = $derived(standing?.card ?? null);
	// The till's own read (the module's key: one request with the section's); it says whether this is the first time.
	const issuer = createQuery(() => ({ ...tillIssuerQuery(), enabled: browser && !tillOnly }));
	const firstTime = $derived(!tillOnly && issuer.data === null);
	const onOffices = $derived(section === 'offices');
	// 🔴 D-W61-38: screen 86's read of the offices — the first time of «Στοιχεία επιχείρησης», «Έδρα και ιατρεία», and 🔴
	// (D-W61-5A) «Σειρές παραστατικών».
	const offices = createQuery(() => ({
		...doctorOfficeCardsQuery(),
		enabled:
			browser &&
			(firstTime ||
				(onOffices && flow === null) ||
				section === 'series' ||
				section === 'pay' ||
				section === 'terminals' ||
				section === 'devices' ||
				section === 'look' ||
				section === 'delivery')
	}));
	const mainOffice = $derived.by(() => {
		const cards = offices.data ?? [];
		return cards.find((office) => office.isPrimary) ?? cards[0] ?? null;
	});
	// 🔴 D-W61-3B: the open office's phone is what its first till starts from — read only while it has none.
	const branches = createQuery(() => ({
		...tillBranchesQuery(),
		enabled: browser && onOffices && officeId !== null && !readOnly
	}));
	const tillless = $derived(
		officeId !== null &&
			branches.data !== undefined &&
			!branches.data.some((branch) => branch.officeId === officeId && branch.officeOpen)
	);
	const phoneOf = $derived(firstTime ? (mainOffice?.id ?? null) : null);
	const phoneOffice = $derived(onOffices ? (tillless && !readOnly ? officeId : null) : phoneOf);
	const office = createQuery(() => ({
		...doctorOfficeQuery(phoneOffice ?? ''),
		enabled: browser && phoneOffice !== null
	}));
	const phone = $derived(office.data?.phone ? phoneNumberShown(office.data.phone) : null);

	const prefill = $derived(
		tillOnly
			? null
			: tillBusinessPrefill({
					firstName: card?.firstName ?? null,
					lastName: card?.lastName ?? null,
					specialty: card?.specialtyName ?? null,
					phone: onOffices ? null : phone
				})
	);
	const specialty = $derived(tillOnly ? null : (card?.specialtyName ?? null));
	const places = $derived<TillOfficePlace[] | null>(
		offices.data ? offices.data.map(doctorOfficePlace) : null
	);
	const links = $derived<TillSettingsLinks>({
		menu: href(doctorMenuPath),
		settings: href(doctorTillSettingsPath),
		section: (id) => href(doctorTillSettingsSectionPath(ADDRESS_OF[id])),
		account: href(doctorAccountPath),
		office: (id) => href(doctorTillOfficePath(id)),
		newOffice: href(doctorTillNewOfficeStepPath('find')),
		officeAddress: (id) => href(doctorTillOfficeAddressPath(id, 'confirm')),
		providerForm: (form) => href(doctorTillProviderFormPath(form)),
		seriesOffice: (id) => `${href(doctorTillSeriesPath)}${doctorTillSeriesOfficeSearch(id)}`,
		newSeries: (id) => `${href(doctorTillNewSeriesPath)}${doctorTillSeriesOfficeSearch(id)}`,
		seriesPage: (id) => href(doctorTillSeriesPagePath(id)),
		seriesTax: (id, tax) => href(doctorTillSeriesTaxPath(id, tax)),
		newItem: href(doctorTillNewItemPath),
		itemPage: (id) => href(doctorTillItemPagePath(id)),
		fromServices: href(doctorTillFromServicesPath),
		profileServices: href(doctorProfileServicesPath),
		payOffice: (id) => `${href(doctorTillPayPath)}${doctorTillSeriesOfficeSearch(id)}`,
		terminalsOffice: (id) => `${href(doctorTillTerminalsPath)}${doctorTillSeriesOfficeSearch(id)}`,
		newWebEcr: (id) => withOffice(href(doctorTillNewWebEcrPath), id),
		webEcr: (id, office) => withOffice(href(doctorTillWebEcrPath(id)), office),
		webEcrStep: (id, step, office) => withOffice(href(doctorTillWebEcrStepPath(id, step)), office),
		// 🔴 D-W62-46: the door of «Πελατολόγιο» — the doctor's page at its businesses (screen 118).
		customers: href(doctorPatientsBusinessesPath),
		devicesOffice: (id) => `${href(doctorTillDevicesPath)}${doctorTillSeriesOfficeSearch(id)}`,
		// 🔴 D-W63-25 (screen 125): one device's page with 124's office in its search; 🔴 D-W63-26 the payment that holds
		// a device (114, «Η πληρωμή που περιμένει»).
		device: (id, office) => withOffice(href(doctorTillDevicePath(id)), office),
		saleRun: (cartId, attemptId) => href(doctorTillSaleRunPath(cartId, attemptId)),
		// 🔴 D-W63-40 (screen 127): «Εμφάνιση απόδειξης» with one office in its search (102's).
		lookOffice: (id) => `${href(doctorTillLookPath)}${doctorTillSeriesOfficeSearch(id)}`,
		// 🔴 D-W63-57 (screen 128): «Ειδοποιήσεις και SMS» (93) — rewritten by D-W64-7B (screen 136): his in every kind; the
		// till's licence alone reads his own rows there (D-W64-77).
		notifications: href(doctorNotificationSettingsPath),
		// 🔴 D-W63-55: an account without an email — its page «Email επικοινωνίας» (94).
		accountEmail: href(doctorAccountPagePath('email'))
	});

	// 🔴 D-W61-3E (U-248.3): the steps of an address are the till's licence alone's, and never with an ended licence (no
	// change, D-W61-3F); anyone else on such an address — «Έδρα και ιατρεία», in its place.
	const flowAllowed = $derived(tillOnly && !readOnly);
	$effect(() => {
		if (flow === null || flowAllowed || !standing?.known) return;
		untrack(() => void goto(href(doctorTillOfficesPath), { replaceState: true }));
	});
	// 🔴 D-W61-6H · D-W61-6A: with an ended licence there is no «Νέα σειρά» — its address goes back to the section, with
	// the office it named.
	$effect(() => {
		if (seriesPage?.kind !== 'new' || !readOnly || !standing?.known) return;
		const to = seriesOffice ? links.seriesOffice(seriesOffice) : href(doctorTillSeriesPath);
		// The section's address with its office, resolved above in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		untrack(() => void goto(to, { replaceState: true }));
	});

	// 🔴 D-W62-01 · D-W62-38: with an ended licence there is no Step 1, no «Ενεργοποίηση», no «Διόρθωση στοιχείων» — Step 1's
	// address goes back to 121, a step's to its terminal's page, with the office they named.
	$effect(() => {
		const under = terminalsPage;
		if (!under || under.kind === 'terminal' || !readOnly || !standing?.known) return;
		const to =
			under.kind === 'new'
				? terminalsOffice
					? links.terminalsOffice(terminalsOffice)
					: href(doctorTillTerminalsPath)
				: links.webEcr(under.terminalId, terminalsOffice);
		// The section's or the terminal's address, resolved above in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		untrack(() => void goto(to, { replaceState: true }));
	});

	// 🔴 D-W61-8B · D-W61-88: with an ended licence there is no «Νέο είδος» — its address goes back to the section.
	// 🔴 D-W61-93: nor «Από τις υπηρεσίες μου», which the till's licence alone never has either (nothing of the profile).
	$effect(() => {
		if (!standing?.known) return;
		const back =
			(itemsPage?.kind === 'new' && readOnly) ||
			(itemsPage?.kind === 'from-services' && (readOnly || tillOnly));
		if (!back) return;
		untrack(() => void goto(href(doctorTillItemsPath), { replaceState: true }));
	});

	return {
		get locale() {
			return locale;
		},
		/** The section the address names (`null` the list). */
		get section() {
			return section;
		},
		get links() {
			return links;
		},
		/** 🔴 U-250.2: the profile's values of the first time; `null` for the till's licence alone. */
		get prefill() {
			return prefill;
		},
		get specialty() {
			return specialty;
		},
		/** 🔴 D-W61-4E: the form of «Σύνδεση με τον πάροχο» the address names (`null` the page of its state). */
		get providerForm() {
			return providerForm;
		},
		/** 🔴 D-W61-59: the office «Σειρές παραστατικών»'s search names (`null` none). */
		get seriesOffice() {
			return seriesOffice;
		},
		/** 🔴 D-W62-14: the office «Τρόποι πληρωμής»'s search names (`null` none). */
		get payOffice() {
			return payOffice;
		},
		/** 🔴 D-W62-2D: the office «Τερματικά καρτών»'s search names (`null` none). */
		get terminalsOffice() {
			return terminalsOffice;
		},
		/** 🔴 D-W63-11: the office «Συσκευές και εκτυπωτές»'s search names (`null` none). */
		get devicesOffice() {
			return devicesOffice;
		},
		/** 🔴 D-W63-40: the office «Εμφάνιση απόδειξης»'s search names (`null` none). */
		get lookOffice() {
			return lookOffice;
		},
		/** 🔴 D-W63-25: the device whose page the address names (`null` 124 itself). */
		get deviceStation() {
			return deviceStation;
		},
		/** 🔴 D-W62-38: the WebECR page under «Τερματικά καρτών» the address names (`null` 121 itself). */
		get terminalsPage() {
			return terminalsPage;
		},
		/** 🔴 D-W61-69: the page under «Σειρές παραστατικών» the address names (`null` the section). */
		get seriesPage() {
			return seriesPage;
		},
		/** 🔴 D-W61-87: the page under «Είδη και τιμές» the address names (`null` the section). */
		get itemsPage() {
			return itemsPage;
		},
		/** 🔴 D-W61-39: the office the address names (`null` «Έδρα και ιατρεία» itself). */
		get officeId() {
			return officeId;
		},
		/** 🔴 D-W61-38: the doctor's offices as the till takes them (`null` on their way). */
		get places() {
			return places;
		},
		get placesFailed() {
			return offices.isError && offices.data === undefined;
		},
		/** 🔴 D-W61-3B: the open office's own phone, as the sign-in shows one (`null` none, or not read). */
		get officePhone() {
			return onOffices ? phone : null;
		},
		/** 🔴 D-W61-3E: the steps of an address the address names, when they are this doctor's (`null` none). */
		get flow() {
			return flowAllowed ? flow : null;
		},
		/** Screen 86's card of an office, in the page's language. */
		cardOf(id: string) {
			const facts = offices.data?.find((office) => office.id === id);
			return facts ? buildDoctorOfficeCard(facts, locale) : null;
		},
		/** 🔴 D-W61-3E: the three steps of «Νέο ιατρείο» under the till's address — «Άκυρο» back to «Έδρα και ιατρεία». */
		newOfficeLinks(): DoctorNewOfficeLinks {
			return {
				offices: href(doctorTillOfficesPath),
				step: (next) => href(doctorTillNewOfficeStepPath(next))
			};
		},
		/** 🔴 D-W61-3E: an office's «Αλλαγή διεύθυνσης» under the till's address — its first step's «Άκυρο» the office. */
		addressLinks(id: string): DoctorNewOfficeLinks {
			return {
				offices: href(doctorTillOfficePath(id)),
				step: (next) => href(doctorTillOfficeAddressPath(id, next))
			};
		},
		retryPlaces() {
			void offices.refetch();
		},
		/**
		 * 🔴 D-W61-3E: «Προσθήκη ιατρείου» done — back in «Έδρα και ιατρεία», on the new office's page (screen 86's way,
		 * D-W53-40: where its till is added); the steps leave the history.
		 */
		onOfficeAdded(id: string | null) {
			void goto(href(id ? doctorTillOfficePath(id) : doctorTillOfficesPath), {
				replaceState: true
			});
		},
		/** 🔴 D-W61-3E: an office's address saved — back on its page in «Έδρα και ιατρεία»; the steps leave the history. */
		onAddressSaved(id: string) {
			void goto(href(doctorTillOfficePath(id)), { replaceState: true });
		},
		/** An office was written: the public page's reads (the profile, its offices) are read again when next shown. */
		onOfficeWrite() {
			void client.invalidateQueries({ queryKey: doctorQueryKeys.all });
		},
		/** A write of the till: the doctor's readiness (and what reads it) is read again when next shown. */
		onWrite() {
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.readiness() });
		}
	};
}
