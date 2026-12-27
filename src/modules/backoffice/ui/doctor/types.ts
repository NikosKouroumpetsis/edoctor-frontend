import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/**
 * Where a doctor's card leads, in the page's language and resolved by the screen (a module knows no route): «‹» to the list
 * as it was left, and the doctor's page as every visitor sees it.
 */
export type BackofficeDoctorLinks = {
	back: string;
	publicProfile: (slug: string) => string;
	/** The doctor's own pages for the team: the sign-up while it is not finished (screen 150), then all of them (151). */
	registration: string;
	setup: string;
};

/**
 * Screen 146: the doctor the address names. The licences, the SMS packages and the latest actions are parts of their own,
 * each with its own reads, composed by the screen in the card's order.
 */
export type BackofficeDoctorProps = {
	locale: SupportedLocale;
	doctorId: string;
	links: BackofficeDoctorLinks;
	licenses?: Snippet;
	packages?: Snippet;
	history?: Snippet;
};

/** What the card draws: its wait, the card, no such doctor, no right to it, a read that failed. */
export type BackofficeDoctorState = 'loading' | 'ready' | 'missing' | 'denied' | 'failed';
