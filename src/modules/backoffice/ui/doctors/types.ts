import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type {
	BackofficeDoctorsAddress,
	BackofficeDoctorsList
} from '$modules/backoffice/lib/paths';

/**
 * Where the list leads, in the page's language and resolved by the screen (a module knows no route): one doctor with what is
 * chosen and searched on the left (`at`), and the page as it stands — the list, a card, a form under it — with another
 * choice (`here`), so a search never closes what is being written beside it. Neither says a search that is no name.
 */
export type BackofficeDoctorsLinks = {
	at: (doctorId: string, list: BackofficeDoctorsList) => string;
	here: (list: BackofficeDoctorsList) => string;
	/** «Νέα εγγραφή γιατρού», with the list as it is beside it. */
	newDoctor: (list: BackofficeDoctorsList) => string;
};

/** Screen 145: what the address asks for, and what it opened beside the list (the card, or a page under it). */
export type BackofficeDoctorsProps = {
	locale: SupportedLocale;
	address: BackofficeDoctorsAddress;
	links: BackofficeDoctorsLinks;
	pane: Snippet;
};

/** What the list draws: its wait, a read that failed, no right to it, nobody, nobody for the words typed, its rows. */
export type BackofficeDoctorsState = 'loading' | 'failed' | 'denied' | 'empty' | 'none' | 'ready';
