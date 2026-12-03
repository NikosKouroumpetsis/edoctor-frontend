import { ApiError } from '$shared/lib/http';

/**
 * 🔴 D-W61-2G: why a write of the till's settings was refused, a closed list — the session ended (`401`), the tax number is
 * locked by a doctor's registration (`USER_LOCKED`), the server's check of a field (`422`, the validator's `EC422`), a
 * licence of the till that does not allow it (`403`: ended, or none), too many writes (`429`, `erp-settings-write`), or
 * anything else (no network, an answer of nobody's).
 */
export type TillWriteFailure =
	| 'session'
	| 'locked'
	| 'invalid'
	| 'forbidden'
	| 'rate-limited'
	| 'unknown';

// The backend's code of a tax number that a doctor's registration holds (`w61-b2` §8: 403 `USER_LOCKED`).
const LOCKED_CODES = ['USER_LOCKED'];

/** 🔴 D-W61-2G (`w61-b2` §8 «Κωδικοί άρνησης»): a refusal read by its code first, then by its status. */
export function readTillWriteFailure(error: unknown): TillWriteFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (LOCKED_CODES.includes(error.errorCode ?? '')) return 'locked';
	if (error.status === 401) return 'session';
	if (error.status === 429) return 'rate-limited';
	if (error.status === 422) return 'invalid';
	if (error.status === 403) return 'forbidden';
	return 'unknown';
}

/** A read's refusal that is an answer (asking again changes nothing): the session, the licence, nothing there. */
export function isFinalTillRefusal(error: unknown): boolean {
	return error instanceof ApiError && [401, 403, 404].includes(error.status);
}

/**
 * 🔴 D-W61-38 (`w61-b3` §8 «Κωδικοί άρνησης»): why a write of «Έδρα και ιατρεία» was refused, a closed list — another office
 * holds the number (`code-taken`), the seat cannot lose its till while another office has one (`seat`), a payment is in
 * progress at the office (`checkout`), the office already has a till (`exists`), there is no «Στοιχεία επιχείρησης» yet
 * (`no-issuer`), the office has no till any more (`gone`), and the till's settings' own refusals.
 */
export type TillBranchFailure =
	| 'code-taken'
	| 'seat'
	| 'checkout'
	| 'exists'
	| 'no-issuer'
	| 'gone'
	| TillWriteFailure;

// The server writes the code of a 409 as a prefix of its words («Already exist: ISSUER_BRANCH_CODE_TAKEN: …»): a code
// counts only there, at the start of the words or after one «: », never inside a sentence.
const prefixed = (message: string, code: string) =>
	new RegExp(`(?:^|: )${code}(?::|$)`, 'u').test(message);
const OFFICE_TAKEN = 'ERP issuer branch already exists for office.';
const NO_ISSUER = /^(?:[^:]+: )?ERP issuer must exist before\b/u;

/**
 * 🔴 D-W61-4G · D-W61-4H (`w61-b4` «Κωδικοί άρνησης»): why a live write of screen 101 was refused, a closed list — the
 * provider or the registry did not accept the details (`refused`: `ESP_CREDENTIALS_INVALID` / `GSIS_CREDENTIALS_INVALID`,
 * 422), it did not answer and nothing changed (`down`: `PROVIDER_UNAVAILABLE` / `REGISTRY_UNAVAILABLE`, 502), half an API
 * user (`api-pair`, 422), the row went meanwhile (`gone`, 404), one is there already (`exists`, 409), and the till's
 * settings' own refusals (the session, the licence, too many, any other).
 */
export type TillLiveFailure =
	| 'refused'
	| 'down'
	| 'api-pair'
	| 'gone'
	| 'exists'
	| TillWriteFailure;

/** Which account a live write tried: the provider's or the AADE registry's. */
export type TillLiveArea = 'provider' | 'registry';

const LIVE_CODES: Record<TillLiveArea, { refused: string; down: string }> = {
	provider: { refused: 'ESP_CREDENTIALS_INVALID', down: 'PROVIDER_UNAVAILABLE' },
	registry: { refused: 'GSIS_CREDENTIALS_INVALID', down: 'REGISTRY_UNAVAILABLE' }
};
// The server's words of a half API user (`toParochosLoginRequest`, a 422): read only as this one fact, never shown.
const API_PAIR = /\bapiUserName and apiLoginCode\b/u;

