import { useQueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import { useHistorySteps } from '$shared/lib/navigation';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	tillPaymentPlaceQuery,
	tillSaleRunOfQuery,
	tillSaleRunQuery,
	type TillAttemptRef
} from '$modules/till/api/attempts';
import { transmitTillDocument, type TillAttentionFacts } from '$modules/till/api/documents';
import { readTillSendFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillPaymentPage } from '$modules/till/lib/attention';
import { tillWriteFailureText } from '$modules/till/lib/business';
import type { TillAttentionLinks } from '../types';

type Press = 'done' | 'skipped' | 'refused';

/**
 * Wave 6.4 · «Θέλουν προσοχή» (96's section and 135): the two buttons of a card that act before they leave —
 * - 🔴 D-W62-ED · D-W64-67 «Δείτε την πληρωμή» / «Δήλωση»: a sale's payment (the one the pending list names, else the
 *   document's newest) and that payment's page read (the cache the page reads at once), then its 113 / 114 by its receipt
 *   and its id; a refund (D-W64-64) its 133 at once, by the attempt (133 moves to the original itself). Nothing written;
 *   a read that got no answer, or a payment of no receipt, says so — the page stays.
 * - 🔴 D-W64-65 «Αποστολή τώρα»: ONE send a press (the button waits, a second press is none), then the list read again for
 *   96 and 135 (and the documents' lists); the provider's refusal in the answer «Ο πάροχος δεν απαντά αυτή τη στιγμή…», too
 *   many «Πολλές προσπάθειες…», anything else the till's words; the session's end ends it. Never live from a test.
 * - 🔴 D-W64-74 (screen 136): a notification's card or refund nobody declared, known by the payment's id alone — the payment
 *   read first (the cache its page reads at once), then the sale's 113 / 114 by its receipt, or the refund's 133 by the
 *   original it cancels (its credit note once the original is gone). 🔴 w64-w7b: a payment its page cannot be opened for
 *   (no receipt to address it by, no refund of 133, refused, no answer) goes `elsewhere` — the line's own link, 135 —
 *   never a press that leaves the doctor where he was; the session's end ends it.
 * - 🔴 D-W64-7C (w64-w7c): where a payment opens is `lib/attention` `tillPaymentPage` alone — a sale with no receipt of its
 *   own opens the 131 of its document one step on (`tillDocument`: its «‹» comes back), from 96 / 135 and from 75 alike.
 */
export function useTillAttentionActions(options: {
	locale: () => SupportedLocale;
	links: () => Pick<TillAttentionLinks, 'run' | 'refund' | 'document'>;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const words = () => ({ locale: options.locale() });
	const say = (message: string) => toasts?.show({ message });

	let opening = $state<string | null>(null);
	let sending = $state<string | null>(null);
	const documentSteps = useHistorySteps('tillDocument');

	const unread = (): Press => {
		say(m.doctor_dashboard_load_error({}, words()));
		return 'refused';
	};
	// A read refused: the session's end ends it; anything else (403, 404, no answer) says so and the page stays.
	const missed = (error: unknown): Press => {
		if (!(error instanceof ApiError && error.status === 401)) return unread();
		session?.expire({});
		return 'refused';
	};

	async function open(row: TillAttentionFacts): Promise<Press> {
		if (opening !== null) return 'skipped';
		const links = options.links();
		if (row.attempt?.refund) {
			// The screen's address, already resolved (a module knows no route).
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(links.refund(row.id, row.attempt.id));
			return 'done';
		}
		opening = row.id;
		try {
			const attemptId =
				row.attempt?.id ??
				(row.officeId ? await client.fetchQuery(tillSaleRunOfQuery(row.id, row.officeId)) : null);
			const run = attemptId ? await client.fetchQuery(tillSaleRunQuery(attemptId)) : null;
			if (!attemptId || !run) return unread();
			const to = tillPaymentPage({
				refund: false,
				cartId: run.cartId,
				documentId: row.id,
				originalId: null
			});
			if (to.page === 'document') {
				documentSteps.open(links.document(to.documentId), 1);
				return 'done';
			}
			if (to.page !== 'run') return unread();
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(links.run(to.cartId, attemptId));
			return 'done';
		} catch (error) {
			return missed(error);
		} finally {
			opening = null;
		}
	}

	async function openAttempt(attempt: TillAttemptRef, elsewhere: () => void): Promise<Press> {
		if (opening !== null) return 'skipped';
		const links = options.links();
		opening = attempt.id;
		const away = (): Press => {
			elsewhere();
			return 'done';
		};
		try {
			// A press reads it fresh (a card's button may have read it a minute ago: it may have moved since).
			const place = await client.fetchQuery({ ...tillPaymentPlaceQuery(attempt.id), staleTime: 0 });
			// The line said what it is about: a refund answered as a sale (or the other way) is no page of it.
			if (!place || place.refund !== attempt.refund) return away();
			const to = tillPaymentPage(place);
			switch (to.page) {
				case 'run':
					// eslint-disable-next-line svelte/no-navigation-without-resolve
					void goto(links.run(to.cartId, attempt.id));
					return 'done';
				case 'refund':
					// eslint-disable-next-line svelte/no-navigation-without-resolve
					void goto(links.refund(to.documentId, attempt.id));
					return 'done';
				case 'document':
					documentSteps.open(links.document(to.documentId), 1);
					return 'done';
				default:
					return away();
			}
		} catch (error) {
			if (!(error instanceof ApiError && error.status === 401)) return away();
			session?.expire({});
			return 'refused';
		} finally {
			opening = null;
		}
	}

	async function send(row: TillAttentionFacts): Promise<Press> {
		if (sending !== null) return 'skipped';
		sending = row.id;
		try {
			if ((await transmitTillDocument(row.id)) === 'refused') {
				say(m.till_provider_down({}, words()));
			}
			return 'done';
		} catch (error) {
			const reason = readTillSendFailure(error);
			if (reason === 'session') {
				session?.expire({});
				return 'refused';
			}
			say(
				tillWriteFailureText(
					reason === 'rate-limited' ? 'rate-limited' : 'unknown',
					options.locale()
				)
			);
			return 'refused';
		} finally {
			sending = null;
			void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
			void client.invalidateQueries({ queryKey: tillQueryKeys.documents() });
			void client.invalidateQueries({ queryKey: tillQueryKeys.saleDone(row.id) });
		}
	}

	return {
		/** 🔴 D-W62-ED: the document whose payment is being opened (`null` none). */
		get opening() {
			return opening;
		},
		/** 🔴 D-W64-65: the document being sent now (`null` none). */
		get sending() {
			return sending;
		},
		open,
		/**
		 * 🔴 D-W64-74: a payment by its id alone (a notification's) — its 113 / 114, or the refund's 133; 🔴 w64-w7b: else
		 * `elsewhere`.
		 */
		openAttempt,
		send
	};
}

export type TillAttentionActions = ReturnType<typeof useTillAttentionActions>;
