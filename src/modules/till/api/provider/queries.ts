import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	getTillAccountBlock,
	getTillAccountBlocked,
	getTillProvider,
	TILL_PROVIDER_PATH
} from './endpoints';
import type { TillProviderFacts } from './types';

/**
 * 🔴 D-W61-42 · U-65.6: the provider's account, in the browser only (a doctor's read, with the cookies), personal (gone at a
 * sign-out); `null` «Χωρίς πάροχο». Read each time its page opens and never by itself while a form is worked on (a focus
 * does not undo what is typed); one more try, never after a refusal that is an answer. An answer that is no account is a
 * failed read. It holds the masked names and the `has…` alone — the server never answers a secret.
 */
export function tillProviderQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.provider(),
		queryFn: async ({ signal }): Promise<TillProviderFacts | null> => {
			const read = await getTillProvider(signal);
			if (read === undefined) throw new ApiError('Not a provider account', 0, TILL_PROVIDER_PATH);
			return read;
		},
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W61-B7 (screen 96): whether the provider's account is blocked for one office (a set-up till whose provider needs a
 * check, state 5), the same way — under the provider's root (a write of «Σύνδεση με τον πάροχο» reads it again), and again
 * when the page comes back to the front.
 */
/**
 * 🔴 w64-w6c (D-W64-6H, screens 107 / 112 / 101): the block of the account with its reason — of one office, or the doctor's
 * (`null`) — under the provider's root (a write of «Σύνδεση με τον πάροχο» reads it again), again when the page comes back.
 */
export function tillAccountBlockQuery(officeId: string | null) {
	return queryOptions({
		queryKey: tillQueryKeys.accountBlock(officeId),
		queryFn: ({ signal }) => getTillAccountBlock(officeId, signal),
		refetchOnWindowFocus: 'always',
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

export function tillAccountBlockedQuery(officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.accountBlocked(officeId),
		queryFn: ({ signal }) => getTillAccountBlocked(officeId, signal),
		refetchOnWindowFocus: 'always',
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
