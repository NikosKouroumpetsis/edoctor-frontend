import { untrack } from 'svelte';
import {
	createInfiniteQuery,
	createMutation,
	createQuery,
	useQueryClient
} from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { useDebouncedValue } from '$shared/lib/debounce';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillCustomersFailure, type TillCustomersFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	mergeTillCustomers,
	restoreTillCustomer,
	tillArchivedCustomersQuery,
	tillCustomersQuery,
	type TillCustomerFacts
} from '$modules/till/api/traders';
import { TILL_CUSTOMERS_SEARCH_DEBOUNCE_MS } from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { tillCustomersSearch, tillCustomersTyped } from '$modules/till/lib/customers';
import type { TillCustomersView } from '../types';

/**
 * Wave 6.2 · screen 118 «Πελατολόγιο» · «Επιχειρήσεις» (U-286, U-287; D-W62-45 … 49; `sale.js` `custsBody`, `cuRows`): the
 * doctor's businesses and what the page does with them.
 * - ONE read of the active ones for the words of «Επωνυμία ή ΑΦΜ» (quiet a moment, cleaned, at most 200; the server
 *   searches — the tax number travels only masked, so no digit is matched in the browser), page after page as the end of
 *   the list nears the screen; its first page carries the count of the whole filter and of the archived ones.
 * - The archived ones are read only while «Αρχειοθετημένοι (ν)» is open (opening reads them again).
 * - 🔴 D-W62-42 «Επαναφορά» (no window: it destroys nothing) ⇒ «Επανήλθε: {επωνυμία}»; refused ⇒ the page reads its lists
 *   again and says the change was not saved (121's words) — 🔴 D-W62-4C an active one with the same tax number or patient
 *   (409) «Δεν επανήλθε: …» —, too many ⇒ only that. An ended licence writes nothing (U-245.7).
 * - The words typed live in the page's memory alone (no address, no storage); the restore carries an id only.
 */
export function useTillCustomers(options: {
	locale: () => SupportedLocale;
	readOnly: () => boolean;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	let typed = $state('');
	let archivedOpen = $state(false);
	// The archived business whose «Επαναφορά» is on its way.
	let restoring = $state<string | null>(null);

	const words = useDebouncedValue(
		() => tillCustomersSearch(typed),
		TILL_CUSTOMERS_SEARCH_DEBOUNCE_MS
	);
	const activeRead = createInfiniteQuery(() => ({
		...tillCustomersQuery(words.current),
		enabled: browser
	}));
	const archivedRead = createQuery(() => ({
		...tillArchivedCustomersQuery(),
		enabled: browser && archivedOpen
	}));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const active = $derived({
		data: activeRead.data,
		isError: activeRead.isError,
		error: activeRead.error,
		hasMore: activeRead.hasNextPage
	});
	const archived = $derived({ data: archivedRead.data, error: archivedRead.error });

	const pages = $derived(active.data?.pages ?? []);
	const customers = $derived(
		pages.reduce<TillCustomerFacts[]>((list, page) => mergeTillCustomers(list, page.items), [])
	);
	// «σήμερα» of the rows' dates: read again with every answer.
	const now = $derived.by(() => {
		void active.data;
		return Date.now();
	});

	const view = $derived.by((): TillCustomersView => {
		if (active.data === undefined) return active.isError ? 'failed' : 'loading';
		if (customers.length > 0) return 'list';
		return words.current ? 'none' : 'empty';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [active.error, archived.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	/** What «Επαναφορά» changed: every list of the businesses (both under `customers()`). */
	async function afterWrite() {
		await client.invalidateQueries({ queryKey: tillQueryKeys.customers() });
	}

	/**
	 * A refusal in a toast — the session's ends it; too many says only that; anything else reads the lists again first. 🔴
	 * D-W62-4C: an active business with the same tax number or patient (`taken`, 409) says so — never «Ελέγξτε τη σύνδεσή
	 * σας», which is the words of anything else (the network among them).
	 */
	async function refuse(reason: TillCustomersFailure) {
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		const locale = options.locale();
		if (reason === 'rate-limited') {
			toasts?.show({ message: tillWriteFailureText('rate-limited', locale) });
			return;
		}
		await afterWrite();
		toasts?.show({
			message:
				reason === 'taken'
					? m.till_setup_businesses_not_restored({}, { locale })
					: tillWriteFailureText('unknown', locale)
		});
	}

	const restorer = createMutation<string | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (traderId) => restoreTillCustomer(traderId)
	}));

	return {
		get view() {
			return view;
		},
		/** «Επωνυμία ή ΑΦΜ» as typed (at most 200). */
		get typed() {
			return typed;
		},
		/** The words the rows answer (the quiet, cleaned ones), `''` for every business. */
		get words() {
			return words.current;
		},
		/** The active businesses read so far, in the server's order (the latest used first). */
		get customers() {
			return customers;
		},
		/** 🔴 D-W62-48: «Επιχειρήσεις {ν}» — the server's count of the whole filter. */
		get total() {
			return Math.max(pages[0]?.total ?? 0, customers.length);
		},
		/** 🔴 D-W62-42: «Αρχειοθετημένοι ({ν})» — the server's count (the same filter, without the search). */
		get archivedTotal() {
			return pages[0]?.archivedTotal ?? 0;
		},
		/** The archived businesses, once read (none while closed, read, or when the read was not answered). */
		get archived() {
			return archived.data ?? [];
		},
		get archivedOpen() {
			return archivedOpen;
		},
		get restoring() {
			return restoring;
		},
		get now() {
			return now;
		},
		/** More pages to read: the end of the list asks for the next as it nears the screen. */
		get hasMore() {
			return active.hasMore;
		},
		/** How many pages are read: the end of the list is observed again after each. */
		get pagesRead() {
			return pages.length;
		},
		/** 🔴 U-65.6 · D-W62-48: «Επωνυμία ή ΑΦΜ» as typed, at most the server's bound; asked after a quiet moment. */
		search(next: string) {
			typed = tillCustomersTyped(next);
		},
		/** 🔴 D-W62-42: «Αρχειοθετημένοι (ν)» opens (reading them again, now) or closes. */
		toggleArchived() {
			archivedOpen = !archivedOpen;
			if (archivedOpen && archivedRead.data !== undefined) void archivedRead.refetch();
		},
		loadMore() {
			if (activeRead.hasNextPage && !activeRead.isFetchingNextPage) void activeRead.fetchNextPage();
		},
		retry() {
			if (activeRead.data && activeRead.hasNextPage) void activeRead.fetchNextPage();
			else void activeRead.refetch();
		},
		/** 🔴 D-W62-42 «Επαναφορά» (no window): `restore` (body `{}`) ⇒ «Επανήλθε: {επωνυμία}». */
		async restore(traderId: string, name: string) {
			if (options.readOnly() || restoring !== null) return;
			restoring = traderId;
			try {
				const restored = await restorer.mutateAsync(traderId);
				await afterWrite();
				toasts?.show({
					message: m.till_setup_businesses_restored(
						{ name: restored ?? name },
						{ locale: options.locale() }
					)
				});
			} catch (error) {
				await refuse(readTillCustomersFailure(error));
			} finally {
				restoring = null;
			}
		}
	};
}

export type TillCustomers = ReturnType<typeof useTillCustomers>;