/**
 * 🔴 D-W61-4G: a refused live write by the CODE the server writes as a prefix of its words («Validation Error:
 * ESP_CREDENTIALS_INVALID: status 401») and its status — a code inside a sentence, or under another status, does not count.
 */
export function readTillLiveFailure(error: unknown, area: TillLiveArea): TillLiveFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const words = error.message;
	const codes = LIVE_CODES[area];
	if (error.status === 422 && prefixed(words, codes.refused)) return 'refused';
	if (error.status === 502 && prefixed(words, codes.down)) return 'down';
	if (error.status === 422 && API_PAIR.test(words)) return 'api-pair';
	if (error.status === 404) return 'gone';
	if (error.status === 409) return 'exists';
	return readTillWriteFailure(error);
}

/**
 * 🔴 D-W61-53 / 54 (`w61-b5` «Κωδικοί άρνησης»): why a write of «Σειρές παραστατικών» was refused, a closed list — a credit
 * series cannot open «Νέα απόδειξη» (`credit`, 422 `SERIES_START_CREDIT`), the series was archived meanwhile (`archived`,
 * 422 `SERIES_ARCHIVED`), another start was written at the same moment (`raced`, 409 `SERIES_START_TAKEN`), an active
 * series took its name or abbreviation (`name-taken`, 409 `SERIES_NAME_TAKEN`), the series or the office's till is no
 * longer there (`gone`, 404), and the till's settings' own refusals (the session, the licence, too many, any other).
 */
export type TillSeriesFailure =
	| 'credit'
	| 'archived'
	| 'raced'
	| 'name-taken'
	| 'gone'
	| TillSeriesPageFailure
	| TillWriteFailure;

/**
 * 🔴 D-W61-6F (`w61-b6` «Κωδικοί άρνησης», screen 103): the refusals of one series' writes — a document was issued meanwhile
 * and the name and the start number locked (`series-locked`, 409 `SERIES_LOCKED`), a card payment holds one of its numbers
 * (`busy`, 409 `SERIES_BUSY`), it issued a document so it is never deleted (`has-documents`, 409 `SERIES_HAS_DOCUMENTS`),
 * another «Προεπιλογή» was written at the same moment (`default-raced`, 409 `SERIES_DEFAULT_TAKEN`), its kind or its office
 * never changes (`kind-locked`, `office-locked`, 422), it carries no taxes (`taxes-refused`, 422
 * `SERIES_TAXES_NOT_ALLOWED`), a tax's code the catalogue no longer has (`tax-category`, 422) and a threshold that is not
 * above 0 (`threshold`, 422).
 */
export type TillSeriesPageFailure =
	| 'series-locked'
	| 'busy'
	| 'has-documents'
	| 'default-raced'
	| 'kind-locked'
	| 'office-locked'
	| 'taxes-refused'
	| 'tax-category'
	| 'threshold';

// The 409 codes of screen 103 (`w61-b6`), each the prefix of the server's words.
const SERIES_CONFLICTS: [string, TillSeriesPageFailure][] = [
	['SERIES_LOCKED', 'series-locked'],
	['SERIES_BUSY', 'busy'],
	['SERIES_HAS_DOCUMENTS', 'has-documents'],
	['SERIES_DEFAULT_TAKEN', 'default-raced']
];
// The 422 codes of screen 103, each the prefix of the server's words (after «Validation Error: …: »).
const SERIES_REFUSALS: [string, TillSeriesPageFailure][] = [
	['SERIES_KIND_LOCKED', 'kind-locked'],
	['SERIES_OFFICE_LOCKED', 'office-locked'],
	['SERIES_TAXES_NOT_ALLOWED', 'taxes-refused']
];
// The server's words of a tax's refused field (`document-series-tax/Policy.ts`): read only as these facts, never shown.
const THRESHOLD_FIELD = /\bthresholdGrossAmountInCents\b/u;
const TAX_CATEGORY_FIELD = /\btaxCategory\b/u;

/**
 * 🔴 D-W61-53 / 54 · D-W61-6F: a refused write of a series by the CODE the server writes as a prefix of its words, and its
 * status; the two fields of a tax by their name in the server's words under a 422 (never shown).
 */
