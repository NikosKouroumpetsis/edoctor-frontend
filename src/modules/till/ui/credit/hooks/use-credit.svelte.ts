import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import { newUuid } from '$shared/lib/ids';
import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	issueTillCredit,
	tillCreditPreviewQuery,
	type TillCreditIssued,
	type TillCreditPlan
} from '$modules/till/api/credit';
import { tillDeliverySettingsQuery } from '$modules/till/api/delivery-settings';
import { readTillCreditFailure } from '$modules/till/api/failure';
import { tillSaleIssuedQuery } from '$modules/till/api/issued';
import { tillQueryKeys } from '$modules/till/api/keys';
import { ensureTillBrowserStation } from '$modules/till/api/stations';
import { tillCardTerminalsQuery } from '$modules/till/api/terminals';
import {
	TILL_SALE_PAY_EMAIL_MAX_LENGTH,
	TILL_SALE_PAY_MOBILE_MAX_LENGTH
} from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	TILL_CREDIT_EMPTY_DRAFT,
	tillCreditCardWay,
	tillCreditKey,
	tillCreditLeaves,
	tillCreditPage,
	tillCreditPlan,
	type TillCreditDraft,
	type TillCreditWays
} from '$modules/till/lib/credit';
import { tillSaleDeliveryRefusalText } from '$modules/till/lib/sale-pay';
import type { TillCreditLinks, TillCreditView } from '../types';

type Press = 'done' | 'skipped' | 'refused';

/**
 * 🔴 D-W62-BD (112's rule): a refund whose answer never came (no network, the server's own failure) keeps its key — the
 * same press again is the same credit note; a refusal of the server frees it.
 */
function isLost(error: unknown): boolean {
	return !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
}

/**
 * Screen 132 «Πιστωτικό» (D-W64-31 … 3A): ONE document's 131 read (`api/issued`) and what its credit note would be
 * (`api/credit`, D-W64-33) and 🔴 D-W64-3C the doctor's open ways of sending (112's source) — opening the page only reads; 🔴 D-W64-36 · U-245.7 an ended licence (Δ), a document that
 * takes no credit note now, or one not the doctor's leaves for its 131 in place of 132; the way to the patient in the
 * page's memory alone; 🔴 D-W64-3A «Έκδοση πιστωτικού» ONE refund a press (a second while it runs is none), in cash or 🔴
 * D-W64-47 to the card / IRIS, after this browser's station, with ONE key — in cash ⇒ the credit note's 131 in place of 132
 * with «Εκδόθηκε» (the navigation's memory, D-W64-34); to the card ⇒ 133 of its payment in place of 132; a refusal in the
 * till's words.
 */
