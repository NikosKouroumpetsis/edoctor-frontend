import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillDeliveryPreview, getTillDeliverySettings } from './endpoints';

const once = (failures: number, error: unknown) => !isFinalTillRefusal(error) && failures < 1;

/**
 * 🔴 D-W63-50 (screen 128): the doctor's ways and who sends the SMS — under `delivery()` (a switch makes it old), personal
 * (gone at a sign-out); one more try, never after a refusal that is an answer.
 */
export function tillDeliverySettingsQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.deliveryWays(),
		queryFn: ({ signal }) => getTillDeliverySettings(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: once,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W63-56 · U-65.6 (screen 128 «Τι παίρνει ο ασθενής»): the office's latest receipt as the patient gets it — its facts
 * live in the query cache only while the preview shows them (`gcTime: 0`), personal, read again after a switch, never on a
 * timer or on focus.
 */
export function tillDeliveryPreviewQuery(officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.deliveryPreview(officeId),
		queryFn: ({ signal }) => getTillDeliveryPreview(officeId, signal),
		staleTime: 0,
		gcTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: once,
		meta: personalQueryMeta
	});
}
