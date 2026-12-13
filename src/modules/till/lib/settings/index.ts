import { m } from '$paraglide/messages.js';
import type { IoniconName } from '$shared/ui/icons/ionicon';
import type { TillReadinessBlocker } from '$modules/till/api/readiness';

type Locale = 'el' | 'en';

/** The sections of «Ρυθμίσεις ταμείου» built so far (D-W61-08: each joins with its screen, D-W45-02). */
export type TillSettingsSectionId =
	| 'business'
	| 'offices'
	| 'provider'
	| 'series'
	| 'items'
	| 'pay'
	| 'terminals'
	| 'devices'
	| 'look'
	| 'delivery';

export type TillSettingsSection = {
	id: TillSettingsSectionId;
	/**
	 * The row's 24 glyph (`till.js` `TI`): «Στοιχεία επιχείρησης» the building, «Έδρα και ιατρεία» the pin, «Σύνδεση με τον
	 * πάροχο» the plug, «Σειρές παραστατικών» the list, «Είδη και τιμές» the price tag, «Τρόποι πληρωμής» the wallet, «Τερματικά
	 * καρτών» the terminal (`till.js` `pos`: Ionicons' `calculator-outline`, its screen and keys), «Συσκευές και εκτυπωτές» the
	 * printer (`till.js` `printer`: Ionicons' `print-outline`), «Εμφάνιση απόδειξης» the receipt (`till.js` `receipt`:
	 * Ionicons' `receipt-outline`), «Αποστολή με email και SMS» the paper plane (`till.js` `send`: Ionicons' `send-outline`).
	 */
	icon: IoniconName;
};

/**
 * 🔴 D-W62-46 (U-287.1, `till.js` `TSET` `customers`): the rows of «Ρυθμίσεις ταμείου» that lead OUT of it — «Πελατολόγιο»
 * (the people, screen 118), which opens the doctor's «Πελατολόγιο» at «Επιχειρήσεις»: never a section, never open beside
 * the list, never a dot.
 */
export type TillSettingsLinkId = 'customers';

export type TillSettingsLink = { link: TillSettingsLinkId; icon: IoniconName };

/** A row of the register: one of its sections, or a row that leads out of it (D-W62-46). */
export type TillSettingsRow = TillSettingsSection | TillSettingsLink;

/** 🔴 D-W62-46: whether a row leads out of «Ρυθμίσεις ταμείου» (a link) rather than to one of its sections. */
export function isTillSettingsLink(row: TillSettingsRow): row is TillSettingsLink {
	return 'link' in row;
}

/** A row's one name in its group (a section's id, a link's). */
export function tillSettingsRowKey(row: TillSettingsRow): string {
	return isTillSettingsLink(row) ? row.link : row.id;
}

/**
 * 🔴 D-W61-2I · U-252 (`review/wave6/till.js` `TSET`, `98-settings.html` «Οι δέκα γραμμές, σε τέσσερις ομάδες»): the closed
 * register of «Ρυθμίσεις ταμείου» IN GROUPS — a line between two groups, no titles (as «Μενού»), the order in which a till
 * is set up. The prototype's final look is ten rows in four groups; each row joins with its screen (D-W61-08): since screen
 * 99 one group with «Στοιχεία επιχείρησης» alone; 🔴 since screen 100 (D-W61-39) «Έδρα και ιατρεία» second in it; 🔴 since
 * screen 101 (D-W61-4D) «Σύνδεση με τον πάροχο» third; 🔴 since screen 102 (D-W61-59) a SECOND group, «Σειρές
 * παραστατικών» in it, 🔴 and since screen 104 (D-W61-77) «Είδη και τιμές» under it, no dot of its own; 🔴 since screen 120
 * (D-W62-14, wave 6.2) a THIRD group with «Τρόποι πληρωμής» alone in it; 🔴 since screen 121 (D-W62-2D) «Τερματικά
 * καρτών» under it; 🔴 since screen 118 (D-W62-46) the door «Πελατολόγιο» after «Είδη και τιμές» (a link out, the people);
 * 🔴 since screen 124 (D-W63-11, wave 6.3) a FOURTH group with «Συσκευές και εκτυπωτές» alone in it (the printer) — 🔴 since
 * screen 127 (D-W63-40) «Εμφάνιση απόδειξης» under it (the receipt); 🔴 since screen 128 (D-W63-58) «Αποστολή με email και
 * SMS» third in it (the paper plane).
 */
export const tillSettingsGroups: readonly (readonly TillSettingsRow[])[] = [
	[
		{ id: 'business', icon: 'business-outline' },
		{ id: 'offices', icon: 'location-outline' },
		{ id: 'provider', icon: 'power-plug-outline' }
	],
	[
		{ id: 'series', icon: 'list-outline' },
		{ id: 'items', icon: 'pricetag-outline' },
		{ link: 'customers', icon: 'people-outline' }
	],
	[
		{ id: 'pay', icon: 'wallet-outline' },
		{ id: 'terminals', icon: 'calculator-outline' }
	],
	[
		{ id: 'devices', icon: 'print-outline' },
		{ id: 'look', icon: 'receipt-outline' },
		{ id: 'delivery', icon: 'send-outline' }
	]
];