export function readTillSeriesFailure(error: unknown): TillSeriesFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const words = error.message;
	if (error.status === 422 && prefixed(words, 'SERIES_START_CREDIT')) return 'credit';
	if (error.status === 422 && prefixed(words, 'SERIES_ARCHIVED')) return 'archived';
	if (error.status === 409 && prefixed(words, 'SERIES_START_TAKEN')) return 'raced';
	if (error.status === 409 && prefixed(words, 'SERIES_NAME_TAKEN')) return 'name-taken';
	if (error.status === 409) {
		const conflict = SERIES_CONFLICTS.find(([code]) => prefixed(words, code));
		if (conflict) return conflict[1];
	}
	if (error.status === 422) {
		const refusal = SERIES_REFUSALS.find(([code]) => prefixed(words, code));
		if (refusal) return refusal[1];
		if (THRESHOLD_FIELD.test(words)) return 'threshold';
		if (TAX_CATEGORY_FIELD.test(words)) return 'tax-category';
	}
	if (error.status === 404) return 'gone';
	return readTillWriteFailure(error);
}

/**
 * 🔴 D-W61-7D (`w61-b7` «Κωδικοί άρνησης», screen 104): why a write of «Είδη και τιμές» was refused, a closed list — the
 * item is not the doctor's any more, or never was (`gone`, 404 of «Επαναφορά»), and the till's settings' own refusals (the
 * session, the licence, too many, any other). The server's words are never read for more.
 */
export type TillItemsFailure = 'gone' | TillWriteFailure;

/** 🔴 D-W61-7D: a refused write of an item by its status, then the till's settings' rules. */
export function readTillItemsFailure(error: unknown): TillItemsFailure {
	if (error instanceof ApiError && error.status === 404) return 'gone';
	return readTillWriteFailure(error);
}

/**
 * 🔴 D-W61-8A (`w61-b8` «Κωδικοί άρνησης», screen 105): why a write of «Το είδος» was refused, a closed list — the service
 * of the profile named is not the doctor's any more (`service-gone`, 404 `ITEM_SERVICE_NOT_FOUND`), the item is not his any
 * more or is archived (`gone`, 404), goods were tied to a service (`link-type`, 422 `ITEM_LINK_REQUIRES_SERVICE`), VAT
 * under «Απαλλαγή από ΦΠΑ σε όλα» (`vat-regime`, 422 `ITEM_VAT_IN_EXEMPT_REGIME`), and the till's settings' own refusals
 * (a field the server's check refused, the session, the licence, too many, any other). Never shown in the server's words.
 */
export type TillItemFormFailure = 'service-gone' | 'link-type' | 'vat-regime' | TillItemsFailure;

/** 🔴 D-W61-8A: a refused write of an item by the CODE the server writes as a prefix of its words, then by its status. */
export function readTillItemFormFailure(error: unknown): TillItemFormFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const words = error.message;
	if (error.status === 404 && prefixed(words, 'ITEM_SERVICE_NOT_FOUND')) return 'service-gone';
	if (error.status === 422 && prefixed(words, 'ITEM_LINK_REQUIRES_SERVICE')) return 'link-type';
	if (error.status === 422 && prefixed(words, 'ITEM_VAT_IN_EXEMPT_REGIME')) return 'vat-regime';
	return readTillItemsFailure(error);
}

/**
 * 🔴 D-W61-95 (`w61-b9` «Κωδικοί άρνησης», screen 106): why «Δημιουργία {ν} ειδών» was refused, a closed list — something
 * changed meanwhile (`changed`: a service took an item, 409 `ITEM_SERVICE_TAKEN`; a service left the profile, 404
 * `ITEM_SERVICE_NOT_FOUND`; a reason sent where the scheme no longer asks one, 422 `ITEM_EXEMPTION_NOT_ALLOWED`), the
 * scheme «Απαλλαγή από ΦΠΑ σε όλα» wants a reason or refuses VAT (`vat-regime`, 422 `ITEM_EXEMPTION_REQUIRED` /
 * `ITEM_VAT_IN_EXEMPT_REGIME`), and the till's settings' own refusals (a field the server's check refused, the session,
 * the licence, too many, any other). Never shown in the server's words.
 */
