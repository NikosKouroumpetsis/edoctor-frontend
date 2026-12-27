import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type {
	BackofficeHistoryAddress,
	BackofficeHistoryList
} from '$modules/backoffice/lib/paths';

/** Every address of screen 143, resolved by the screen in the page's language (a module knows no route). */
export type HistoryLinks = {
	menu: string;
	doctors: string;
	/** The list alone, or one action beside it, with what was chosen and searched. */
	at: (entryId: string | null, list: BackofficeHistoryList) => string;
	doctor: (doctorId: string) => string;
	/** «Ομάδα», for whoever may open it. */
	team: string | null;
};

export type HistoryProps = {
	locale: SupportedLocale;
	address: BackofficeHistoryAddress;
	links: HistoryLinks;
};

export type HistoryListView = 'loading' | 'failed' | 'denied' | 'empty' | 'none' | 'ready';
export type HistoryEntryState = 'loading' | 'failed' | 'missing' | 'ready';
