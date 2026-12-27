import { browser } from '$app/env';
import { QueryClient } from '@tanstack/svelte-query';

const BROWSER_GC_TIME_MS = 5 * 60_000;

/**
 * The client of one page tree. 🔴 On the server a query is never collected by a timer (`Infinity`, TanStack's own default
 * there): the page and its client are gone once it is rendered, and each five-minute timer would keep them in memory and
 * the process alive after a SIGTERM, up to the container's kill.
 */
export function createQueryClient() {
	return new QueryClient({
		defaultOptions: {
			queries: {
				enabled: browser,
				staleTime: 30_000,
				gcTime: browser ? BROWSER_GC_TIME_MS : Infinity,
				retry: 1
			},
			mutations: {
				retry: 0
			}
		}
	});
}

/**
 * What a read of one person's own facts wears (`meta`), so a sign-out leaves none of it in the tab, whichever module
 * owns the read: the session never needs to know them by name.
 */
export const personalQueryMeta = { personal: true } as const;

/** Forgets every read marked `personalQueryMeta`. */
export function removePersonalQueries(client: QueryClient) {
	client.removeQueries({ predicate: (query) => query.meta?.personal === true });
}

/**
 * Another account in this tab, with no guest in between: the same reads, shown right now by what is on the screen, have
 * another owner. Their answers go at once, and those on the screen ask again for the new one. A removal would not do: a
 * read still being watched keeps showing what it had.
 */
export function resetPersonalQueries(client: QueryClient) {
	return client.resetQueries({ predicate: (query) => query.meta?.personal === true });
}

/**
 * 🔴 D-W3-37 (security web NIT-1): what the last person's writes carried (a mobile, an ΑΜΚΑ, a note, a sign-up's body)
 * stays in the client's memory after they ended; a sign-out or another account takes all of it.
 */
export function removeMutations(client: QueryClient) {
	client.getMutationCache().clear();
}
