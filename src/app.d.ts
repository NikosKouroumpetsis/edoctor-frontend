import 'unplugin-icons/types/svelte';
import type { ResolvedPathname } from '$app/types';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		/**
		 * Shallow routing (wave 1.5, the doctor's profile): a window of `/doctors/<slug>/details/<section>` opened in
		 * place (`pushState`) carries its section and hints here; `null` is a window closed in place (`replaceState`).
		 */
		interface PageState {
			doctorDetails?: {
				section: string;
				focus?: string;
				office?: string;
				date?: string;
				service?: string;
				/** Opened from the page (its own history entry): closing it goes back one step. */
				inPlace?: boolean;
			} | null;
			/**
			 * Wave 3 (U-102): a booking «Αλλαγή» screen opened from screen 30 (`depth` 1) or from another one of them
			 * (2: «Νέος συγγενής», the code): leaving it goes back that many steps, to the page it came from.
			 */
			booking?: { depth: number };
			/**
			 * Wave 3 (review w3-w2 R1 MINOR-1): this entry was opened FORWARD from a page of this site (the doctor's page
			 * opened the booking), so its «×» may go back through the history; without it, it follows its link.
			 */
			siteBack?: boolean;
			/**
			 * Wave 3 (D-W3-31, the doctor's sign-up): how many pages of the sign-up lie behind this one in the history —
			 * «Πίσω» goes back through them, else to the page before it in place.
			 */
			onboarding?: { depth: number };
			/**
			 * Wave 4 (U-136, U-137, U-138, D-W3-31): an appointment's «Αλλαγή», cancellation or rating opened from it (`depth`
			 * 1) or from another one of them (2: «Θέλετε απλώς άλλη ώρα;», «Προσθήκη συγγενή»): «Άκυρο», «‹» and «Αποθήκευση»
			 * go back that many steps, so the browser's «back» never opens the form again.
			 */
			appointment?: { depth: number };
			/** Wave 4 (U-139): a relative's form opened from the list of relatives, with the same count of steps behind it. */
			relatives?: { depth: number };
			/**
			 * Wave 5.1 (D-W51-46, U-102): the refusal or the cancellation of the doctor's appointment (screen 69) opened from
			 * screen 68 (`depth` 1): «‹», «Να μείνει» and the done action go back that step, to the same 68.
			 */
			doctorAppointment?: { depth: number };
			/**
			 * Wave 5.1 (D-W51-73, U-102): a patient's card of screen 73 opened from screen 68's name or from the list below 1128
			 * (`depth` 1), and «Στοιχεία ασθενή» or the join opened from the card (1): «‹», «Άκυρο» and the done action go back
			 * that step, to where it was opened from — a link alone goes to the list (or the card) in place.
			 */
			doctorPatient?: { depth: number };
			/**
			 * Wave 5.1 (D-W51-90, `sw.js:989` `ap-back`): the doctor's 68 opened from a line of his notifications (screen 75,
			 * `depth` 1): its «‹» goes back that step, to the list — a link alone keeps the 68's own way back.
			 */
			doctorNotification?: { depth: number };
			/**
			 * Wave 5.2 (D-W52-91 / 92, U-219.2): the reply to a review, its report, or the appointment it names (68) opened
			 * from «Κριτικές» (screen 84, `depth` 1): «‹», «Άκυρο» and the done action go back that step, to the same review —
			 * a link alone keeps each page's own way back.
			 */
			doctorReview?: { depth: number };
			/**
			 * Wave 6.4 (D-W64-2E, screen 131): a document's page opened from the list of 130 or from 96's latest receipts
			 * (`depth` 1): its «‹» goes back that step, to the list — a link alone goes to the list in place.
			 */
			tillDocument?: { depth: number };
			/**
			 * Wave 6.4 (D-W64-A8, screen 139): the documents of ONE person opened from its card (73 or 119, `depth` 1) — the
			 * list for one, or one of its documents — and a document opened from that list (one step more): each «‹» goes
			 * back one step (the list's to the card) — a link alone goes to the list, the list to the card, in place.
			 */
			tillPerson?: { depth: number };
			/**
			 * Wave 6.4 (D-W64-38, screen 132): «Πιστωτικό» opened from its document's «Έκδοση πιστωτικού» (131, `depth` 1):
			 * its «‹» goes back that step, to the same 131 — a link alone goes to the 131 in place.
			 */
			tillCredit?: { depth: number };
			/**
			 * Wave 6.4 (D-W64-34, screen 132 ⇒ 131): the credit note 132 just issued in cash, in place of 132 — its 131 says
			 * «Εκδόθηκε το πιστωτικό …» (the navigation's memory alone: a reload, another document, never).
			 */
			tillCreditIssued?: { documentId: string };
			/**
			 * Wave 6.4 (D-W64-5A, screen 134): «Διόρθωση» opened from its document's 131 (`depth` 1), and «Άλλος πελάτης» /
			 * «Νέος πελάτης με ΑΦΜ» opened from it (2, 3): their «‹» goes back that step — a link alone goes on in place.
			 */
			tillFix?: { depth: number };
			/**
			 * Wave 6.4 (D-W64-54, screen 134 ⇒ 131): the correction just sent, in place of 134 — its 131 says «Διορθώθηκε και
			 * ξαναστάλθηκε» (the navigation's memory alone: the document's id, what changed, the number it had before).
			 */
			tillFixed?: {
				documentId: string;
				correction: 'restore' | 'issue-date' | 'counterpart' | 'series-number';
				registry?: boolean;
				from?: string;
			};
			/**
			 * Wave 6.4 (D-W64-6A, screen 135): «Θέλουν προσοχή» opened from 96's «Όλα τα «Θέλουν προσοχή»» (`depth` 1, and
			 * from 136's notifications later): its «‹» goes back that step — a link alone goes to 96 in place.
			 */
			tillAttention?: { depth: number };
			/**
			 * Wave 6.4 (D-W64-86, screen 137): «Αναφορές» opened from 96's «Αναφορές» or from the «Αναφορές» of 130's period
			 * (`depth` 1): its «‹» goes back that step — to 96, or to 96's «Παραστατικά» with the list as it was; a link alone
			 * (the weekly summary's email, a new tab) goes to 96 in place.
			 */
			tillReports?: { depth: number };
			/**
			 * Wave 6.4 (D-W64-96, screen 138): «Εξαγωγή για τον λογιστή» opened from 137's «Εξαγωγή για τον λογιστή» or from a line
			 * of the doctor's notifications (`depth` 1): its «‹» goes back that step — a link alone (the email of an export, a new
			 * tab) goes to 137 in place.
			 */
			tillExport?: { depth: number };
			/**
			 * Wave 7.1 (screen 143): an action of «Ιστορικό» opened from its list below 950, or from «Τελευταίες ενέργειες» of a
			 * doctor or a member (`depth` 1): its «‹» goes back that step — a link alone goes to the list in place.
			 */
			backofficeHistory?: { depth: number };
			/**
			 * Wave 7.1 (screen 142): a member, an invitation or «Νέο μέλος» opened from «Ομάδα» below 950, and «Ρόλος» opened from
			 * the member (`depth` 1): «‹», «Άκυρο» and the done action go back that step — a link alone goes there in place.
			 */
			backofficeTeam?: { depth: number };
			/** Wave 7.1 (screen 144): a page of «Ο λογαριασμός μου» opened from it (`depth` 1), left the same way. */
			backofficeAccount?: { depth: number };
			/**
			 * Wave 7.2 (screens 147, 148): a page of one doctor (the licences, the SMS, a form of theirs) opened from the card or
			 * from another of them, `depth` steps from the card: «‹», «Άκυρο» and the done action go back ONE step.
			 */
			backofficeDoctorPart?: { depth: number };
			/**
			 * Wave 7.2 (screens 145, 146): a doctor opened from the list below 950 (`depth` 1): the card's «‹» goes back that step, to
			 * the list where it was left — a link alone («Αρχική», an action of «Ιστορικό») goes to the list in place.
			 */
			backofficeDoctor?: { depth: number };
			/**
			 * Wave 7.2 (screen 145): the words of the doctors' search when they are no name (a mobile, a tax number, an email) —
			 * never in an address: «back» finds them here, a reload forgets them (no `persistState`). `''`: a name, or nothing.
			 */
			backofficeDoctors?: { q: string };
		}
		// interface Platform {}
	}
}

/**
 * An address of this site as it stands, from its first `/` (a localized path, with its search or anchor). SvelteKit 3 types a
 * leading `/` as a route id with its parameters only; at run time a path without `[…]` comes out as it went in.
 */
declare module '$app/types' {
	export type Pathname = `/${string}`;
}

/** 🔴 Wave 4.5 · screen 63: `resolve` takes such an address too; a route id with parameters keeps SvelteKit's signature. */
declare module '$app/paths' {
	export function resolve(route: `/${string}`): ResolvedPathname;
}

export {};
