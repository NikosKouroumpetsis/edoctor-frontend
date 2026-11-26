import type { ApiResponseData } from '$shared/lib/api-client';
import { httpSessionGet, httpSessionPut } from '$shared/lib/http';
import {
	mapDoctorSmsAccount,
	mapDoctorSmsBalance,
	mapDoctorSmsLedgerPage,
	mapDoctorSmsSettings,
	mapDoctorSmsSwitches,
	toDoctorSmsSwitchesBody
} from './map';
import type {
	DoctorSmsAccountFacts,
	DoctorSmsBalanceFacts,
	DoctorSmsLedgerPageFacts,
	DoctorSmsSettingsFacts,
	DoctorSmsSwitchesChange,
	DoctorSmsSwitchesFacts
} from './types';

const SETTINGS = '/notification/settings/me';
const PACKAGES = '/notification/sms-packages/me';

/** `GET /notification/settings/me`, the session's own doctor, with the cookies. */
export async function getDoctorSmsSettings(signal?: AbortSignal): Promise<DoctorSmsSettingsFacts> {
	return mapDoctorSmsSettings(
		await httpSessionGet<ApiResponseData<'getMyNotificationSettings', 200>>(SETTINGS, { signal })
	);
}

/** `GET /notification/sms-packages/me`, the session's own doctor, with the cookies. */
export async function getDoctorSmsBalance(
	signal?: AbortSignal
): Promise<DoctorSmsBalanceFacts | null> {
	return mapDoctorSmsBalance(
		await httpSessionGet<ApiResponseData<'getMySmsBalance', 200>>(PACKAGES, { signal })
	);
}

/** 🔴 D-W53-104.3: the four switches and the reminder of the session's own doctor, as FACTS; `null` for a broken answer. */
export async function getDoctorSmsSwitches(
	signal?: AbortSignal
): Promise<DoctorSmsSwitchesFacts | null> {
	return mapDoctorSmsSwitches(
		await httpSessionGet<ApiResponseData<'getMyNotificationSettings', 200>>(SETTINGS, { signal })
	);
}

/**
 * 🔴 D-W53-104.3 / 104.6: ONE press written at once — the one field it names (`PUT /notification/settings/me`, a patch:
 * every other field keeps its value; the target is always the session's doctor). The settings as the server now keeps
 * them, `null` for a broken answer.
 */
export async function updateDoctorSmsSwitches(
	change: DoctorSmsSwitchesChange
): Promise<DoctorSmsSwitchesFacts | null> {
	return mapDoctorSmsSwitches(
		await httpSessionPut<ApiResponseData<'updateMyNotificationSettings', 200>>(SETTINGS, {
			body: toDoctorSmsSwitchesBody(change)
		})
	);
}

/** 🔴 D-W53-104.3: the doctor's SMS account (the units left, the packages, this month), as FACTS; `null` broken. */
export async function getDoctorSmsAccount(
	signal?: AbortSignal
): Promise<DoctorSmsAccountFacts | null> {
	return mapDoctorSmsAccount(
		await httpSessionGet<ApiResponseData<'getMySmsBalance', 200>>(PACKAGES, { signal })
	);
}

/**
 * 🔴 D-W53-104.4: one page of «Ιστορικό SMS», newest first — only the doctor's own (the session names the doctor);
 * `cursor` the previous page's `nextCursor`; as FACTS.
 */
export async function listDoctorSmsLedger(
	request: { limit: number; cursor?: string },
	signal?: AbortSignal
): Promise<DoctorSmsLedgerPageFacts> {
	const params = { limit: request.limit, ...(request.cursor ? { cursor: request.cursor } : {}) };
	return mapDoctorSmsLedgerPage(
		await httpSessionGet<ApiResponseData<'listMySmsLedger', 200>>(`${PACKAGES}/ledger`, {
			params,
			signal
		})
	);
}
