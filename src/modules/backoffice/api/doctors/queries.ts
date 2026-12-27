import { infiniteQueryOptions, queryOptions, type QueryClient } from '@tanstack/svelte-query';
import { staffQueryDefaults } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { getStaffDoctor, listStaffDoctors } from './endpoints';
import type { StaffDoctorsView } from './types';

/** The rows of one page of the list (the server's default; it takes at most 50). */
const DOCTORS_PAGE_LIMIT = 20;

/**
 * Screen 145: the doctors of a choice for the words of the address, page after page by `nextCursor` in the server's order.
 * A read left behind by the next words is cancelled (`signal`); while the new one is on its way the one before stays at
 * hand, for the counts of the choices alone.
 */
export function staffDoctorsQuery(choice: { view: StaffDoctorsView; q: string }) {
	return infiniteQueryOptions({
		...staffQueryDefaults,
		queryKey: backofficeQueryKeys.doctors({ filter: choice.view, q: choice.q }),
		queryFn: ({ pageParam, signal }) =>
			listStaffDoctors({ ...choice, limit: DOCTORS_PAGE_LIMIT, cursor: pageParam }, signal),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (page) => page.nextCursor ?? undefined,
		placeholderData: (previous) => previous,
		staleTime: 15_000
	});
}

/** Screen 146: one doctor's card, read again when the page comes back to the front (somebody else may have changed it). */
export function staffDoctorQuery(doctorId: string) {
	return queryOptions({
		...staffQueryDefaults,
		queryKey: backofficeQueryKeys.doctor(doctorId),
		queryFn: ({ signal }) => getStaffDoctor(doctorId, signal),
		refetchOnWindowFocus: 'always'
	});
}

/**
 * After a write on a doctor, done or refused as somebody else's: the card and what it holds, every choice of the list with
 * its counts, «Αρχική» and the history are read again. It answers once the card itself is fresh.
 */
export async function refreshStaffDoctor(client: QueryClient, doctorId: string): Promise<void> {
	void client.invalidateQueries({ queryKey: backofficeQueryKeys.doctors() });
	void client.invalidateQueries({ queryKey: backofficeQueryKeys.summary() });
	void client.invalidateQueries({ queryKey: backofficeQueryKeys.history() });
	await client.invalidateQueries({ queryKey: backofficeQueryKeys.doctor(doctorId) });
}
