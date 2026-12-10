import { tick, untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import { newUuid } from '$shared/lib/ids';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	retryTillSaleDelivery,
	sendTillSaleAgain,
	tillSaleFollowUpQuery,
	type TillSaleAgain
} from '$modules/till/api/delivery';
import { readTillSaleAgainFailure } from '$modules/till/api/failure';
import { tillSaleIssuedQuery } from '$modules/till/api/issued';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillSaleReceiptPrintQuery } from '$modules/till/api/receipt-print';
import { ensureTillBrowserStation } from '$modules/till/api/stations';
import {
	TILL_SALE_PAY_EMAIL_MAX_LENGTH,
	TILL_SALE_PAY_MOBILE_MAX_LENGTH
} from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	TILL_SALE_DONE_AGAIN_EMPTY,
	tillSaleDoneAgain,
	tillSaleDoneAgainPlan,
	tillSaleDonePage,
	type TillSaleDoneAgainDraft
} from '$modules/till/lib/sale-done';
import { tillSaleDeliveryRefusalText } from '$modules/till/lib/sale-pay';
import { tillSaleReceiptSheet } from '$modules/till/lib/sale-print';
import type { TillSaleDoneLinks, TillSaleDoneView } from '../types';
import { recallTillSaleGiven } from './given';

type Press = 'done' | 'skipped' | 'refused';

/** An answer that never came (no network, the server's own failure): its key is kept — the same press is the same send. */
function isLost(error: unknown): boolean {
	return !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
}

/**
 * Screen 115 «Εκδόθηκε» (D-W62-E4 … E8, EH, EI): ONE issued receipt — opening it only reads, at the server's pace while the
 * transmission or a send still moves; «Δόθηκαν» from the page's memory of 112 alone; 🔴 D-W62-E8 «Στείλτε ξανά» reads what
 * may be sent when its window opens and sends ONE job a press (SMS / email, with its key, from this browser's station —
 * none ⇒ the till's words, never silent, D-W62-EI); 🔴 D-W62-E7 «Ξανά» ONE action on the failed send; 🔴 D-W62-E9
 * «Εκτύπωση» ONE new read of the print model, ONE `window.print()`, nothing kept after it. A receipt not there for the
 * doctor, or an ended licence, leaves for «Ταμείο». «Νέα απόδειξη» is 96's (`ui/new-receipt`, D-W62-EA · ED).
 */
