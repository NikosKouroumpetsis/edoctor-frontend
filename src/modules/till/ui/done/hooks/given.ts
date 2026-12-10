import type { QueryClient } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { tillQueryKeys } from '$modules/till/api/keys';

/**
 * 🔴 D-W62-B9 · E5 (screen 112 ⇒ 115): «Δόθηκαν» of a cash payment as 112 leaves it for its receipt — in the page's memory
 * alone (the query cache of this tab, marked personal: gone at a sign-out and with a refresh), never in an address, a storage
 * or the server. 112 writes it in round B (D-W62-EC), right before it opens 115.
 */
export function rememberTillSaleGiven(
	client: QueryClient,
	documentId: string,
	givenInCents: number
) {
	const key = tillQueryKeys.saleGiven(documentId);
	client.setQueryDefaults(key, { meta: personalQueryMeta });
	client.setQueryData(key, givenInCents);
}

/** What 112 left for this receipt, a whole amount above 0 in cents; else none (a refresh, another tab, no cash). */
export function recallTillSaleGiven(client: QueryClient, documentId: string): number | null {
	const given = client.getQueryData<unknown>(tillQueryKeys.saleGiven(documentId));
	return typeof given === 'number' && Number.isSafeInteger(given) && given > 0 ? given : null;
}
