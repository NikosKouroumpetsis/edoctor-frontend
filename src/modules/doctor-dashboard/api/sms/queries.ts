import { infiniteQueryOptions, queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalDoctorRefusal } from '$modules/doctor-dashboard/api/appointments';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { DOCTOR_SMS_LEDGER_LIMIT } from '$modules/doctor-dashboard/config';
import {
	getDoctorSmsAccount,
	getDoctorSmsBalance,
	getDoctorSmsSettings,
	getDoctorSmsSwitches,
	listDoctorSmsLedger
} from './endpoints';
import type { DoctorSmsAccountFacts, DoctorSmsSwitchesFacts } from './types';

/** Screen 72: the doctor's SMS switch, read when the screen opens; personal, gone at a sign-out. */
export function doctorSmsSettingsQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.smsSettings(),
		queryFn: ({ signal }) => getDoctorSmsSettings(signal),
		staleTime: 0,
		retry: (failures, error) => !isFinalDoctorRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** Screen 72: what is left of the SMS packages, read when the screen opens; personal, gone at a sign-out. */
export function doctorSmsBalanceQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.smsBalance(),
		queryFn: ({ signal }) => getDoctorSmsBalance(signal),
		staleTime: 0,
		retry: (failures, error) => !isFinalDoctorRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** Read each time the page opens, never by itself while a switch of it is pressed (a focus does not undo a press). */
const PAGE_READ = {
	staleTime: 0,
	refetchOnWindowFocus: false,
	refetchOnReconnect: false,
	retry: (failures: number, error: unknown) => !isFinalDoctorRefusal(error) && failures < 1,
	meta: personalQueryMeta
} as const;

/**
 * 🔴 D-W53-104.3 · U-65.6: the four switches and the reminder of «SMS προς τους ασθενείς σας», in the browser only (a
 * doctor's read, with the cookies), personal (gone at a sign-out). A refusal (`401`, `403` no licence) is an answer; an
 * answer that is no settings is a failed read.
 */
export function doctorSmsSwitchesQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.smsSwitches(),
		queryFn: async ({ signal }): Promise<DoctorSmsSwitchesFacts> => {
			const read = await getDoctorSmsSwitches(signal);
			if (!read) throw new ApiError('Not the SMS settings', 0, '/notification/settings/me');
			return read;
		},
		...PAGE_READ
	});
}

/** 🔴 D-W53-104.3 / 104.4: the doctor's SMS account — the balance and every package; a broken answer is a failed read. */
export function doctorSmsAccountQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.smsAccount(),
		queryFn: async ({ signal }): Promise<DoctorSmsAccountFacts> => {
			const read = await getDoctorSmsAccount(signal);
			if (!read) throw new ApiError('Not an SMS account', 0, '/notification/sms-packages/me');
			return read;
		},
		...PAGE_READ
	});
}

/**
 * 🔴 D-W53-104.4: «Ιστορικό SMS» page after page (the server's own page, newest first), each next by its `nextCursor`
 * when «Εμφάνιση παλαιότερων» asks; personal.
 */
export function doctorSmsLedgerQuery() {
	return infiniteQueryOptions({
		queryKey: doctorDashboardQueryKeys.smsLedger(),
		queryFn: ({ pageParam, signal }) =>
			listDoctorSmsLedger({ limit: DOCTOR_SMS_LEDGER_LIMIT, cursor: pageParam }, signal),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (page) => page.nextCursor ?? undefined,
		...PAGE_READ
	});
}
