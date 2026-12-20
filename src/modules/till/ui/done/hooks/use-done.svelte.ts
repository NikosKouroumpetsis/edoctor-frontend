import { tick, untrack } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';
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
import { readThisUserAgent } from '$shared/lib/user-agent';
import { saveFile } from '$shared/lib/save-file';
import {
	createTillSaleBrowserPrint,
	recordTillSaleBrowserPrint,
	reprintTillSaleOnStation,
	retryTillSaleDelivery,
	sendTillSaleAgain,
	tillSaleFollowUpQuery,
	type TillSaleAgain,
	type TillSaleBrowserPrint
} from '$modules/till/api/delivery';
import { readTillSaleAgainFailure } from '$modules/till/api/failure';
import {
	downloadTillDocumentPdf,
	tillSaleIssuedQuery,
	type TillSaleIssued
} from '$modules/till/api/issued';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillSaleReceiptPrintQuery } from '$modules/till/api/receipt-print';
import { ensureTillBrowserStation, readTillBrowserStation } from '$modules/till/api/stations';
import {
	TILL_SALE_PAY_EMAIL_MAX_LENGTH,
	TILL_SALE_PAY_MOBILE_MAX_LENGTH
} from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	tillDocumentPage,
	tillDocumentPdfName,
	type TillDocumentFixed
} from '$modules/till/lib/document';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import {
	TILL_SALE_DONE_AGAIN_EMPTY,
	tillSaleDoneAgain,
	tillSaleDoneAgainPlan,
	tillSaleDonePage,
	tillSaleDoneWaitingPrint,
	type TillSaleDoneAgainDraft
} from '$modules/till/lib/sale-done';
import { tillSaleDeliveryRefusalText } from '$modules/till/lib/sale-pay';
import { tillSaleReceiptSheet } from '$modules/till/lib/sale-print';
import type { TillSaleDoneLinks, TillSaleDoneMode, TillSaleDoneView } from '../types';

type Press = 'done' | 'skipped' | 'refused';

/** 🔴 D-W63-6S: the job ONE press prints and records, in its office — for that press alone. */
type PressJob = TillSaleBrowserPrint & { press: number; officeId: string };

/** An answer that never came (no network, the server's own failure): its key is kept — the same press is the same send. */
function isLost(error: unknown): boolean {
	return !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
}

/**
 * Screen 115 «Εκδόθηκε» (D-W62-E4 … E8, EH, EI): ONE issued receipt — opening it only reads, at the server's pace while the
 * transmission or a send still moves; «Δόθηκαν» from the page's memory of 112 alone; 🔴 D-W62-E8 «Στείλτε ξανά» reads what
 * may be sent when its window opens and sends ONE job a press (SMS / email, with its key, from this browser's station —
 * none ⇒ the till's words, never silent, D-W62-EI); 🔴 D-W62-E7 «Ξανά» ONE action on the failed send; 🔴 D-W62-E9
 * «Εκτύπωση» ONE new read of the print model, ONE `window.print()`, nothing kept after it — 🔴 D-W63-6S its job (this
 * browser's own still waiting, else a new one) recorded ONCE when it is over. A receipt not there for the doctor, or an
 * ended licence, leaves for «Ταμείο». «Νέα απόδειξη» is 96's (`ui/new-receipt`, D-W62-EA · ED).
 * 🔴 D-W64-2G (screen 131, «αργότερα»): the same read, sheet and print for any document — its page in 131's words; an ended
 * licence stays (U-245.7: it reads, prints and downloads), a document not the doctor's leaves by `onGone`; «Δόθηκαν» is the
 * payment's own (D-W64-2J); 🔴 D-W64-2I «Λήψη PDF» ONE download a press, with the server's name.
 */
