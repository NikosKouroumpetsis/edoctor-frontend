import { createInfiniteQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { useDebouncedValue } from '$shared/lib/debounce';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { tillCustomersQuery } from '$modules/till/api/traders';
import { TILL_SALE_CUSTOMER_SEARCH_DEBOUNCE_MS } from '$modules/till/config';
import { tillCustomersTyped } from '$modules/till/lib/customers';
import {
	tillBusinessChoiceRow,
	tillSaleCustomerSearch,
	type TillSaleChoiceRow
} from '$modules/till/lib/sale-customer';

/**
 * Screen 134 «Άλλος πελάτης» (D-W64-51, 111's «Επιχείρηση»: `sale.js` «Screen 111»): the doctor's businesses (118's read),
 * searched on the server from three characters, the invoice's own one chosen — reads only; the choice is 134's ONE write.
 */
export function useTillFixOther(options: {
	locale: () => SupportedLocale;
	/** The business the invoice names now (`null` one typed by hand). */
	chosen: () => string | null;
	enabled: () => boolean;
}) {
	let typed = $state('');
	const searched = useDebouncedValue(
		() => tillSaleCustomerSearch(typed),
		TILL_SALE_CUSTOMER_SEARCH_DEBOUNCE_MS
	);
	const read = createInfiniteQuery(() => ({
		...tillCustomersQuery(searched.current),
		enabled: browser && options.enabled()
	}));
	const facts = $derived({ data: read.data, isError: read.isError });
	const first = $derived(facts.data?.pages[0] ?? null);
	const rows = $derived.by((): TillSaleChoiceRow[] => {
		if (!first) return [];
		const now = readServerNow();
		return first.items.map((customer) =>
			tillBusinessChoiceRow(customer, customer.id === options.chosen(), now, options.locale())
		);
	});

	return {
		get typed() {
			return typed;
		},
		get words() {
			return searched.current;
		},
		get state(): 'loading' | 'failed' | 'ready' {
			if (facts.isError) return 'failed';
			return first ? 'ready' : 'loading';
		},
		get rows() {
			return rows;
		},
		get total() {
			return first?.total ?? 0;
		},
		/** The name of a business among the rows (for the reason «Αλλαγή πελάτη σε {όνομα}»). */
		nameOf(traderId: string) {
			return first?.items.find((customer) => customer.id === traderId)?.name ?? null;
		},
		search(next: string) {
			typed = tillCustomersTyped(next);
		},
		retry() {
			void read.refetch();
		}
	};
}
