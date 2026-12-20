import { mapTillProviderBlock, type TillAttentionProvider } from '$modules/till/api/documents';
import { TILL_ACCOUNT_FIELD_MAX_LENGTH } from '$modules/till/config';
import type {
	TillProviderChange,
	TillProviderCreateBody,
	TillProviderFacts,
	TillProviderInput,
	TillProviderUpdateBody,
	TillProviderView,
	TillSettingsBundleView
} from './types';

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A masked name within the server's bound, trimmed, else none. */
function name(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= TILL_ACCOUNT_FIELD_MAX_LENGTH ? read : null;
}

/** An instant the server wrote (an ISO date the clock can read), else none. */
function instant(value: unknown): string | null {
	return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
}

/**
 * 🔴 U-65.6 · D-W61-42 · D-W61-40: the provider's account field by field — without its (masked) email it is no account
 * (`null`, a broken answer); the booleans only as booleans; the dates only as instants. The server's words of a refusal
 * (`lastVerificationError`) never reach the page.
 */
export function mapTillProvider(
	view: TillProviderView | null | undefined
): TillProviderFacts | null {
	const row = record(view);
	if (!row) return null;
	const account = name(row.username);
	if (!account) return null;
	return {
		account,
		apiAccount: name(row.apiUserName),
		hasApiCode: row.hasApiLoginCode === true,
		verified: row.espVerified === true,
		checkedAt: instant(row.lastVerifiedAt),
		refusedAt: instant(row.lastVerificationFailedAt),
		changedAt: instant(row.updatedAt)
	};
}

/** 🔴 D-W61-4F: the first connection, in the contract's words — the API user only whole. */
export function toTillProviderCreateBody(input: TillProviderInput): TillProviderCreateBody {
	return {
		username: input.account,
		password: input.password,
		subscriptionKey: input.key,
		...(input.api ? { apiUserName: input.api.account, apiLoginCode: input.api.code } : {})
	};
}

/** 🔴 D-W61-4F: a change — only the fields it names (`null` the API user's two, to remove it). */
export function toTillProviderUpdateBody(change: TillProviderChange): TillProviderUpdateBody {
	return {
		...(change.account !== undefined ? { username: change.account } : {}),
		...(change.password !== undefined ? { password: change.password } : {}),
		...(change.key !== undefined ? { subscriptionKey: change.key } : {}),
		...(change.apiAccount !== undefined ? { apiUserName: change.apiAccount } : {}),
		...(change.apiCode !== undefined ? { apiLoginCode: change.apiCode } : {})
	};
}

/**
 * 🔴 D-W61-B7 · U-65.6 (screen 96): of the whole bundle of an office, whether the provider's account is blocked — `true`
 * only for the server's own `true`; every other setting, flag and name of the answer is dropped here.
 */
export function mapTillAccountBlocked(view: TillSettingsBundleView | null | undefined): boolean {
	return record(record(view)?.account)?.blocked === true;
}

/**
 * 🔴 w64-w6c (D-W64-6H, `w64-b6` §13): the bundle's block of the account with its reason and since when — the pending
 * list's ONE reader (`mapTillProviderBlock`); `null` while nothing blocks it. Every other setting of the bundle is dropped.
 */
export function mapTillAccountBlock(
	view: TillSettingsBundleView | null | undefined
): TillAttentionProvider | null {
	return mapTillProviderBlock(record(view)?.account);
}
