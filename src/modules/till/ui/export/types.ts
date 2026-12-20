import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillExportAddress } from '$modules/till/lib/export';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/**
 * The addresses «Εξαγωγή για τον λογιστή» leads to, already resolved in the page's language by the screen (a module knows
 * no route): 137 (`reports`, the way back of 138 opened directly) and 135 (`attention`, «Θέλουν προσοχή» of the note of
 * what waits).
 */
export type TillExportLinks = { reports: string; attention: string };

/**
 * Wave 6.4 · screen 138 «Εξαγωγή για τον λογιστή» (D-W64-91 … 97, `/doctor/till-export`), with what the screen composes from
 * outside the module: what the address asks for (D-W64-96: 137's month, 136's link) and the doctor's offices (`null` on
 * their way).
 */
export type TillExportProps = {
	locale: SupportedLocale;
	links: TillExportLinks;
	address: TillExportAddress;
	places: readonly TillOfficePlace[] | null;
};
