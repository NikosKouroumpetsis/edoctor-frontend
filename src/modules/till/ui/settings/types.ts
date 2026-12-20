import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillBusinessPrefill } from '$modules/till/lib/business';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillSettingsSectionId } from '$modules/till/lib/settings';
import type { TillOfficeCardSlot } from '$modules/till/ui/offices';
import type { TillProviderForm } from '$modules/till/ui/provider';
import type { TillTaxPage } from '$modules/till/lib/series-form';
import type { TillItemsPage } from '$modules/till/ui/items';
import type { TillSeriesPage } from '$modules/till/ui/series';
import type { TillWebEcrPage } from '$modules/till/lib/webecr';

/**
 * The addresses «Ρυθμίσεις ταμείου» leads to, already resolved in the page's language by the screen (a module knows no
 * route, and the till's paths live with the doctor's, D-W61-2H): «Μενού» («‹» of the list below 950), the list itself (a
 * section's «‹»), each section's page, «Λογαριασμός γιατρού» (the note of an ended licence, screen 94). 🔴 D-W61-39 / 3E
 * (screen 100): one office's page, and for the till's licence alone the first step of «Νέο ιατρείο» and of an office's
 * «Αλλαγή διεύθυνσης». 🔴 D-W61-4E (screen 101): the page of each form of «Σύνδεση με τον πάροχο». 🔴 D-W61-59 (screen
 * 102): «Σειρές παραστατικών» with one office named in its search (`?office=<id>`). 🔴 D-W61-69 (screen 103): «Νέα σειρά»
 * for one office (in its search too), one series' page and one of its taxes'. 🔴 D-W61-87 (screen 105): «Νέο είδος» and one
 * item's page. 🔴 D-W61-93 (screen 106): «Από τις υπηρεσίες μου», and «Υπηρεσίες και τιμές» of the profile (screen 83). 🔴
 * D-W62-14 (screen 120): «Τρόποι πληρωμής» with one office named in its search (`?office=<id>`, 102's). 🔴 D-W62-2D
 * (screen 121): «Τερματικά καρτών» the same way. 🔴 D-W62-38 (screen 122): «Νέο τερματικό WebECR» for one office, one
 * terminal's page and its two steps («Ενεργοποίηση», «Διόρθωση στοιχείων»), each with 121's office in its search. 🔴
 * D-W62-46 (screen 118): «Πελατολόγιο» at «Επιχειρήσεις», the door that leads out of the settings. 🔴 D-W63-11 (screen
 * 124): «Συσκευές και εκτυπωτές» with one office named in its search (`?office=<id>`, 102's). 🔴 D-W63-25 (screen 125): one
 * device's page with 124's office in its search, and 114 of a card payment that holds a device (D-W63-26). 🔴 D-W63-40
 * (screen 127): «Εμφάνιση απόδειξης» with one office named in its search (`?office=<id>`, 102's). 🔴 D-W63-57 · D-W63-55
 * (screen 128): «Ειδοποιήσεις και SMS» (93; `null` when it is not the doctor's — the till's licence alone) and «Email
 * επικοινωνίας» of «Λογαριασμός γιατρού» (an account without an email).
 */
export type TillSettingsLinks = {
	menu: string;
	settings: string;
	section: (id: TillSettingsSectionId) => string;
	account: string;
	office: (officeId: string) => string;
	newOffice: string;
	officeAddress: (officeId: string) => string;
	providerForm: (form: TillProviderForm) => string;
	seriesOffice: (officeId: string) => string;
	newSeries: (officeId: string) => string;
	seriesPage: (seriesId: string) => string;
	seriesTax: (seriesId: string, tax: TillTaxPage) => string;
	newItem: string;
	itemPage: (itemId: string) => string;
	fromServices: string;
	profileServices: string;
	payOffice: (officeId: string) => string;
	terminalsOffice: (officeId: string) => string;
	newWebEcr: (officeId: string | null) => string;
	webEcr: (terminalId: string, officeId: string | null) => string;
	webEcrStep: (terminalId: string, step: 'activate' | 'correct', officeId: string | null) => string;
	customers: string;
	devicesOffice: (officeId: string) => string;
	device: (stationId: string, officeId: string | null) => string;
	saleRun: (cartId: string, attemptId: string) => string;
	lookOffice: (officeId: string) => string;
	/** 🔴 D-W64-7B (screen 136): 93, the doctor's in every kind — with the till's licence alone his rows alone. */
	notifications: string;
	accountEmail: string;
};

