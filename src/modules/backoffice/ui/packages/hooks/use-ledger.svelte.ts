import { createInfiniteQuery } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { staffSmsLedgerQuery } from '$modules/backoffice/api/packages';
import { staffPartState } from '$modules/backoffice/lib/licenses';
import { buildStaffSmsLedgerRow } from '$modules/backoffice/lib/packages';

/**
 * Wave 7.2 · screen 148 «Κινήσεις»: where the doctor's units went, newest first, the older ones when they are asked for. A
 * read of its own: the packages stay on the page when only these did not come.
 */
export function useLedger(options: { doctorId: () => string; locale: () => SupportedLocale }) {
	const query = createInfiniteQuery(() => ({
		...staffSmsLedgerQuery(options.doctorId()),
		enabled: browser
	}));
	// Every field the page needs is READ every time (the library tells a result only what it saw read).
	const read = $derived({
		data: query.data,
		error: query.error,
		isError: query.isError,
		hasMore: query.hasNextPage,
		loadingMore: query.isFetchingNextPage,
		moreFailed: query.isFetchNextPageError
	});
	const rows = $derived.by(() => {
		const seen: string[] = [];
		const locale = options.locale();
		// A line sent between two pages pushes the last one of the first into the second: each once.
		return (read.data?.pages ?? [])
			.flatMap((page) => page.items)
			.filter((entry) => !seen.includes(entry.id) && seen.push(entry.id) > 0)
			.map((entry) => buildStaffSmsLedgerRow(entry, locale));
	});

	return {
		get state() {
			return staffPartState(read);
		},
		get rows() {
			return rows;
		},
		get hasMore() {
			return read.hasMore === true;
		},
		get loadingMore() {
			return read.loadingMore === true;
		},
		get moreFailed() {
			return read.moreFailed === true;
		},
		more() {
			if (read.hasMore && !read.loadingMore) void query.fetchNextPage();
		},
		retry() {
			void query.refetch();
		}
	};
}

export type Ledger = ReturnType<typeof useLedger>;
