import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillCustomerManualValues } from '$modules/till/lib/customer';
import type { TillCustomerMemory } from './hooks/memory.svelte';

/**
 * 🔴 D-W62-58: what the address of a business names — the card, its two pages of change (U-102: a page, never a window),
 * «Νέος πελάτης», or (from 1128, beside the list with nothing chosen) «Ο πελάτης · Διαλέξτε μια επιχείρηση από τη λίστα.».
 */
export type TillCustomerPage =
	| { kind: 'choose' }
	| { kind: 'card'; traderId: string }
	| { kind: 'contact'; traderId: string }
	| { kind: 'edit'; traderId: string }
	| { kind: 'new' };

/** A page of change of the card (`/doctor/patients/businesses/<id>/contact|edit`). */
export type TillCustomerStep = 'contact' | 'edit';

/**
 * The addresses «Ο πελάτης» leads to, already resolved in the page's language by the screen (a module knows no route): the
 * businesses' list (where an archive goes back, the card's «‹» below 950), one business's card, its pages of change, and
 * the card of a patient of the doctor (73's, an account's).
 */
export type TillCustomerLinks = {
	list: string;
	card: (traderId: string) => string;
	step: (traderId: string, step: TillCustomerStep) => string;
	patient: (patientId: string) => string;
	/**
	 * 🔴 D-W64-A7 · D-W64-A8 (screen 139): the business's list for one («Όλα τα τιμολόγια») and one of its documents there
	 * (131; from 1128 beside that list).
	 */
	documents: (traderId: string) => string;
	document: (traderId: string, documentId: string) => string;
};

/** 🔴 D-W62-5D: one patient of «Σύνδεση με ασθενή» (screen 73's search, composed by the screen): its id, name, line. */
export type TillCustomerPatientChoice = { patientId: string; name: string; line: string | null };

/**
 * 🔴 D-W62-5D (study §2.5: the screen reads the doctor's patients and hands the till their FACTS): the patients of «Σύνδεση
 * με ασθενή» — the words searched, the doctor's patients for them (accounts only: the server proves the link by an
 * account's appointments, D-W62-53), whether they are on their way or failed; the window opens and closes the read.
 */
export type TillCustomerPatients = {
	readonly typed: string;
	readonly state: 'loading' | 'failed' | 'ready';
	readonly choices: readonly TillCustomerPatientChoice[];
	search: (typed: string) => void;
	open: (open: boolean) => void;
	retry: () => void;
};

/** 🔴 D-W62-5D: the patient a business is (screen 73's words of its card, composed by the screen); `null` while unread. */
export type TillCustomerLinkedPatient = { name: string; line: string | null };

/**
 * Screen 119 «Ο πελάτης» (U-288; D-W62-55 … 5F): the page's language, the page the address names, the addresses, what
 * the screen composes of the doctor's patients (none for the till's licence alone: no «Ασθενής», D-W62-45 / 5D), the
 * tax number «Νέος πελάτης με ΑΦΜ …» brought from the list (never through the address), and the memory of what a page of
 * change saved for the card it goes back to.
 */
export type TillCustomerProps = {
	locale: SupportedLocale;
	page: TillCustomerPage;
	links: TillCustomerLinks;
	patients?: TillCustomerPatients | null;
	linked?: TillCustomerLinkedPatient | null;
	prefill?: string;
	memory: TillCustomerMemory;
};

export type TillNewCustomerOutcome =
	| 'done'
	| 'failed'
	| 'expired'
	| { traderId: string; archived: boolean };

export type TillNewCustomerByHand = TillCustomerManualValues & { taxNumber: string };

export type TillNewCustomerEnd = {
	/**
	 * 🔴 D-W64-5A (screen 134 «Άλλος πελάτης»): the business is always kept among the doctor's — the end gets its id
	 * (`held`, «saved»), never a registry's receipt or details typed for one document (a correction takes a stored customer
	 * alone, D-W64-52); no «keep» row is drawn.
	 */
	keeps?: boolean;
	eyebrow: string | null;
	backHref: string;
	found: (receiptId: string, keep: boolean) => Promise<TillNewCustomerOutcome>;
	byHand: (details: TillNewCustomerByHand) => Promise<TillNewCustomerOutcome>;
	held: (traderId: string, how: 'held' | 'saved' | 'restored') => Promise<TillNewCustomerOutcome>;
};
