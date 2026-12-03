import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-financial-settings/doctor/esp-settings` as the contract writes it: the account, or `null` while there is none. */
export type TillProviderReadView = ApiResponseData<'getErpEspSettings', 200>;

/** The account as every write and the check answer it; it stays inside `api/`. */
export type TillProviderView = ApiResponseData<'createErpEspSettings', 201>;

/**
 * `GET /erp-financial-settings/bundle?officeId` as the contract writes it (every setting of one office); it stays inside
 * `api/` — the till's home keeps its `account.blocked` alone (D-W61-B7).
 */
export type TillSettingsBundleView = ApiResponseData<'getErpFinancialSettingsBundle', 200>;

/** The bodies of the two writes, the contract's own (never a `tenantUserId`). */
export type TillProviderCreateBody = ApiRequestBody<'createErpEspSettings'>;
export type TillProviderUpdateBody = ApiRequestBody<'updateErpEspSettings'>;

/**
 * FACTS of the provider's account (D-W61-42, screen 101): the sign-in email and the API user's name as the server MASKS
 * them (D-W61-40: `e***a@example.gr`, `e***a` — a placeholder of a form, never a field's value), whether an API password is
 * stored, whether the last check was accepted, when it was (`checkedAt`), when the provider last refused the stored details
 * (`refusedAt`, `null` for an old refusal) and when the row last changed (`changedAt`, D-W61-4M: the time of an old
 * refusal). Nothing else of the answer is kept: no id, no `lastVerificationError` (the server's words, U-65.6).
 */
export type TillProviderFacts = {
	account: string;
	apiAccount: string | null;
	hasApiCode: boolean;
	verified: boolean;
	checkedAt: string | null;
	refusedAt: string | null;
	changedAt: string | null;
};

/**
 * 🔴 D-W61-4F: the first connection — the email, the password and the subscription key, and the API user's two only
 * together (both or neither, the server's rule).
 */
export type TillProviderInput = {
	account: string;
	password: string;
	key: string;
	api: { account: string; code: string } | null;
};

/**
 * 🔴 D-W61-4F: a change — ONLY what was typed (an absent field keeps the stored one); `apiAccount: null` with
 * `apiCode: null` removes the API user (the switch turned off).
 */
export type TillProviderChange = {
	account?: string;
	password?: string;
	key?: string;
	apiAccount?: string | null;
	apiCode?: string | null;
};
