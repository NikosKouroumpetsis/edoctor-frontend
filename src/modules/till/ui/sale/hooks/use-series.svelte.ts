import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { tillSeriesQuery, tillTaxCatalogueQuery } from '$modules/till/api/series';
import { tillSaleSeriesBody, tillSaleSeriesGroups } from '$modules/till/lib/sale-series';
import { tillSaleHasAskingTax, tillSaleTaxCards } from '$modules/till/lib/sale-taxes';
import type { TillSale } from './use-sale.svelte';

export type TillSaleSeriesSheetView = 'loading' | 'failed' | 'ready';

/**
 * Screen 110 «Παραστατικό για αυτή την απόδειξη» and 107's «Φόροι του τιμολογίου» (D-W62-94 … 99): the window reads the
 * office's series (102's read) only while it is open and writes nothing; a choice is ONE write through the receipt's writer;
 * «Ναι» / «Όχι» of a tax too. The catalogue of 103 is read only for a receipt with a tax that asks (its kind's words).
 */
export function useTillSaleSeries(options: {
	sale: () => TillSale;
	locale: () => SupportedLocale;
	shown: () => boolean;
}) {
	const sale = $derived(options.sale());
	const officeId = $derived(sale.cart?.officeId ?? null);

	let open = $state(false);

	const seriesRead = createQuery(() => ({
		...tillSeriesQuery(officeId ?? '', false),
		enabled: browser && open && officeId !== null
	}));
	const catalogueRead = createQuery(() => ({
		...tillTaxCatalogueQuery(),
		enabled: browser && options.shown() && tillSaleHasAskingTax(sale.cart)
	}));
	const reads = $derived({
		series: {
			data: seriesRead.data,
			isError: seriesRead.isError,
			isPending: seriesRead.isPending
		},
		catalogue: catalogueRead.data ?? null
	});

	const view = $derived.by((): TillSaleSeriesSheetView => {
		if (reads.series.data) return 'ready';
		return reads.series.isError ? 'failed' : 'loading';
	});
	const groups = $derived(
		reads.series.data && sale.cart
			? tillSaleSeriesGroups(reads.series.data, sale.cart, options.locale())
			: []
	);
	const body = $derived(
		reads.series.data && sale.cart
			? tillSaleSeriesBody(reads.series.data, sale.cart, options.locale())
			: null
	);
	const cards = $derived(
		sale.cart ? tillSaleTaxCards(sale.cart, reads.catalogue, options.locale()) : []
	);

	return {
		get open() {
			return open;
		},
		get view() {
			return view;
		},
		get groups() {
			return groups;
		},
		get body() {
			return body;
		},
		/** 🔴 D-W62-98: the taxes of the receipt as its card shows them (none: no card). */
		get cards() {
			return cards;
		},
		/** 🔴 D-W62-94 (`q-ser`): «Αλλαγή» of «Παραστατικό» — the window, its series read as it opens; nothing written. */
		show() {
			if (!sale.cart) return;
			open = true;
		},
		close() {
			open = false;
		},
		retry() {
			void seriesRead.refetch();
		},
		/**
		 * 🔴 D-W62-97 (`q-serpick`): the window closes at once; the series the receipt has already, or one closed to it (D-W62-96),
		 * writes nothing; another is ONE write through 107's writer (its toast, its refusal's words).
		 */
		async choose(seriesId: string) {
			const row = groups.flatMap((group) => group.rows).find((entry) => entry.id === seriesId);
			if (!row || row.closed) return;
			open = false;
			if (!sale.cart || sale.cart.series?.id === seriesId) return;
			await sale.chooseSeries(seriesId);
		},
		/** 🔴 D-W62-90 · D-W62-98 (`q-taxans`): «Ναι» / «Όχι» — each press one write; the same answer none. */
		answer(key: string, answer: 'yes' | 'no') {
			void sale.answerTax(key, answer);
		}
	};
}

export type TillSaleSeriesSheet = ReturnType<typeof useTillSaleSeries>;
