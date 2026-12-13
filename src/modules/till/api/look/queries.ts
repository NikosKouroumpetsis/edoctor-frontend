import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillLookA4, getTillLookDesign, getTillLookOffices, getTillLookRoll } from './endpoints';
import type { TillLookRoll } from './types';

const once = (failures: number, error: unknown) => !isFinalTillRefusal(error) && failures < 1;

/**
 * 🔴 D-W63-43 (screen 127): the print settings of the doctor's tills, side by side — under `look()` (a write of the look
 * makes it old), personal (gone at a sign-out); one more try, never after a refusal that is an answer.
 */
export function tillLookOfficesQuery(officeIds: readonly string[]) {
	return queryOptions({
		queryKey: tillQueryKeys.lookOffices(officeIds),
		queryFn: ({ signal }) => getTillLookOffices(officeIds, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: once,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W63-46 (screen 127): «Κλασική» / «Μοντέρνα» and the doctor's choice, the same way. */
export function tillLookDesignQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.lookDesign(),
		queryFn: ({ signal }) => getTillLookDesign(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: once,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W63-41 · U-65.6 (screen 127 «Προεπισκόπηση»): the paper the office's latest receipt prints on — its facts (a
 * customer's tax number on an invoice) live in the query cache only while the preview shows them (`gcTime: 0`), personal,
 * read again after every write of the look, never on a timer or on focus.
 */
export function tillLookRollQuery(officeId: string, roll: TillLookRoll) {
	return queryOptions({
		queryKey: tillQueryKeys.lookRoll(officeId, roll),
		queryFn: ({ signal }) => getTillLookRoll(officeId, roll, signal),
		staleTime: 0,
		gcTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: once,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W63-41: the A4 paper of the preview (the web's print model and the doctor's design), the same way. */
export function tillLookA4Query(officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.lookA4(officeId),
		queryFn: ({ signal }) => getTillLookA4(officeId, signal),
		staleTime: 0,
		gcTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: once,
		meta: personalQueryMeta
	});
}