/**
 * 🔴 D-W61-38 · D-W61-3E: what the screen composes for «Έδρα και ιατρεία» from outside the module — the office its address
 * names (`null` the section), the doctor's offices (`null` on their way; a read that failed, and how to ask again), the
 * open office's own phone, screen 86's card (a snippet), and the steps of an address (`flow`, the till's licence alone:
 * drawn in the section's place while the address names one).
 */
export type TillSettingsOffices = {
	officeId: string | null;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	phone: string | null;
	card: Snippet<[TillOfficeCardSlot]>;
	flow?: Snippet;
};

/**
 * 🔴 D-W61-59 · D-W61-5A: what the screen composes for «Σειρές παραστατικών» from outside the module — the office its
 * address names (`null` none: the first), and the doctor's offices (`null` on their way; a read that failed, and how to
 * ask again), the same read as «Έδρα και ιατρεία»'s. 🔴 D-W61-69: the page under it the address names (`null` the section).
 */
export type TillSettingsSeries = {
	officeId: string | null;
	page?: TillSeriesPage | null;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
};

/**
 * 🔴 D-W62-14: what the screen composes for «Τρόποι πληρωμής» from outside the module — the office its address names
 * (`null` none: the first), and the doctor's offices (`null` on their way; a read that failed, and how to ask again), the
 * same read as «Σειρές παραστατικών»'s.
 */
export type TillSettingsPay = {
	officeId: string | null;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
};

/**
 * 🔴 D-W62-2D: what the screen composes for «Τερματικά καρτών» from outside the module — the office its address names
 * (`null` none: 102's first), and the doctor's offices, the same read as «Τρόποι πληρωμής»'s. 🔴 D-W62-38: the WebECR page
 * under it the address names (`null` the section, screen 121).
 */
export type TillSettingsTerminals = TillSettingsPay & { page?: TillWebEcrPage | null };

/**
 * 🔴 D-W63-11: what the screen composes for «Συσκευές και εκτυπωτές» from outside the module — the office its address names
 * (`null` none: this browser's till office, else 102's first), and the doctor's offices, the same read as 121's. 🔴
 * D-W63-25: the device whose page the address names (`null` 124 itself).
 */
export type TillSettingsDevices = TillSettingsPay & { stationId?: string | null };

/**
 * 🔴 D-W63-58: what the screen composes for «Αποστολή με email και SMS» from outside the module — the doctor's offices (`null`
 * on their way; a read that failed, and how to ask again), the same read as 127's: the office of its preview and its test.
 */
export type TillSettingsDelivery = Omit<TillSettingsPay, 'officeId'>;

/**
 * «Ρυθμίσεις ταμείου» (screen 98, D-W61-2I) and the section its address names (`null` the list; from 950 its first section
 * beside it), with what the screen composes from outside the module: the profile's values of the first time (U-250.2,
 * `null` for the till's licence alone), the specialty the VAT was chosen from, 🔴 «Έδρα και ιατρεία»'s offices (D-W61-38),
 * and what a write makes old outside it. 🔴 D-W61-4E: the form of «Σύνδεση με τον πάροχο» its address names (`null` the page
 * of the provider's state). 🔴 D-W61-59: «Σειρές παραστατικών»'s office and offices. 🔴 D-W61-87: the page under «Είδη
 * και τιμές» its address names (`null` the section). 🔴 D-W62-14: «Τρόποι πληρωμής»'s office and offices. 🔴 D-W62-2D:
 * «Τερματικά καρτών»'s. 🔴 D-W63-11: «Συσκευές και εκτυπωτές»'s. 🔴 D-W63-40: «Εμφάνιση απόδειξης»'s (its office and the
 * offices, the same read as 124's). 🔴 D-W63-58: «Αποστολή με email και SMS»'s offices.
 */
export type TillSettingsPageProps = {
	locale: SupportedLocale;
	section?: TillSettingsSectionId | null;
	links: TillSettingsLinks;
	prefill: TillBusinessPrefill | null;
	specialty: string | null;
	offices?: TillSettingsOffices;
	providerForm?: TillProviderForm | null;
	series?: TillSettingsSeries;
	itemsPage?: TillItemsPage | null;
	pay?: TillSettingsPay;
	terminals?: TillSettingsTerminals;
	devices?: TillSettingsDevices;
	look?: TillSettingsPay;
	delivery?: TillSettingsDelivery;
	onWrite?: () => void;
};