/**
 * Every section of the register, in its order (a link out is none): from 950 the list's own address opens the first
 * beside it.
 */
export const tillSettingsSections: readonly TillSettingsSection[] = tillSettingsGroups
	.flat()
	.filter((row): row is TillSettingsSection => !isTillSettingsLink(row));

/** 🔴 D-W62-46 · D-W62-44 (U-173: one word): a link's name — «Πελατολόγιο», the word of «Μενού» and of the page itself. */
export function tillSettingsLinkLabel(id: TillSettingsLinkId, locale: Locale): string {
	switch (id) {
		case 'customers':
			return m.doctor_patients_title({}, { locale });
	}
}

/** A section's name as the list and its own page write it. */
export function tillSettingsSectionLabel(id: TillSettingsSectionId, locale: Locale): string {
	switch (id) {
		case 'business':
			return m.till_settings_business({}, { locale });
		case 'offices':
			return m.till_settings_offices({}, { locale });
		case 'provider':
			return m.till_settings_provider({}, { locale });
		case 'series':
			return m.till_settings_series({}, { locale });
		case 'items':
			return m.till_settings_items({}, { locale });
		case 'pay':
			return m.till_settings_pay({}, { locale });
		case 'terminals':
			return m.till_settings_terminals({}, { locale });
		case 'devices':
			return m.till_settings_devices({}, { locale });
		case 'look':
			return m.till_settings_look({}, { locale });
		case 'delivery':
			return m.till_settings_delivery({}, { locale });
	}
}

/**
 * What each section owes the till: the readiness's blockers its own screen clears. 🔴 D-W61-59: «Σειρές παραστατικών»
 * none — the readiness counts the doctor's series, not each office's; its dot is an office of a till without any
 * (`tillSeriesGapsQuery`, the page's own read). 🔴 D-W61-77: «Είδη και τιμές» none, and no dot of its own either. 🔴
 * D-W62-18: «Τρόποι πληρωμής» none — `ERP_PAYMENT_METHOD_MISSING` is every office at once; its dot is an office of a till
 * whose menu does not work (`tillPayAttention`, the readiness' own fact of each office). 🔴 D-W62-2D: «Τερματικά
 * καρτών» none, and no dot of its own (`till.js` `tsWarn`). 🔴 D-W63-04: «Συσκευές και εκτυπωτές» none — a printer that
 * needs a look is never a blocker; its dot is an office's printer (`tillDevicesAttention`, the readiness' own fact). 🔴
 * D-W63-40: «Εμφάνιση απόδειξης» none, and no dot of its own (a logo or a message is never owed). 🔴 D-W63-58: «Αποστολή
 * με email και SMS» none, and no dot of its own («Μόνο τυπωμένη» and «Τελείωσαν τα SMS» are told on its page).
 */
const SECTION_BLOCKERS: Record<TillSettingsSectionId, readonly TillReadinessBlocker[]> = {
	business: ['ERP_ISSUER_MISSING'],
	offices: ['ERP_ISSUER_HQ_MISSING'],
	provider: ['ESP_MISSING', 'ESP_UNVERIFIED'],
	series: [],
	items: [],
	pay: [],
	terminals: [],
	devices: [],
	look: [],
	delivery: []
};

/**
 * 🔴 D-W61-2I (`98-settings.html` «Κουκκίδα στο εικονίδιο σε ό,τι θέλει προσοχή», `till.js` `tsWarn`): a section whose step
 * the readiness says is missing wears the dot on its glyph — «Στοιχεία επιχείρησης» while `ERP_ISSUER_MISSING`, 🔴 «Έδρα
 * και ιατρεία» while `ERP_ISSUER_HQ_MISSING` (D-W61-39: no seat yet, or one that waits for an office), 🔴 «Σύνδεση με τον
 * πάροχο» while `ESP_MISSING` or `ESP_UNVERIFIED` (D-W61-4D: no provider, or a connection that dropped).
 */
export function tillSectionNeedsAttention(
	id: TillSettingsSectionId,
	blockers: readonly TillReadinessBlocker[]
): boolean {
	return SECTION_BLOCKERS[id].some((code) => blockers.includes(code));
}

/**
 * 🔴 D-W62-18 (`w62-b1` γύρος 2, `till.js` `tsWarn` «K.st === 'setup' && id === 'pay'»): the dot of «Τρόποι πληρωμής» — an
 * office with a till whose menu does not work (the readiness' `workingPaymentMethodExists` of each office).
 */
export function tillPayAttention(
	offices: readonly { till: boolean; payWorks: boolean }[]
): boolean {
	return offices.some((office) => office.till && !office.payWorks);
}

/**
 * 🔴 D-W63-04 · D-W63-11 (`till.js` `tsWarn` «id === 'devices'», `124-devices.html` «Πρόβλημα»): the dot of «Συσκευές και
 * εκτυπωτές» — an office with a device whose printer failed its last print (the readiness' `printerAttention` of each
 * office; never a blocker of the till).
 */
export function tillDevicesAttention(offices: readonly { printerAttention?: boolean }[]): boolean {
	return offices.some((office) => office.printerAttention === true);
}
