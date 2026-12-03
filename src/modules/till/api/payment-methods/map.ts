import { TILL_PAYMENT_METHODS_MAX_ROWS } from '$modules/till/config';
import type {
	TillPaymentMethod,
	TillPaymentMethodRow,
	TillPaymentMethodsBody,
	TillPaymentMethodsFacts,
	TillPaymentMethodsListView,
	TillPaymentMethodsReadView,
	TillPaymentProvider
} from './types';

// 🔴 D-W61-A2 (`w61-b10` §3): the contract's eight ways and seven providers. A stored row may stand past the 18 the `PUT`
// takes (the bound is an input rule only), so a read keeps a place up to a few hundred; a longer menu is broken, cut here.
const METHODS: readonly TillPaymentMethod[] = [
	'cash',
	'credit',
	'deposit',
	'web-banking',
	'check',
	'free',
	'pos',
	'iris'
];
const PROVIDERS: readonly TillPaymentProvider[] = [
	'none',
	'viva',
	'epay',
	'nbg',
	'nexi',
	'worldline',
	'webecr'
];
const MAX_READ_ROWS = 50;
const MAX_READ_PRIORITY = 999;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

const methodOf = (value: unknown) => METHODS.find((method) => method === value) ?? null;

/**
 * 🔴 U-65.6 · D-W61-A2: one row of a menu field by field — without a known way and a whole place (-1 hidden, else from 1)
 * it is none; an unknown provider is none; the switch only as a boolean (absent: off, the server's default).
 */
function rowOf(value: unknown): TillPaymentMethodRow | null {
	const row = record(value);
	const method = methodOf(row?.method);
	const priority = row?.priority;
	if (!method || typeof priority !== 'number' || !Number.isInteger(priority)) return null;
	if (priority !== -1 && (priority < 1 || priority > MAX_READ_PRIORITY)) return null;
	return {
		method,
		provider: PROVIDERS.find((provider) => provider === row?.provider) ?? null,
		priority,
		enabled: row?.enabled === true
	};
}

/** The rows of a stored menu, each way with its provider once (the server's own rule), in the order written. */
function rowsOf(value: unknown): TillPaymentMethodRow[] {
	const rows = Array.isArray(value) ? value.slice(0, MAX_READ_ROWS) : [];
	const list: TillPaymentMethodRow[] = [];
	for (const entry of rows) {
		const row = rowOf(entry);
		if (!row) continue;
		if (list.some((known) => known.method === row.method && known.provider === row.provider)) {
			continue;
		}
		list.push(row);
	}
	return list;
}

/**
 * 🔴 D-W61-A2: an office's menu as stored and the ways its profile declares — each way once, only the contract's eight; a
 * broken answer is an empty menu with nothing declared (the step then starts from «Μετρητά»).
 */
export function mapTillPaymentMethods(
	view: TillPaymentMethodsReadView | null | undefined
): TillPaymentMethodsFacts {
	const row = record(view);
	const declared = Array.isArray(row?.profileMethods)
		? row.profileMethods.slice(0, METHODS.length)
		: [];
	const profile: TillPaymentMethod[] = [];
	for (const entry of declared) {
		const method = methodOf(entry);
		if (method && !profile.includes(method)) profile.push(method);
	}
	return { rows: rowsOf(row?.items), profile };
}

/** 🔴 D-W61-A2: what the `PUT` answers — the menu as stored now. */
export function mapTillPaymentMethodsList(
	view: TillPaymentMethodsListView | null | undefined
): TillPaymentMethodRow[] {
	return rowsOf(record(view)?.items);
}

/**
 * 🔴 D-W61-A2 · D-W61-AG: the COMPLETE menu of one office as the `PUT` takes it — at most 18 rows, each a known way with
 * its provider (`null` none) at a place of -1 (hidden) or 1 … 18, and its switch; a row out of these bounds is never sent.
 */
export function toTillPaymentMethodsBody(
	officeId: string,
	rows: readonly TillPaymentMethodRow[]
): TillPaymentMethodsBody {
	const methods = rows
		.filter(
			(row) =>
				methodOf(row.method) !== null &&
				(row.provider === null || PROVIDERS.includes(row.provider)) &&
				Number.isInteger(row.priority) &&
				(row.priority === -1 ||
					(row.priority >= 1 && row.priority <= TILL_PAYMENT_METHODS_MAX_ROWS))
		)
		.slice(0, TILL_PAYMENT_METHODS_MAX_ROWS)
		.map((row) => ({
			method: row.method,
			provider: row.provider,
			priority: row.priority,
			enabled: row.enabled
		}));
	return { officeId, methods };
}
