import type {
	TillIssuerChange,
	TillIssuerCreateBody,
	TillIssuerFacts,
	TillIssuerInput,
	TillIssuerUpdateBody,
	TillIssuerView,
	TillRegistryLookup,
	TillRegistryLookupView,
	TillVatRegime
} from './types';

// The server's bounds (`erp-issuer` policy and schema, `w61-b2` §1): a name or an activity of 255, a phone of 32, the nine
// digits of a tax number; a longer word is a broken answer, never something the page draws.
const MAX_TEXT = 255;
const MAX_PHONE = 32;
const TAX_NUMBER = /^\d{1,9}$/u;
const REGIMES: readonly TillVatRegime[] = ['standard', 'reduced', 'zero'];

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A trimmed word within its bound, else none. */
function text(value: unknown, max: number): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= max ? read : null;
}

/**
 * 🔴 U-65.6 · D-W61-2G: the issuer's root field by field — without a business name, a tax number of digits, an activity
 * and a regime of the three it is no root (`null`, a broken answer); a phone past its bound is none.
 */
export function mapTillIssuer(view: TillIssuerView | null | undefined): TillIssuerFacts | null {
	const root = record(view);
	if (!root) return null;
	const businessName = text(root.businessName, MAX_TEXT);
	const taxNumber = text(root.taxNumber, MAX_TEXT);
	const activity = text(root.jobTitle, MAX_TEXT);
	const regime = REGIMES.find((word) => word === root.vatCategory);
	if (!businessName || !taxNumber || !TAX_NUMBER.test(taxNumber) || !activity || !regime) {
		return null;
	}
	// 🔴 D-W61-47: the registry's tax office only when the server keeps one (the facts of a root without it are as before).
	const registryTaxOffice = text(root.registryTaxOffice, MAX_TEXT);
	return {
		businessName,
		taxNumber,
		activity,
		regime,
		phone: text(root.telephoneNumber, MAX_PHONE),
		...(registryTaxOffice ? { registryTaxOffice } : {})
	};
}

/**
 * 🔴 D-W61-22: the first write — every field, in the contract's words; an empty phone is none. 🔴 D-W61-4K: the registry's
 * tax office only when «Συμπλήρωση από το μητρώο» brought one.
 */
export function toTillIssuerCreateBody(input: TillIssuerInput): TillIssuerCreateBody {
	return {
		businessName: input.businessName,
		taxNumber: input.taxNumber,
		jobTitle: input.activity,
		vatCategory: input.regime,
		telephoneNumber: input.phone || null,
		...(input.registryTaxOffice ? { registryTaxOffice: input.registryTaxOffice } : {})
	};
}

/** 🔴 D-W61-22: a later write — only the fields the change names (`phone: null` empties it on the server). */
export function toTillIssuerUpdateBody(change: TillIssuerChange): TillIssuerUpdateBody {
	return {
		...(change.businessName !== undefined ? { businessName: change.businessName } : {}),
		...(change.taxNumber !== undefined ? { taxNumber: change.taxNumber } : {}),
		...(change.activity !== undefined ? { jobTitle: change.activity } : {}),
		...(change.regime !== undefined ? { vatCategory: change.regime } : {}),
		...(change.phone !== undefined ? { telephoneNumber: change.phone || null } : {}),
		...(change.registryTaxOffice ? { registryTaxOffice: change.registryTaxOffice } : {})
	};
}

// The server's codes of a lookup that is no business (`GsisLookupErrorCode`): «none stored», «no longer accepted», «no
// active business»; every other code — a limit, a block, the network, an answer of no use — is «does not answer».
const LOOKUP_OUTCOMES: Readonly<Record<string, TillRegistryLookup['kind']>> = {
	CREDENTIALS_MISSING: 'missing',
	CREDENTIALS_REFUSED: 'refused',
	TAX_NUMBER_NOT_FOUND: 'not-found',
	INACTIVE_TAX_NUMBER: 'not-found'
};

/**
 * 🔴 D-W61-46 · U-65.6: the lookup's answer read against the closed list — a found business by its words within their
 * bounds (the server's own words of a failure never reach the page); a «found» with neither a name nor an activity is of
 * no use (`unavailable`).
 */
export function mapTillRegistryLookup(
	view: TillRegistryLookupView | null | undefined
): TillRegistryLookup {
	const answer = record(view);
	if (!answer) return { kind: 'unavailable' };
	if (answer.success === true) {
		const trader = record(answer.trader) ?? {};
		const businessName = text(trader.name, MAX_TEXT);
		const activity = text(trader.jobTitle, MAX_TEXT);
		if (!businessName && !activity) return { kind: 'unavailable' };
		return { kind: 'found', businessName, activity, taxOffice: text(trader.taxOffice, MAX_TEXT) };
	}
	const code = typeof answer.errorCode === 'string' ? answer.errorCode : '';
	const kind = Object.hasOwn(LOOKUP_OUTCOMES, code) ? LOOKUP_OUTCOMES[code] : 'unavailable';
	return { kind } as TillRegistryLookup;
}
