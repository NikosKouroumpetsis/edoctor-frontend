import { createInfiniteQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { useDebouncedValue } from '$shared/lib/debounce';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillSalePatientKey } from '$modules/till/api/cart';
import { tillCustomersQuery } from '$modules/till/api/traders';
import { TILL_SALE_CUSTOMER_SEARCH_DEBOUNCE_MS } from '$modules/till/config';
import { tillCustomersTyped } from '$modules/till/lib/customers';
import { tillSaleSeriesLine } from '$modules/till/lib/sale';
import {
	tillSaleBusinessLead,
	tillSaleBusinessRow,
	tillSaleCustomerSearch,
	tillSalePatientGroups,
	tillSalePrivateLead,
	type TillSaleChoiceRow,
	type TillSaleCustomerTab,
	type TillSalePatientGroups
} from '$modules/till/lib/sale-customer';
import type { TillSaleLinks, TillSalePatients } from '../types';
import type { TillSale } from './use-sale.svelte';

const NO_GROUPS: TillSalePatientGroups = { kind: 'groups', today: [], mine: [] };

/**
 * Screen 111 «Πελάτης» (U-277; D-W62-A7 … AB; `sale.js` «Screen 111»): «Ιδιώτης» — «Χωρίς όνομα» and the doctor's patients
 * the screen hands in (none for the till's licence alone) — and «Επιχείρηση» — 118's businesses, searched on the server
 * from three characters. 🔴 Opening only reads; a choice is ONE write through 107's writer, then 107.
 */
export function useTillSaleCustomer(options: {
	sale: () => TillSale;
	locale: () => SupportedLocale;
	tab: () => TillSaleCustomerTab;
	links: () => TillSaleLinks;
	patients: () => TillSalePatients | null;
}) {
	const sale = $derived(options.sale());
	const cart = $derived(sale.cart);
	const invoice = $derived(cart?.series?.isInvoice ?? false);
	const noInvoiceSeries = $derived(cart !== null && !invoice && !cart.series?.businessSeries);
	let businessTyped = $state('');
	let writing = $state(false);

	const businessWords = useDebouncedValue(
		() => tillSaleCustomerSearch(businessTyped),
		TILL_SALE_CUSTOMER_SEARCH_DEBOUNCE_MS
	);
	const businessRead = createInfiniteQuery(() => ({
		...tillCustomersQuery(businessWords.current),
		enabled: browser && options.tab() === 'business' && cart !== null
	}));
	const businessFacts = $derived({ data: businessRead.data, isError: businessRead.isError });

	const patientGroups = $derived.by((): TillSalePatientGroups => {
		const patients = options.patients();
		if (!cart || !patients) return NO_GROUPS;
		return tillSalePatientGroups(
			patients.choices,
			cart.patient,
			patients.words,
			readServerNow(),
			options.locale()
		);
	});
	const businessRows = $derived.by((): TillSaleChoiceRow[] => {
		const page = businessFacts.data?.pages[0];
		if (!cart || !page) return [];
		const now = readServerNow();
		return page.items.map((row) => tillSaleBusinessRow(row, cart, now, options.locale()));
	});

	/** The key of a patient row (`kind:id`) among the ones the page shows. */
	function keyOf(rowId: string): TillSalePatientKey | null {
		const known = [
			...(options.patients()?.choices ?? []).map((choice) => choice.key),
			...(cart?.patient ? [cart.patient.key] : [])
		];
		return known.find((key) => `${key.kind}:${key.id}` === rowId) ?? null;
	}

	async function once(asked: () => Promise<unknown>) {
		if (writing) return;
		writing = true;
		await asked();
		writing = false;
	}

	return {
		get cart() {
			return cart;
		},
		/** «Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α» over the title. */
		get eyebrow() {
			return tillSaleSeriesLine(cart?.series ?? null, options.locale());
		},
		get writing() {
			return writing;
		},
		/** 🔴 D-W62-A8: the till's licence alone reads no patient — «Χωρίς όνομα» only. */
		get withPatients() {
			return options.patients() !== null;
		},
		get privateLead() {
			return cart ? tillSalePrivateLead(cart, options.patients() !== null, options.locale()) : '';
		},
		/** «Το τιμολόγιο θέλει ΑΦΜ: …» — a patient on an invoice (`sale.js` `patInv`). */
		get patientOnInvoice() {
			return invoice && cart?.patient !== null && cart?.customer?.kind !== 'business';
		},
		/** «Χωρίς όνομα» is the receipt's while no patient is linked (D-W62-AC). */
		get noName() {
			return !cart?.patient;
		},
		get patientGroups() {
			return patientGroups;
		},
		get businessLead() {
			return cart ? tillSaleBusinessLead(cart, options.locale()) : null;
		},
		/** 🔴 D-W62-A9: an office with no invoice series — its note, no business can be chosen. */
		get noInvoiceSeries() {
			return noInvoiceSeries;
		},
		get businessTyped() {
			return businessTyped;
		},
		get businessWords() {
			return businessWords.current;
		},
		get businessState(): 'loading' | 'failed' | 'ready' {
			if (businessFacts.data !== undefined) return 'ready';
			return businessFacts.isError ? 'failed' : 'loading';
		},
		get businessRows() {
			return businessRows;
		},
		get businessTotal() {
			return businessFacts.data?.pages[0]?.total ?? 0;
		},
		/** «Ιδιώτης» / «Επιχείρηση»: the other tab in place, its search cleared (`q-ctab`). */
		openTab(next: string) {
			if (next !== 'private' && next !== 'business') return;
			businessTyped = '';
			options.patients()?.search('');
			const to = next === 'business' ? options.links().customerBusiness : options.links().customer;
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(to, { replaceState: true, noScroll: true, keepFocus: true });
		},
		searchBusinesses(typed: string) {
			businessTyped = tillCustomersTyped(typed);
		},
		retryBusinesses() {
			void businessRead.refetch();
		},
		/** 🔴 D-W62-AB: «Χωρίς όνομα» — one `PATCH` with `null`, then 107. */
		chooseNone() {
			void once(() => sale.choosePatient(null));
		},
		/** 🔴 D-W62-AB: a patient — one `PATCH` with its key, then 107. */
		choosePatient(rowId: string) {
			const key = keyOf(rowId);
			if (key) void once(() => sale.choosePatient(key));
		},
		/** 🔴 D-W62-AB: a business of the doctor's — one `PUT …/counterpart`, then 107 (none without an invoice series). */
		chooseBusiness(traderId: string) {
			if (noInvoiceSeries) return;
			void once(() => sale.chooseBusiness({ kind: 'trader', traderId }));
		}
	};
}

export type TillSaleCustomerPage = ReturnType<typeof useTillSaleCustomer>;
