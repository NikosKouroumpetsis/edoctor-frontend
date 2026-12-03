import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillItemsFailure, type TillItemsFailure } from '$modules/till/api/failure';
import {
	restoreTillItem,
	seedTillItems,
	tillItemDefaultsQuery,
	tillItemsQuery,
	tillUnlinkedServicesQuery,
	type TillItemFacts
} from '$modules/till/api/items';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	isTillItemsSeedable,
	TILL_ITEMS_FILTERS,
	tillItemsFailureText,
	tillItemsGrouped,
	tillItemsShown,
	tillItemsTyped,
	type TillItemsFilter
} from '$modules/till/lib/items';
import type { TillItemsView } from '../types';

/**
 * Wave 6.1 · screen 104 «Είδη και τιμές» (U-245, U-260, U-261; D-W61-77 … 7E; `till.js` `itInit`, `itBody`): the doctor's
 * items and what the page does with them.
 * - Three reads: his active items (every page; the page searches them in the browser, §20.3), his archived ones (their
 *   count is the closed row's «Αρχειοθετημένα (ν)»; opening it reads them again) and — 🔴 D-W61-7E never for the till's
 *   licence alone — the services of his profile without an item.
 * - «Αναζήτηση είδους» and «Όλα · Υπηρεσίες · Αγαθά» live in the page's memory alone (no address, no storage): the words
 *   typed, cut to the server's bound, never leave the browser.
 * - 🔴 D-W61-79 «Επαναφορά» (no window: it destroys nothing) ⇒ «Το είδος «{είδος}» μπαίνει ξανά σε απόδειξη»; 🔴 D-W61-7A
 *   «Έτοιμα είδη» ⇒ «Προστέθηκαν τα έτοιμα είδη».
 * - Every outcome in a toast (D-W61-4U's way), never the server's words (D-W61-7D); after every write the lists, the
 *   services without an item, the till's readiness and the screen's (the doctor's). 🔴 D-W61-7C: an ended licence writes
 *   nothing. Each write carries an id only: the mutations keep nothing of the doctor's.
 * - 🔴 D-W61-8E: with no item yet, the VAT a new one is born with and the issuer's scheme are read too — under «Απαλλαγή
 *   από ΦΠΑ σε όλα» a doctor whose services carry VAT gets no «Έτοιμα είδη»; «Δεν έχετε είδη» waits for that answer (or
 *   its failure), so the button never comes and goes.
 */
