import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillItemsFailure } from '$modules/till/api/failure';
import {
	saveTillAmountItem,
	tillAmountItemQuery,
	tillItemsQuery,
	type TillAmountItem,
	type TillItemDetailFacts,
	type TillItemFacts,
	type TillItemType
} from '$modules/till/api/items';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	TILL_ITEMS_FILTERS,
	tillAmountText,
	tillItemsFailureText,
	tillItemsGrouped,
	tillItemsShown,
	tillItemsTyped,
	type TillItemsFilter
} from '$modules/till/lib/items';
import {
	isTillSaleGoodsOnServices,
	tillSaleAmountCents,
	tillSaleAmountTyped,
	tillSaleGoodsSeriesName,
	tillSaleLineOfItem
} from '$modules/till/lib/sale';
import type { TillSaleAddTab, TillSaleLinks } from '../types';
import type { TillSale } from './use-sale.svelte';

export type TillSaleAddView = 'loading' | 'failed' | 'empty' | 'ready';

export type TillSalePick = {
	id: string;
	description: string;
	type: TillItemType;
	vatRate: number;
	totalInCents: number;
};

export type TillSaleAddSheet =
	| { kind: 'price'; pick: TillSalePick; seriesId: string | null }
	| { kind: 'goods'; pick: TillSalePick; priceInCents: number | null; from: TillSaleAddTab }
	| { kind: 'amount-item' };

/** The facts of an item a sheet of 108 needs, from the catalogue or from the form that just made it. */
function pickOf(item: TillItemFacts | TillItemDetailFacts): TillSalePick {
	return {
		id: item.id,
		description: item.description,
		type: item.type,
		vatRate: item.vatRate,
		totalInCents: item.totalInCents
	};
}

/**
 * Screen 108 «Προσθήκη στην απόδειξη» (D-W62-75 … 7A): what the page holds beside the receipt — 104's items and the item
 * «Ποσό» opens with (reads only on opening), the words searched, the sheets, the amount typed and the item chosen for it
 * this time; every line goes through the receipt's ONE writer (`sale`), the item «Ποσό» opens with through its own write.
 */
