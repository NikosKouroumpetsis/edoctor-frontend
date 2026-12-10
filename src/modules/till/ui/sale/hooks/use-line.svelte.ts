import { untrack } from 'svelte';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { tillSaleAmountTyped } from '$modules/till/lib/sale';
import {
	tillSaleLineByNumber,
	tillSaleLineChange,
	tillSaleLineDraftOf,
	tillSaleLineErrors,
	tillSaleLineResetPrice,
	tillSaleLineStep,
	tillSaleLineView,
	type TillSaleLineDraft,
	type TillSaleLineView
} from '$modules/till/lib/sale-line';
import type { TillSaleLinks } from '../types';
import type { TillSale } from './use-sale.svelte';

export type TillSaleLinePage = 'loading' | 'failed' | 'ready';

type TillSaleLineLeaving = { title: string; view: TillSaleLineView; draft: TillSaleLineDraft };

/**
 * Screen 109 «Η γραμμή» (D-W62-84 … 8B): ONE line of the open receipt — only reads on opening; what is typed is the page's
 * own (a re-read, a 409, 105's new limits leave it); «Αποθήκευση» and «Αφαίρεση» go through the receipt's ONE writer.
 */
export function useTillSaleLine(options: {
	sale: () => TillSale;
	locale: () => SupportedLocale;
	lineNumber: () => number;
	links: () => TillSaleLinks;
}) {
	const toasts = getToastsOptional();
	const standing = getDoctorStandingOptional();
	const tillOnly = $derived(standing?.tillOnly ?? false);
	const sale = $derived(options.sale());

	let typed = $state<TillSaleLineDraft | null>(null);
	let leavingWith = $state<TillSaleLineLeaving | null>(null);
	let busy = $state(false);
	let limitsOf = $state<string | null>(null);
	let leaving = false;

	const line = $derived(
		sale.cart ? tillSaleLineByNumber(sale.cart.lines, options.lineNumber()) : null
	);
	const draft = $derived(
		leavingWith?.draft ?? (line ? (typed ?? tillSaleLineDraftOf(line, options.locale())) : null)
	);
	const view = $derived(
		leavingWith?.view ?? (line && draft ? tillSaleLineView(draft, line, options.locale()) : null)
	);
	const page = $derived.by((): TillSaleLinePage => {
		if (leavingWith) return 'ready';
		if (sale.view === 'failed') return 'failed';
		return view ? 'ready' : 'loading';
	});

	/** Back to the receipt (107), in place of this page in the history; nothing more of it is asked. */
	function toCart() {
		if (leaving) return;
		leaving = true;
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().cart, { replaceState: true });
	}

	// 🔴 D-W62-84: a line that is not (or no longer) on the open receipt — the receipt, in its place.
	$effect(() => {
		if (sale.view === 'ready' && sale.cart && !line && !leavingWith) untrack(() => toCart());
	});

	return {
		get page() {
			return page;
		},
		/** The item's words (the page's title); kept while its line leaves the receipt. */
		get title() {
			return leavingWith?.title ?? line?.description ?? null;
		},
		get draft() {
			return draft;
		},
		get view() {
			return view;
		},
		get busy() {
			return busy;
		},
		get tillOnly() {
			return tillOnly;
		},
		/** 🔴 D-W62-89: the item whose limits 105's form changes over this page (`null`: the page itself). */
		get limitsOf() {
			return limitsOf;
		},
		retry() {
			sale.retry();
		},
		/** 🔴 D-W62-86 (`q-lminus` / `q-lplus`): ± 1, never under 1 nor past the server's bound. */
		step(delta: 1 | -1) {
			if (!draft || busy) return;
			typed = { ...draft, quantity: tillSaleLineStep(draft.quantity, delta) };
		},
		/** 🔴 D-W62-87 · U-65.6: the price as typed, in euros — the 108's rules (the language's sign, two decimals). */
		typePrice(raw: string) {
			if (!draft) return;
			typed = { ...draft, price: tillSaleAmountTyped(raw, options.locale()) };
		},
		/** 🔴 D-W62-87 (`q-lreset`): «Επαναφορά» — the item's own price back in the field (nothing is sent). */
		reset() {
			const price = line ? tillSaleLineResetPrice(line, options.locale()) : null;
			if (draft && price !== null) typed = { ...draft, price };
		},
		/** 🔴 D-W62-8B «Άκυρο» / «‹»: the receipt, nothing written, nothing asked. */
		cancel() {
			toCart();
		},
		/**
		 * 🔴 D-W62-88 · D-W62-8B (`q-lsave`): a problem stops it; nothing changed goes back with no write; else ONE `PATCH`
		 * ⇒ 107 + «Αποθηκεύτηκε». A refusal (a 409 read again with no word) keeps the form as typed.
		 */
		async save() {
			if (!line || !draft || busy) return;
			const tried = { ...draft, tried: true };
			typed = tried;
			const errors = tillSaleLineErrors(tried, line, options.locale());
			if (errors.price || errors.quantity) return;
			const lineNumber = options.lineNumber();
			if (!sale.cart || !tillSaleLineChange(sale.cart.lines, lineNumber, tried)) {
				toCart();
				return;
			}
			busy = true;
			const outcome = await sale.changeLine(lineNumber, (current) =>
				tillSaleLineChange(current.lines, lineNumber, tried)
			);
			busy = false;
			if (outcome !== 'done' && outcome !== 'skipped') return;
			if (outcome === 'done') {
				toasts?.show({ message: m.payments_sale_line_saved({}, { locale: options.locale() }) });
			}
			toCart();
		},
		/**
		 * 🔴 D-W62-8B (`q-lrm`): «Αφαίρεση από την απόδειξη» — no question ⇒ 107 + «Αφαιρέθηκε: {είδος}»; the page keeps its
		 * words while the line leaves (no wait drawn before the receipt), a refusal gives the form back.
		 */
		async remove() {
			if (!line || !draft || !view || busy) return;
			const item = line.description;
			leavingWith = { title: item, view, draft };
			busy = true;
			const outcome = await sale.removeLine(options.lineNumber());
			busy = false;
			if (outcome !== 'done' && outcome !== 'skipped') {
				leavingWith = null;
				return;
			}
			if (outcome === 'done') {
				toasts?.show({
					message: m.payments_sale_line_removed({ item }, { locale: options.locale() })
				});
			}
			toCart();
		},
		/** 🔴 D-W62-89 «Αλλαγή ορίων»: 105's form over the page, for the line's item (what is typed here stays). */
		openLimits() {
			if (busy || !line?.itemId) return;
			limitsOf = line.itemId;
		},
		/** 🔴 D-W62-89: back from 105's form — the receipt read again, so the limits are the item's new ones. */
		leaveLimits() {
			limitsOf = null;
			sale.reread();
		}
	};
}

export type TillSaleLineForm = ReturnType<typeof useTillSaleLine>;
