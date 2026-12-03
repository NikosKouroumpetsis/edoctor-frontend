import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillTaxPage } from '$modules/till/lib/series-form';

/**
 * The addresses «Σειρές παραστατικών» leads to, already resolved in the page's language by the screen (a module knows no
 * route): «Ρυθμίσεις ταμείου» («‹» below 950), «Έδρα και ιατρεία» (an office without a till, D-W61-5A), the section itself
 * and the section with one office named in its search (D-W61-59: the office stays through a reload and «πίσω»). 🔴
 * D-W61-69 (screen 103): «Νέα σειρά» for one office (in its search too), the page of one series and of one of its taxes.
 */
export type TillSeriesLinks = {
	settings: string;
	offices: string;
	list: string;
	office: (officeId: string) => string;
	newSeries: (officeId: string) => string;
	series: (seriesId: string) => string;
	tax: (seriesId: string, tax: TillTaxPage) => string;
};

/**
 * 🔴 D-W61-69: the page under the section the address names — «Νέα σειρά», or one series and (`tax`) one of its two taxes;
 * `null` the section itself (screen 102).
 */
export type TillSeriesPage =
	| { kind: 'new' }
	| { kind: 'series'; seriesId: string; tax: TillTaxPage | null };

/**
 * Where the page stands for the office it shows: its reads on their way, one without an answer, an office without a till
 * (D-W61-5A), a till without series (D-W61-5E), or its series.
 */
export type TillSeriesView = 'loading' | 'failed' | 'no-till' | 'empty' | 'list';

/**
 * «Σειρές παραστατικών» (screen 102, D-W61-59 … 5F) and the pages under it (screen 103, D-W61-69 … 6H): the page's
 * language, the office its address names (`null` none: the first), the page under it (`null` the section), the doctor's
 * offices as the screen read them (`null` on their way; a read that failed, and how to ask again), an ended licence
 * (D-W61-5F / 6H), the addresses, the note of an ended licence (below 950) and what a write makes old outside the module.
 */
export type TillSeriesProps = {
	locale: SupportedLocale;
	officeId: string | null;
	page?: TillSeriesPage | null;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	readOnly: boolean;
	links: TillSeriesLinks;
	note?: Snippet;
	onWrite?: () => void;
};
