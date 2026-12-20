import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillExportAddress } from '$modules/till/lib/export';
import type { TillReportAddress } from '$modules/till/lib/reports';

/**
 * The addresses «Αναφορές» leads to, already resolved in the page's language by the screen (a module knows no route): 96
 * (`till`, the way back of 137 opened directly), 🔴 D-W64-88 96's «Ραντεβού χωρίς απόδειξη» (`unbilled`, its section) and
 * 🔴 D-W64-88 · D-W64-96 138 on a period (`export`, «Εξαγωγή για τον λογιστή»).
 */
export type TillReportsLinks = {
	till: string;
	unbilled: string;
	export: (address: TillExportAddress) => string;
};

/**
 * Wave 6.4 · screen 137 «Αναφορές» (D-W64-81 … 89, `/doctor/till-reports`), with what the screen composes from outside the
 * module: what the address asks for (D-W64-86), the doctor's offices (`null` on their way) and the office this device
 * remembers (96's, U-251.3: its «Ραντεβού χωρίς απόδειξη»).
 */
export type TillReportsProps = {
	locale: SupportedLocale;
	links: TillReportsLinks;
	address: TillReportAddress;
	places: readonly TillOfficePlace[] | null;
	office: string | null;
};
