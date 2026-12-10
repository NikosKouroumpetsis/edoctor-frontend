import { m } from '$paraglide/messages.js';
import type { TillSaleCart, TillSaleSeries } from '$modules/till/api/cart';
import type { TillSeriesFacts } from '$modules/till/api/series';
import { tillSeriesGroups, tillSeriesStart } from '$modules/till/lib/series';

type Locale = 'el' | 'en';

export type TillSaleSeriesMark = 'start' | 'business' | null;

export type TillSaleSeriesRow = {
	id: string;
	code: string;
	name: string;
	number: number;
	mark: TillSaleSeriesMark;
	chosen: boolean;
	closed: boolean;
};

export type TillSaleSeriesGroup = {
	id: 'receipts' | 'invoices';
	title: string;
	hint: string | null;
	rows: TillSaleSeriesRow[];
};

/** 🔴 D-W62-96: the receipt holds a good — a line that is not a service (`good`, `product`). */
export function tillSaleHasGoods(cart: TillSaleCart): boolean {
	return cart.lines.some((line) => line.type !== 'service');
}

/**
 * 🔴 D-W62-95 · D-W62-96 · D-W62-9C (`sale.js:672-682`): the office's series as the window offers them — «Αποδείξεις» and
 * «Τιμολόγια» in 102's order, no credit and no archived one, a group without series not written; «ανοίγει πρώτη» on the
 * start, «προεπιλογή για επιχείρηση» on the FIRST default of the invoices; one that takes services only closed while the
 * receipt holds a good (the server's `serviceOnly`).
 */
export function tillSaleSeriesGroups(
	list: readonly TillSeriesFacts[],
	cart: TillSaleCart,
	locale: Locale
): TillSaleSeriesGroup[] {
	const goods = tillSaleHasGoods(cart);
	const active = list.filter((series) => series.archivedAt === null && !series.isCredit);
	const groups = tillSeriesGroups(active, locale).flatMap(
		(group): { id: TillSaleSeriesGroup['id']; title: string; series: TillSeriesFacts[] }[] =>
			group.id === 'credits' ? [] : [{ id: group.id, title: group.title, series: group.series }]
	);
	const business = groups
		.find((group) => group.id === 'invoices')
		?.series.find((series) => series.isDefault)?.id;
	return groups.map((group) => ({
		id: group.id,
		title: group.title,
		hint: group.id === 'invoices' ? m.payments_sale_series_invoices_hint({}, { locale }) : null,
		rows: group.series.map((series) => ({
			id: series.id,
			code: series.code,
			name: series.description,
			number: series.nextNumber,
			mark: series.isStart ? 'start' : series.id === business ? 'business' : null,
			chosen: cart.series?.id === series.id,
			closed: goods && series.serviceOnly
		}))
	}));
}

/** « · ανοίγει πρώτη», « · προεπιλογή για επιχείρηση» after the number; nothing else. */
export function tillSaleSeriesMarkText(mark: TillSaleSeriesMark, locale: Locale): string {
	if (mark === 'start') return ` · ${m.payments_sale_series_start({}, { locale })}`;
	if (mark === 'business') return ` · ${m.payments_sale_series_business({}, { locale })}`;
	return '';
}

/**
 * 🔴 D-W62-95 (`sale.js:679`): «Μόνο για αυτή. Οι επόμενες ανοίγουν πάλι με {σειρά εκκίνησης}· …» — the receipt's own code
 * when the office has no start series; `null` when there is no code at all.
 */
export function tillSaleSeriesBody(
	list: readonly TillSeriesFacts[],
	cart: TillSaleCart,
	locale: Locale
): string | null {
	const code = tillSeriesStart(list)?.code ?? cart.series?.code ?? null;
	return code ? m.payments_sale_series_body({ series: code }, { locale }) : null;
}

/** 🔴 D-W62-97: the toast after the choice — «Αυτή η απόδειξη: {όνομα} ({κωδικός})». */
export function tillSaleSeriesDone(series: TillSaleSeries, locale: Locale): string {
	return m.payments_sale_series_done({ name: series.name, code: series.code }, { locale });
}
