import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillSeriesFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	putTillSeriesTax,
	tillSeriesDetailQuery,
	tillSeriesTaxesQuery,
	tillTaxCatalogueQuery,
	type TillSeriesTaxInput
} from '$modules/till/api/series';
import { TILL_TAX_AMOUNT_LENGTH } from '$modules/till/config';
import {
	tillSeriesPageFailureText,
	tillTaxAmountTyped,
	tillTaxCategoryOf,
	tillTaxPlan,
	tillTaxProblems,
	tillTaxSaved,
	type TillTaxPage,
	type TillTaxValues
} from '$modules/till/lib/series-form';
import type { TillSeriesLinks } from '../types';
import { refreshAfterSeriesWrite } from './refresh';

/** Where the page of a tax stands: its reads on their way, one without an answer, or the tax. */
export type TillSeriesTaxView = 'loading' | 'failed' | 'ready';

/**
 * Wave 6.1 · screen 103, ONE tax of a series' invoice (D-W61-65, 6E, 6F, 6H; `till.js` `seTaxBody`, `k-etpol`, `k-etcat`,
 * `k-etsave`).
 * - What it starts from: the series' rule of that tax, else «Όχι» — no rate and no amount chosen for the doctor (U-214).
 * - «Μόνο πάνω από ένα ποσό» asks the invoice's amount (above 0, with a comma or a dot); every policy but «Όχι» asks a line
 *   of the server's catalogue, in its order and with its words.
 * - «Αποθήκευση» ⇒ `PUT …/taxes/{category}` (the whole tax at once) ⇒ «Αποθηκεύτηκε.» ⇒ the series' page. A code the
 *   catalogue lost or an amount refused ⇒ under its field; any other refusal in the page's words under the form.
 * - A series that carries no taxes (not 2.1) goes back to its page; one that is gone to the section.
 */