export function useTillSaleDone(options: {
	locale: () => SupportedLocale;
	documentId: () => string;
	links: () => TillSaleDoneLinks;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);

	const read = createQuery(() => ({
		...tillSaleIssuedQuery(options.documentId()),
		enabled: browser
	}));
	const reads = $derived({ data: read.data, error: read.error, isSuccess: read.isSuccess });
	const issued = $derived(reads.data ?? null);
	// 🔴 D-W62-B9 · E5: what 112 left in the page's memory, read once — never a field, never sent.
	const givenInCents = recallTillSaleGiven(
		client,
		untrack(() => options.documentId())
	);
	const page = $derived(
		issued ? tillSaleDonePage(issued, { givenInCents }, options.locale()) : null
	);

	// 🔴 D-W62-E4 · CE: a receipt not the doctor's (404, no licence) or an ended licence — «Ταμείο» (96 shows the truth).
	const gone = $derived(
		readOnly || (reads.error instanceof ApiError && [403, 404].includes(reads.error.status))
	);
	// An answer that is no receipt of the page, or a refusal / no answer — «Δοκιμάστε ξανά»; the session's end and a 429
	// (read again, slower) wait; leaving for «Ταμείο» waits too.
	const view = $derived.by((): TillSaleDoneView => {
		if (issued) return 'ready';
		if (reads.isSuccess && reads.data === null) return 'failed';
		const error = reads.error;
		if (!error || gone) return 'loading';
		return error instanceof ApiError && [401, 429].includes(error.status) ? 'loading' : 'failed';
	});

	let leaving = false;
	/** The page leaves ONCE — for «Ταμείο», in place of itself. */
	function leave(href: string) {
		if (leaving) return;
		leaving = true;
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, { replaceState: true });
	}
	$effect(() => {
		if (gone) untrack(() => leave(options.links().till));
	});
	let ended: unknown = null;
	$effect(() => {
		const error = reads.error;
		if (!(error instanceof ApiError) || error.status !== 401 || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	// «Στείλτε ξανά»: the window, what the doctor picks and types (the page's memory alone), what the server allows now.
	let againOpen = $state(false);
	const draft = $state<TillSaleDoneAgainDraft>({ ...TILL_SALE_DONE_AGAIN_EMPTY });
	const followUpRead = createQuery(() => ({
		...tillSaleFollowUpQuery(options.documentId(), issued?.officeId ?? ''),
		enabled: browser && againOpen && issued !== null
	}));
	const followUp = $derived(followUpRead.data ?? null);
	const againState = $derived.by((): TillSaleDoneView => {
		if (followUp) return 'ready';
		return followUpRead.isError || (followUpRead.isSuccess && followUpRead.data === null)
			? 'failed'
			: 'loading';
	});
	const again = $derived(
		againOpen && issued && followUp
			? tillSaleDoneAgain(issued, followUp, draft, options.locale())
			: null
	);

	// 🔴 D-W62-E9: the browser's print — the press being printed (0: none) has its OWN read of the print model, which lives in
	// the query cache alone while it prints; the receipt in words is derived from it, never a copy.
	let press = $state(0);
	let presses = 0;
	let handled = 0;
	let afterPrint: (() => void) | null = null;
	const printRead = createQuery(() => ({
		...tillSaleReceiptPrintQuery(options.documentId(), press),
		enabled: browser && press > 0
	}));
	const sheet = $derived(
		press > 0 && printRead.data ? tillSaleReceiptSheet(printRead.data, options.locale()) : null
	);

	let busy = $state(false);
	// 🔴 D-W62-E1 · E8: the key of ONE send — in the page's memory alone, the same for the same send while its answer is lost.
	let reservation: { send: string; key: string } | null = null;
	function keyOf(send: string): string {
		if (reservation?.send !== send) {
			reservation = { send, key: `till-sale-again:${options.documentId()}:${newUuid()}` };
		}
		return reservation.key;
	}

	// 🔴 D-W62-E1 · BB · EI: this browser's station in the receipt's office — the till's ONE place for it (`api/stations`).
	const stationWriter = createMutation<string | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (officeId) => ensureTillBrowserStation(officeId)
	}));
	const sender = createMutation<
		void,
		unknown,
		{ officeId: string; stationId: string; plan: TillSaleAgain; key: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ officeId, stationId, plan, key }) =>
			sendTillSaleAgain(options.documentId(), officeId, stationId, plan, key)
	}));
	const retrier = createMutation<
		void,
		unknown,
		{ jobId: string; officeId: string; method: 'SMS' | 'EMAIL'; key: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ jobId, officeId, method, key }) =>
			retryTillSaleDelivery(jobId, officeId, method, key)
	}));
	const words = () => ({ locale: options.locale() });
	const say = (message: string) => toasts?.show({ message });

	/**
	 * 🔴 D-W62-E1 · E8: a refused send — the session's ends it, a receipt not there leaves; a recipient the server refused
	 * says so in its field; the server's reason (no SMS left …) in its words and what may be sent is read again; too many,
	 * an answer that never came (its key kept) or anything else say the till's words.
	 */
	function refuse(error: unknown): Press {
		if (!isLost(error)) reservation = null;
		const reason = readTillSaleAgainFailure(error);
		switch (reason) {
			case 'session':
				session?.expire({});
				break;
			case 'gone':
				leave(options.links().till);
				break;
			case 'mobile':
			case 'email':
				draft.refused = true;
				break;
			case 'rate-limited':
			case 'unknown':
				say(tillWriteFailureText(reason, options.locale()));
				break;
			default:
				say(tillSaleDeliveryRefusalText(reason, options.locale()));
				void client.invalidateQueries({
					queryKey: tillQueryKeys.saleDoneFollowUp(options.documentId())
				});
		}
		return 'refused';
	}

	/** Sent: the key freed, its toast, the receipt read again (its row shows the send). */
	function sent(method: 'SMS' | 'EMAIL') {
		reservation = null;
		say(
			method === 'SMS'
				? m.payments_sale_done_toast_sms({}, words())
				: m.payments_sale_done_toast_email({}, words())
		);
		void client.invalidateQueries({ queryKey: tillQueryKeys.saleDone(options.documentId()) });
	}

	/** 🔴 D-W62-E9: the print is over (printed or not) — its sheet leaves the page, its read leaves the cache. */
	function endPrint(current: number) {
		if (afterPrint) window.removeEventListener('afterprint', afterPrint);
		afterPrint = null;
		if (press === current) press = 0;
		client.removeQueries({
			queryKey: tillQueryKeys.salePrint(options.documentId(), current),
			exact: true
		});
	}

	/**
	 * 🔴 D-W62-E9: the receipt is drawn (its sheet in the page) — ONE `window.print()`; the print window closed (`afterprint`,
	 * printed or not) ends it; a browser that cannot print ends it at once.
	 */
	async function toPrinter(current: number) {
		await tick();
		if (press !== current) return;
		const done = () => endPrint(current);
		afterPrint = done;
		window.addEventListener('afterprint', done, { once: true });
		try {
			window.print();
		} catch {
			endPrint(current);
		}
	}

	/** 🔴 D-W62-E9: a read that failed (or answered no receipt) — the page's common error, never a print; the session's end. */
	function printFailed(current: number, error: unknown) {
		endPrint(current);
		if (error instanceof ApiError && error.status === 401) session?.expire({});
		else say(m.doctor_dashboard_load_error({}, words()));
	}

	$effect(() => {
		const current = press;
		if (current === 0 || handled === current) return;
		if (sheet) {
			handled = current;
			untrack(() => void toPrinter(current));
			return;
		}
		if (!printRead.isError && !(printRead.isSuccess && printRead.data === null)) return;
		handled = current;
		const error = printRead.error;
		untrack(() => printFailed(current, error));
	});
	$effect(() => () => {
		if (afterPrint) window.removeEventListener('afterprint', afterPrint);
		afterPrint = null;
	});

	/**
	 * 🔴 D-W62-E9 (`sale.js` «Εκτύπωση»): ONE press — a NEW read of the print model under the press's own key, then its print;
	 * a second press while one runs is none.
	 */
	function print(): Press {
		if (press > 0 || leaving || !issued) return 'skipped';
		presses += 1;
		press = presses;
		return 'done';
	}

	/**
	 * 🔴 D-W62-E8 · E9 (`sale.js` `q-dsend`): «Αποστολή» — no way picked says «Διαλέξτε πώς.», a recipient typed wrong says it
	 * in its field, and neither calls the server; «Εκτύπωση» closes the window and prints in the browser (no server); else ONE
	 * send with the key of this send (a second press while it runs is none).
	 */
	async function send(): Promise<Press> {
		const current = issued;
		if (busy || leaving || !current || !followUp) return 'skipped';
		draft.tried = true;
		const plan = tillSaleDoneAgainPlan(current, followUp, draft);
		if (plan === null) return 'skipped';
		if (plan === 'print') {
			againOpen = false;
			return print();
		}
		busy = true;
		try {
			const stationId = await stationWriter.mutateAsync(current.officeId);
			// 🔴 D-W62-EI: no station of this browser (no name was free) — never silent: the till's words, nothing sent.
			if (!stationId) return refuse(null);
			const key = keyOf(JSON.stringify(plan));
			await sender.mutateAsync({ officeId: current.officeId, stationId, plan, key });
			againOpen = false;
			sent(plan.method);
			return 'done';
		} catch (error) {
			return refuse(error);
		} finally {
			busy = false;
		}
	}

	/**
	 * 🔴 D-W62-E7 (`sale.js` `q-dagain` of a failed send): «Ξανά» — ONE action on the failed send's job (the same way, the same
	 * recipient), or, for the issuance's SMS (no job of a station), ONE new send of the same way to the kept recipient.
	 */
	async function retryDelivery(): Promise<Press> {
		const current = issued;
		const delivery = current?.delivery ?? null;
		if (busy || leaving || !current || !delivery || delivery.status !== 'failed') return 'skipped';
		if (delivery.method === 'PRINT') return 'skipped';
		const method = delivery.method;
		busy = true;
		try {
			if (delivery.jobId) {
				const key = keyOf(`retry:${delivery.jobId}`);
				await retrier.mutateAsync({
					jobId: delivery.jobId,
					officeId: current.officeId,
					method,
					key
				});
			} else {
				const stationId = await stationWriter.mutateAsync(current.officeId);
				// 🔴 D-W62-EI: no station of this browser — never silent (the till's words), nothing sent.
				if (!stationId) return refuse(null);
				const plan: TillSaleAgain = { method };
				const key = keyOf(JSON.stringify(plan));
				await sender.mutateAsync({ officeId: current.officeId, stationId, plan, key });
			}
			sent(method);
			return 'done';
		} catch (error) {
			return refuse(error);
		} finally {
			busy = false;
		}
	}

	return {
		get view() {
			return view;
		},
		/** The receipt's facts as the server last told them. */
		get issued() {
			return issued;
		},
		get page() {
			return page;
		},
		/** A send or an «Ξανά» on its way: its button busy, presses refused. */
		get busy() {
			return busy;
		},
		get againOpen() {
			return againOpen;
		},
		get againState() {
			return againState;
		},
		get again() {
			return again;
		},
		get draft() {
			return draft;
		},
		/** 🔴 D-W62-E9: the receipt in words while it prints (its press's read), else none. */
		get sheet() {
			return sheet;
		},
		/** A print on its way: «Εκτύπωση» busy, presses refused. */
		get printing() {
			return press > 0;
		},
		print,
		retry() {
			void read.refetch();
		},
		/** 🔴 D-W62-E8: the window opens with nothing picked; what may be sent is read now. */
		openAgain() {
			if (!issued || page?.rejected) return;
			Object.assign(draft, TILL_SALE_DONE_AGAIN_EMPTY);
			againOpen = true;
		},
		closeAgain() {
			againOpen = false;
		},
		retryAgain() {
			void followUpRead.refetch();
		},
		/** 🔴 D-W62-E8 (`q-dpick`): a way — its errors start over. */
		choose(way: string) {
			if (way !== 'PRINT' && way !== 'SMS' && way !== 'EMAIL') return;
			draft.way = way;
			draft.tried = false;
			draft.refused = false;
		},
		typePhone(raw: string) {
			draft.phone = raw.slice(0, TILL_SALE_PAY_MOBILE_MAX_LENGTH);
			draft.refused = false;
		},
		typeEmail(raw: string) {
			draft.email = raw.slice(0, TILL_SALE_PAY_EMAIL_MAX_LENGTH);
			draft.refused = false;
		},
		send,
		retryDelivery
	};
}

export type TillSaleDone = ReturnType<typeof useTillSaleDone>;
