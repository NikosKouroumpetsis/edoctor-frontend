import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillTerminalsFailure } from '$modules/till/api/failure';
import { saveTillWorldline } from '$modules/till/api/terminals';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { tillWorldlinePlan, tillWorldlineTyped } from '$modules/till/lib/terminals';

/**
 * Wave 6.2 · screen 121 «Λογαριασμός Worldline» (D-W62-28, U-169; `sale.js` `tmSheet` `wl`, `q-tmwlsave`): the window's
 * form — the doctor's ONE account for every office.
 * - 🔴 U-169 · U-65.6: the name starts EMPTY (what is stored is told by «Τώρα: {κρυμμένο}. …», the server's mask) and what
 *   is typed lives in these runes alone — never the query cache (the write is a plain call, not a TanStack mutation: one
 *   keeps its variables), a storage, the history, a log or an address; a closed window empties it.
 * - «Αποθήκευση» without an account and without a name ⇒ «Γράψτε το όνομα χρήστη του λογαριασμού Worldline.»; with one,
 *   the switch alone is a change (`PATCH`). Done ⇒ the page read again, «Αποθηκεύτηκε. Η κάρτα μέσω Worldline δουλεύει σε
 *   όλα τα ιατρεία.», the window closes. Refused ⇒ the page's words under the field, never the server's.
 * - 🔴 D-W62-01: an ended licence reads only.
 */
export function useTillWorldline(options: {
	locale: () => SupportedLocale;
	/** The account as the server tells it (`null` none): whether one is stored, and its switch. */
	stored: () => { dcc: boolean } | null;
	readOnly: () => boolean;
	afterWrite: () => Promise<void>;
	onDone: () => void;
}) {
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	let typed = $state('');
	let dcc = $state(false);
	let tried = $state(false);
	let pending = $state(false);
	let failure = $state<string | null>(null);

	const locked = $derived(options.readOnly() || pending);
	// «Αποθήκευση» pressed without an account and without a name.
	const missing = $derived(
		tried && options.stored() === null && tillWorldlineTyped(typed).trim() === ''
	);

	return {
		get typed() {
			return typed;
		},
		get dcc() {
			return dcc;
		},
		get locked() {
			return locked;
		},
		get pending() {
			return pending;
		},
		/** «Γράψτε το όνομα χρήστη του λογαριασμού Worldline.» (`null` none). */
		get missingText() {
			return missing
				? m.till_terminals_worldline_login_required({}, { locale: options.locale() })
				: null;
		},
		/** The words of a refused save (`null` none). */
		get failureText() {
			return failure;
		},
		/** The window opens: the name empty, the switch as stored. */
		start() {
			typed = '';
			dcc = options.stored()?.dcc ?? false;
			tried = false;
			failure = null;
		},
		/** The window closes: what was typed goes with it. */
		clear() {
			typed = '';
			tried = false;
			failure = null;
		},
		/** The name as typed (no character of control, 255 at most); typing takes the words away. */
		type(raw: string) {
			if (locked) return;
			typed = tillWorldlineTyped(raw);
			failure = null;
		},
		toggleDcc(next: boolean) {
			if (locked) return;
			dcc = next;
			failure = null;
		},
		/** 🔴 D-W62-28 «Αποθήκευση»: `true` once the account is stored. */
		async save(): Promise<boolean> {
			if (locked) return false;
			tried = true;
			failure = null;
			const plan = tillWorldlinePlan(options.stored() !== null, typed, dcc);
			if (!plan) return false;
			pending = true;
			try {
				await saveTillWorldline(plan);
			} catch (error) {
				pending = false;
				const reason = readTillTerminalsFailure(error);
				if (reason === 'session') {
					session?.expire({});
					return false;
				}
				// Gone or made elsewhere meanwhile: read it again; the field keeps what was typed.
				if (reason !== 'rate-limited') await options.afterWrite();
				failure = tillWriteFailureText(
					reason === 'rate-limited' ? 'rate-limited' : 'unknown',
					options.locale()
				);
				return false;
			}
			typed = '';
			tried = false;
			await options.afterWrite();
			pending = false;
			options.onDone();
			toasts?.show({ message: m.till_terminals_worldline_saved({}, { locale: options.locale() }) });
			return true;
		}
	};
}

export type TillWorldline = ReturnType<typeof useTillWorldline>;
