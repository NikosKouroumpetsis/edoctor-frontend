import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { DoctorSmsSwitchesChange } from '$modules/doctor-dashboard/api/sms';
import type { DoctorNotificationSettingsPage } from '$modules/doctor-dashboard/lib/paths';

/** Every address «Ειδοποιήσεις και SMS» leads to, resolved by the page that holds it in the page's language. */
export type DoctorNotificationsLinks = {
	/** «‹» of the page below 950: «Ρυθμίσεις ιατρείου». */
	settings: string;
	/** The page itself: «‹» of «Ιστορικό SMS» below 950. */
	hub: string;
	/** «Ιστορικό» (U-102: a page of its own). */
	history: string;
	/** «γράψτε μας»: the contact of the Help Centre (D-W53-104.3). */
	help: string;
};

/**
 * «Ειδοποιήσεις και SMS» (screen 93, D-W53-104): the page's language, the page its address names (`null` the page itself,
 * `history` «Ιστορικό SMS»), its addresses, and «Οι ειδοποιήσεις σας» — the doctor's own rows of the centre, screen 59's,
 * composed by the screen from the notifications module (a module never imports another). Its other facts are the
 * browser's own reads.
 */
export type DoctorNotificationsProps = {
	locale: SupportedLocale;
	page: DoctorNotificationSettingsPage;
	links: DoctorNotificationsLinks;
	yours?: Snippet;
	/**
	 * 🔴 D-W64-77 (screen 136): the till's licence alone — «Ειδοποιήσεις», his own rows only (no SMS to patients: they are
	 * the appointments'), «‹» to his list (`links.settings`) at every width.
	 */
	tillOnly?: boolean;
};

/** Where a read of the page stands: on its way, without an answer, or answered. */
export type DoctorSmsState = 'loading' | 'failed' | 'ready';

/** The field one press writes: a switch, or the reminder's hours. */
export type DoctorSmsField = DoctorSmsSwitchesChange['field'];

/** A press held in its new place while its writes are out (screen 59's D-W45-24): the change, and how many are out. */
export type DoctorSmsPendingPress = { change: DoctorSmsSwitchesChange; writes: number };
