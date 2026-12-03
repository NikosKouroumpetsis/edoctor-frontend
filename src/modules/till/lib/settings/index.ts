import { m } from '$paraglide/messages.js';
import type { IoniconName } from '$shared/ui/icons/ionicon';
import type { TillReadinessBlocker } from '$modules/till/api/readiness';

type Locale = 'el' | 'en';

/** The sections of «Ρυθμίσεις ταμείου» built so far (D-W61-08: each joins with its screen, D-W45-02). */
export type TillSettingsSectionId = 'business' | 'offices' | 'provider' | 'series' | 'items';

export type TillSettingsSection = {
	id: TillSettingsSectionId;
	/**
	 * The row's 24 glyph (`till.js` `TI`): «Στοιχεία επιχείρησης» the building, «Έδρα και ιατρεία» the pin, «Σύνδεση με τον
	 * πάροχο» the plug, «Σειρές παραστατικών» the list, «Είδη και τιμές» the price tag.
	 */
	icon: IoniconName;
};

/**
 * 🔴 D-W61-2I · U-252 (`review/wave6/till.js` `TSET`, `98-settings.html` «Οι δέκα γραμμές, σε τέσσερις ομάδες»): the closed
 * register of «Ρυθμίσεις ταμείου» IN GROUPS — a line between two groups, no titles (as «Μενού»), the order in which a till
 * is set up. The prototype's final look is ten rows in four groups; each row joins with its screen (D-W61-08): since screen
 * 99 one group with «Στοιχεία επιχείρησης» alone; 🔴 since screen 100 (D-W61-39) «Έδρα και ιατρεία» second in it; 🔴 since
 * screen 101 (D-W61-4D) «Σύνδεση με τον πάροχο» third; 🔴 since screen 102 (D-W61-59) a SECOND group, «Σειρές
 * παραστατικών» in it, 🔴 and since screen 104 (D-W61-77) «Είδη και τιμές» under it, no dot of its own.
 */
export const tillSettingsGroups: readonly (readonly TillSettingsSection[])[] = [
	[
		{ id: 'business', icon: 'business-outline' },
		{ id: 'offices', icon: 'location-outline' },
		{ id: 'provider', icon: 'power-plug-outline' }
	],
	[
		{ id: 'series', icon: 'list-outline' },
		{ id: 'items', icon: 'pricetag-outline' }
	]
];

/** Every section of the register, in its order: from 950 the list's own address opens the first beside it. */
export const tillSettingsSections: readonly TillSettingsSection[] = tillSettingsGroups.flat();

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
	}
}

/**
 * What each section owes the till: the readiness's blockers its own screen clears. 🔴 D-W61-59: «Σειρές παραστατικών»
 * none — the readiness counts the doctor's series, not each office's; its dot is an office of a till without any
 * (`tillSeriesGapsQuery`, the page's own read). 🔴 D-W61-77: «Είδη και τιμές» none, and no dot of its own either.
 */
const SECTION_BLOCKERS: Record<TillSettingsSectionId, readonly TillReadinessBlocker[]> = {
	business: ['ERP_ISSUER_MISSING'],
	offices: ['ERP_ISSUER_HQ_MISSING'],
	provider: ['ESP_MISSING', 'ESP_UNVERIFIED'],
	series: [],
	items: []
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
