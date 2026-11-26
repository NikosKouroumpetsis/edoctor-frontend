import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type {
	DoctorCalendarReturn,
	DoctorCalendarSyncOutcome,
	DoctorPracticeSettingsAddress
} from '$modules/doctor-dashboard/lib/paths';
import type { DoctorOfficePhoneRule } from '$modules/doctor-dashboard/ui/office-edit';

/**
 * «Ρυθμίσεις ιατρείου» (D-W53-02, D-W53-21) and the section its address names: the page's language and what
 * `/doctor/practice-settings/[...path]` read of the address — the list alone, a section, or a step of «Νέο ιατρείο».
 * 🔴 D-W53-39 / 40 (screen 87): and one office and its pages — with what the screen composes from outside the module:
 * the sign-in's rule for a phone (W8-Σ1) and what a write of an office makes old outside it (the public page in the same
 * tab, `study/w53-web.md` §0 risk 4).
 */
export type DoctorPracticeSettingsPageProps = {
	locale: SupportedLocale;
	address?: DoctorPracticeSettingsAddress;
	/**
	 * 🔴 D-W53-84: the calendar the hours were opened from (`?from=calendar`), its way back; `hub` (D-W53-85.9) a page of
	 * the hours' hub the calendar opened; `null` none.
	 */
	calendar?: DoctorCalendarReturn | null;
	/** 🔴 D-W53-90: the hours opened from «Ρυθμίσεις κρατήσεων» (`?from=booking`), their way back to it. */
	fromBooking?: boolean;
	/**
	 * 🔴 D-W53-92 (screen 91, «Κινητό»): the account's own mobile flow with a code by SMS (screen 57's «Προσωπικά
	 * στοιχεία»), with its way back to screen 91 — an address of another module, composed by the screen.
	 */
	accountPhone?: string | null;
	/**
	 * 🔴 D-W53-100.3: the return from a provider's consent page the hub's address carried (`?code=&provider=`): `null` none;
	 * `outcome: null` words out of the closed lists, which show nothing. Either way its words leave the address once read.
	 */
	calendarSyncReturn?: { outcome: DoctorCalendarSyncOutcome | null } | null;
	/** 🔴 D-W53-100.3: where «Σύνδεση» takes the whole page (the browser's own by default; a spec's stand-in). */
	leave?: (url: string) => void;
	phone?: DoctorOfficePhoneRule;
	/**
	 * 🔴 D-W53-104.2 (screen 93): «Οι ειδοποιήσεις σας» — the doctor's own rows of the centre (screen 59's rows of the
	 * `DOCTOR` side), composed by the screen from the notifications module (a module never imports another).
	 */
	notifications?: Snippet;
	onOfficeWrite?: () => void;
};
