import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { staffQueryDefaults } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { getStaffLicenses, quoteStaffLicenses } from './endpoints';
import type { StaffLicenseItem, StaffLicenseQuoteFacts, StaffLicensesFacts } from './types';

/** Screen 147: the doctor's licences, read again each time a page of theirs opens; a broken answer is a failed read. */
export function staffLicensesQuery(doctorId: string) {
	return queryOptions({
		queryKey: backofficeQueryKeys.licenses(doctorId),
		queryFn: async ({ signal }): Promise<StaffLicensesFacts> => {
			const licenses = await getStaffLicenses(doctorId, signal);
			if (!licenses) throw new ApiError('Not the licences of a doctor', 0, '/license/doctors');
			return licenses;
		},
		staleTime: 0,
		...staffQueryDefaults
	});
}

/**
 * 🔴 The days of what is chosen in the form, asked again for every other choice and never kept past it: a quote of
 * yesterday would name other days. A key of its own: a write of the licences asks for no other quote.
 */
export function staffLicenseQuoteQuery(doctorId: string, items: readonly StaffLicenseItem[]) {
	return queryOptions({
		queryKey: [...backofficeQueryKeys.all, 'license-quote', doctorId, items] as const,
		queryFn: async ({ signal }): Promise<StaffLicenseQuoteFacts> => {
			const quote = await quoteStaffLicenses(doctorId, items, signal);
			if (!quote) throw new ApiError('Not a quote of licences', 0, '/license/doctors');
			return quote;
		},
		staleTime: 0,
		gcTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		...staffQueryDefaults
	});
}