export function useTillSaleDone(options: {
	locale: () => SupportedLocale;
	documentId: () => string;
	links: () => TillSaleDoneLinks;
	mode?: () => TillSaleDoneMode;
	offices?: () => readonly TillOfficePlace[];
	onGone?: () => void;
	/** 🔴 D-W64-34: 131 of a credit note 132 just issued in cash (the navigation's memory). */
	creditIssued?: () => boolean;
	/** 🔴 D-W64-54: 131 of the correction 134 just sent (the navigation's memory). */
	fixed?: () => TillDocumentFixed | null;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	const later = $derived((options.mode?.() ?? 'issued') === 'later');
	// 🔴 D-W64-K1 · D-W64-2K (U-324): the patient's card and the appointment only with the marketplace's licence.
	const marketplace = $derived((standing?.kind ?? 'none') === 'doctor');

	const read = createQuery(() => ({
		...tillSaleIssuedQuery(options.documentId()),
		enabled: browser
	}));
	const reads = $derived({ data: read.data, error: read.error, isSuccess: read.isSuccess });
	const issued = $derived(reads.data ?? null);
	// 🔴 D-W63-6A (`sale.js` `q-pbrowser`): the job of a device's print the doctor printed here instead — the page's memory.
	let printedHereFor = $state<string | null>(null);
	// 🔴 D-W63-6F: this browser's own station in the receipt's office (its print is the browser's), READ only — none unknown.
	const ownStationId = $derived(browser && issued ? readTillBrowserStation(issued.officeId) : null);
	const page = $derived(
		issued && !later
			? tillSaleDonePage(issued, { printedHereFor, ownStationId }, options.locale())
			: null
	);
	// 🔴 D-W64-21 · D-W64-2G (screen 131): the same document in 131's words.
	const documentPage = $derived(
		issued && later
			? tillDocumentPage(
					issued,
					{
						offices: options.offices?.() ?? [],
						readOnly,
						marketplace,
						creditIssued: options.creditIssued?.() ?? false,
						fixed: options.fixed?.() ?? null,
						// 🔴 D-W64-3B: 115's context of the send, for the credit note 132 just issued.
						send: { printedHereFor, ownStationId }
					},
					options.locale()
				)
			: null
	);

	// 🔴 D-W62-E4 · CE: a receipt not the doctor's (404, no licence) or an ended licence — «Ταμείο» (96 shows the truth).
	// 🔴 D-W64-2G · U-245.7: on 131 an ended licence stays — it reads, prints and downloads.
	const gone = $derived(
		(readOnly && !later) ||
			(reads.error instanceof ApiError && [403, 404].includes(reads.error.status))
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
	/** The page leaves ONCE — for «Ταμείο», in place of itself; 🔴 D-W64-2G 131 by its own way back. */
	function leave(href: string) {
		if (leaving) return;
		leaving = true;
		if (later && options.onGone) {
			options.onGone();
			return;
		}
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
	let stopListening: (() => void) | null = null;
	// 🔴 D-W63-6A (`study/w63-print-web.md` §1.3, WebKit 245171): on an iPhone / iPad `afterprint` comes before its print
	// window closes — there the sheet is never taken away by it.
	const early = (() => {
		const system = readThisUserAgent().system;
		return system === 'iPhone' || system === 'iPad';
	})();
	const printRead = createQuery(() => ({
		...tillSaleReceiptPrintQuery(options.documentId(), press),
		enabled: browser && press > 0
	}));
	// 🔴 D-W63-6S (R1): the job the press prints and records once it is over (the page's memory alone), and the jobs this
	// page has recorded — or tried to — which it never prints or records again; the last record on its way, which the next
	// press waits for (the server tells «Αντίγραφο» once it knows); the key of a new job whose answer was lost.
	let claimed = $state<PressJob | null>(null);
	const recorded = new SvelteSet<string>();
	let recording: Promise<void> = Promise.resolve();
	let printKey: string | null = null;
	const job = $derived(claimed !== null && claimed.press === press ? claimed : null);
	const sheet = $derived(
		press > 0 && printRead.data && job
			? tillSaleReceiptSheet(printRead.data, options.locale(), job.copyAt)
			: null
	);

	let busy = $state(false);
	// 🔴 D-W64-2I: a download on its way — «Λήψη PDF» busy, presses refused.
	let downloading = $state(false);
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
	// 🔴 D-W63-65 · D-W63-6F: «Ξανά στη {συσκευή}» — ONE new print on the failed job's station (`delivery.stationId`, the
	// receipt's read names it: no read before it) with the press's key.
	const reprinter = createMutation<
		void,
		unknown,
		{ officeId: string; stationId: string; key: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ officeId, stationId, key }) =>
			reprintTillSaleOnStation(options.documentId(), officeId, stationId, key)
	}));
	// 🔴 D-W63-6S (R1 · R4): ONE new print of this browser — a job on its own station, with the press's key.
	const printWriter = createMutation<
		TillSaleBrowserPrint | null,
		unknown,
		{ officeId: string; stationId: string; key: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ officeId, stationId, key }) =>
			createTillSaleBrowserPrint(options.documentId(), officeId, stationId, key)
	}));
	// 🔴 D-W63-6S (R1): ONE record of a print that is over — never again, never a word to the doctor.
	const recorder = createMutation<void, unknown, { jobId: string; officeId: string }>(() => ({
		networkMode: 'always' as const,
		retry: false,
		mutationFn: ({ jobId, officeId }) => recordTillSaleBrowserPrint(jobId, officeId)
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
		return refusal(error);
	}

	/** The refusal's words and ways out alone (`refuse` without the send's key): 🔴 D-W63-6S a print's too. */
	function refusal(error: unknown): Press {
		const reason = readTillSaleAgainFailure(error);
		switch (reason) {
			case 'session':
				session?.expire({});
				break;
			case 'gone':
				// 🔴 D-W64-2G (131): a press refused (403 / 404: a station of an ended licence, a PDF) never leaves the
				// document, which is still read — the till's words; 115 leaves for «Ταμείο» as before.
				if (later) say(tillWriteFailureText('unknown', options.locale()));
				else leave(options.links().till);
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
		stopListening?.();
		stopListening = null;
		if (press === current) press = 0;
		if (claimed?.press === current) claimed = null;
		client.removeQueries({
			queryKey: tillQueryKeys.salePrint(options.documentId(), current),
			exact: true
		});
	}

	/**
	 * 🔴 D-W63-40: the sheet's picture (the office's logo, a `data:` image) is drawn before the print window opens — one the
	 * browser cannot draw is none, never a print that waits for ever.
	 */
	async function picturesDrawn() {
		const pictures = [...document.querySelectorAll<HTMLImageElement>('[data-print-sheet] img')];
		await Promise.all(
			pictures.map((picture) =>
				picture.complete || typeof picture.decode !== 'function'
					? undefined
					: picture.decode().catch(() => undefined)
			)
		);
	}

	/**
	 * 🔴 D-W63-6A (`study/w63-print-web.md` §4): on an iPhone / iPad the sheet stays until the page is used again — the next
	 * press anywhere, the page left, or the page that lost its focus to the print window getting it back.
	 */
	function listenForReturn(done: () => void): () => void {
		let away = false;
		const blurred = () => {
			away = true;
		};
		const focused = () => {
			if (away) done();
		};
		window.addEventListener('pointerdown', done, { capture: true });
		window.addEventListener('pagehide', done);
		window.addEventListener('blur', blurred);
		window.addEventListener('focus', focused);
		return () => {
			window.removeEventListener('pointerdown', done, { capture: true });
			window.removeEventListener('pagehide', done);
			window.removeEventListener('blur', blurred);
			window.removeEventListener('focus', focused);
		};
	}

	/**
	 * 🔴 D-W63-6S (R1): the browser's print of a job is over — the job recorded ONCE as printed (the browser cannot tell a print
	 * from a closed window: it counts as printed, never two originals). Its answer — none, a refusal (409: recorded already) —
	 * says nothing to the doctor and is never sent again; the receipt is read again («Τυπώθηκε από τον browser»).
	 */
	function record(printed: PressJob) {
		if (recorded.has(printed.jobId)) return;
		recorded.add(printed.jobId);
		recording = recorder
			.mutateAsync({ jobId: printed.jobId, officeId: printed.officeId })
			.catch(() => undefined)
			.then(() => {
				void client.invalidateQueries({ queryKey: tillQueryKeys.saleDone(options.documentId()) });
			});
	}

	/**
	 * 🔴 D-W62-E9: the receipt is drawn (its sheet in the page) — ONE `window.print()`; the print window closed (`afterprint`,
	 * printed or not) ends it; a browser that cannot print ends it at once. 🔴 D-W63-40: after its logo is drawn. 🔴 D-W63-6A:
	 * on an iPhone / iPad (an early `afterprint`) it ends once the page is used again. 🔴 D-W63-6S: its end records its job
	 * once (a browser that could not print records nothing).
	 */
	async function toPrinter(current: number, printing: PressJob) {
		await tick();
		await picturesDrawn();
		if (press !== current) return;
		const done = () => {
			endPrint(current);
			record(printing);
		};
		if (early) {
			stopListening = listenForReturn(done);
		} else {
			window.addEventListener('afterprint', done, { once: true });
			stopListening = () => window.removeEventListener('afterprint', done);
		}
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
		const printing = job;
		if (sheet && printing) {
			handled = current;
			untrack(() => void toPrinter(current, printing));
			return;
		}
		if (!printRead.isError && !(printRead.isSuccess && printRead.data === null)) return;
		handled = current;
		const error = printRead.error;
		untrack(() => printFailed(current, error));
	});
	$effect(() => () => {
		stopListening?.();
		stopListening = null;
	});

	/**
	 * 🔴 D-W63-6S (R1 · R4, `w63-b6d` Α-6S): the job ONE press prints, once the last record on its way is answered — this
	 * browser's own print still waiting (the issuance's: never a new one, it would be a second original), else a NEW job on
	 * this browser's station (the server writes «Αντίγραφο» when the receipt printed before). No station of this browser (no
	 * name free), a refusal or no answer: the print ends with the till's words — never silent, never a print not recorded.
	 */
	async function claim(current: number) {
		await recording;
		const receipt: TillSaleIssued | null = issued;
		if (press !== current || !receipt) return;
		const { officeId } = receipt;
		const waiting = tillSaleDoneWaitingPrint(receipt, readTillBrowserStation(officeId));
		if (waiting && !recorded.has(waiting.jobId)) {
			claimed = { ...waiting, press: current, officeId };
			return;
		}
		let written: TillSaleBrowserPrint | null = null;
		let failure: unknown = null;
		try {
			const stationId = await stationWriter.mutateAsync(officeId);
			if (stationId) {
				printKey ??= `till-sale-print:${options.documentId()}:${newUuid()}`;
				written = await printWriter.mutateAsync({ officeId, stationId, key: printKey });
				printKey = null;
			}
		} catch (error) {
			failure = error;
			// An answer that never came keeps its key: the same print again is the same job.
			if (!isLost(error)) printKey = null;
		}
		if (press !== current) return;
		if (written) {
			claimed = { ...written, press: current, officeId };
			return;
		}
		endPrint(current);
		refusal(failure);
	}

	/**
	 * 🔴 D-W62-E9 (`sale.js` «Εκτύπωση»): ONE press — a NEW read of the print model under the press's own key, then its print;
	 * a second press while one runs is none. 🔴 D-W63-6S: beside its read, the job it prints (`claim`).
	 */
	function print(): Press {
		if (press > 0 || leaving || !issued) return 'skipped';
		presses += 1;
		press = presses;
		void claim(presses);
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

	/**
	 * 🔴 D-W63-65 · D-W63-6A · D-W63-6F: the latest send when it is a device's print that failed («Ξανά στη {συσκευή}» acts on
	 * it) — its job and its station (`null` when the server names none).
	 */
	function failedDevicePrint() {
		const current = issued;
		const delivery = current?.delivery ?? null;
		// 🔴 D-W64-3B: on 131 right after 132, the same row of 115.
		const row = page?.rows.find((entry) => entry.id === 'patient') ?? documentPage?.issuedSend;
		if (!current || !delivery?.jobId || row?.action !== 'device') return null;
		return { officeId: current.officeId, jobId: delivery.jobId, stationId: delivery.stationId };
	}

	/**
	 * 🔴 D-W63-65 (`sale.js` `q-pdev`): «Ξανά στη {συσκευή}» — ONE new print of the same receipt on the device whose print
	 * failed (a second press while it runs is none); the receipt is read again (its row says «Τυπώνεται στη …»). Too many
	 * (429) or anything else say the till's words (D-W62-E1), the session's end ends it, a receipt not there leaves.
	 */
	async function reprint(): Promise<Press> {
		const failed = failedDevicePrint();
		if (busy || leaving || !failed) return 'skipped';
		// No station named by the server: never silent — the till's words, nothing sent.
		if (!failed.stationId) return refuse(null);
		const { officeId, stationId } = failed;
		busy = true;
		try {
			const key = keyOf(`reprint:${failed.jobId}`);
			await reprinter.mutateAsync({ officeId, stationId, key });
			reservation = null;
			void client.invalidateQueries({ queryKey: tillQueryKeys.saleDone(options.documentId()) });
			return 'done';
		} catch (error) {
			return refuse(error);
		} finally {
			busy = false;
		}
	}

	/**
	 * 🔴 D-W64-29 · D-W64-2I (screen 131 «Λήψη PDF»): ONE download a press (a second press while it runs is none) — the
	 * document's PDF in its office, handed to the browser with the server's name (its own rule when the browser may not read
	 * it); a refusal says the till's words, the session's end ends it, a document not there leaves.
	 */
	async function download(): Promise<Press> {
		const current = issued;
		if (downloading || leaving || !current) return 'skipped';
		downloading = true;
		try {
			const file = await downloadTillDocumentPdf(current.id, current.officeId);
			saveFile(file.blob, file.fileName ?? tillDocumentPdfName(current));
			return 'done';
		} catch (error) {
			return refusal(error);
		} finally {
			downloading = false;
		}
	}

	/**
	 * 🔴 D-W63-6A (`sale.js` `q-pbrowser`): «Εκτύπωση από τον browser» on a device's print that did not come out (or whose
	 * device does not answer) — the browser's print, and the row is the browser's from now on.
	 */
	function printHere(): Press {
		const jobId = issued?.delivery?.jobId ?? null;
		const pressed = print();
		if (pressed === 'done') printedHereFor = jobId;
		return pressed;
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
		/** 🔴 D-W64-21 (screen 131): the document in 131's words, else none (115). */
		get documentPage() {
			return documentPage;
		},
		/** 🔴 D-W64-2I: «Λήψη PDF» on its way. */
		get downloading() {
			return downloading;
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
		/**
		 * 🔴 D-W62-E8: the window opens with nothing picked; what may be sent is read now. 🔴 D-W64-22: on 131 only when the
		 * server offers «Στείλτε ξανά».
		 */
		openAgain() {
			if (!issued) return;
			if (later ? !documentPage?.buttons.includes('send-again') : page?.rejected) return;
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
		retryDelivery,
		reprint,
		printHere,
		download
	};
}

export type TillSaleDone = ReturnType<typeof useTillSaleDone>;
