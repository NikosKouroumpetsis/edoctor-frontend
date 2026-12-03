import type { QueryClient, QueryKey } from '@tanstack/svelte-query';
import { tillQueryKeys } from '$modules/till/api/keys';

/** A key under another (the same items first). */
const under = (key: QueryKey, root: QueryKey) => root.every((item, index) => key[index] === item);

/**
 * 🔴 D-W61-69 (card §1): what a write of «Η σειρά» makes old — every list of every office (active, archived), the dots of
 * 98, the series and its taxes, the next free names (all under `series()`), the till's readiness, then the screen's (the
 * doctor's). A series that is gone (`gone`) is never read again: its keys leave the cache instead.
 */
export async function refreshAfterSeriesWrite(
	client: QueryClient,
	onWrite: (() => void) | undefined,
	gone: string | null = null
): Promise<void> {
	const goneKey = gone === null ? null : tillQueryKeys.seriesOne(gone);
	await Promise.all([
		client.invalidateQueries({
			queryKey: tillQueryKeys.series(),
			predicate: (query) => goneKey === null || !under(query.queryKey, goneKey)
		}),
		client.invalidateQueries({ queryKey: tillQueryKeys.readiness() })
	]);
	if (goneKey !== null) client.removeQueries({ queryKey: goneKey });
	onWrite?.();
}
