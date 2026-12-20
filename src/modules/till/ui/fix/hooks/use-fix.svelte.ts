import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	correctTillDocument,
	tillNextSeriesNumberQuery,
	type TillFix
} from '$modules/till/api/correction';
import { readTillFixFailure } from '$modules/till/api/failure';
import { tillSaleIssuedQuery, type TillCorrection } from '$modules/till/api/issued';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	applyTillCustomerRegistry,
	checkTillCustomerRegistry,
	type TillRegistryCheck
} from '$modules/till/api/traders';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	TILL_FIX_REASON_MAX_LENGTH,
	tillFixCanceledText,
	tillFixCancelReason,
	tillFixDateDefault,
	tillFixDateProblem,
	tillFixIssueDate,
	tillFixLeaves,
	tillFixPage,
	tillFixReason,
	type TillFixDone
} from '$modules/till/lib/fix';
import type { TillFixLinks, TillFixSheet, TillFixStep, TillFixView } from '../types';

type Press = 'done' | 'skipped' | 'refused';

/**
 * Screen 134 «Διόρθωση απορριφθέντος» (D-W64-51 … 5C): ONE refused document's 131 read (`api/issued`, its `rejection`) and,
 * when «Αλλαγή αριθμού» is offered, its series' next free number — opening the page only reads; 🔴 D-W64-5B · U-245.7 an
 * ended licence (Δ), a document no longer refused or one not the doctor's leaves for its 131. ONE write a press (a second
 * while it runs is none): «Ξανά αποστολή» at once, the date / the number / the customer from their windows, the cancel with
 * its typed reason; 🔴 D-W64-53 every other reason the till's own. Done ⇒ the document's 131 in place of 134, «Διορθώθηκε
 * και ξαναστάλθηκε» in the navigation's memory (D-W64-54); a refusal in the till's words, the page read again.
 */
