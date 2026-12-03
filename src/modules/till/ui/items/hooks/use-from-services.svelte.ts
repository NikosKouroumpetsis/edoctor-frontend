import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	readTillFromServicesFailure,
	type TillFromServicesFailure
} from '$modules/till/api/failure';
import {
	createTillItemsFromServices,
	tillItemDefaultsQuery,
	tillItemReferenceQuery,
	tillItemsQuery,
	tillProfileServicesQuery,
	type TillItemFacts,
	type TillItemsFromServicesInput
} from '$modules/till/api/items';
import {
	hasTillFromServicesProblems,
	isTillFromServicesCauseAsked,
	isTillFromServicesCauseMissing,
	isTillFromServicesDuplicate,
	tillFromServicesCount,
	tillFromServicesCreatedText,
	tillFromServicesFailureText,
	tillFromServicesInput,
	tillFromServicesRowProblems,
	tillFromServicesRows,
	tillFromServicesState,
	tillFromServicesTiedRows,
	type TillFromServicesRow,
	type TillFromServicesRowProblems,
	type TillFromServicesState,
	type TillFromServicesTiedRow
} from '$modules/till/lib/from-services';
import { tillItemAmountTyped, tillItemDescriptionTyped } from '$modules/till/lib/item-form';
import type { TillItemsLinks } from '../types';
import { refreshAfterItemWrite } from './refresh';

/** Where «Από τις υπηρεσίες μου» stands: its reads on their way, one without an answer, or the page. */
export type TillFromServicesView = 'loading' | 'failed' | 'ready';

/** What the doctor changed of one row since the page opened; until then each value IS the row's start. */
type RowDraft = Partial<Pick<TillFromServicesRow, 'description' | 'price' | 'chosen' | 'open'>>;

/**
 * Wave 6.1 · screen 106 «Από τις υπηρεσίες μου» (U-245.4, U-253, U-260, U-262; D-W61-93 … 95; `till.js` `msOpen`, `msBody`,
 * `msSave`, `k-m*`): one item for each service of the profile without one.
 * - Reads: the services of the profile each with its active item (the rows, and «Έχουν ήδη είδος»), the doctor's active
 *   items (their prices, and «Έχετε ήδη είδος με αυτή την περιγραφή…»), the VAT an item is born with and the issuer's
 *   scheme, the server's catalogues (the reasons of exemption, the reduced rates). 🔴 D-W61-93: never for the till's
 *   licence alone or an ended licence (the screen sends those back to the section).
 * - The rows are the page's own until «Δημιουργία» (`drafts` over the profile's values, kept by the service's id): a
 *   service that took an item meanwhile leaves them, one the profile gained joins them. Nothing of them reaches an
 *   address, a storage, a log or the mutation's cache. 🔴 U-260: the profile is never written.
 * - «Δημιουργία {ν} ειδών» sends the chosen rows (and the one reason where the scheme asks it) ⇒ «Δημιουργήθηκαν {ν} είδη»
 *   ⇒ the section (screen 104); a problem opens its row by itself and nothing is sent (D-W61-95).
 * - Every refusal in a toast, never the server's words; after a write (and every refusal but too many) the lists, the
 *   services, the VAT, the readiness and the screen's are read again.
 */