export function useTillCredit(options: {
	locale: () => SupportedLocale;
	documentId: () => string;
	links: () => TillCreditLinks;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const standing = getDoctorStandingOptional();
	// 🔴 D-W64-36 · U-245.7: an ended licence makes no credit note — 132 is never read for it.
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	// 🔴 D-W64-38: «‹» back to the 131 it came from (one step), else that 131 in place.
	const steps = useHistorySteps('tillCredit');

	const documentRead = createQuery(() => ({
		...tillSaleIssuedQuery(options.documentId()),
		enabled: browser && !readOnly
	}));
	const previewRead = createQuery(() => ({
		...tillCreditPreviewQuery(options.documentId()),
		enabled: browser && !readOnly
	}));
	// 🔴 D-W64-3C (D-W63-52): the doctor's open ways — the source 112's read decides on (screen 128's preferences).
	const waysRead = createQuery(() => ({
		...tillDeliverySettingsQuery(),
		enabled: browser && !readOnly
	}));
	// 🔴 D-W64-47 · D-W64-46: the office's devices (121's read) — whether the device a card refund goes to prints; read only
	// for a card the server takes back on a device, never awaited.
	const officeId = $derived(documentRead.data?.officeId ?? null);
	const cardWay = $derived(previewRead.data ? tillCreditCardWay(previewRead.data) : null);
	const onDevice = $derived(
		cardWay !== null &&
			cardWay.available &&
			cardWay.place !== null &&
			cardWay.place.kind !== 'webecr'
	);
	const stationsRead = createQuery(() => ({
		...tillCardTerminalsQuery(officeId ?? ''),
		enabled: browser && !readOnly && officeId !== null && onDevice
	}));
	const reads = $derived({
		issued: documentRead.data ?? null,
		preview: previewRead.data ?? null,
		// 🔴 w64-w3d F4: the SMS units of the same source (`receiptSms`) — a number only when eDoctor sends the SMS.
		open: waysRead.data
			? ({
					sms: waysRead.data.sms,
					email: waysRead.data.email,
					smsUnitsLeft: waysRead.data.unitsLeft,
					printers: (stationsRead.data?.stations ?? [])
						.filter((station) => station.prints)
						.map((station) => ({ id: station.id, name: station.name }))
				} satisfies TillCreditWays)
			: null,
		errors: [documentRead.error, previewRead.error, waysRead.error],
		empty:
			(documentRead.isSuccess && documentRead.data === null) ||
			(previewRead.isSuccess && previewRead.data === null) ||
			(waysRead.isSuccess && waysRead.data === null)
	});

	const draft = $state<TillCreditDraft>({ ...TILL_CREDIT_EMPTY_DRAFT });
	let busy = $state(false);
	let key: string | null = null;

	const page = $derived(
		reads.issued && reads.preview && reads.open
			? tillCreditPage(reads.issued, reads.preview, reads.open, draft, options.locale())
			: null
	);

	// 🔴 D-W64-36 · D-W64-34: Δ, a document that takes no credit note now (131 says why), or not there for the doctor.
	const gone = $derived(
		readOnly ||
			(reads.preview !== null && tillCreditLeaves(reads.preview, readOnly)) ||
			reads.errors.some((error) => error instanceof ApiError && [403, 404].includes(error.status))
	);
	const view = $derived.by((): TillCreditView => {
		if (page) return 'ready';
		if (reads.empty) return 'failed';
		const error = reads.errors.find(Boolean);
		if (!error || gone) return 'loading';
		return error instanceof ApiError && [401, 429].includes(error.status) ? 'loading' : 'failed';
	});

	let leaving = false;
	/** 132 leaves ONCE — for its document's 131: one step back when it came from there, else in place. */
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
		const error = reads.errors.find(
			(each) => each instanceof ApiError && each.status === 401 && each !== ended
		);
		if (!error) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	// 🔴 D-W62-BB · EI: this browser's station in the document's office — the till's ONE place for it (`api/stations`).
	const stationWriter = createMutation<string | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (officeId) => ensureTillBrowserStation(officeId)
	}));
	const creditWriter = createMutation<
		TillCreditIssued | null,
		unknown,
		{ plan: TillCreditPlan; reservation: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ plan, reservation }) => issueTillCredit(options.documentId(), plan, reservation)
	}));

	const say = (message: string) => toasts?.show({ message });
	const words = () => ({ locale: options.locale() });

	/**
	 * 🔴 D-W64-3A: a refused credit note — the session's ends it, a document gone (or a licence ended) leaves for its 131; a
	 * busy series or a document that changed is read again (the page then shows the truth, or leaves), with the till's
	 * words; a recipient the server refused says so; the server's reason of the delivery in its words; too many, an answer
	 * that never came (its key kept) or anything else say the till's words.
	 */
	function refuse(error: unknown): Press {
		if (!isLost(error)) key = null;
		const reason = readTillCreditFailure(error);
		const again = () => {
			void client.invalidateQueries({
				queryKey: tillQueryKeys.documentsCredit(options.documentId())
			});
			void client.invalidateQueries({ queryKey: tillQueryKeys.saleDone(options.documentId()) });
		};
		switch (reason) {
			case 'session':
				session?.expire({});
				break;
			case 'gone':
				leave();
				break;
			case 'busy':
				again();
				say(m.payments_checkout_blocker_series_busy({}, words()));
				break;
			case 'no-series':
				again();
				say(m.till_credit_no_series({}, words()));
				break;
			case 'changed':
				again();
				say(tillWriteFailureText('unknown', options.locale()));
				break;
			case 'mobile':
				say(m.payments_sale_pay_delivery_mobile_error({}, words()));
				break;
			case 'email':
				say(m.payments_sale_pay_delivery_email_error({}, words()));
				break;
			case 'rate-limited':
			case 'unknown':
				say(tillWriteFailureText(reason, options.locale()));
				break;
			default:
				say(tillSaleDeliveryRefusalText(reason, options.locale()));
		}
		return 'refused';
	}

	/**
	 * 🔴 D-W64-3A · D-W64-34: issued — the lists, the day and the document read again; the credit note's 131 in place of 132
	 * (the browser's «back» never returns to a credit note that was issued), with «Εκδόθηκε» in the navigation's memory; 🔴
	 * D-W64-47 a refund to the card ⇒ 133 of its payment in place of 132 (the credit note waits for the card's «yes»).
	 */
	function issued(credit: TillCreditIssued | null) {
		key = null;
		void client.invalidateQueries({ queryKey: tillQueryKeys.documents() });
		void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
		void client.invalidateQueries({ queryKey: tillQueryKeys.saleDone(options.documentId()) });
		leaving = true;
		if (credit?.attemptId) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(options.links().refund(options.documentId(), credit.attemptId), {
				replaceState: true
			});
			return;
		}
		const documentId = credit?.documentId ?? options.documentId();
		// The screen's address, already resolved (a module knows no route).
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().document(documentId), {
			replaceState: true,
			...(credit ? { state: { tillCreditIssued: { documentId } } } : {})
		});
	}

	/**
	 * 🔴 D-W64-3A (`docs.js` `z-crgo`): «Έκδοση πιστωτικού» / «Έκδοση» — a recipient typed wrong first (no call), then ONE
	 * refund with the key of this credit note (a second press while it runs is none; a lost answer keeps the key).
	 */
	async function press(): Promise<Press> {
		const document = reads.issued;
		const preview = reads.preview;
		const open = reads.open;
		if (busy || leaving || !document || !preview || !open || !page || page.action.disabled) {
			return 'skipped';
		}
		draft.tried = true;
		if (!tillCreditPlan(document, preview, open, draft, null)) return 'skipped';
		busy = true;
		try {
			const station = await stationWriter.mutateAsync(document.officeId);
			const plan = tillCreditPlan(document, preview, open, draft, station);
			if (!plan) return 'skipped';
			key ??= tillCreditKey(options.documentId(), newUuid());
			issued(await creditWriter.mutateAsync({ plan, reservation: key }));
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
		get page() {
			return page;
		},
		get draft() {
			return draft;
		},
		get busy() {
			return busy;
		},
		/** 🔴 D-W64-38: «‹» — its address for a new tab, its press one step back to the 131 it came from. */
		get back() {
			const href = options.links().document(options.documentId());
			return {
				href,
				onPress(event: MouseEvent) {
					if (!isPlainClick(event)) return;
					event.preventDefault();
					leave();
				}
			};
		},
		retry() {
			if (documentRead.isError) void documentRead.refetch();
			if (previewRead.isError) void previewRead.refetch();
			if (documentRead.isSuccess && documentRead.data === null) void documentRead.refetch();
			if (previewRead.isSuccess && previewRead.data === null) void previewRead.refetch();
			if (waysRead.isError || (waysRead.isSuccess && waysRead.data === null)) {
				void waysRead.refetch();
			}
		},
		/** 🔴 D-W64-47: how the money goes back — the card / IRIS (only while the server takes it) or cash. */
		chooseMoney(money: string) {
			if (money !== 'card' && money !== 'cash') return;
			draft.money = money;
		},
		/** 🔴 D-W64-47: «Δείτε την επιστροφή» — 133 of the payment that holds the series (its address for a new tab too). */
		refundHref(attemptId: string) {
			return options.links().refund(options.documentId(), attemptId);
		},
		/** 🔴 D-W62-BB: the credit note's way to the patient — its error starts over. */
		chooseDelivery(delivery: string) {
			if (delivery !== 'PRINT' && delivery !== 'SMS' && delivery !== 'EMAIL') return;
			draft.delivery = delivery;
			draft.tried = false;
		},
		typeSms(raw: string) {
			draft.sms = raw.slice(0, TILL_SALE_PAY_MOBILE_MAX_LENGTH);
		},
		typeEmail(raw: string) {
			draft.email = raw.slice(0, TILL_SALE_PAY_EMAIL_MAX_LENGTH);
		},
		press
	};
}

export type TillCredit = ReturnType<typeof useTillCredit>;
