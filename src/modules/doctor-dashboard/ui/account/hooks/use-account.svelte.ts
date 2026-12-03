import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { ApiError } from '$shared/lib/http';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	askDoctorMarketplace,
	askDoctorPayments,
	doctorAccountQuery,
	doctorLicencesQuery,
	readDoctorAccountFailure
} from '$modules/doctor-dashboard/api/account';
import { doctorDashboardQuery } from '$modules/doctor-dashboard/api/dashboard';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	buildDoctorLicenceBox,
	buildDoctorLicenceRows,
	buildDoctorServices,
	doctorAccountFailureText,
	doctorServiceAskedText,
	type DoctorServiceRow
} from '$modules/doctor-dashboard/lib/account';
import type { DoctorAccountRead, DoctorAccountState } from '../types';

/**
 * Wave 5.3 · screen 94 «Λογαριασμός γιατρού» (U-240, D-W53-108): the reads of a page of the account and the hub's one
 * write.
 * - Reads, only those the page needs: «who am I as a doctor» (`/me/dashboard`: the two licences and the notice), the
 *   doctor's own licences (`/me/licences`) and the account (`/doctor/profile/account`). The page waits for all of them,
 *   says so when one got no answer (with «Δοκιμάστε ξανά»), and ends the session once on a `401`.
 * - «Θέλω να ενεργοποιηθεί» (D-W53-108.4 / 108.11): `POST onboarding/activation-intent` with `wantsPayments: true` (the
 *   other two as read) ⇒ the account read again, so the team's line stands where the button was — the server's
 *   `activationIntent.wantsPayments`, after a reload too — with the same words as a toast.
 */
export function useDoctorAccount(options: {
	locale: () => SupportedLocale;
	reads: () => readonly DoctorAccountRead[];
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const needs = (read: DoctorAccountRead) => options.reads().includes(read);

	const dashboardRead = createQuery(() => ({
		...doctorDashboardQuery(),
		enabled: browser && needs('dashboard')
	}));
	const licencesRead = createQuery(() => ({
		...doctorLicencesQuery(),
		enabled: browser && needs('licences')
	}));
	const accountRead = createQuery(() => ({
		...doctorAccountQuery(),
		enabled: browser && needs('account')
	}));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const dashboard = $derived({
		data: dashboardRead.data,
		isError: dashboardRead.isError,
		error: dashboardRead.error
	});
	const licences = $derived({
		data: licencesRead.data,
		isError: licencesRead.isError,
		error: licencesRead.error
	});
	const account = $derived({
		data: accountRead.data,
		isError: accountRead.isError,
		error: accountRead.error
	});
	const reads = $derived(
		[
			needs('dashboard') ? dashboard : null,
			needs('licences') ? licences : null,
			needs('account') ? account : null
		].filter((read) => read !== null)
	);

	const state = $derived.by((): DoctorAccountState => {
		if (reads.every((read) => read.data !== undefined)) return 'ready';
		return reads.some((read) => read.data === undefined && read.isError) ? 'failed' : 'loading';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = reads
			.map((read) => read.error)
			.find((entry) => entry instanceof ApiError && entry.status === 401);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const now = $derived(dashboard.data || licences.data ? readServerNow() : 0);
	const box = $derived(
		dashboard.data && licences.data
			? buildDoctorLicenceBox({
					marketplace: dashboard.data.marketplace,
					notice: dashboard.data.notice,
					licences: licences.data,
					now,
					locale: options.locale()
				})
			: null
	);
	const services = $derived(
		dashboard.data && account.data
			? buildDoctorServices({
					marketplace: dashboard.data.marketplace,
					payments: dashboard.data.payments,
					wantsMarketplace: account.data.intent?.wantsMarketplace === true,
					wantsAppointments: account.data.intent?.wantsAppointments === true,
					wantsPayments: account.data.intent?.wantsPayments === true,
					locale: options.locale()
				})
			: []
	);
	const licenceRows = $derived(
		licences.data ? buildDoctorLicenceRows(licences.data, options.locale()) : []
	);

	const asker = createMutation<void, unknown, DoctorServiceRow['id']>(() => ({
		networkMode: 'always' as const,
		mutationFn: (id) =>
			id === 'payments'
				? askDoctorPayments(account.data?.intent ?? null)
				: askDoctorMarketplace(account.data?.intent ?? null, id)
	}));

	return {
		get state() {
			return state;
		},
		/** The account as the server keeps it (`undefined` until read). */
		get account() {
			return account.data;
		},
		/** The licence's box at the top of the hub; `null` none. */
		get box() {
			return box;
		},
		/** The three of «Υπηρεσίες eDoctor». */
		get services() {
			return services;
		},
		/** The rows of «Οι άδειές σας». */
		get licenceRows() {
			return licenceRows;
		},
		get asking() {
			return asker.isPending;
		},
		/** 🔴 D-W53-108.11 · D-W61-4X: «Θέλω να ενεργοποιηθεί» — ONE press, ONE write, the account again, the team's words. */
		async ask(id: DoctorServiceRow['id']) {
			if (asker.isPending || !account.data) return;
			if (services.find((service) => service.id === id)?.state !== 'want') return;
			try {
				await asker.mutateAsync(id);
				await client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.account() });
				toasts?.show({ message: doctorServiceAskedText(id, options.locale()) });
			} catch (error) {
				const reason = readDoctorAccountFailure(error);
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				toasts?.show({ message: doctorAccountFailureText(reason, options.locale()) });
			}
		},
		retry() {
			if (needs('dashboard') && dashboard.data === undefined) void dashboardRead.refetch();
			if (needs('licences') && licences.data === undefined) void licencesRead.refetch();
			if (needs('account') && account.data === undefined) void accountRead.refetch();
		}
	};
}

export type DoctorAccount = ReturnType<typeof useDoctorAccount>;
