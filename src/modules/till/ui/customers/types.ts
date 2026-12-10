import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/**
 * 🔴 D-W62-58 (screen 119): where the list leads, already resolved in the page's language by the screen (a module knows no
 * route) — one business's card, and «Νέος πελάτης».
 */
export type TillCustomersLinks = {
	card: (traderId: string) => string;
	newCustomer: string;
};

/**
 * Screen 118 «Πελατολόγιο» · «Επιχειρήσεις» (U-286, U-287; D-W62-45 … 48), since screen 119 (D-W62-58) the list beside a
 * business's card: the page's language, where it leads, the business open beside it (from 1128 its row filled), and
 * «Νέος πελάτης (με ΑΦΜ …)» — the tax number of a search handed to the screen, never through the address. What the list
 * draws is handed back (`onView`): the screen keeps the right column only beside a list with businesses (U-139.1).
 */
export type TillCustomersProps = {
	locale: SupportedLocale;
	links: TillCustomersLinks;
	selectedId?: string | null;
	onNew?: (taxNumber: string) => void;
	onView?: (view: TillCustomersView) => void;
};

/** What the list draws: its wait, a read that failed, no business yet, a search that found none, its rows. */
export type TillCustomersView = 'loading' | 'failed' | 'empty' | 'none' | 'list';
