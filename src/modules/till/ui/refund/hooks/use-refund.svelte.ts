import { untrack } from 'svelte';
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
	cancelTillSaleRun,
	decideTillSaleRun,
	isTillSaleRunMiss,
	isTillSaleRunSettled,
	tillRefundRunQuery,
	verifyTillSaleRun,
	type TillSaleRun,
	type TillSaleRunDecision
} from '$modules/till/api/attempts';
import {
	issueTillCredit,
	refundTillCreditInCash,
	tillCreditPreviewQuery,
	type TillCreditIssued,
	type TillCreditPlan
} from '$modules/till/api/credit';
import {
	readTillCreditFailure,
	readTillRefundCashFailure,
	readTillSaleFailure
} from '$modules/till/api/failure';
import { tillSaleIssuedQuery } from '$modules/till/api/issued';
import { tillQueryKeys } from '$modules/till/api/keys';
import { ensureTillBrowserStation } from '$modules/till/api/stations';
import {
	TILL_SALE_RUN_DONE_AFTER_MS,
	TILL_SALE_RUN_MISSES,
	TILL_SALE_RUN_TICK_MS
} from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { tillCreditKey } from '$modules/till/lib/credit';
import {
	tillRefundAgainPlan,
	tillRefundCashKey,
	tillRefundFailPage,
	tillRefundRoute,
	tillRefundRunPage
} from '$modules/till/lib/refund';
import type { TillSaleFailPick } from '$modules/till/lib/sale-fail';
import { tillSaleRunLeft } from '$modules/till/lib/sale-run';
import type { TillRefundLinks, TillRefundView } from '../types';

type Press = 'done' | 'skipped' | 'refused';

/** 🔴 D-W62-D7: the key of ONE statement of a press — the payment's id and a new random one, never a word of a person. */
const decisionKeyOf = (attemptId: string) => `till-decision:${attemptId}:${newUuid()}`;

/** An answer that never came (no network, the server's own failure): the same press again is the same write. */
function isLost(error: unknown): boolean {
	return !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
}

/**
 * Screen 133 «Επιστροφή σε εξέλιξη» (D-W64-41 … 4E): ONE card refund — 🔴 D-W64-48 read as 113 reads a payment (at the
 * server's pace, in the background too, until it is settled; three misses say «Χωρίς σύνδεση…»; the count from the
 * server's `expiresAt − serverNow` on the page's monotonic clock) with the original's 131 (its kind, its office); its
 * address names the original the server names (else the page moves to it, in place); 🔴 D-W64-4C the ends — the doctor's
 * cancel ⇒ 132 with its toast, «Δεν επιστράφηκε» ⇒ the original's 131, paid back ⇒ «Επιστράφηκε» 2″ then the credit
 * note's 131 with «Εκδόθηκε» (D-W64-46, the navigation's memory); 🔴 D-W64-44 «Μετρητά αντί για κάρτα» ONE write a press
 * with ONE key ⇒ the cash credit note's 131 with «Εκδόθηκε»; «Δοκιμάστε ξανά» ONE new refund (132 when anything is
 * missing); 🔴 D-W64-45 «Δήλωση» / «Ρωτήστε ξανά τον πάροχο» as 114. 🔴 D-W64-4A · U-245.7: an ended licence reads it, writes
 * nothing.
 */