export type TillFromServicesFailure = 'changed' | 'vat-regime' | TillWriteFailure;

// The codes of «Από τις υπηρεσίες μου», each the prefix of the server's words, under its status.
const FROM_SERVICES_CODES: [number, string, TillFromServicesFailure][] = [
	[409, 'ITEM_SERVICE_TAKEN', 'changed'],
	[404, 'ITEM_SERVICE_NOT_FOUND', 'changed'],
	[422, 'ITEM_EXEMPTION_NOT_ALLOWED', 'changed'],
	[422, 'ITEM_EXEMPTION_REQUIRED', 'vat-regime'],
	[422, 'ITEM_VAT_IN_EXEMPT_REGIME', 'vat-regime']
];

/** 🔴 D-W61-95: a refused «Δημιουργία {ν} ειδών» by the CODE the server writes as a prefix of its words, then its status. */
export function readTillFromServicesFailure(error: unknown): TillFromServicesFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const words = error.message;
	const found = FROM_SERVICES_CODES.find(
		([status, code]) => error.status === status && prefixed(words, code)
	);
	if (found) return found[2];
	if (error.status === 404 || error.status === 409) return 'changed';
	return readTillWriteFailure(error);
}

/** 🔴 D-W61-38: a refused write of an office's till, by the codes of its `409`, then the till's settings' rules. */
export function readTillBranchFailure(error: unknown): TillBranchFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const words = error.message;
	if (error.status === 409) {
		if (prefixed(words, 'ISSUER_BRANCH_CODE_TAKEN')) return 'code-taken';
		if (prefixed(words, 'ISSUER_BRANCH_IS_HQ')) return 'seat';
		if (prefixed(words, 'ISSUER_BRANCH_CHECKOUT_IN_PROGRESS')) return 'checkout';
		if (words.endsWith(OFFICE_TAKEN)) return 'exists';
	}
	if (error.status === 422 && NO_ISSUER.test(words)) return 'no-issuer';
	if (error.status === 404) return 'gone';
	return readTillWriteFailure(error);
}

/**
 * 🔴 D-W61-A1 (`w61-b10` «Κωδικοί άρνησης», screen 97): why «Έτοιμα είδη» with the doctor's choice was refused, a closed list
 * — the scheme «Απαλλαγή από ΦΠΑ σε όλα» leaves the chosen (or priced) items out, or every one (`vat-regime`, 422
 * `ITEM_CATALOGUE_CODE_EXCLUDED` / `ITEM_VAT_IN_EXEMPT_REGIME`), and the till's settings' own refusals (a field the server's
 * check refused, the session, the licence, too many, any other). Never shown in the server's words.
 */
export type TillSeedFailure = 'vat-regime' | TillWriteFailure;

/** 🔴 D-W61-A1: a refused «Έτοιμα είδη» by the CODE the server writes as a prefix of its words, then its status. */
export function readTillSeedFailure(error: unknown): TillSeedFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const words = error.message;
	if (
		error.status === 422 &&
		(prefixed(words, 'ITEM_CATALOGUE_CODE_EXCLUDED') ||
			prefixed(words, 'ITEM_VAT_IN_EXEMPT_REGIME'))
	) {
		return 'vat-regime';
	}
	return readTillWriteFailure(error);
}

/**
 * 🔴 D-W61-A2 (`w61-b10` «Κωδικοί άρνησης», screen 97): why an office's menu of payment was refused, a closed list — no way
 * switched on at a visible place (`none-offered`, 422 `PAYMENT_METHODS_NONE_OFFERED`), a way twice or two at one place
 * (`changed`, 409: what the page sent no longer fits what is stored), and the till's settings' own refusals.
 */
export type TillPaymentMethodsFailure = 'none-offered' | 'changed' | TillWriteFailure;

/** 🔴 D-W61-A2: a refused menu by the CODE the server writes as a prefix of its words, then its status. */
export function readTillPaymentMethodsFailure(error: unknown): TillPaymentMethodsFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 422 && prefixed(error.message, 'PAYMENT_METHODS_NONE_OFFERED')) {
		return 'none-offered';
	}
	if (error.status === 409) return 'changed';
	return readTillWriteFailure(error);
}
