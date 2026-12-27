import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffDoctorCard } from '$modules/backoffice/api/doctors';

/** One of the parts the bar leads to, resolved by the screen: «Προφίλ γιατρού», «Ρυθμίσεις ιατρείου». */
export type DoctorWorkArea = { key: string; label: string; href: string; current: boolean };

/**
 * Screens 150 and 151: a doctor's own pages (`children`), opened by the team for the doctor the address names. `pathOf` is
 * where a page of the doctor's stands for the team; `isInside` whether an address is still one of these pages; `unsaved`
 * whether what was typed would be lost by leaving them.
 */
export type DoctorWorkProps = {
	locale: SupportedLocale;
	doctorId: string;
	cardHref: string;
	areas?: readonly DoctorWorkArea[];
	pathOf: (path: string) => string;
	isInside: (url: URL) => boolean;
	children: Snippet;
};

/** The pages of one account, once the card named it. */
export type DoctorVisitProps = Pick<
	DoctorWorkProps,
	'locale' | 'pathOf' | 'isInside' | 'children'
> & {
	account: Pick<StaffDoctorCard, 'doctorId' | 'tenantUserId'>;
};

/** What the screen draws under its bar: its wait, the pages, no such doctor, no right, a banned account, a lost read. */
export type DoctorWorkState = 'loading' | 'ready' | 'missing' | 'denied' | 'banned' | 'failed';
