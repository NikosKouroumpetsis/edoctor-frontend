import { untrack } from 'svelte';
import { createInfiniteQuery, createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { doctorSmsAccountQuery, doctorSmsLedgerQuery } from '$modules/doctor-dashboard/api/sms';
import { buildDoctorSmsHistory } from '$modules/doctor-dashboard/lib/sms';
import type { DoctorSmsState } from '../types';

/**
 * Wave 5.3 · screen 93 «Ιστορικό SMS» (U-239.1, D-W53-104.4): the history's ONE read page after page (newest first, the
 * next when «Εμφάνιση παλαιότερων» asks) and the account's packages — as months of Athens, each SMS and each package
 * that falls inside what was read. A `401` ends the session; a next page that failed says so in passing and stays asked.
 */
export function useDoctorSmsHistory(options: { locale: () => SupportedLocale }) {
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const ledger = createInfiniteQuery(() => ({ ...doctorSmsLedgerQuery(), enabled: browser }));
	const accountRead = createQuery(() => ({ ...doctorSmsAccountQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const read = $derived({
		data: ledger.data,
		isError: ledger.isError,
		error: ledger.error,
		hasMore: ledger.hasNextPage,
		fetchingMore: ledger.isFetchingNextPage
	});
	const account = $derived({
		data: accountRead.data,
		isError: accountRead.isError,
		error: accountRead.error
	});

	const state = $derived.by((): DoctorSmsState => {
		if (read.data !== undefined && account.data !== undefined) return 'ready';
		return (read.data === undefined && read.isError) ||
			(account.data === undefined && account.isError)
			? 'failed'
			: 'loading';
	});

	let ended: unknown = null;
	$effect(() => {
		const error = [read.error, account.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const entries = $derived(read.data?.pages.flatMap((page) => page.items) ?? []);
	const months = $derived(
		buildDoctorSmsHistory(
			entries,
			account.data?.packages ?? [],
			read.hasMore === true,
			options.locale()
		)
	);

	return {
		get state() {
			return state;
		},
		/** The months, newest first, each SMS and each package that falls inside what was read. */
		get months() {
			return months;
		},
		/** No SMS read at all: «Δεν έχει σταλεί ακόμη κανένα SMS.». */
		get empty() {
			return entries.length === 0;
		},
		/** An older page to read («Εμφάνιση παλαιότερων»). */
		get hasMore() {
			return read.hasMore === true;
		},
		get fetchingMore() {
			return read.fetchingMore === true;
		},
		/** «Εμφάνιση παλαιότερων»: the next page, once at a time. */
		async more() {
			if (!read.hasMore || read.fetchingMore) return;
			const next = await ledger.fetchNextPage();
			if (next.isFetchNextPageError) {
				toasts?.show({
					tone: 'danger',
					message: m.doctor_dashboard_load_error({}, { locale: options.locale() })
				});
			}
		},
		retry() {
			if (read.data === undefined) void ledger.refetch();
			if (account.data === undefined) void accountRead.refetch();
		}
	};
}

export type DoctorSmsHistory = ReturnType<typeof useDoctorSmsHistory>;