export function useTillFix(options: {
	locale: () => SupportedLocale;
	documentId: () => string;
	step: () => TillFixStep;
	links: () => TillFixLinks;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const standing = getDoctorStandingOptional();
	// 🔴 D-W64-5B · U-245.7: an ended licence corrects nothing — 134 is never read for it.
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	// 🔴 D-W64-5A: «‹» back to where it came from (131, or 134 under «Άλλος πελάτης»), else in place.
	const steps = useHistorySteps('tillFix');

	const documentRead = createQuery(() => ({
		...tillSaleIssuedQuery(options.documentId()),
		enabled: browser && !readOnly
	}));
	const issued = $derived(documentRead.data ?? null);
	const offersNumber = $derived(
		issued?.document.rejection?.corrections.includes('series-number') ?? false
	);
	const nextRead = createQuery(() => ({
		...tillNextSeriesNumberQuery(options.documentId()),
		enabled: browser && !readOnly && offersNumber
	}));
	const reads = $derived({
		next: nextRead.data ?? null,
		nextState: nextRead.isError ? 'failed' : nextRead.data === undefined ? 'loading' : 'ready',
		error: documentRead.error,
		empty: documentRead.isSuccess && documentRead.data === null
	});

	const page = $derived(
		issued && !tillFixLeaves(issued, readOnly)
			? tillFixPage(issued, reads.next, options.locale())
			: null
	);

	let sheet = $state<TillFixSheet | null>(null);
	const draft = $state({
		day: '',
		dayTried: false,
		customer: 'registry' as 'registry' | 'other',
		note: '',
		noteTried: false
	});
	let busy = $state(false);

	// 🔴 D-W64-51: «Άλλος πελάτης» / «Νέος πελάτης» only while the server offers «Αλλαγή πελάτη» (an invoice).
	const noCustomer = $derived(
		options.step() !== 'fix' &&
			issued !== null &&
			!(issued.document.rejection?.corrections.includes('counterpart') ?? false)
	);
	const gone = $derived(
		readOnly ||
			noCustomer ||
			(issued !== null && tillFixLeaves(issued, readOnly)) ||
			(reads.error instanceof ApiError && [403, 404].includes(reads.error.status))
	);
	const view = $derived.by((): TillFixView => {
		if (page) return 'ready';
		if (reads.empty) return 'failed';
		const error = reads.error;
		if (!error || gone) return 'loading';
		return error instanceof ApiError && [401, 429].includes(error.status) ? 'loading' : 'failed';
	});

	let leaving = false;
	/** 134 leaves ONCE — for its document's 131: back the steps it came, else in place. */
	function leave() {
		if (leaving) return;
		leaving = true;
		steps.leave(options.links().document(options.documentId()));
	}
	$effect(() => {
		if (gone) untrack(leave);
	});
	let ended: unknown = null;
	$effect(() => {
		const error = reads.error;
		if (!(error instanceof ApiError) || error.status !== 401 || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const writer = createMutation<void, unknown, { fix: TillFix; reason: string }>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ fix, reason }) => correctTillDocument(options.documentId(), fix, reason)
	}));
	const checker = createMutation<TillRegistryCheck | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (traderId) => checkTillCustomerRegistry(traderId)
	}));
	const applier = createMutation<{ id: string; name: string }, unknown, [string, string]>(() => ({
		networkMode: 'always' as const,
		mutationFn: ([traderId, receiptId]) => applyTillCustomerRegistry(traderId, receiptId)
	}));

	const say = (message: string) => toasts?.show({ message });
	const words = () => ({ locale: options.locale() });

	/** The page read again — the document and the series' number (what changed meanwhile shows the truth, or leaves). */
	function reread() {
		void client.invalidateQueries({ queryKey: tillQueryKeys.saleDone(options.documentId()) });
		void client.invalidateQueries({
			queryKey: tillQueryKeys.documentsNextNumber(options.documentId())
		});
	}

	/**
	 * 🔴 D-W64-51 … 55: a refused write — the session's ends it, a document gone (or a licence ended) leaves for its 131;
	 * another change first or what is no longer taken closes the window and reads the page again; too many, an answer that
	 * never came or anything else say the till's words and keep the window.
	 */
	function refuse(error: unknown): Press {
		const reason = readTillFixFailure(error);
		switch (reason) {
			case 'session':
				session?.expire({});
				break;
			case 'gone':
				leave();
				break;
			case 'changed':
			case 'refused':
				sheet = null;
				reread();
				say(tillWriteFailureText('unknown', options.locale()));
				break;
			default:
				say(tillWriteFailureText(reason, options.locale()));
		}
		return 'refused';
	}

	/**
	 * 🔴 D-W64-54: written — the lists, the day and the document read again; the document's 131 in place of 134 (the
	 * browser's «back» never opens 134 of a corrected document), «Διορθώθηκε και ξαναστάλθηκε» in the navigation's memory.
	 */
	function written(done: TillFixDone | null, from?: string) {
		const documentId = options.documentId();
		leaving = true;
		sheet = null;
		void client.invalidateQueries({ queryKey: tillQueryKeys.documents() });
		void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
		void client.invalidateQueries({ queryKey: tillQueryKeys.saleDone(documentId) });
		const fixed = done
			? {
					tillFixed: {
						documentId,
						correction: done.correction as TillCorrection,
						...(done.correction === 'counterpart' ? { registry: done.registry } : {}),
						...(from ? { from } : {})
					}
				}
			: null;
		// The screen's address, already resolved (a module knows no route).
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().document(documentId), {
			replaceState: true,
			...(fixed ? { state: fixed } : {})
		});
	}

	/** ONE write a press: busy while it runs (a second press is none), then 131 — or the refusal's words. */
	async function write(fix: TillFix, done: TillFixDone | null, reason: string, from?: string) {
		if (busy || leaving || readOnly) return 'skipped' as Press;
		busy = true;
		try {
			await writer.mutateAsync({ fix, reason });
			written(done, from);
			return 'done' as Press;
		} catch (error) {
			return refuse(error);
		} finally {
			busy = false;
		}
	}

	/** 🔴 D-W64-51 (`docs.js` `z-fxdo`): a row — «Ξανά αποστολή» writes at once (it changes nothing), the others open their window. */
	async function choose(correction: string): Promise<Press> {
		const current = issued;
		const offered = current?.document.rejection?.corrections ?? [];
		if (!current || busy || leaving || !offered.includes(correction as TillCorrection)) {
			return 'skipped';
		}
		if (correction === 'restore') {
			const done: TillFixDone = { correction: 'restore' };
			return write({ kind: 'restore' }, done, tillFixReason(done, options.locale()));
		}
		if (correction === 'issue-date') {
			draft.day = tillFixDateDefault(current);
			draft.dayTried = false;
		}
		if (correction === 'counterpart') {
			draft.customer = current.document.customer.traderId ? 'registry' : 'other';
		}
		sheet = correction as TillFixSheet;
		return 'skipped';
	}

	/**
	 * 🔴 D-W64-52 · U-169 «Ενημέρωση από το μητρώο της ΑΑΔΕ» (119's way, D-W62-52): the server asks the registry for the stored
	 * business; the same ⇒ the correction at once, changed ⇒ the registry's details written first (its receipt alone), not
	 * found or no answer ⇒ the till's words, nothing written.
	 */
	async function fromRegistry(traderId: string): Promise<Press> {
		if (busy || leaving) return 'skipped';
		busy = true;
		try {
			const answer = await checker.mutateAsync(traderId);
			const outcome = answer?.outcome ?? 'unavailable';
			if (outcome === 'not-found') {
				say(m.till_fix_customer_not_found({}, words()));
				return 'refused';
			}
			if (outcome === 'unavailable' || (outcome === 'changed' && !answer?.receiptId)) {
				say(m.till_registry_down({}, words()));
				return 'refused';
			}
			if (outcome === 'changed' && answer?.receiptId) {
				await applier.mutateAsync([traderId, answer.receiptId]);
				void client.invalidateQueries({ queryKey: tillQueryKeys.customers() });
			}
		} catch (error) {
			return refuse(error);
		} finally {
			busy = false;
		}
		const done: TillFixDone = { correction: 'counterpart', registry: true };
		return write({ kind: 'counterpart', traderId }, done, tillFixReason(done, options.locale()));
	}

	/** 🔴 D-W64-51 (`docs.js` `z-fxgo`): the window's strong button — its correction, with the till's reason. */
	async function confirm(): Promise<Press> {
		const current = issued;
		if (!current || !sheet) return 'skipped';
		const locale = options.locale();
		if (sheet === 'issue-date') {
			draft.dayTried = true;
			const issueDate = tillFixIssueDate(draft.day, current);
			if (tillFixDateProblem(draft.day, current, locale) || !issueDate) return 'skipped';
			const done: TillFixDone = { correction: 'issue-date', day: draft.day };
			return write({ kind: 'issue-date', issueDate }, done, tillFixReason(done, locale));
		}
		if (sheet === 'series-number') {
			const next = reads.next;
			if (!next || next.busy) return 'skipped';
			const number = `${current.series.code} ${next.number}`;
			const done: TillFixDone = { correction: 'series-number', number };
			const from = `${current.series.code} ${current.series.number}`;
			return write(
				{ kind: 'series-number', number: next.number },
				done,
				tillFixReason(done, locale),
				from
			);
		}
		if (sheet === 'counterpart') {
			const traderId = current.document.customer.traderId;
			if (draft.customer === 'registry' && traderId) return fromRegistry(traderId);
			sheet = null;
			// 🔴 U-102: «Άλλος πελάτης» is a page, one step on (its «‹» comes back to this 134).
			steps.open(options.links().fix(options.documentId(), 'customer'), 2);
			return 'skipped';
		}
		return 'skipped';
	}

	/** 🔴 D-W64-55 (`docs.js` `z-fxcancel`): the cancel — its reason typed first (1 … 500), then ONE write; 131 says the rest. */
	async function cancel(): Promise<Press> {
		const current = issued;
		draft.noteTried = true;
		const reason = tillFixCancelReason(draft.note);
		if (!current || !reason || !current.document.rejection?.cancel) return 'skipped';
		const outcome = await write({ kind: 'cancel' }, null, reason);
		if (outcome === 'done') say(tillFixCanceledText(current, options.locale()));
		return outcome;
	}

	/**
	 * 🔴 D-W64-51 («Άλλος πελάτης», «Νέος πελάτης με ΑΦΜ»): a stored business chosen — ONE correction with its id alone
	 * (D-W64-52), «Αλλαγή πελάτη σε {όνομα}».
	 */
	async function chooseOther(traderId: string, name: string | null): Promise<Press> {
		const done: TillFixDone = { correction: 'counterpart', registry: false, name: name ?? '' };
		return write({ kind: 'counterpart', traderId }, done, tillFixReason(done, options.locale()));
	}

	return {
		get view() {
			return view;
		},
		get page() {
			return page;
		},
		get issued() {
			return issued;
		},
		get next() {
			return reads.next;
		},
		get nextState() {
			return reads.nextState;
		},
		get sheet() {
			return sheet;
		},
		get draft() {
			return draft;
		},
		get busy() {
			return busy;
		},
		/** 🔴 D-W64-5A: «‹» — its address for a new tab, its press back the step it came (131 or 134). */
		get back() {
			const step = options.step();
			const href =
				step === 'fix'
					? options.links().document(options.documentId())
					: options.links().fix(options.documentId(), step === 'new' ? 'customer' : 'fix');
			return {
				href,
				onPress(event: MouseEvent) {
					if (!isPlainClick(event)) return;
					event.preventDefault();
					if (step === 'fix') leave();
					else steps.leave(href, 1);
				}
			};
		},
		retry() {
			void documentRead.refetch();
			if (nextRead.isError) void nextRead.refetch();
		},
		choose,
		confirm,
		cancel,
		chooseOther,
		openCancel() {
			if (!page?.cancel || busy) return;
			draft.note = '';
			draft.noteTried = false;
			sheet = 'cancel';
		},
		close() {
			if (!busy) sheet = null;
		},
		typeDay(day: string) {
			draft.day = day;
		},
		typeNote(raw: string) {
			draft.note = raw.slice(0, TILL_FIX_REASON_MAX_LENGTH);
		},
		chooseCustomer(choice: string) {
			if (choice === 'registry' && !issued?.document.customer.traderId) return;
			if (choice === 'registry' || choice === 'other') draft.customer = choice;
		},
		/** 🔴 D-W64-51 «Νέος πελάτης με ΑΦΜ»: its address (a new tab too). */
		get newHref() {
			return options.links().fix(options.documentId(), 'new');
		},
		/** 🔴 D-W64-51 «Νέος πελάτης με ΑΦΜ» (111's flow), one step on from «Άλλος πελάτης». */
		openNew(event: MouseEvent) {
			if (!isPlainClick(event)) return;
			event.preventDefault();
			steps.open(options.links().fix(options.documentId(), 'new'), 3);
		}
	};
}

export type TillFixFlow = ReturnType<typeof useTillFix>;
