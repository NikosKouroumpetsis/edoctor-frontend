import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillRegistry, TILL_REGISTRY_PATH } from './endpoints';
import type { TillRegistryFacts } from './types';

/**
 * 🔴 U-65.6: the registry's codes as the server tells them (a masked name, no password ever), in the browser only,
 * personal (gone at a sign-out); `null` none. The same reading rules as the provider's account.
 */
export function tillRegistryQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.registry(),
		queryFn: async ({ signal }): Promise<TillRegistryFacts | null> => {
			const read = await getTillRegistry(signal);
			if (read === undefined) throw new ApiError('Not registry codes', 0, TILL_REGISTRY_PATH);
			return read;
		},
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
