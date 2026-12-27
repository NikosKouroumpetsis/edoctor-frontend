import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { BackofficeAccountAddress } from '$modules/backoffice/lib/paths';

/** Every address «Ο λογαριασμός μου» leads to, in the page's language and resolved by the screen. */
export type StaffAccountLinks = {
	menu: string;
	account: string;
	password: string;
	phone: string;
	codes: string;
};

/** What a new phone scans, kept in this page's memory alone (never a cache, a storage or an address). */
export type StaffPhoneToScan = { ticket: string; secret: string; otpauthUri: string };

/** The six digits as the sign-in draws them: what is typed, what was wrong with it, Enter with all six. */
export type StaffCodePart = {
	readonly value: string;
	type: (value: string) => void;
	readonly error: string | null;
	readonly disabled: boolean;
	submit: () => void;
	prompt?: string;
	testId: string;
};

/** The eight codes of need as the sign-in draws them, shown this once, and what «Τέλος» does. */
export type StaffRecoveryCodesPart = { readonly codes: readonly string[]; done: () => void };

/**
 * The three pieces the sign-in and this page share — the QR with its key, the six digits, the eight codes. They are the
 * auth module's, so the screen composes them (a module never imports another).
 */
export type StaffSecondStepParts = {
	phone: Snippet<[Pick<StaffPhoneToScan, 'secret' | 'otpauthUri'>]>;
	code: Snippet<[StaffCodePart]>;
	codes: Snippet<[StaffRecoveryCodesPart]>;
};

/** Screen 144 «Ο λογαριασμός μου»: the page itself, or the one of its three pages the address names. */
export type StaffAccountProps = {
	locale: SupportedLocale;
	address: BackofficeAccountAddress;
	links: StaffAccountLinks;
	parts: StaffSecondStepParts;
};

/** What a read of the page draws: its wait, a failure, a role that may not read it, its facts. */
export type StaffAccountView = 'loading' | 'failed' | 'denied' | 'ready';

/** How I prove it is me before my second step changes: the phone I have, or a code of need. */
export type StaffProofMeans = 'phone' | 'recovery';