export function useTillRefund(options: {
	locale: () => SupportedLocale;
	documentId: () => string;
	attemptId: () => string;
	links: () => TillRefundLinks;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);

	let misses = $state(0);
	const runRead = createQuery(() => ({
		...tillRefundRunQuery(options.attemptId(), (answered) => {
			misses = answered ? 0 : misses + 1;
		}),
		enabled: browser
	}));
	// The original's 131 (the same read 131 and 132 hold): its kind, its number, its office.
	const documentRead = createQuery(() => ({
		...tillSaleIssuedQuery(options.documentId()),
		enabled: browser
	}));
	const reads = $derived({
		run: runRead.data ?? null,
		runError: runRead.error,
		runEmpty: runRead.isSuccess && runRead.data === null,
		issued: documentRead.data ?? null,
		documentSettled: documentRead.isSuccess || documentRead.isError
	});
	const run = $derived(reads.run);
	const running = $derived(run !== null && !isTillSaleRunSettled(run.phase));

	let now = $state(performance.now());
	$effect(() => {
		if (!running) return;
		now = performance.now();
		const timer = setInterval(() => (now = performance.now()), TILL_SALE_RUN_TICK_MS);
		return () => clearInterval(timer);
	});

	let keepWaiting = $state(false);
	let pick = $state<TillSaleFailPick | null>(null);
	let tried = $state(false);
	let asking = $state(false);
	let busy = $state(false);

	const original = $derived(run?.refund.original ?? null);
	const context = $derived({
		invoice: reads.issued?.document.kind === 'invoice',
		original: original
			? `${original.code} ${original.number}`
			: reads.issued
				? `${reads.issued.series.code} ${reads.issued.series.number}`
				: '',
		leftMs: run ? tillSaleRunLeft(run, now) : null,
		keepWaiting,
		misses,
		readOnly
	});
	const route = $derived(run ? tillRefundRoute(run) : null);
	// 🔴 D-W64-4C: the original the address names is the server's — another one moves the page to its own address.
	const moved = $derived(
		original !== null && original.id.toLowerCase() !== options.documentId().toLowerCase()
			? original.id
			: null
	);
	// The page waits for the original's 131 (its kind; a read that failed draws a receipt's); the ends that leave at once
	// (another address, 132, the original's 131) stay the wait until they do.
	const drawn = $derived(run !== null && reads.documentSettled && moved === null);
	const page = $derived(
		run && drawn && (route === 'run' || route === 'done')
			? tillRefundRunPage(run, context, options.locale())
			: null
	);
	const failPage = $derived(
		run && drawn && route === 'fail'
			? tillRefundFailPage(run, { ...context, pick, tried, asking }, options.locale())
			: null
	);
	// A refund not there for the doctor (403 / 404), or no refund of this page (a sale, a void): its document's 131.
	const gone = $derived(
		(reads.runError instanceof ApiError && [403, 404].includes(reads.runError.status)) ||
			reads.runEmpty
	);
	const view = $derived.by((): TillRefundView => {
		if (page || failPage) return 'ready';
		const error = reads.runError;
		const answered =
			error instanceof ApiError && !isTillSaleRunMiss(error) && ![401, 429].includes(error.status);
		return answered && !gone ? 'failed' : 'loading';
	});

	// A rune: the wait for the credit note's 131 below ends with any leaving of the page.
	let leaving = $state(false);
	/** The page leaves ONCE, in place of itself (the browser's «back» never returns to a refund that ended). */
	function leave(href: string, message?: string, issuedCredit?: string) {
		if (leaving) return;
		leaving = true;
		if (message) toasts?.show({ message });
		// The screen's address, already resolved (a module knows no route).
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, {
			replaceState: true,
			...(issuedCredit ? { state: { tillCreditIssued: { documentId: issuedCredit } } } : {})
		});
	}
	const words = () => ({ locale: options.locale() });
	const originalId = () => original?.id ?? options.documentId();

	$effect(() => {
		const links = options.links();
		if (leaving) return;
		if (gone) {
			untrack(() => leave(links.document(options.documentId())));
			return;
		}
		if (moved) {
			untrack(() => leave(links.refund(moved, options.attemptId())));
			return;
		}
		if (route === 'credit') {
			untrack(() => leave(links.credit(originalId()), m.till_refund_cancelled_toast({}, words())));
		} else if (route === 'document') {
			untrack(() =>
				leave(links.document(originalId()), m.till_refund_declared_not_toast({}, words()))
			);
		}
	});
	// 🔴 D-W64-46 (`sale.js` `runTick`, D-W62-EM): paid back ⇒ «Επιστράφηκε · Εκδίδεται το πιστωτικό…» 2″, then the credit
	// note's 131 with «Εκδόθηκε» ONCE, in place of 133; the credit note's id alone keys the wait.
	const issued = $derived(route === 'done' ? (run?.documentId ?? null) : null);
	$effect(() => {
		const documentId = issued;
		if (documentId === null || gone || leaving) return;
		const later = setTimeout(() => {
			void client.invalidateQueries({ queryKey: tillQueryKeys.documents() });
			void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
			void client.invalidateQueries({ queryKey: tillQueryKeys.saleDone(originalId()) });
			leave(options.links().document(documentId), undefined, documentId);
		}, TILL_SALE_RUN_DONE_AFTER_MS);
		return () => clearTimeout(later);
	});
	let ended: unknown = null;
	$effect(() => {
		const error = reads.runError;
		if (!(error instanceof ApiError) || error.status !== 401 || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const runKey = () => tillQueryKeys.documentsRefund(options.attemptId());
	const readAgain = () => client.invalidateQueries({ queryKey: runKey() });

	/** The lists, the day and the original read again once a credit note was issued or cancelled. */
	function staleLists() {
		void client.invalidateQueries({ queryKey: tillQueryKeys.documents() });
		void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
		void client.invalidateQueries({ queryKey: tillQueryKeys.saleDone(originalId()) });
	}

	/** A refused write the till words alike: the session ends it, gone leaves; too many / anything else say the till's words. */
	function sayRefused(reason: string) {
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'gone') {
			leave(options.links().document(originalId()));
			return;
		}
		toasts?.show({
			message: tillWriteFailureText(
				reason === 'rate-limited' ? 'rate-limited' : 'unknown',
				options.locale()
			)
		});
	}

	let reservation: string | null = null;
	const canceller = createMutation<void, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (clientResultId) => cancelTillSaleRun(options.attemptId(), clientResultId)
	}));
	/**
	 * 🔴 D-W64-48 · D-W62-C9 (`docs.js` `z-rfcancel`): «Ακύρωση» — ONE cancel while the server says it takes one; done ⇒ 132
	 * of the original with «Η επιστροφή ακυρώθηκε· δεν επιστράφηκε τίποτα»; a refusal (it opened meanwhile) read again.
	 */
	async function cancel(): Promise<Press> {
		if (busy || leaving || !page?.actions.includes('cancel')) return 'skipped';
		busy = true;
		reservation ??= newUuid();
		try {
			await canceller.mutateAsync(reservation);
			reservation = null;
			staleLists();
			leave(options.links().credit(originalId()), m.till_refund_cancelled_toast({}, words()));
			return 'done';
		} catch (error) {
			if (!isTillSaleRunMiss(error)) reservation = null;
			const reason = readTillSaleFailure(error);
			if (reason !== 'changed' && reason !== 'invalid') sayRefused(reason);
			await readAgain();
			return 'refused';
		} finally {
			busy = false;
		}
	}

	let cashKey: string | null = null;
	const stationWriter = createMutation<string | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (officeId) => ensureTillBrowserStation(officeId)
	}));
	const cashWriter = createMutation<
		TillCreditIssued | null,
		unknown,
		{ station: string | null; key: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ station, key }) => refundTillCreditInCash(options.attemptId(), station, key)
	}));
	/**
	 * 🔴 D-W64-44 (`docs.js` `z-rfcash`): «Μετρητά αντί για κάρτα · {ποσό}» — this browser's station (its print), then ONE
	 * write with the key of this press (a lost answer keeps it) ⇒ the cash credit note's 131 with «Εκδόθηκε … Δώστε {ποσό}
	 * σε μετρητά» (D-W64-34); the device opened it or paid it back meanwhile ⇒ read again (the page shows the truth).
	 */
	async function cash(): Promise<Press> {
		if (busy || leaving || readOnly || !run) return 'skipped';
		busy = true;
		try {
			const officeId = reads.issued?.officeId ?? null;
			const station = officeId ? await stationWriter.mutateAsync(officeId) : null;
			cashKey ??= tillRefundCashKey(options.attemptId(), newUuid());
			const credit = await cashWriter.mutateAsync({ station, key: cashKey });
			cashKey = null;
			staleLists();
			if (credit) leave(options.links().document(credit.documentId), undefined, credit.documentId);
			else leave(options.links().document(originalId()));
			return 'done';
		} catch (error) {
			if (!isLost(error)) cashKey = null;
			const reason = readTillRefundCashFailure(error);
			if (reason === 'opened' || reason === 'done' || reason === 'changed') await readAgain();
			else sayRefused(reason);
			return 'refused';
		} finally {
			busy = false;
		}
	}

	let againKey: { key: string; plan: TillCreditPlan } | null = null;
	const refundWriter = createMutation<
		TillCreditIssued | null,
		unknown,
		{ plan: TillCreditPlan; key: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ plan, key }) => issueTillCredit(originalId(), plan, key)
	}));
	/**
	 * 🔴 D-W64-48 · D-W62-D6 (`docs.js` `z-rfretry`): «Δοκιμάστε ξανά» — the preview as it is now and this browser's station
	 * (no other write), then ONE new refund with the same way, device and way to the patient ⇒ 133 of its payment; anything
	 * missing or changed ⇒ 132 of the original, where the doctor chooses again.
	 */
	async function tryAgain(): Promise<Press> {
		const current = run;
		if (busy || leaving || readOnly || !current) return 'skipped';
		busy = true;
		const links = options.links();
		try {
			const preview = await client.fetchQuery({
				...tillCreditPreviewQuery(originalId()),
				staleTime: 0
			});
			const officeId = reads.issued?.officeId ?? null;
			const station = officeId ? await stationWriter.mutateAsync(officeId) : null;
			const plan = preview ? tillRefundAgainPlan(current, preview, station) : null;
			if (!plan) {
				leave(links.credit(originalId()));
				return 'skipped';
			}
			againKey ??= { key: tillCreditKey(originalId(), newUuid()), plan };
			const credit = await refundWriter.mutateAsync({ plan: againKey.plan, key: againKey.key });
			againKey = null;
			staleLists();
			if (credit?.attemptId) leave(links.refund(originalId(), credit.attemptId));
			else if (credit) leave(links.document(credit.documentId), undefined, credit.documentId);
			else leave(links.document(originalId()));
			return 'done';
		} catch (error) {
			if (!isLost(error)) againKey = null;
			const reason = readTillCreditFailure(error);
			if (reason === 'busy' || reason === 'changed' || reason === 'no-series') {
				leave(links.credit(originalId()));
			} else {
				sayRefused(reason);
			}
			return 'refused';
		} finally {
			busy = false;
		}
	}

	let decision: { key: string; pick: TillSaleFailPick } | null = null;
	const decider = createMutation<
		TillSaleRun | null,
		unknown,
		{ decision: TillSaleRunDecision; key: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ decision: claim, key }) => decideTillSaleRun(options.attemptId(), claim, key)
	}));
	/**
	 * 🔴 D-W64-45 (`docs.js` `z-rfdecl`, 114's `declare`): «Δήλωση» — with no pick «Διαλέξτε τι έδειξε το τερματικό.» and NO
	 * call; else ONE statement (a lost answer keeps its key for the same pick): «Επιστράφηκε» ⇒ the credit note's 131 with
	 * «Εκδόθηκε»; «Δεν επιστράφηκε» ⇒ the original's 131 with «Δηλώθηκε: δεν επιστράφηκε…».
	 */
	async function declare(): Promise<Press> {
		tried = true;
		const chosen = pick;
		if (!chosen || busy || asking || readOnly) return 'skipped';
		busy = true;
		const key = decision?.pick === chosen ? decision.key : decisionKeyOf(options.attemptId());
		decision = { key, pick: chosen };
		try {
			const answer = await decider.mutateAsync({
				decision: chosen === 'paid' ? 'approve' : 'decline',
				key
			});
			decision = null;
			staleLists();
			const links = options.links();
			if (answer?.outcome === 'declared-not-paid') {
				leave(links.document(originalId()), m.till_refund_declared_not_toast({}, words()));
			} else if (answer && answer.outcome === null && answer.documentId !== null) {
				leave(links.document(answer.documentId), undefined, answer.documentId);
			} else {
				await readAgain();
			}
			return 'done';
		} catch (error) {
			if (!isLost(error)) decision = null;
			const reason = readTillSaleFailure(error);
			if (reason !== 'changed') sayRefused(reason);
			await readAgain();
			return 'refused';
		} finally {
			busy = false;
		}
	}

	const verifier = createMutation<TillSaleRun | null, unknown, void>(() => ({
		networkMode: 'always' as const,
		mutationFn: () => verifyTillSaleRun(options.attemptId())
	}));
	/** 🔴 D-W62-D7 (114's «Ρωτήστε ξανά τον πάροχο»): ONE question that closes nothing, then the refund read again. */
	async function ask(): Promise<Press> {
		if (asking || busy || readOnly) return 'skipped';
		asking = true;
		try {
			await verifier.mutateAsync();
			await readAgain();
			return 'done';
		} catch (error) {
			const reason = readTillSaleFailure(error);
			if (reason !== 'changed') sayRefused(reason);
			await readAgain();
			return 'refused';
		} finally {
			asking = false;
		}
	}

	return {
		get view() {
			return view;
		},
		/** 113's page of the refund that runs (or «Επιστράφηκε»), `null` while «Δεν έγινε» or none yet. */
		get page() {
			return page;
		},
		/** 114's page of the refund that ended without «yes», `null` else. */
		get failPage() {
			return failPage;
		},
		get busy() {
			return busy;
		},
		/** 🔴 D-W62-C8: «Χωρίς σύνδεση…» after three misses in a row — before the first answer too. */
		get offline() {
			if (page) return page.offline;
			return misses >= TILL_SALE_RUN_MISSES ? m.till_refund_offline({}, words()) : null;
		},
		/** «Πίσω στην απόδειξη»: the original's 131 (as the server names it). */
		get back() {
			return options.links().document(originalId());
		},
		retry() {
			void runRead.refetch();
		},
		cancel,
		cash,
		tryAgain,
		declare,
		ask,
		/** 🔴 D-W62-C9 · CC («Συνέχεια αναμονής»): the page shows «Στάλθηκε» again until the server's own end. */
		keepWaiting() {
			keepWaiting = true;
		},
		choose(value: string) {
			if (value !== 'paid' && value !== 'not') return;
			pick = value;
			tried = false;
		},
		/** 🔴 D-W64-45 (`docs.js` `z-rfback`): «Δήλωση αργότερα» ⇒ the original's 131. */
		later() {
			leave(options.links().document(originalId()));
		}
	};
}

export type TillRefund = ReturnType<typeof useTillRefund>;