export function useTillItems(options: {
	locale: () => SupportedLocale;
	readOnly: () => boolean;
	tillOnly: () => boolean;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const activeRead = createQuery(() => ({ ...tillItemsQuery(false), enabled: browser }));
	const archivedRead = createQuery(() => ({ ...tillItemsQuery(true), enabled: browser }));
	const unlinkedRead = createQuery(() => ({
		...tillUnlinkedServicesQuery(),
		enabled: browser && !options.tillOnly()
	}));
	// 🔴 D-W61-8E: read only for «Δεν έχετε είδη» with a licence that writes (its «Έτοιμα είδη»).
	const defaultsRead = createQuery(() => ({
		...tillItemDefaultsQuery(),
		enabled: browser && !options.readOnly() && activeRead.data?.length === 0
	}));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const active = $derived({
		data: activeRead.data,
		isError: activeRead.isError,
		error: activeRead.error
	});
	const archived = $derived({ data: archivedRead.data, error: archivedRead.error });
	const unlinked = $derived({ data: unlinkedRead.data, error: unlinkedRead.error });
	const defaults = $derived({
		data: defaultsRead.data,
		isError: defaultsRead.isError,
		error: defaultsRead.error
	});

	const view = $derived.by((): TillItemsView => {
		if (active.data === undefined) return active.isError ? 'failed' : 'loading';
		if (active.data.length > 0) return 'list';
		const answered = options.readOnly() || defaults.data !== undefined || defaults.isError;
		return answered ? 'empty' : 'loading';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [active.error, archived.error, unlinked.error, defaults.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let typed = $state('');
	let filter = $state<TillItemsFilter>('all');
	let archivedOpen = $state(false);
	// The archived item whose «Επαναφορά» is on its way.
	let restoring = $state<string | null>(null);

	const shown = $derived(tillItemsShown(active.data ?? [], filter, typed));

	/** What a write changed: every list of the items and the services without one, the till's readiness, then the screen's. */
	async function afterWrite() {
		await Promise.all([
			client.invalidateQueries({ queryKey: tillQueryKeys.items() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.readiness() })
		]);
		options.onWrite?.();
	}

	/** A refusal in a toast — the session's ends it; anything but too many reads the page again first. */
	async function refuse(reason: TillItemsFailure) {
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason !== 'rate-limited') await afterWrite();
		toasts?.show({ message: tillItemsFailureText(reason, options.locale()) });
	}

	const restorer = createMutation<TillItemFacts | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (itemId) => restoreTillItem(itemId)
	}));
	const seeder = createMutation<number, unknown, void>(() => ({
		networkMode: 'always' as const,
		mutationFn: () => seedTillItems()
	}));

	return {
		get view() {
			return view;
		},
		/** The doctor's active items, once read. */
		get items() {
			return active.data ?? [];
		},
		/** 🔴 D-W61-79: the items of the filter whose description holds the words typed. */
		get shown() {
			return shown;
		},
		/** 🔴 D-W61-79: «Όλα» with nothing typed — the two groups with their counts. */
		get grouped() {
			return tillItemsGrouped(filter, typed);
		},
		get typed() {
			return typed;
		},
		get filter() {
			return filter;
		},
		/** The doctor's archived items, once read (none while read, or when the read was not answered). */
		get archived() {
			return archived.data ?? [];
		},
		get archivedOpen() {
			return archivedOpen;
		},
		/**
		 * 🔴 D-W61-74 · D-W61-7E · D-W61-7C: the services of the profile without an item — none for the till's licence alone, and
		 * none shown with an ended licence (`till.js` `!ro`).
		 */
		get unlinked() {
			return options.tillOnly() || options.readOnly() ? [] : (unlinked.data ?? []);
		},
		get restoring() {
			return restoring;
		},
		get seeding() {
			return seeder.isPending;
		},
		/** 🔴 D-W61-8E: «Έτοιμα είδη» is offered — never under «Απαλλαγή από ΦΠΑ σε όλα» with services that carry VAT. */
		get seedable() {
			return isTillItemsSeedable(defaults.data);
		},
		/** 🔴 D-W61-79 · U-65.6: «Αναζήτηση είδους» as typed, at most the server's bound; it filters as it is typed. */
		search(next: string) {
			typed = tillItemsTyped(next);
		},
		/** 🔴 D-W61-79: «Όλα · Υπηρεσίες · Αγαθά» — only one of the three. */
		pick(next: string) {
			const known = TILL_ITEMS_FILTERS.find((entry) => entry === next);
			if (known) filter = known;
		},
		/** 🔴 D-W61-79: «Αρχειοθετημένα (ν)» opens (reading them again, now) or closes. */
		toggleArchived() {
			archivedOpen = !archivedOpen;
			if (archivedOpen) void archivedRead.refetch();
		},
		retry() {
			void activeRead.refetch();
		},
		/** 🔴 D-W61-73 · D-W61-79 «Επαναφορά» (no window): `restore` (body `{}`) ⇒ «Το είδος «{είδος}» μπαίνει ξανά σε απόδειξη». */
		async restore(itemId: string, description: string) {
			if (options.readOnly() || restoring !== null) return;
			restoring = itemId;
			try {
				const restored = await restorer.mutateAsync(itemId);
				await afterWrite();
				toasts?.show({
					message: m.till_items_restored(
						{ item: restored?.description ?? description },
						{ locale: options.locale() }
					)
				});
			} catch (error) {
				await refuse(readTillItemsFailure(error));
			} finally {
				restoring = null;
			}
		},
		/** 🔴 D-W61-7A «Έτοιμα είδη»: the ready-made items of the doctor's profession ⇒ «Προστέθηκαν τα έτοιμα είδη». */
		async seed() {
			if (options.readOnly() || seeder.isPending || !isTillItemsSeedable(defaults.data)) return;
			try {
				const created = await seeder.mutateAsync();
				await afterWrite();
				if (created > 0) {
					toasts?.show({ message: m.till_items_seeded({}, { locale: options.locale() }) });
				}
			} catch (error) {
				await refuse(readTillItemsFailure(error));
			}
		}
	};
}

export type TillItems = ReturnType<typeof useTillItems>;