export function useTillSeriesTax(options: {
	locale: () => SupportedLocale;
	seriesId: () => string;
	page: () => TillTaxPage;
	readOnly: () => boolean;
	links: () => TillSeriesLinks;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const seriesRead = createQuery(() => ({
		...tillSeriesDetailQuery(options.seriesId()),
		enabled: browser
	}));
	const taxesRead = createQuery(() => ({
		...tillSeriesTaxesQuery(options.seriesId()),
		enabled: browser
	}));
	const catalogueRead = createQuery(() => ({ ...tillTaxCatalogueQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const series = $derived({
		data: seriesRead.data,
		error: seriesRead.error,
		isSuccess: seriesRead.isSuccess
	});
	const taxes = $derived({ data: taxesRead.data, error: taxesRead.error });
	const catalogue = $derived({ data: catalogueRead.data, error: catalogueRead.error });
	const category = $derived(tillTaxCategoryOf(options.page()));
	const choices = $derived(catalogue.data?.[category] ?? []);

	const view = $derived.by((): TillSeriesTaxView => {
		if (series.data && taxes.data && catalogue.data) return 'ready';
		return series.error || taxes.error || catalogue.error ? 'failed' : 'loading';
	});

	// The page leaves once its write is done, or when there is nothing of it to show.
	let leaving = false;
	const gone = $derived(
		(series.error instanceof ApiError && series.error.status === 404) ||
			(taxes.error instanceof ApiError && taxes.error.status === 404) ||
			(series.isSuccess && series.data === null)
	);
	const taxless = $derived(series.data !== undefined && series.data?.isTaxFee === false);
	$effect(() => {
		if (leaving || (!gone && !taxless)) return;
		leaving = true;
		const to = gone ? options.links().list : options.links().series(options.seriesId());
		// The section's or the series' address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		untrack(() => void goto(to, { replaceState: true }));
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [series.error, taxes.error, catalogue.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const saved = $derived.by(() => {
		const rule = taxes.data?.find((entry) => entry.category === category) ?? null;
		return tillTaxSaved(rule, options.locale());
	});
	// What the doctor chose since the page opened; until then each value IS the saved one.
	let draft = $state<Partial<TillTaxValues>>({});
	const values = $derived<TillTaxValues>({ ...saved, ...draft });
	let tried = $state(false);
	// What the server refused: the code (the catalogue lost it) or the amount, until it is chosen or typed again.
	let refused = $state<{ pick: boolean; amount: boolean }>({ pick: false, amount: false });
	let failure = $state<string | null>(null);
	const problems = $derived.by(() => {
		const own = tillTaxProblems(values, choices, tried);
		return { pick: own.pick || refused.pick, amount: own.amount || refused.amount };
	});

	const writer = createMutation<unknown, unknown, TillSeriesTaxInput>(() => ({
		networkMode: 'always' as const,
		mutationFn: (input) => putTillSeriesTax(options.seriesId(), category, input)
	}));

	/** A choice or a field typed: the page's own value; a refusal's words go with the change. */
	function take(next: Partial<TillTaxValues>) {
		if (options.readOnly()) return;
		draft = { ...draft, ...next };
		failure = null;
	}

	/** Back to the series' page, in place of this one in the history. */
	function toSeries() {
		leaving = true;
		// The series' address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().series(options.seriesId()), { replaceState: true });
	}

	return {
		get view() {
			return view;
		},
		/** The series' code, over the title from 950 (`till.js` `.w-ofeye`), `null` while read. */
		get code() {
			return series.data?.code ?? null;
		},
		get values() {
			return values;
		},
		/** The server's catalogue of this tax, in its order and with its words. */
		get choices() {
			return choices;
		},
		get problems() {
			return problems;
		},
		get saving() {
			return writer.isPending;
		},
		get failure() {
			return failure;
		},
		retry() {
			if (series.error) void seriesRead.refetch();
			if (taxes.error) void taxesRead.refetch();
			if (catalogue.error) void catalogueRead.refetch();
		},
		/** 🔴 D-W61-6E: a policy — never an amount or a rate of ours with it (U-214). */
		pickPolicy(next: string) {
			const policy = (['DISABLED', 'ASK_AT_PAYMENT', 'AUTO', 'AUTO_OVER_THRESHOLD'] as const).find(
				(known) => known === next
			);
			if (policy) take({ policy });
		},
		/** A line of the catalogue — one it has, never another. */
		pickCode(next: string) {
			const code = choices.find((choice) => String(choice.code) === next)?.code;
			if (code === undefined) return;
			refused = { ...refused, pick: false };
			take({ taxCategory: code });
		},
		typeAmount(next: string) {
			refused = { ...refused, amount: false };
			take({ amount: tillTaxAmountTyped(next, TILL_TAX_AMOUNT_LENGTH) });
		},
		/** «Άκυρο»: the series' page. */
		cancel() {
			toSeries();
		},
		/** 🔴 D-W61-65 «Αποθήκευση»: the whole tax at once; nothing while a field is wrong. */
		async save() {
			if (writer.isPending || options.readOnly()) return;
			tried = true;
			failure = null;
			const plan = tillTaxPlan(values, choices);
			if (!plan || problems.pick || problems.amount) return;
			try {
				await writer.mutateAsync(plan);
			} catch (error) {
				const reason = readTillSeriesFailure(error);
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				if (reason === 'tax-category') {
					refused = { ...refused, pick: true };
					await client.invalidateQueries({ queryKey: tillQueryKeys.taxCatalogue() });
					return;
				}
				if (reason === 'threshold') {
					refused = { ...refused, amount: true };
					return;
				}
				if (reason !== 'rate-limited') await refreshAfterSeriesWrite(client, options.onWrite);
				failure = tillSeriesPageFailureText(reason, options.locale());
				return;
			}
			leaving = true;
			await refreshAfterSeriesWrite(client, options.onWrite);
			draft = {};
			tried = false;
			toasts?.show({ message: m.doctor_photos_saved({}, { locale: options.locale() }) });
			toSeries();
		}
	};
}

export type TillSeriesTax = ReturnType<typeof useTillSeriesTax>;
