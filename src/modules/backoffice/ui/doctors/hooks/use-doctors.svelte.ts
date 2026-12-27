import { createInfiniteQuery } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { ApiError } from '$shared/lib/http';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { staffDoctorsQuery } from '$modules/backoffice/api/doctors';
import { buildStaffDoctorListRow, staffDoctorsTabs } from '$modules/backoffice/lib/doctors';
import type { BackofficeDoctorsList } from '$modules/backoffice/lib/paths';
import type { BackofficeDoctorsState } from '../types';

const CLOCK_TICK_MS = 60_000;

/**
 * Screen 145: the doctors the address asks for (the pill and the words), page after page as the end of the list nears the
 * screen. Another choice waits with its own skeleton while the pills keep the counts of the answer before. «σε 7 ημέρες»
 * follows the server's clock, a minute at a time.
 */
export function useDoctors(input: {
	list: () => BackofficeDoctorsList;
	locale: () => SupportedLocale;
}) {
	const asked = $derived(input.list());
	let now = $state(readServerNow());
	$effect(() => {
		const tick = setInterval(() => (now = readServerNow()), CLOCK_TICK_MS);
		return () => clearInterval(tick);
	});

	const list = createInfiniteQuery(() => ({
		...staffDoctorsQuery({ view: asked.filter, q: asked.q }),
		enabled: browser
	}));
	// Every field the page needs is READ every time (the library tells a result only what it saw read).
	const read = $derived({
		data: list.data,
		error: list.error,
		isPlaceholder: list.isPlaceholderData,
		hasNextPage: list.hasNextPage,
		isFetchingNextPage: list.isFetchingNextPage,
		isFetchNextPageError: list.isFetchNextPageError
	});
	/** The answer of THIS choice, never the one kept at hand for its counts. */
	const pages = $derived(read.isPlaceholder ? undefined : read.data?.pages);
	const doctors = $derived(
		(pages ?? [])
			.flatMap((page) => page.items)
			.filter(
				(doctor, index, all) =>
					all.findIndex((other) => other.doctorId === doctor.doctorId) === index
			)
	);
	const status = $derived(read.error instanceof ApiError ? read.error.status : null);
	const state = $derived.by((): BackofficeDoctorsState => {
		if (status === 403) return 'denied';
		if (pages === undefined) return read.error && status !== 401 ? 'failed' : 'loading';
		if (doctors.length > 0 || read.hasNextPage) return 'ready';
		return asked.q ? 'none' : 'empty';
	});
	const rows = $derived(
		doctors.map((doctor) =>
			buildStaffDoctorListRow(doctor, { view: asked.filter, now, locale: input.locale() })
		)
	);
	const tabs = $derived(staffDoctorsTabs(read.data?.pages.at(-1)?.counts ?? null, input.locale()));

	return {
		get state() {
			return state;
		},
		get rows() {
			return rows;
		},
		get tabs() {
			return tabs;
		},
		get hasMore() {
			return read.hasNextPage;
		},
		get moreFailed() {
			return read.isFetchNextPageError;
		},
		/** Grows with each page read: a page that left the list's end on screen asks for the next. */
		get pagesRead() {
			return pages?.length ?? 0;
		},
		loadMore() {
			if (read.hasNextPage && !read.isFetchingNextPage) void list.fetchNextPage();
		},
		retry() {
			void list.refetch();
		}
	};
}

export type DoctorsRead = ReturnType<typeof useDoctors>;
