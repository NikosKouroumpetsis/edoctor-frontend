import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/**
 * The addresses «Αποστολή με email και SMS» leads to, already resolved in the page's language by the screen (a module knows
 * no route): «Ρυθμίσεις ταμείου» («‹» below 950), «Ειδοποιήσεις και SMS» (93) — 🔴 D-W63-57 gave the till's licence alone
 * none; rewritten by D-W64-7B (screen 136): 93 is his too, his rows alone — and «Email επικοινωνίας» of «Λογαριασμός
 * γιατρού» (D-W63-55: an account without an email).
 */
export type TillDeliveryLinks = {
	settings: string;
	notifications: string;
	accountEmail: string;
};

/** Where the page stands: its reads on their way, one without an answer, or the doctor's settings. */
export type TillDeliveryView = 'loading' | 'failed' | 'ready';

/**
 * «Αποστολή με email και SMS» (screen 128, U-304; D-W63-50 … 58): the page's language, the doctor's offices as the screen
 * read them (`null` on their way; a read that failed, and how to ask again) — the office whose latest receipt the preview
 * shows and the test carries — an ended licence (everything shown, nothing changed, no test; the preview still works), the
 * addresses and the note of an ended licence (below 950).
 */
export type TillDeliveryProps = {
	locale: SupportedLocale;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	readOnly: boolean;
	links: TillDeliveryLinks;
	note?: Snippet;
	/** 🔴 D-W64-7B: the till's licence alone (Β, Δ) — the row of 93 is his «Ειδοποιήσεις». */
	tillOnly?: boolean;
};
