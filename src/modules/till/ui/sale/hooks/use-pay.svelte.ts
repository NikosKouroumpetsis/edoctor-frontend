import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { ApiError } from '$shared/lib/http';
import { newUuid } from '$shared/lib/ids';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	checkoutTillSale,
	type TillSaleCheckedOut,
	type TillSaleCheckoutPlan
} from '$modules/till/api/cart';
import { readTillSaleFailure, readTillSaleHeld } from '$modules/till/api/failure';
import { tillDevicesQuery } from '$modules/till/api/devices';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	ensureTillBrowserStation,
	forgetTillBrowserStation,
	readTillBrowserKey,
	readTillBrowserStation
} from '$modules/till/api/stations';
import { tillCardTerminalsQuery, tillWebEcrTerminalsQuery } from '$modules/till/api/terminals';
import {
	TILL_SALE_PAY_EMAIL_MAX_LENGTH,
	TILL_SALE_PAY_MOBILE_MAX_LENGTH,
	TILL_SALE_PAY_REFERENCE_MAX_LENGTH
} from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { tillBrowserDeviceOf } from '$modules/till/lib/device';
import type { TillPayMethodKind } from '$modules/till/lib/pay-methods';
import { tillSaleLostPage } from '$modules/till/lib/sale-fail';
import {
	TILL_SALE_PAY_EMPTY_DRAFT,
	tillSalePayGivenCents,
	tillSalePayGivenTyped,
	tillSalePayKey,
	tillSalePayPlan,
	tillSalePayView,
	type TillSalePayDraft,
	type TillSalePayOffice
} from '$modules/till/lib/sale-pay';
import { rememberTillSaleGiven } from '$modules/till/ui/done';
import type { TillSaleLinks } from '../types';
import type { TillSale } from './use-sale.svelte';

export type TillSalePayState = 'loading' | 'failed' | 'ready';

type Press = 'done' | 'skipped' | 'refused';

/**
 * 🔴 D-W62-BD: a checkout whose answer never came (no network, the server's own failure) keeps its key — the same press
 * again is the same payment; a refusal of the server frees it.
 */
function isLost(error: unknown): boolean {
	return !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
}

/**
 * Screen 112 «Πληρωμή» (D-W62-B8 … BD): the receipt's office's devices and WebECR terminals read on opening (nothing written;
 * D-W62-BJ: the SMS left come with the receipt), 🔴 D-W63-23 this browser's own station there (the terminals it hides, and
 * whether it prints: D-W63-27), the doctor's choices in the page's memory alone, and 🔴 D-W62-BD · EC the ONE checkout of a
 * press, after this browser's station, with ONE key per payment ⇒ 113 (card / IRIS) or 115 (issued).
 */
