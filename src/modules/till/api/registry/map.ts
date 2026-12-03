import { TILL_ACCOUNT_FIELD_MAX_LENGTH } from '$modules/till/config';
import type {
	TillRegistryChange,
	TillRegistryCreateBody,
	TillRegistryFacts,
	TillRegistryInput,
	TillRegistryUpdateBody,
	TillRegistryView
} from './types';

/**
 * 🔴 U-65.6 · D-W61-40: the registry's codes — the masked user name within the server's bound, else no row (a broken
 * answer). Nothing else is kept.
 */
export function mapTillRegistry(
	view: TillRegistryView | null | undefined
): TillRegistryFacts | null {
	if (typeof view !== 'object' || view === null || Array.isArray(view)) return null;
	const raw = (view as Record<string, unknown>).username;
	if (typeof raw !== 'string') return null;
	const account = raw.trim();
	return account && account.length <= TILL_ACCOUNT_FIELD_MAX_LENGTH ? { account } : null;
}

/** 🔴 D-W61-4F: the first time, in the contract's words. */
export function toTillRegistryCreateBody(input: TillRegistryInput): TillRegistryCreateBody {
	return { username: input.account, password: input.password };
}

/** 🔴 D-W61-4F: a change — only the fields it names. */
export function toTillRegistryUpdateBody(change: TillRegistryChange): TillRegistryUpdateBody {
	return {
		...(change.account !== undefined ? { username: change.account } : {}),
		...(change.password !== undefined ? { password: change.password } : {})
	};
}
