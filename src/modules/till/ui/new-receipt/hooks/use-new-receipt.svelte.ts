import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { createTillSaleCart, tillOpenCartQuery } from '$modules/till/api/cart';
import { isTillAppointmentRefusal, readTillSaleFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillWriteFailureText } from '$modules/till/lib/business';
import type { TillNewReceiptLinks } from '../types';

type Press = 'done' | 'skipped' | 'refused';

/**
 * 🔴 D-W62-ED · EA · EI (`sale.js` `start` / `askSheet` / `q-askgo` / `q-asknew`): «Νέα απόδειξη» of 96 and of 115, ONE
 * action. The office keeps ONE open receipt for every device: its open receipt is read first (fresh); one begun ⇒ the
 * question «Υπάρχει ανοιχτή απόδειξη» (its facts from the read in the query cache, never copied); none ⇒ ONE new receipt ⇒
 * its 107. A 409 meanwhile (an EMPTY open receipt — nothing begun, D-W61-B6 — or one begun on another device that moment)
 * reads again: begun ⇒ the question, else the empty one is replaced. «Συνέχεια αυτής» ⇒ its 107; «Ακύρωση και νέα
 * απόδειξη» ⇒ ONE new receipt with `replace` ⇒ its 107 and «Η προηγούμενη απόδειξη ακυρώθηκε». Nothing on opening.
 */
