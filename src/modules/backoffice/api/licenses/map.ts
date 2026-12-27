import { isUuid } from '$shared/lib/ids';
import { readInstant } from '$shared/lib/instant';
import type {
	StaffLicenseCategory,
	StaffLicenseCategoryFacts,
	StaffLicenseFacts,
	StaffLicenseItem,
	StaffLicenseQuoteFacts,
	StaffLicenseQuoteItem,
	StaffLicensesFacts,
	StaffLicenseState
} from './types';

/** The two categories in the page's order (the contract's: the search first). */
export const STAFF_LICENSE_CATEGORIES = [
	'MARKETPLACE',
	'PAYMENTS'
] as const satisfies readonly StaffLicenseCategory[];

const STATES = {
	active: true,
	expiring: true,
	expired: true,
	scheduled: true,
	revoked: true
} as const satisfies Record<StaffLicenseState, true>;

// Years of licences are a handful; beyond these a list or a text is no answer of the contract's.
const MAX_HISTORY = 200;
const MAX_NAME = 200;
const MAX_TEXT = 5000;
const MAX_COST = 99_999_999;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

/** A plain text of at most `max`, trimmed; none for anything else or for an empty one. */
function textOf(value: unknown, max: number): string | null {
	if (typeof value !== 'string') return null;
	return value.trim().slice(0, max) || null;
}

/** One of the two categories; anything else is none. */
export function readStaffLicenseCategory(value: unknown): StaffLicenseCategory | null {
	return STAFF_LICENSE_CATEGORIES.find((category) => category === value) ?? null;
}

const stateOf = (value: unknown): StaffLicenseState | null =>
	typeof value === 'string' && Object.hasOwn(STATES, value) ? (value as StaffLicenseState) : null;

const costOf = (value: unknown): number | null =>
	typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_COST
		? value
		: null;

/** U-65.6: one licence field by field — without an id, its category or its two days it is no licence (`null`). */
export function mapStaffLicense(
	view: unknown,
	category: StaffLicenseCategory
): StaffLicenseFacts | null {
	if (!isRecord(view)) return null;
	const { licenseId } = view;
	const startsAt = readInstant(view.startsAt);
	const endsAt = readInstant(view.endsAt);
	if (typeof licenseId !== 'string' || !isUuid(licenseId)) return null;
	if (view.category !== category || !startsAt || !endsAt) return null;
	return {
		id: licenseId,
		category,
		state: stateOf(view.state),
		startsAt,
		endsAt,
		cost: costOf(view.cost),
		comment: textOf(view.comment, MAX_TEXT),
		grantedByName: textOf(view.grantedByName, MAX_NAME),
		createdAt: readInstant(view.createdAt),
		revokedAt: readInstant(view.revokedAt),
		revokedReason: textOf(view.revokedReason, MAX_TEXT),
		replaced: typeof view.replacedByLicenseId === 'string' && isUuid(view.replacedByLicenseId)
	};
}

/**
 * One category. 🔴 A licence in force the page cannot read is a broken answer, never «no licence»: a renewal would start
 * today over one that still runs. So is a newest id that is no id (the write's lock). An older one unread is left out.
 */
function mapCategory(
	view: unknown,
	category: StaffLicenseCategory
): StaffLicenseCategoryFacts | null {
	if (!isRecord(view) || !Array.isArray(view.history)) return null;
	const current = mapStaffLicense(view.current, category);
	const next = mapStaffLicense(view.next, category);
	if ((view.current ?? null) !== null && !current) return null;
	if ((view.next ?? null) !== null && !next) return null;
	const latest = view.latestLicenseId ?? null;
	if (latest !== null && (typeof latest !== 'string' || !isUuid(latest))) return null;
	const seen = new Set([current?.id, next?.id]);
	const history = view.history.slice(0, MAX_HISTORY).flatMap((entry) => {
		const license = mapStaffLicense(entry, category);
		if (!license || seen.has(license.id)) return [];
		seen.add(license.id);
		return [license];
	});
	return { category, current, next, history, latestLicenseId: latest };
}

/** Screen 147: the doctor's licences; `null` unless BOTH categories are there and whole. */
export function mapStaffLicenses(view: unknown): StaffLicensesFacts | null {
	if (!isRecord(view) || !Array.isArray(view.categories)) return null;
	const { categories } = view;
	const read = (category: StaffLicenseCategory) =>
		mapCategory(
			categories.find((entry) => isRecord(entry) && entry.category === category),
			category
		);
	const MARKETPLACE = read('MARKETPLACE');
	const PAYMENTS = read('PAYMENTS');
	return MARKETPLACE && PAYMENTS ? { MARKETPLACE, PAYMENTS } : null;
}

/** The quote of exactly the licences asked for, in the page's order; `null` when one of them is missing or unread. */
export function mapStaffLicenseQuote(
	view: unknown,
	asked: readonly StaffLicenseCategory[]
): StaffLicenseQuoteFacts | null {
	if (!isRecord(view) || !Array.isArray(view.items)) return null;
	const { items } = view;
	const lines = asked.flatMap((category): StaffLicenseQuoteItem[] => {
		const entry = items.find((item) => isRecord(item) && item.category === category);
		if (!isRecord(entry)) return [];
		const startsAt = readInstant(entry.startsAt);
		const endsAt = readInstant(entry.endsAt);
		if (!startsAt || !endsAt || (entry.action !== 'new' && entry.action !== 'renew')) return [];
		return [{ category, action: entry.action, startsAt, endsAt }];
	});
	return lines.length === asked.length && lines.length > 0 ? { items: lines } : null;
}

/** 🔴 U-65.6 (mass assignment): one licence as the contract writes it — a `cost` only when one was written. */
export function toStaffLicenseItemBody(item: StaffLicenseItem) {
	return {
		category: item.category,
		term: 'months' in item.term ? { months: item.term.months } : { until: item.term.until },
		...(item.cost === null ? {} : { cost: item.cost }),
		basedOnLicenseId: item.basedOnLicenseId
	};
}
