import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillServicesVat, TILL_SERVICES_VAT_PATH } from './endpoints';
import type { TillServicesVatFacts } from './types';

/**
 * D-W61-25: «ΦΠΑ στις υπηρεσίες σας» — personal (gone at a sign-out), read each time its page opens, never by itself while
 * the page is worked on; a refusal that is an answer is final. An answer that is no pair is a failed read.
 */
export function tillServicesVatQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.servicesVat(),
		queryFn: async ({ signal }): Promise<TillServicesVatFacts> => {
			const read = await getTillServicesVat(signal);
			if (!read) throw new ApiError('Not a VAT pair', 0, TILL_SERVICES_VAT_PATH);
			return read;
		},
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