export function useTillSalePay(options: {
	sale: () => TillSale;
	locale: () => SupportedLocale;
	links: () => TillSaleLinks;
	offline: () => boolean;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const officeId = $derived(options.sale().cart?.officeId ?? null);

	const stationsRead = createQuery(() => ({
		...tillCardTerminalsQuery(officeId ?? ''),
		enabled: browser && officeId !== null
	}));
	const terminalsRead = createQuery(() => ({
		...tillWebEcrTerminalsQuery(officeId ?? ''),
		enabled: browser && officeId !== null
	}));
	// 🔴 D-W63-23: this browser's own station in the office (its memory, else its device key) — read only when it may have
	// one: what it hides (WebECR terminals) and whether it prints. A read without an answer hides nothing (6.2's 112).
	const remembered = $derived(officeId ? readTillBrowserStation(officeId) : null);
	const deviceKey = readTillBrowserKey();
	const ownAsked = $derived(officeId !== null && (remembered !== null || deviceKey !== null));
	const devicesRead = createQuery(() => ({
		...tillDevicesQuery(officeId ?? ''),
		enabled: browser && ownAsked
	}));
	const reads = $derived({
		stations: { data: stationsRead.data, isError: stationsRead.isError },
		terminals: { data: terminalsRead.data, isError: terminalsRead.isError },
		devices: {
			data: devicesRead.data,
			isError: devicesRead.isError,
			fresh: devicesRead.isFetchedAfterMount && !devicesRead.isFetching
		}
	});
	const own = $derived.by(() => {
		const list = reads.devices.data;
		const device = list ? tillBrowserDeviceOf(list, remembered, deviceKey) : null;
		return device ? { stationId: device.id, prints: device.printsReceipts } : null;
	});

	const draft = $state<TillSalePayDraft>({ ...TILL_SALE_PAY_EMPTY_DRAFT });
	let busy = $state(false);
	let key: string | null = null;
	// 🔴 D-W62-D4 · D9: a charge whose answer never came — the page shows 114's «Η σύνδεση χάθηκε…» in its own address,
	// keeping the very plan and key it sent (never stored): «Συνέχεια» sends them again, once.
	let lost = $state(false);
	let sent: { plan: TillSaleCheckoutPlan; cartId: string } | null = null;

	const office = $derived.by((): TillSalePayOffice | null => {
		if (!reads.stations.data || !reads.terminals.data) return null;
		if (ownAsked && reads.devices.data === undefined && !reads.devices.isError) return null;
		return { stations: reads.stations.data.stations, terminals: reads.terminals.data, own };
	});
	const state = $derived.by((): TillSalePayState => {
		const sale = options.sale();
		if (sale.view === 'failed') return 'failed';
		if (reads.stations.isError || reads.terminals.isError) return 'failed';
		return sale.cart && office ? 'ready' : 'loading';
	});
	const view = $derived.by(() => {
		const cart = options.sale().cart;
		return cart && office
			? tillSalePayView(cart, office, draft, options.offline(), options.locale())
			: null;
	});

	// 🔴 D-W62-BB · EI: this browser's station in the receipt's office — the till's ONE place for it (`api/stations`).
	const stationWriter = createMutation<string | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (officeId) => ensureTillBrowserStation(officeId)
	}));
	const checkoutWriter = createMutation<
		TillSaleCheckedOut | null,
		unknown,
		{ plan: TillSaleCheckoutPlan; reservation: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ plan, reservation }) =>
			checkoutTillSale(options.sale().cart?.id ?? '', plan, reservation)
	}));

	/** A refusal said in 107's words; the session's ends it, a receipt not there leaves for «Ταμείο». */
	function say(error: unknown) {
		const reason = readTillSaleFailure(error);
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'gone') {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(options.links().till, { replaceState: true });
			return;
		}
		toasts?.show({
			message: tillWriteFailureText(
				reason === 'rate-limited' ? 'rate-limited' : 'unknown',
				options.locale()
			)
		});
	}

	/**
	 * 🔴 D-W62-EC: where a checkout that went through leaves — 113 of its payment (card / IRIS), else 115 of its issued receipt
	 * with «Δόθηκαν» in the page's memory alone (D-W62-B9 · E5), else (an answer of none) «Ταμείο». In place of 112: the
	 * browser's «back» never returns to a payment that left.
	 */
	function leaveFor(checked: TillSaleCheckedOut | null, plan: TillSaleCheckoutPlan) {
		const links = options.links();
		let href = links.till;
		if (checked?.attemptId) {
			href = links.run(checked.attemptId);
		} else if (checked) {
			const given = tillSalePayGivenCents(plan, draft);
			if (given !== null) rememberTillSaleGiven(client, checked.documentId, given);
			href = links.done(checked.documentId);
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, { replaceState: true });
	}

	/**
	 * ONE checkout with the key of this payment — done ⇒ 113 / 115 (D-W62-EC); 🔴 D-W62-D1 · D4 the terminal held by an
	 * earlier payment ⇒ that payment's 114 with this receipt as `?from`; 🔴 D-W62-D9 a card's or an IRIS's answer that never
	 * came ⇒ «Η σύνδεση χάθηκε…» here, its plan and key kept; any other refusal frees the key, in 107's words.
	 */
	async function send(
		cartId: string,
		plan: TillSaleCheckoutPlan,
		reservation: string
	): Promise<Press> {
		try {
			const checked = await checkoutWriter.mutateAsync({ plan, reservation });
			key = null;
			lost = false;
			sent = null;
			void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
			leaveFor(checked, plan);
			return 'done';
		} catch (error) {
			const held = readTillSaleHeld(error);
			if (held) {
				key = null;
				// eslint-disable-next-line svelte/no-navigation-without-resolve
				void goto(options.links().held(held.cartId, held.attemptId));
				return 'refused';
			}
			if (isLost(error) && (plan.method === 'pos' || plan.method === 'iris')) {
				lost = true;
				sent = { plan, cartId };
				return 'refused';
			}
			if (!isLost(error)) key = null;
			lost = false;
			sent = null;
			await client.invalidateQueries({ queryKey: tillQueryKeys.saleCart(cartId) });
			say(error);
			return 'refused';
		}
	}

	/**
	 * 🔴 D-W62-BD · EC (`sale.js` `payGo`): «Έκδοση» / «Χρέωση» — the fields' errors first, then ONE checkout with the key of
	 * this payment (a second press while it runs is none, a lost answer keeps the key).
	 */
	async function press(): Promise<Press> {
		const cart = options.sale().cart;
		if (busy || lost || !cart || !office || !view) return 'skipped';
		if (view.action.disabled) return 'skipped';
		draft.tried = true;
		if (!tillSalePayPlan(cart, office, draft, null, options.locale())) return 'skipped';
		busy = true;
		try {
			// 🔴 D-W62-BI · D-W63-23: a station the office's fresh list no longer has (removed from another device) is
			// forgotten — the press makes this browser's station again (its key finds one that is still there).
			if (
				remembered &&
				reads.devices.fresh &&
				reads.devices.data &&
				own?.stationId !== remembered
			) {
				forgetTillBrowserStation(cart.officeId);
			}
			const station = await stationWriter.mutateAsync(cart.officeId);
			if (station !== remembered) {
				void client.invalidateQueries({ queryKey: tillQueryKeys.devicesOf(cart.officeId) });
			}
			const plan = tillSalePayPlan(cart, office, draft, station, options.locale());
			if (!plan) return 'skipped';
			key ??= tillSalePayKey(cart.id, newUuid());
			return await send(cart.id, plan, key);
		} catch (error) {
			if (!isLost(error)) key = null;
			await client.invalidateQueries({ queryKey: tillQueryKeys.saleCart(cart.id) });
			say(error);
			return 'refused';
		} finally {
			busy = false;
		}
	}

	/** 🔴 D-W62-D9 (`q14=lost`): «Συνέχεια» — the SAME checkout with the SAME key: it goes on where it was, or starts, once. */
	async function resume(): Promise<Press> {
		const kept = sent;
		if (busy || !lost || !kept || !key) return 'skipped';
		busy = true;
		try {
			return await send(kept.cartId, kept.plan, key);
		} finally {
			busy = false;
		}
	}

	/** 🔴 D-W62-D9: 112's receipt on 114's card while the answer of the charge is lost — where it was charged, no time. */
	const lostPage = $derived.by(() => {
		if (!lost || !view) return null;
		const where = view.where?.rows.find((row) => row.chosen)?.name ?? null;
		return tillSaleLostPage(
			{
				eyebrow: view.eyebrow,
				number: view.number,
				amount: view.amount,
				where,
				summary: view.summary
			},
			options.locale()
		);
	});

	return {
		get state() {
			return state;
		},
		get view() {
			return view;
		},
		get draft() {
			return draft;
		},
		get busy() {
			return busy;
		},
		/** 🔴 D-W62-D9: 114's «Η σύνδεση χάθηκε τη στιγμή της χρέωσης», in place of 112, while the answer is lost. */
		get lostPage() {
			return lostPage;
		},
		retry() {
			options.sale().retry();
			if (stationsRead.isError) void stationsRead.refetch();
			if (terminalsRead.isError) void terminalsRead.refetch();
			if (devicesRead.isError) void devicesRead.refetch();
		},
		/** 🔴 D-W62-B9 (`q-pm`): a way — its errors and its place start over. */
		chooseMethod(method: string) {
			draft.method = method as TillPayMethodKind;
			draft.place = null;
			draft.tried = false;
		},
		/** 🔴 D-W62-BA (`q-pw`): where it is paid. */
		choosePlace(place: string) {
			draft.place = place;
		},
		/** 🔴 D-W62-BB (`q-pd`): the receipt's way — its error starts over. */
		chooseDelivery(delivery: string) {
			if (delivery !== 'PRINT' && delivery !== 'SMS' && delivery !== 'EMAIL') return;
			draft.delivery = delivery;
			draft.tried = false;
		},
		typeGiven(raw: string) {
			draft.given = tillSalePayGivenTyped(raw, options.locale());
		},
		typeReference(raw: string) {
			draft.reference = raw.slice(0, TILL_SALE_PAY_REFERENCE_MAX_LENGTH);
		},
		typeSms(raw: string) {
			draft.sms = raw.slice(0, TILL_SALE_PAY_MOBILE_MAX_LENGTH);
		},
		typeEmail(raw: string) {
			draft.email = raw.slice(0, TILL_SALE_PAY_EMAIL_MAX_LENGTH);
		},
		press,
		resume
	};
}

export type TillSalePay = ReturnType<typeof useTillSalePay>;