export function useTillNewReceipt(options: {
	locale: () => SupportedLocale;
	links: () => TillNewReceiptLinks;
	/** 115 says «Νέα απόδειξη» as the receipt opens (`q-dnew`); 96 opens it without a word (`k-new`). */
	announce?: boolean;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	// The office whose open receipt the question is about (`null`: no question) and, from an appointment (screen 117), the
	// appointment the new receipt is for; the open receipt's facts stay in the query cache.
	let asking = $state<{ officeId: string; appointmentId: string | null } | null>(null);
	const openRead = createQuery(() => ({
		...tillOpenCartQuery(asking?.officeId ?? ''),
		enabled: browser && asking !== null
	}));
	const openFacts = $derived({ data: openRead.data });
	const question = $derived(asking !== null ? (openFacts.data ?? null) : null);

	let busy = $state(false);
	let replacing = $state(false);
	let leaving = false;

	const creator = createMutation<
		string | null,
		unknown,
		{ officeId: string; replace: boolean; appointmentId: string | null }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ officeId, replace, appointmentId }) =>
			createTillSaleCart(officeId, replace, appointmentId)
	}));

	const words = () => ({ locale: options.locale() });

	/** ONE step to the receipt's 107 (the browser's «back» returns to the page that asked). */
	function open(cartId: string, message: string | null) {
		if (leaving) return;
		leaving = true;
		asking = null;
		if (message) toasts?.show({ message });
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().cart(cartId), { replaceState: false });
	}

	/** The office's open receipt as the server says it now — read again, kept where the page's reads keep it. */
	function readOpen(officeId: string) {
		return client.fetchQuery({ ...tillOpenCartQuery(officeId), staleTime: 0 });
	}

	/**
	 * A refused write: the session's ends it; the office not there for the doctor any more (403 / 404, the licence) ⇒
	 * «Ταμείο» (96 reads its day again); too many, or anything else, say the till's words.
	 */
	function refuse(error: unknown): Press {
		const reason = readTillSaleFailure(error);
		if (reason === 'session') {
			session?.expire({});
		} else if (reason === 'gone' || reason === 'forbidden') {
			asking = null;
			const till = options.links().till;
			if (till && !leaving) {
				leaving = true;
				// eslint-disable-next-line svelte/no-navigation-without-resolve
				void goto(till, { replaceState: true });
			} else {
				void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
			}
		} else {
			toasts?.show({
				message: tillWriteFailureText(
					reason === 'rate-limited' ? 'rate-limited' : 'unknown',
					options.locale()
				)
			});
		}
		return 'refused';
	}

	/**
	 * ONE new receipt of the office (`replace`: the open one abandoned in the same write; 🔴 D-W62-G0: from an appointment,
	 * its receipt) ⇒ its 107.
	 */
	async function create(
		officeId: string,
		replace: boolean,
		appointmentId: string | null = null
	): Promise<Press> {
		const cartId = await creator.mutateAsync({ officeId, replace, appointmentId });
		void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
		if (!cartId) return refuse(null);
		const message = replace
			? m.payments_sale_open_ask_replaced({}, words())
			: options.announce
				? m.till_setup_new_receipt({}, words())
				: null;
		open(cartId, message);
		return 'done';
	}

	/** «Νέα απόδειξη»: the office's open receipt first — begun ⇒ the question; none ⇒ ONE new receipt (a 409: read again). */
	async function start(officeId: string): Promise<Press> {
		if (busy || leaving || asking !== null) return 'skipped';
		busy = true;
		try {
			if (await readOpen(officeId)) {
				asking = { officeId, appointmentId: null };
				return 'skipped';
			}
			try {
				return await create(officeId, false);
			} catch (error) {
				if (readTillSaleFailure(error) !== 'changed') return refuse(error);
			}
			if (await readOpen(officeId)) {
				asking = { officeId, appointmentId: null };
				return 'skipped';
			}
			return await create(officeId, true);
		} catch (error) {
			return refuse(error);
		} finally {
			busy = false;
		}
	}

	/**
	 * 🔴 D-W62-G8 · GC (screen 117 «Απόδειξη» of an appointment): ONE write first — the server opens the appointment's receipt,
	 * or answers its open one as it is ⇒ its 107. The office's OTHER open receipt (409) is read fresh: begun ⇒ the question
	 * (its «Ακύρωση και νέα απόδειξη» opens this appointment's), empty ⇒ replaced without one. The appointment changed under
	 * the page (issued meanwhile, no longer «ήρθε», D-W62-G3 / G4) ⇒ `changed`: the page reads it again.
	 */
	async function startAppointment(
		officeId: string,
		appointmentId: string
	): Promise<Press | 'changed'> {
		if (busy || leaving || asking !== null) return 'skipped';
		busy = true;
		try {
			try {
				return await create(officeId, false, appointmentId);
			} catch (error) {
				if (isTillAppointmentRefusal(error)) return 'changed';
				if (readTillSaleFailure(error) !== 'changed') return refuse(error);
			}
			if (await readOpen(officeId)) {
				asking = { officeId, appointmentId };
				return 'skipped';
			}
			return await create(officeId, true, appointmentId);
		} catch (error) {
			return isTillAppointmentRefusal(error) ? 'changed' : refuse(error);
		} finally {
			busy = false;
		}
	}

	return {
		/** «Νέα απόδειξη» on its way: its button busy, presses refused. */
		get busy() {
			return busy;
		},
		/** «Ακύρωση και νέα απόδειξη» on its way. */
		get replacing() {
			return replacing;
		},
		/** The open receipt the question is about (`null`: no question). */
		get question() {
			return question;
		},
		start,
		startAppointment,
		/** «Συνέχεια αυτής»: the open receipt's 107. */
		keep() {
			if (question) open(question.id, null);
		},
		/**
		 * «Ακύρωση και νέα απόδειξη»: ONE new receipt that abandons the open one (🔴 D-W62-GC: from an appointment, that
		 * appointment's receipt).
		 */
		async replace(): Promise<Press> {
			const asked = asking;
			if (!asked || replacing || leaving) return 'skipped';
			replacing = true;
			try {
				return await create(asked.officeId, true, asked.appointmentId);
			} catch (error) {
				return refuse(error);
			} finally {
				replacing = false;
			}
		},
		close() {
			asking = null;
		}
	};
}

export type TillNewReceipt = ReturnType<typeof useTillNewReceipt>;