export function useTillSaleAdd(options: {
	sale: () => TillSale;
	locale: () => SupportedLocale;
	tab: () => TillSaleAddTab;
	links: () => TillSaleLinks;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	const tillOnly = $derived(standing?.tillOnly ?? false);
	const sale = $derived(options.sale());
	const opts = () => ({ locale: options.locale() });

	const itemsRead = createQuery(() => ({
		...tillItemsQuery(false),
		enabled: browser && !readOnly
	}));
	const amountRead = createQuery(() => ({
		...tillAmountItemQuery(),
		enabled: browser && !readOnly
	}));
	const reads = $derived({
		items: { data: itemsRead.data, isError: itemsRead.isError, error: itemsRead.error },
		amount: { data: amountRead.data, isError: amountRead.isError, error: amountRead.error }
	});

	let ended: unknown = null;
	$effect(() => {
		const error = [reads.items.error, reads.amount.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let typed = $state('');
	let filter = $state<TillItemsFilter>('all');
	let sheet = $state<TillSaleAddSheet | null>(null);
	let priceTyped = $state('');
	let priceTried = $state(false);
	let amountTyped = $state('');
	let amountTried = $state(false);
	let choice = $state<string | null>(null);
	let dialogPick = $state<string | null>(null);
	let keep = $state(false);
	let creating = $state<TillSaleAddTab | null>(null);
	let busy = $state(false);

	const items = $derived(reads.items.data ?? []);
	const view = $derived.by((): TillSaleAddView => {
		if (reads.items.data === undefined) return reads.items.isError ? 'failed' : 'loading';
		return reads.items.data.length === 0 ? 'empty' : 'ready';
	});
	const amountView = $derived.by((): TillSaleAddView => {
		if (view !== 'ready') return view;
		if (reads.amount.data === undefined) return reads.amount.isError ? 'failed' : 'loading';
		return 'ready';
	});
	const ordered = $derived([
		...items.filter((item) => item.type === 'service'),
		...items.filter((item) => item.type !== 'service')
	]);
	const saved = $derived.by((): TillItemFacts | null => {
		const id = reads.amount.data?.item?.id;
		return items.find((item) => item.id === id) ?? null;
	});
	const amountItem = $derived(
		items.find((item) => item.id === choice) ?? saved ?? ordered[0] ?? null
	);
	const amountCents = $derived(tillSaleAmountCents(amountTyped));
	const priceCents = $derived(tillSaleAmountCents(priceTyped));

	const saver = createMutation<TillAmountItem, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (itemId) => saveTillAmountItem(itemId)
	}));

	/** Back to the receipt (107), in place of this page in the history. */
	function toCart() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().cart, { replaceState: true });
	}

	/** «Προστέθηκε: …» of a line — after the goods' series' name when the receipt moved to it in the same write. */
	function sayAdded(item: string, series: string | null, amount: number | null) {
		if (series) {
			toasts?.show({ message: m.payments_sale_add_goods_done({ series, item }, opts()) });
			return;
		}
		toasts?.show({
			message:
				amount === null
					? m.payments_sale_add_added({ item }, opts())
					: m.payments_sale_add_amount_added(
							{ item, amount: tillAmountText(amount, options.locale()) },
							opts()
						)
		});
	}

	/** One new line of 108, through the receipt's writer; the sheet closes once it is answered. */
	async function addLine(
		pick: TillSalePick,
		priceInCents: number | null,
		seriesId: string | null,
		fromAmount: boolean
	) {
		if (busy) return;
		busy = true;
		const goods = sale.cart?.series?.goodsSeries ?? null;
		const series =
			seriesId !== null && goods?.id === seriesId
				? tillSaleGoodsSeriesName(goods, options.locale())
				: null;
		const done = await sale.addLine({
			itemId: pick.id,
			...(priceInCents === null ? {} : { priceInCents }),
			...(seriesId === null ? {} : { seriesId })
		});
		busy = false;
		sheet = null;
		if (!done) return;
		sayAdded(pick.description, series, fromAmount ? priceInCents : null);
		if (fromAmount) {
			amountTyped = '';
			amountTried = false;
			toCart();
		}
	}

	/** What a press of an item asks first — the goods' question, its price — or nothing (it goes in at once). */
	function ask(pick: TillSalePick): TillSaleAddSheet | null {
		if (isTillSaleGoodsOnServices(sale.cart?.series ?? null, pick.type)) {
			return { kind: 'goods', pick, priceInCents: null, from: 'items' };
		}
		return pick.totalInCents > 0 ? null : { kind: 'price', pick, seriesId: null };
	}

	function openPrice(pick: TillSalePick, seriesId: string | null) {
		priceTyped = '';
		priceTried = false;
		sheet = { kind: 'price', pick, seriesId };
	}

	return {
		get view() {
			return view;
		},
		get amountView() {
			return amountView;
		},
		get tillOnly() {
			return tillOnly;
		},
		get items() {
			return items;
		},
		get shown() {
			return tillItemsShown(items, filter, typed);
		},
		get grouped() {
			return tillItemsGrouped(filter, typed);
		},
		get typed() {
			return typed;
		},
		get filter() {
			return filter;
		},
		get sheet() {
			return sheet;
		},
		get busy() {
			return busy;
		},
		get creating() {
			return creating;
		},
		get priceTyped() {
			return priceTyped;
		},
		/** 🔴 D-W62-76: «Γράψτε μια τιμή πάνω από 0.» once «Προσθήκη» was pressed without one. */
		get priceInvalid() {
			return priceTried && priceCents === null;
		},
		get amountTyped() {
			return amountTyped;
		},
		get amountCents() {
			return amountCents;
		},
		/** 🔴 D-W62-78: «Γράψτε ένα ποσό πάνω από 0.» once «Προσθήκη» was pressed without one. */
		get amountInvalid() {
			return amountTried && amountCents === null;
		},
		/** 🔴 D-W62-78 · U-272: the item the receipt writes for the amount — this time's, the doctor's, else his first. */
		get amountItem() {
			return amountItem;
		},
		get amountIsDefault() {
			return amountItem !== null && amountItem.id === saved?.id;
		},
		get savedId() {
			return saved?.id ?? null;
		},
		get dialogPick() {
			return dialogPick;
		},
		get keep() {
			return keep;
		},
		get saving() {
			return saver.isPending;
		},
		lineOf(itemId: string) {
			return tillSaleLineOfItem(sale.cart?.lines ?? [], itemId);
		},
		retry() {
			if (itemsRead.isError) void itemsRead.refetch();
			if (amountRead.isError) void amountRead.refetch();
		},
		search(next: string) {
			typed = tillItemsTyped(next);
		},
		pick(next: string) {
			const known = TILL_ITEMS_FILTERS.find((entry) => entry === next);
			if (known) filter = known;
		},
		/** 🔴 D-W62-75: «Είδη · Ποσό» — the address says which (`?tab=amount`), the page stays, what was typed stays. */
		openTab(next: string) {
			if (next !== 'items' && next !== 'amount') return;
			sheet = null;
			const to = next === 'amount' ? options.links().amount : options.links().add;
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(to, { replaceState: true, noScroll: true, keepFocus: true });
		},
		/**
		 * 🔴 D-W62-76 (`q-aplus`): «+» — a good on a receipt of services only asks first (D-W62-77), an item without a price
		 * asks its price; any other goes in at once ⇒ «Προστέθηκε: {είδος}», the page stays.
		 */
		async plus(item: TillItemFacts) {
			if (readOnly) return;
			const pick = pickOf(item);
			const first = ask(pick);
			if (first) {
				if (first.kind === 'price') openPrice(pick, null);
				else sheet = first;
				return;
			}
			const outcome = await sale.addItem(item.id);
			if (outcome === 'added') sayAdded(item.description, null, null);
		},
		/** 🔴 D-W62-76 (`q-aminus` / `q-aplus`): «−» / «+» of an item in the receipt — its first line, 107's writes. */
		step(lineId: string, delta: 1 | -1) {
			sale.press(lineId, delta);
		},
		closeSheet() {
			if (busy) return;
			sheet = null;
		},
		typePrice(raw: string) {
			priceTyped = tillSaleAmountTyped(raw, options.locale());
			priceTried = false;
		},
		/** 🔴 D-W62-76 · D-W62-73 (`q-pricego`): «Προσθήκη» of the price window — above 0, within the bound. */
		async confirmPrice() {
			if (sheet?.kind !== 'price') return;
			priceTried = true;
			if (priceCents === null) return;
			await addLine(sheet.pick, priceCents, sheet.seriesId, false);
		},
		/**
		 * 🔴 D-W62-77 (`q-seriesgo`): «Αλλαγή και προσθήκη» — ONE write (the line with the goods' series); an item without a
		 * price asks it first, the series kept for that write.
		 */
		async confirmGoods() {
			const goods = sale.cart?.series?.goodsSeries;
			if (sheet?.kind !== 'goods' || !goods) return;
			const { pick, priceInCents, from } = sheet;
			if (priceInCents === null && pick.totalInCents === 0) {
				openPrice(pick, goods.id);
				return;
			}
			await addLine(pick, priceInCents, goods.id, from === 'amount');
		},
		goodsSeriesName() {
			const goods = sale.cart?.series?.goodsSeries;
			return goods ? tillSaleGoodsSeriesName(goods, options.locale()) : null;
		},
		typeAmount(raw: string) {
			amountTyped = tillSaleAmountTyped(raw, options.locale());
			amountTried = false;
		},
		setAmount(value: string) {
			amountTyped = value;
			amountTried = false;
		},
		/**
		 * 🔴 D-W62-78 (`q-amtadd`): «Προσθήκη» of the amount — a new line of the item at this price ⇒ 107 + «Προστέθηκε:
		 * {είδος} · {ποσό}»; a good on a receipt of services only asks first (D-W62-77).
		 */
		async submitAmount() {
			if (readOnly) return;
			amountTried = true;
			if (amountCents === null || !amountItem) return;
			const pick = pickOf(amountItem);
			if (isTillSaleGoodsOnServices(sale.cart?.series ?? null, pick.type)) {
				sheet = { kind: 'goods', pick, priceInCents: amountCents, from: 'amount' };
				return;
			}
			await addLine(pick, amountCents, null, true);
		},
		/** 🔴 D-W62-78 «Αλλαγή»: the doctor's items, the one the receipt writes now chosen, the box empty. */
		openAmountItem() {
			if (!amountItem) return;
			dialogPick = amountItem.id;
			keep = false;
			sheet = { kind: 'amount-item' };
		},
		pickAmountItem(itemId: string) {
			if (items.some((item) => item.id === itemId)) dialogPick = itemId;
		},
		toggleKeep() {
			keep = !keep;
		},
		/**
		 * 🔴 D-W62-78 «Επιλογή»: the item for this time (the page's own); with «Να ανοίγει πάντα με αυτό το είδος» also the
		 * doctor's (`PUT amount-item`) ⇒ «Το «Ποσό» ανοίγει πάντα με «{είδος}»».
		 */
		async confirmAmountItem() {
			const chosen = items.find((item) => item.id === dialogPick);
			if (!chosen || saver.isPending) return;
			choice = chosen.id;
			if (!keep) {
				sheet = null;
				return;
			}
			try {
				const answer = await saver.mutateAsync(chosen.id);
				const key = tillQueryKeys.itemsAmount();
				client.setQueryDefaults(key, { meta: personalQueryMeta });
				client.setQueryData(key, answer);
				toasts?.show({
					message: m.payments_sale_add_item_saved({ item: chosen.description }, opts())
				});
			} catch (error) {
				const reason = readTillItemsFailure(error);
				if (reason === 'session') session?.expire({});
				else {
					void client.invalidateQueries({ queryKey: tillQueryKeys.itemsAmount() });
					toasts?.show({ message: tillItemsFailureText(reason, options.locale()) });
				}
			}
			sheet = null;
		},
		/** 🔴 D-W62-79 «Δεν το βρίσκετε; · Νέο είδος»: 105's form over the page (no address of its own). */
		openNew(from: TillSaleAddTab) {
			if (readOnly) return;
			sheet = null;
			creating = from;
		},
		leaveNew() {
			creating = null;
		},
		/**
		 * 🔴 D-W62-79: the item 105's form made — from «Ποσό» it is this time's item; from «Είδη» with a price and no question
		 * it goes in with the same «Αποθήκευση», else its sheet opens over 108. Nothing is written by an address.
		 */
		async created(item: TillItemDetailFacts) {
			const from = creating;
			creating = null;
			const pick = pickOf(item);
			if (from === 'amount') {
				choice = item.id;
				toasts?.show({ message: m.till_item_created({}, opts()) });
				return;
			}
			const first = ask(pick);
			if (!first) {
				await addLine(pick, null, null, false);
				return;
			}
			toasts?.show({ message: m.till_item_created({}, opts()) });
			if (first.kind === 'price') openPrice(pick, null);
			else sheet = first;
		}
	};
}

export type TillSaleAdd = ReturnType<typeof useTillSaleAdd>;
