import { queryOptions } from '@tanstack/svelte-query';
import { staffQueryDefaults } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { getStaffSummary } from './endpoints';

/** «Αρχική» (screen 141), asked again whenever the page comes back to the front: another member may have taken a doctor. */
export function staffSummaryQuery() {
	return queryOptions({
		...staffQueryDefaults,
		queryKey: backofficeQueryKeys.summary(),
		queryFn: ({ signal }) => getStaffSummary(signal),
		refetchOnWindowFocus: 'always'
	});
}
