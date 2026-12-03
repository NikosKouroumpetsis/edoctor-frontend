import type { QueryClient, QueryKey } from '@tanstack/svelte-query';
import { tillQueryKeys } from '$modules/till/api/keys';

/** A key under another (the same items first). */
const under = (key: QueryKey, root: QueryKey) => root.every((item, index) => key[index] === item);

/**
 * 🔴 D-W61-89 (card §1): what a write of «Το είδος» makes old — the active and the archived lists, the services without an
 * item, the services of the profile with their items, the item itself and the VAT a new one is born with (all under
 * `items()`), «ΦΠΑ στις υπηρεσίες σας»'s count (`servicesVat()`), the till's readiness, then the screen's (the doctor's).
 * An item archived (`gone`) is never read again: its key leaves the cache instead.
 */
export async function refreshAfterItemWrite(
	client: QueryClient,
	onWrite: (() => void) | undefined,
	gone: string | null = null
): Promise<void> {
	const goneKey = gone === null ? null : tillQueryKeys.itemOne(gone);
	await Promise.all([
		client.invalidateQueries({
			queryKey: tillQueryKeys.items(),
			predicate: (query) => goneKey === null || !under(query.queryKey, goneKey)
		}),
		client.invalidateQueries({ queryKey: tillQueryKeys.servicesVat() }),
		client.invalidateQueries({ queryKey: tillQueryKeys.readiness() })
	]);
	if (goneKey !== null) client.removeQueries({ queryKey: goneKey });
	onWrite?.();
}