export function useTillFromServices(options: {
	locale: () => SupportedLocale;
	readOnly: () => boolean;
	tillOnly: () => boolean;
	links: () => TillItemsLinks;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const allowed = () => browser && !options.readOnly() && !options.tillOnly();

	const servicesRead = createQuery(() => ({ ...tillProfileServicesQuery(), enabled: allowed() }));
	const activeRead = createQuery(() => ({ ...tillItemsQuery(false), enabled: allowed() }));
	const defaultsRead = createQuery(() => ({ ...tillItemDefaultsQuery(), enabled: allowed() }));
	const referenceRead = createQuery(() => ({ ...tillItemReferenceQuery(), enabled: allowed() }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const services = $derived({
		data: servicesRead.data,
		isError: servicesRead.isError,
		error: servicesRead.error
	});
	const active = $derived({
		data: activeRead.data,
		isError: activeRead.isError,
		error: activeRead.error
	});
	const defaults = $derived({
		data: defaultsRead.data,
		isError: defaultsRead.isError,
		error: defaultsRead.error
	});
	const reference = $derived({
		data: referenceRead.data,
		isError: referenceRead.isError,
		error: referenceRead.error
	});

	// The catalogues are needed only for the reason's list and for what the receipts carry under the reduced rates.
	const referenceNeeded = $derived(
		defaults.data !== undefined &&
			(isTillFromServicesCauseAsked(defaults.data) || defaults.data.regime === 'reduced')
	);
	const view = $derived.by((): TillFromServicesView => {
		const needed = [
			{ ready: services.data !== undefined, failed: services.isError },
			{ ready: active.data !== undefined, failed: active.isError },
			{ ready: defaults.data !== undefined, failed: defaults.isError },
			{ ready: !referenceNeeded || reference.data !== undefined, failed: reference.isError }
		];
		if (needed.every((read) => read.ready)) return 'ready';
		return needed.some((read) => !read.ready && read.failed) ? 'failed' : 'loading';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [services.error, active.error, defaults.error, reference.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let drafts = $state<Record<string, RowDraft>>({});
	let cause = $state<number | null>(null);
	let tried = $state(false);
	let causeOpen = $state(false);

	const profile = $derived(services.data ?? []);
	const items = $derived<TillItemFacts[]>(active.data ?? []);
	const state = $derived<TillFromServicesState>(tillFromServicesState(profile));
	const rows = $derived<TillFromServicesRow[]>(
		tillFromServicesRows(profile, options.locale()).map((row) => ({
			...row,
			...drafts[row.serviceId]
		}))
	);
	const tied = $derived(tillFromServicesTiedRows(profile, items, options.locale()));
	// Once «Δημιουργία» is answered the page shows what was sent until it leaves (the reads after it would empty it).
	let sent = $state<{ rows: TillFromServicesRow[]; tied: TillFromServicesTiedRow[] } | null>(null);
	const shown = $derived(sent ?? { rows, tied });
	const count = $derived(tillFromServicesCount(shown.rows));

	const creator = createMutation<TillItemFacts[], unknown, TillItemsFromServicesInput>(() => ({
		networkMode: 'always' as const,
		mutationFn: (input) => createTillItemsFromServices(input)
	}));

	/** One row's new values; nothing with an ended licence or for the till's licence alone. */
	function take(serviceId: string, next: RowDraft) {
		if (options.readOnly() || options.tillOnly()) return;
		drafts = { ...drafts, [serviceId]: { ...drafts[serviceId], ...next } };
	}

	/** Leave for the section, in place of this page in the history. */
	function toList() {
		// The section's address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().list, { replaceState: true });
	}

	/** A refusal in a toast — the session's ends it; anything but too many reads the page's facts again first. */
	async function refuse(reason: TillFromServicesFailure) {
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason !== 'rate-limited') await refreshAfterItemWrite(client, options.onWrite);
		toasts?.show({ message: tillFromServicesFailureText(reason, options.locale()) });
	}

	return {
		get view() {
			return view;
		},
		/** 🔴 D-W61-94: no service in the profile, every one with an item, or some without one. */
		get state() {
			return sent ? 'open' : state;
		},
		/** 🔴 D-W61-94: the services without an item, in the profile's order, as the doctor left them. */
		get rows() {
			return shown.rows;
		},
		/** 🔴 D-W61-94: «Έχουν ήδη είδος» — the services with an active item, each with its item. */
		get tied() {
			return shown.tied;
		},
		get count() {
			return count;
		},
		/** The VAT an item is born with and the issuer's scheme (`null` while read). */
		get defaults() {
			return defaults.data ?? null;
		},
		get reference() {
			return reference.data ?? null;
		},
		/** 🔴 U-253: «Απαλλαγή από ΦΠΑ σε όλα» with services that carry VAT — one reason for all, never guessed. */
		get causeAsked() {
			return defaults.data ? isTillFromServicesCauseAsked(defaults.data) : false;
		},
		get cause() {
			return cause;
		},
		get causeMissing() {
			return defaults.data ? isTillFromServicesCauseMissing(defaults.data, cause, tried) : false;
		},
		get causeOpen() {
			return causeOpen;
		},
		get saving() {
			return creator.isPending || sent !== null;
		},
		/** 🔴 D-W61-95: what is wrong with a chosen row, once «Δημιουργία» was tried. */
		problemsOf(row: TillFromServicesRow): TillFromServicesRowProblems {
			return tillFromServicesRowProblems(row, tried);
		},
		/** 🔴 D-W61-94 (`msDup`): another active item or another chosen row says the same — a warning, never a stop. */
		duplicate(row: TillFromServicesRow): boolean {
			return isTillFromServicesDuplicate(row, rows, items);
		},
		retry() {
			if (servicesRead.isError) void servicesRead.refetch();
			if (activeRead.isError) void activeRead.refetch();
			if (defaultsRead.isError) void defaultsRead.refetch();
			if (referenceRead.isError) void referenceRead.refetch();
		},
		/** 🔴 D-W61-94 (`k-mtog`): a row in or out — one left out closes its fields and stays for another time. */
		toggle(serviceId: string) {
			const row = rows.find((entry) => entry.serviceId === serviceId);
			if (!row) return;
			take(serviceId, row.chosen ? { chosen: false, open: false } : { chosen: true });
		},
		/** 🔴 D-W61-94 (`k-medit`): «Αλλαγή περιγραφής ή τιμής» opens a chosen row's two fields, «Έτοιμο» closes them. */
		edit(serviceId: string) {
			const row = rows.find((entry) => entry.serviceId === serviceId);
			if (row?.chosen) take(serviceId, { open: !row.open });
		},
		/** 🔴 U-65.6: the text of the receipt as typed — no control character, 500 at most. */
		typeDescription(serviceId: string, next: string) {
			take(serviceId, { description: tillItemDescriptionTyped(next) });
		},
		/** 🔴 D-W61-0A: the price as typed — the shared cutter of «Το είδος». */
		typePrice(serviceId: string, next: string) {
			take(serviceId, { price: tillItemAmountTyped(next) });
		},
		/** «Αιτία απαλλαγής»'s list opens over the page, or closes. */
		openCause(next: boolean) {
			causeOpen = next && !options.readOnly() && !options.tillOnly();
		},
		pickCause(next: number | null) {
			if (next !== null && !options.readOnly() && !options.tillOnly()) cause = next;
		},
		/** «Άκυρο»: the section, nothing sent. */
		cancel() {
			toList();
		},
		/**
		 * 🔴 D-W61-90 / 95 (`till.js` `msSave`): «Δημιουργία {ν} ειδών» — nothing while a chosen row or the reason has a problem:
		 * then every row with one opens by itself and `true` says the page must go to the first (D-W61-8G).
		 */
		async save(): Promise<boolean> {
			const pair = defaults.data;
			if (creator.isPending || sent || options.readOnly() || options.tillOnly() || !pair)
				return false;
			tried = true;
			if (hasTillFromServicesProblems(rows, pair, cause)) {
				const opened = { ...drafts };
				for (const row of rows) {
					const problems = tillFromServicesRowProblems(row, true);
					if (problems.description || problems.price) {
						opened[row.serviceId] = { ...opened[row.serviceId], open: true };
					}
				}
				drafts = opened;
				return true;
			}
			const input = tillFromServicesInput(rows, pair, cause);
			if (!input) return false;
			let made: TillItemFacts[];
			try {
				made = await creator.mutateAsync(input);
			} catch (error) {
				await refuse(readTillFromServicesFailure(error));
				return false;
			}
			sent = { rows, tied };
			await refreshAfterItemWrite(client, options.onWrite);
			toasts?.show({
				message: tillFromServicesCreatedText(made.length || input.rows.length, options.locale())
			});
			toList();
			return false;
		}
	};
}

export type TillFromServices = ReturnType<typeof useTillFromServices>;
