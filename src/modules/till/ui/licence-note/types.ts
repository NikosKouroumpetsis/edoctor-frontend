import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillLicenceNotePlace } from '$modules/till/lib/licence';

/**
 * 🔴 D-W61-2K: the note of an ended licence of the till — its last day (`null` none: no note), the address of
 * «Λογαριασμός γιατρού» (screen 94, already resolved in the page's language: a module knows no route), and where the page
 * puts it (its classes, its test id). 🔴 D-W61-B8: on the tab's home its own line (`place: 'home'`).
 */
export type TillLicenceNoteProps = {
	locale: SupportedLocale;
	endsAt: string | null;
	place?: TillLicenceNotePlace;
	accountHref: string;
	testId: string;
	class?: string;
};
