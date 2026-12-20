import type { QueryClient } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	tillDocumentsNoChoices,
	type TillDocumentsChoices,
	type TillDocumentsPeriod,
	type TillDocumentsRange
} from '$modules/till/lib/documents';

/**
 * 🔴 D-W64-2E (screen 131): what the list of 130 keeps between its two places — 96's pill and the list beside a document
 * (from 1128): the words typed, the period with its days, the filters; and `back`, that a document's «‹» goes back to the
 * list (96 opens its pill «Παραστατικά»).
 */
export type TillDocumentsMemory = {
	typed: string;
	period: TillDocumentsPeriod;
	range: TillDocumentsRange;
	choices: TillDocumentsChoices;
	back: boolean;
};

/**
 * 🔴 D-W64-2E · D-W62-48: the list's memory — in the page's memory alone (the query cache of this tab, marked personal: gone
 * at a sign-out and with a refresh), never in an address, a storage or the server (the precedent of 112 ⇒ 115's memory).
 */
export function rememberTillDocuments(client: QueryClient, memory: TillDocumentsMemory) {
	const key = tillQueryKeys.documentsMemory();
	client.setQueryDefaults(key, { meta: personalQueryMeta });
	client.setQueryData(key, memory);
}

/** What the list left (`null` none: a refresh, another tab, a fresh visit of 96). */
export function recallTillDocuments(client: QueryClient): TillDocumentsMemory | null {
	const kept = client.getQueryData<unknown>(tillQueryKeys.documentsMemory());
	if (typeof kept !== 'object' || kept === null) return null;
	const memory = kept as Partial<TillDocumentsMemory>;
	return {
		typed: typeof memory.typed === 'string' ? memory.typed : '',
		period: memory.period ?? 'all',
		range: memory.range ?? { from: '', to: '' },
		choices: memory.choices ?? tillDocumentsNoChoices(),
		back: memory.back === true
	};
}

/** 🔴 D-W64-2E: a fresh visit of 96 forgets the list (its words, period and filters start over). */
export function forgetTillDocuments(client: QueryClient) {
	client.removeQueries({ queryKey: tillQueryKeys.documentsMemory(), exact: true });
}

/** 🔴 D-W64-2E: a document's «‹» — 96 opens its pill «Παραστατικά», the list as it was. */
export function returnToTillDocuments(client: QueryClient) {
	const memory = recallTillDocuments(client);
	rememberTillDocuments(client, {
		...(memory ?? {
			typed: '',
			period: 'all',
			range: { from: '', to: '' },
			choices: tillDocumentsNoChoices()
		}),
		back: true
	});
}
