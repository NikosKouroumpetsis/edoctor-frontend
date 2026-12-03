import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-financial-settings/doctor/gsis-settings`: the registry's codes, or `null` while there are none. */
export type TillRegistryReadView = ApiResponseData<'getErpGsisSettings', 200>;

/** The codes as every write answers them; they stay inside `api/`. */
export type TillRegistryView = ApiResponseData<'createErpGsisSettings', 201>;

/** The bodies of the two writes, the contract's own (never a `tenantUserId`). */
export type TillRegistryCreateBody = ApiRequestBody<'createErpGsisSettings'>;
export type TillRegistryUpdateBody = ApiRequestBody<'updateErpGsisSettings'>;

/**
 * FACTS of the registry's codes (screen 101, «Κωδικοί μητρώου ΑΑΔΕ»): the user name as the server MASKS it (D-W61-40,
 * `e***a`: a placeholder of the form, never a field's value). A row that exists is a pair the registry accepted when it
 * was written (D-W61-44); nothing else is kept (no id, no dates).
 */
export type TillRegistryFacts = { account: string };

/** 🔴 D-W61-4F: the first time — both. */
export type TillRegistryInput = { account: string; password: string };

/** 🔴 D-W61-4F: a change — ONLY what was typed (an absent field keeps the stored one). */
export type TillRegistryChange = { account?: string; password?: string };
