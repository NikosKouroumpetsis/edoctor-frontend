import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillDevicePrinters, getTillDevices } from './endpoints';

/**
 * 🔴 D-W63-11 (screen 124): ONE office's devices — under `devices()` (what changes a device makes every office's list
 * old), read each time the page opens and again when it comes back to the front (a device used meanwhile moves up, a
 * printer that failed shows), personal (gone at a sign-out); one more try, never after a refusal that is an answer.
 */
export function tillDevicesQuery(officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.devicesOf(officeId),
		queryFn: ({ signal }) => getTillDevices(officeId, signal),
		staleTime: 0,
		refetchOnWindowFocus: 'always',
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W63-26 (screen 125): ONE device's printers, the same way, under `devices()`. */
export function tillDevicePrintersQuery(stationId: string, officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.devicePrinters(stationId, officeId),
		queryFn: ({ signal }) => getTillDevicePrinters(stationId, officeId, signal),
		staleTime: 0,
		refetchOnWindowFocus: 'always',
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
