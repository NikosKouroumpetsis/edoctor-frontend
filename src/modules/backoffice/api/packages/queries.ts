import { infiniteQueryOptions, queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { staffQueryDefaults } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { getStaffSmsPackages, listStaffSmsLedger } from './endpoints';
import type { StaffSmsLedgerPageFacts, StaffSmsPackageFacts } from './types';

/** How many lines of «Κινήσεις» one press reads. */
export const STAFF_SMS_LEDGER_LIMIT = 20;

/** Screen 148: the doctor's packages, read again each time a page of theirs opens; a broken answer is a failed read. */
export function staffSmsPackagesQuery(doctorId: string) {
	return queryOptions({
		queryKey: backofficeQueryKeys.packages(doctorId),
		queryFn: async ({ signal }): Promise<StaffSmsPackageFacts[]> => {
			const packages = await getStaffSmsPackages(doctorId, signal);
			if (!packages) throw new ApiError('Not the SMS packages of a doctor', 0, '/notification');
			return packages;
		},
		staleTime: 0,
		...staffQueryDefaults
	});
}

/** Screen 148: where the units went, page after page, each next by its cursor when «Παλαιότερες κινήσεις» asks. */
export function staffSmsLedgerQuery(doctorId: string) {
	return infiniteQueryOptions({
		queryKey: backofficeQueryKeys.ledger(doctorId),
		queryFn: async ({ pageParam, signal }): Promise<StaffSmsLedgerPageFacts> => {
			const page = await listStaffSmsLedger(
				doctorId,
				{ limit: STAFF_SMS_LEDGER_LIMIT, cursor: pageParam },
				signal
			);
			if (!page) throw new ApiError('Not a page of SMS', 0, '/notification');
			return page;
		},
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (page) => page.nextCursor ?? undefined,
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		...staffQueryDefaults
	});
}
