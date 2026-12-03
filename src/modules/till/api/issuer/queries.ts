import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillIssuer, TILL_ISSUER_PATH } from './endpoints';
import type { TillIssuerFacts } from './types';

/**
 * 🔴 D-W61-2G · U-65.6: the issuer's root, in the browser only (a doctor's read, with the cookies), personal (gone at a
 * sign-out); `null` «none yet» — the page then opens as the first time. Read each time its page opens and never by itself
 * while the page is worked on (a focus does not undo what is typed); one more try, never after a refusal that is an answer
 * (`401`, `403`, `404`). An answer that is no root is a failed read.
 */
export function tillIssuerQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.issuer(),
		queryFn: async ({ signal }): Promise<TillIssuerFacts | null> => {
			const read = await getTillIssuer(signal);
			if (read === undefined) throw new ApiError('Not an issuer', 0, TILL_ISSUER_PATH);
			return read;
		},
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
