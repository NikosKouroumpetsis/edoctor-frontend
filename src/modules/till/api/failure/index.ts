import { isUuid } from '$shared/lib/ids';
import { ApiError } from '$shared/lib/http';
import type { TillSaleDeliveryRefusal } from '$modules/till/api/cart';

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
 * switched on at a visible place (`none-offered`, 422 `PAYMENT_METHODS_NONE_OFFERED`; 🔴 D-W62-10: none that WORKS, e.g. a
 * card without a terminal), a way twice or two at one place (`changed`, 409: what the page sent no longer fits what is
 * stored), 🔴 (D-W62-14, screen 120) an office that is not there for the doctor any more (`gone`, 404), and the till's
 * settings' own refusals.
 */
export type TillPaymentMethodsFailure = 'none-offered' | 'changed' | 'gone' | TillWriteFailure;

/** 🔴 D-W61-A2: a refused menu by the CODE the server writes as a prefix of its words, then its status. */
export function readTillPaymentMethodsFailure(error: unknown): TillPaymentMethodsFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 422 && prefixed(error.message, 'PAYMENT_METHODS_NONE_OFFERED')) {
		return 'none-offered';
	}
	if (error.status === 409) return 'changed';
	if (error.status === 404) return 'gone';
	return readTillWriteFailure(error);
}

/**
 * 🔴 D-W62-42 · D-W62-48 (`w62-b4` §6 «Κωδικοί άρνησης», screen 118): why «Επαναφορά» of a business was refused, a closed
 * list — an active business holds the same tax number or the same patient (`taken`, 409: the server's rule «one per
 * doctor»), it is not the doctor's any more or never was (`gone`, 404), and the till's settings' own refusals (a field the
 * server's check refused, the session, the licence ended, too many, any other). Read by the status alone: the server's
 * words are never read, never shown.
 */
export type TillCustomersFailure = 'taken' | 'gone' | TillWriteFailure;

/** 🔴 D-W62-42: a refused «Επαναφορά» by its status, then the till's settings' rules. */
export function readTillCustomersFailure(error: unknown): TillCustomersFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 409) return 'taken';
	if (error.status === 404) return 'gone';
	return readTillWriteFailure(error);
}

/**
 * 🔴 D-W62-51 … 54 (`w62-b5` §2 «Κωδικοί», screen 119): why a write of «Ο πελάτης» was refused, a closed list — the
 * registry's receipt is no longer good (`receipt`: `…_RECEIPT_INVALID` / `…_RECEIPT_EXPIRED`, 409), a detail the registry
 * checked or the identity cannot change (`locked`: `…_REGISTRY_FIELDS_LOCKED` 409, `…_IDENTITY_LOCKED` 422 — the business
 * changed meanwhile), the patient is not the doctor's (`patient-gone`, 404 `…_PATIENT_NOT_FOUND`) or the business is abroad
 * (`abroad`, 422), the patient or the tax number is another active business's (`taken`, 409: the rule «one per doctor»), the
 * business is not there for the doctor (`gone`, 404), and the till's settings' own refusals. The CODE counts only as the
 * prefix the server writes; the server's words are never shown.
 */
export type TillCustomerFailure =
	| 'receipt'
	| 'locked-fields'
	| 'patient-gone'
	| 'abroad'
	| 'taken'
	| 'gone'
	| TillWriteFailure;

const CUSTOMER_CODES: [string, TillCustomerFailure][] = [
	['ERP_TRADER_REGISTRY_RECEIPT_INVALID', 'receipt'],
	['ERP_TRADER_REGISTRY_RECEIPT_EXPIRED', 'receipt'],
	['ERP_TRADER_REGISTRY_FIELDS_LOCKED', 'locked-fields'],
	['ERP_TRADER_IDENTITY_LOCKED', 'locked-fields'],
	['ERP_TRADER_PATIENT_NOT_FOUND', 'patient-gone'],
	['ERP_TRADER_PATIENT_LINK_OUTSIDE_GREECE', 'abroad']
];

/** 🔴 D-W62-51 … 54: a refused write of «Ο πελάτης» by the CODE the server writes as a prefix, then by its status. */
export function readTillCustomerFailure(error: unknown): TillCustomerFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const known = CUSTOMER_CODES.find(([code]) => prefixed(error.message, code));
	if (known && [404, 409, 422].includes(error.status)) return known[1];
	if (error.status === 409) return 'taken';
	if (error.status === 404) return 'gone';
	return readTillWriteFailure(error);
}

/**
 * 🔴 D-W62-54 (`w62-b5` §2): the business that already holds a new tax number — the server's `409` names it in its
 * `details` (`traderId`, a server id; `archived: true` for an archived one); `null` for any other refusal, or a `details`
 * that names no id of the server's.
 */
export function readTillCustomerHolder(
	error: unknown
): { traderId: string; archived: boolean } | null {
	if (!(error instanceof ApiError) || error.status !== 409) return null;
	const traderId = error.details?.traderId;
	if (typeof traderId !== 'string' || !isUuid(traderId)) return null;
	return { traderId, archived: error.details?.archived === true };
}

/**
 * 🔴 D-W62-A3 (`w62-b10` §2): a registry's receipt the server no longer takes — another doctor's, unknown or expired
 * (409 `ERP_TRADER_REGISTRY_RECEIPT_INVALID` / `_EXPIRED`); the tax number is searched again.
 */
export function isTillRegistryReceiptRefusal(error: unknown): boolean {
	return (
		error instanceof ApiError &&
		error.status === 409 &&
		(prefixed(error.message, 'ERP_TRADER_REGISTRY_RECEIPT_INVALID') ||
			prefixed(error.message, 'ERP_TRADER_REGISTRY_RECEIPT_EXPIRED'))
	);
}

/**
 * 🔴 D-W62-27 / 28 (`w62-b2` §5 «Κωδικοί άρνησης», screen 121): why a write of «Τερματικά καρτών» was refused, a closed list
 * — the device, its card or the stored row is not there any more (`gone`, 404: another device took the card off, nothing
 * stored yet), something changed meanwhile (`changed`: an account already there, 409; a provider the office no longer
 * has, 422 `IRIS_PROVIDER_NOT_IN_OFFICE`), and the till's settings' own refusals (a field the server's check refused, the
 * session, the licence, too many, any other). Never shown in the server's words.
 */
export type TillTerminalsFailure = 'gone' | 'changed' | TillWriteFailure;

/** 🔴 D-W62-28: a refused write of 121 by the CODE the server writes as a prefix of its words, then by its status. */
export function readTillTerminalsFailure(error: unknown): TillTerminalsFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 422 && prefixed(error.message, 'IRIS_PROVIDER_NOT_IN_OFFICE')) {
		return 'changed';
	}
	if (error.status === 409) return 'changed';
	if (error.status === 404) return 'gone';
	return readTillWriteFailure(error);
}

// 🔴 D-W62-30 … 35 (`w62-b3` §5): the server writes a WebECR refusal's code inside its words («Validation Error: …»,
// «Already exist: …», «…_UNDECIDED:<id>»); a code counts only as a whole word, never as a part of a longer one.
const names = (message: string, code: string) =>
	new RegExp(`(?:^|[^A-Z0-9_])${code}(?![A-Z0-9_])`, 'u').test(message);

/**
 * 🔴 D-W62-30 … 35 (`w62-b3` §5 «Κωδικοί άρνησης», screen 122): why a write of a WebECR terminal was refused, a closed list
 * — the TID as written (`tid-required` / `tid-spaces` / `tid-characters` / `tid-length`, 422 `WEBECR_TID_*`), the same
 * terminal is there already (`exists`, 409 `WEBECR_TERMINAL_ALREADY_EXISTS`), it was activated meanwhile (`activated`, 409
 * `WEBECR_ALREADY_PROVISIONED`), its last office (`last-office`, 409 `WEBECR_TERMINAL_LAST_OFFICE`), a payment on it waits
 * for a decision (`undecided`, 409 `WEBECR_TERMINAL_PAYMENT_UNDECIDED`), it is not there any more (`gone`: 404, or archived
 * meanwhile, 422 `WEBECR_TERMINAL_DISABLED`), and the till's settings' own refusals. Never shown in the server's words.
 */
export type TillWebEcrFailure =
	| 'tid-required'
	| 'tid-spaces'
	| 'tid-characters'
	| 'tid-length'
	| 'exists'
	| 'activated'
	| 'last-office'
	| 'undecided'
	| 'gone'
	| TillWriteFailure;

const WEBECR_CODES: [number, string, TillWebEcrFailure][] = [
	[422, 'WEBECR_TID_REQUIRED', 'tid-required'],
	[422, 'WEBECR_TID_SPACES', 'tid-spaces'],
	[422, 'WEBECR_TID_CHARACTERS', 'tid-characters'],
	[422, 'WEBECR_TID_LENGTH', 'tid-length'],
	[422, 'WEBECR_TERMINAL_DISABLED', 'gone'],
	[409, 'WEBECR_TERMINAL_ALREADY_EXISTS', 'exists'],
	[409, 'WEBECR_ALREADY_PROVISIONED', 'activated'],
	[409, 'WEBECR_TERMINAL_LAST_OFFICE', 'last-office'],
	[409, 'WEBECR_TERMINAL_PAYMENT_UNDECIDED', 'undecided']
];

/** 🔴 D-W62-30 … 35: a refused write of 122 by the CODE the server writes in its words, then by its status. */
export function readTillWebEcrFailure(error: unknown): TillWebEcrFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const coded = WEBECR_CODES.find(
		([status, code]) => error.status === status && names(error.message, code)
	);
	if (coded) return coded[2];
	if (error.status === 404) return 'gone';
	return readTillWriteFailure(error);
}

/**
 * 🔴 D-W62-39 · D-129 Α5 (`w62-b3` §5, the server's `PROVISION_FAILURE_CODE`, screen 122 «Ενεργοποίηση»): why the bank did
 * not take the code, a closed list — the code is not valid (`code`, 422 `WEBECR_INVALID_AUTH_CODE`), the bank finds no
 * terminal with this TID (`not-found`, 404 `WEBECR_TERMINAL_NOT_IN_NSP`), the bank answered that this terminal is closed to
 * the account (`closed`, 502 `WEBECR_TERMINAL_NOT_PROVISIONED` / `_KEY_INVALID` / `_KEY_MISSING` /
 * `WEBECR_PROVIDER_DATA_REQUIRED`), the bank did not answer (`no-answer`, every other 502 / 503 / 504: the key it may have
 * redeemed is kept, the same code goes on), it was activated meanwhile (`activated`, 409), it is not there any more
 * (`gone`), and the till's settings' own refusals.
 */
export type TillWebEcrActivationFailure =
	| 'code'
	| 'not-found'
	| 'closed'
	| 'no-answer'
	| 'activated'
	| 'gone'
	| TillWriteFailure;

const CLOSED_CODES = [
	'WEBECR_TERMINAL_NOT_PROVISIONED',
	'WEBECR_TERMINAL_KEY_INVALID',
	'WEBECR_TERMINAL_KEY_MISSING',
	'WEBECR_PROVIDER_DATA_REQUIRED'
];

/** 🔴 D-W62-39: a refused activation by the CODE the server writes in its words, then by its status. */
export function readTillWebEcrActivationFailure(error: unknown): TillWebEcrActivationFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const { status, message } = error;
	if (status === 422 && names(message, 'WEBECR_INVALID_AUTH_CODE')) return 'code';
	if (status === 404 && names(message, 'WEBECR_TERMINAL_NOT_IN_NSP')) return 'not-found';
	if (status === 502 && CLOSED_CODES.some((code) => names(message, code))) return 'closed';
	if ([502, 503, 504].includes(status)) return 'no-answer';
	if (status === 409) return 'activated';
	if (status === 404 || (status === 422 && names(message, 'WEBECR_TERMINAL_DISABLED'))) {
		return 'gone';
	}
	return readTillWriteFailure(error);
}

export type TillSaleFailure = 'changed' | 'gone' | TillWriteFailure;

/**
 * 🔴 D-W62-69 (`w62-b6` §2, screen 107): a refused write of the receipt by its status alone — another device changed it
 * (`changed`, 409 of `expectedVersion`), not there for the doctor (`gone`, 404), then the till's settings' rules (422, the
 * session, the licence, 429 of `erp-cart-write`); the server's words are never read.
 */
export function readTillSaleFailure(error: unknown): TillSaleFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 409) return 'changed';
	if (error.status === 404) return 'gone';
	return readTillWriteFailure(error);
}

/**
 * 🔴 D-W62-E1 · E7 · E8 (`w62-b14` §4, screen 115 «Στείλτε ξανά» / «Ξανά»): why a send again was refused, a closed list —
 * the session ended, the receipt (or its job, or the station) is not there for the doctor or the licence ended (`gone`),
 * too many sends (`rate-limited`, `erp-receipt-send` / `…-document`), the mobile or the email typed is none the server
 * takes (`mobile`: `doc0037`; `email`: its rule), the server's reason of the delivery's closed list (no SMS left, not
 * transmitted …), or anything else (no network, an answer of nobody's).
 */
export type TillSaleAgainFailure =
	| 'session'
	| 'gone'
	| 'rate-limited'
	| 'mobile'
	| 'email'
	| 'unknown'
	| TillSaleDeliveryRefusal;

const DELIVERY_REFUSALS: readonly TillSaleDeliveryRefusal[] = [
	'DELIVERY_METHOD_NOT_ENABLED',
	'DELIVERY_METHOD_UNAVAILABLE',
	'DELIVERY_RECIPIENT_MISSING',
	'NO_SMS_UNITS',
	'RECEIPT_NOT_TRANSMITTED',
	'RECEIPT_NOT_DELIVERABLE'
];
// The server's rule of a mobile (`ErpRuleCode.DOCUMENT_SMS_RECIPIENT_INVALID`) and of an email (`Policy.ts:310`).
const MOBILE_CODE = 'doc0037';
const EMAIL_WORDS = /\bemail address is not valid\b/u;

/** 🔴 D-W62-E1: a refused send again by its status, then by the code the server names in its words (never its text). */
export function readTillSaleAgainFailure(error: unknown): TillSaleAgainFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 401) return 'session';
	if (error.status === 403 || error.status === 404) return 'gone';
	if (error.status === 429) return 'rate-limited';
	if (error.status !== 409 && error.status !== 422) return 'unknown';
	const refusal = DELIVERY_REFUSALS.find((code) => names(error.message, code));
	if (refusal) return refusal;
	if (names(error.message, MOBILE_CODE)) return 'mobile';
	return EMAIL_WORDS.test(error.message) ? 'email' : 'unknown';
}

/**
 * 🔴 D-W64-3A (`w64-b3` §8, screen 132 «Έκδοση πιστωτικού»): why a credit note was refused, a closed list — the session
 * ended, the document is not there for the doctor or the licence ended (`gone`, 404 / 403), too many writes, the series
 * held by a card refund that did not end (`busy`, 409 `SERIES_BUSY`), the office has no credit series of the kind
 * (`no-series`, 422 `NO_CREDIT_SERIES`), the document took a credit note meanwhile or no longer takes one (`changed`: any
 * other 409, a 422 of the document's own rule), the server's reason of the delivery's closed list, a mobile or an email
 * typed that the server refuses, or anything else (no network, an answer of nobody's). The server's words are never shown.
 */
export type TillCreditFailure =
	| 'session'
	| 'gone'
	| 'rate-limited'
	| 'busy'
	| 'no-series'
	| 'changed'
	| 'mobile'
	| 'email'
	| 'unknown'
	| TillSaleDeliveryRefusal;

/** 🔴 D-W64-3A: a refused credit note by its status, then by the code the server names in its words (never its text). */
export function readTillCreditFailure(error: unknown): TillCreditFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 401) return 'session';
	if (error.status === 403 || error.status === 404) return 'gone';
	if (error.status === 429) return 'rate-limited';
	if (error.status === 409) return names(error.message, 'SERIES_BUSY') ? 'busy' : 'changed';
	if (error.status !== 422) return 'unknown';
	if (names(error.message, 'NO_CREDIT_SERIES')) return 'no-series';
	const refusal = DELIVERY_REFUSALS.find((code) => names(error.message, code));
	if (refusal) return refusal;
	if (names(error.message, MOBILE_CODE)) return 'mobile';
	return EMAIL_WORDS.test(error.message) ? 'email' : 'changed';
}

/**
 * 🔴 D-W64-44 (`w64-b4` §8, screen 133 «Μετρητά αντί για κάρτα»): why the credit note in cash was refused, a closed list —
 * the session ended, the payment is not there for the doctor, is no refund or the licence ended (`gone`: 404 / 403, 409
 * `CASH_INSTEAD_NOT_A_REFUND`), too many writes, the device opened the refund meanwhile (`opened`, 409
 * `CASH_INSTEAD_REFUND_OPENED`), the refund was done meanwhile (`done`, 409 `CASH_INSTEAD_REFUND_DONE`), any other 409 / 422
 * (`changed`), or anything else (no network, an answer of nobody's). The server's words are never shown.
 */
export type TillRefundCashFailure =
	| 'session'
	| 'gone'
	| 'rate-limited'
	| 'opened'
	| 'done'
	| 'changed'
	| 'unknown';

/** 🔴 D-W64-44: a refused «Μετρητά αντί για κάρτα» by its status, then by the code the server names in its words. */
export function readTillRefundCashFailure(error: unknown): TillRefundCashFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 401) return 'session';
	if (error.status === 403 || error.status === 404) return 'gone';
	if (error.status === 429) return 'rate-limited';
	if (error.status === 409) {
		if (names(error.message, 'CASH_INSTEAD_NOT_A_REFUND')) return 'gone';
		if (names(error.message, 'CASH_INSTEAD_REFUND_OPENED')) return 'opened';
		if (names(error.message, 'CASH_INSTEAD_REFUND_DONE')) return 'done';
		return 'changed';
	}
	return error.status === 422 ? 'changed' : 'unknown';
}

/**
 * 🔴 D-W64-51 … 55 (`w64-b5` §8, screen 134 «Διόρθωση»): why a correction or a cancel was refused, a closed list — the
 * session ended, the document is not there for the doctor or the licence ended (`gone`, 404 / 403), too many writes,
 * another change got there first or the number is held by another document (`changed`, 409), what was sent is no longer
 * taken (`refused`, 422: a day ahead, a document whose corrections changed, a customer over the limits), or anything else
 * (no network, an answer of nobody's). The server's words are never shown.
 */
export type TillFixFailure =
	| 'session'
	| 'gone'
	| 'rate-limited'
	| 'changed'
	| 'refused'
	| 'unknown';

/** 🔴 D-W64-51 … 55: a refused correction by its status alone. */
export function readTillFixFailure(error: unknown): TillFixFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 401) return 'session';
	if (error.status === 403 || error.status === 404) return 'gone';
	if (error.status === 429) return 'rate-limited';
	if (error.status === 409) return 'changed';
	return error.status === 422 ? 'refused' : 'unknown';
}

/**
 * 🔴 D-W64-65 (`w64-b6` §8, screen 135 «Αποστολή τώρα»): why a send now was refused, a closed list — the session ended,
 * the document is not there for the doctor or the licence does not allow it (`gone`, 404 / 403), the hour's live calls to
 * the provider are spent (`rate-limited`, 429 `erp-live-check`), or anything else. The server's words are never shown.
 */
export type TillSendFailure = 'session' | 'gone' | 'rate-limited' | 'unknown';

/** 🔴 D-W64-65: a refused send now by its status alone. */
export function readTillSendFailure(error: unknown): TillSendFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 401) return 'session';
	if (error.status === 403 || error.status === 404) return 'gone';
	return error.status === 429 ? 'rate-limited' : 'unknown';
}

// D-W62-G4 · GC (`w62-b16` §2): the appointment no longer takes a receipt here — not «ήρθε» / «ολοκληρώθηκε» any more, of
// another office, or not the doctor's (Ζ-16, the same refusal for an unknown one).
const APPOINTMENT_REFUSALS = [
	'ERP_CART_APPOINTMENT_NOT_ARRIVED',
	'ERP_CART_APPOINTMENT_OF_ANOTHER_OFFICE',
	'trd0016'
];

/**
 * 🔴 D-W62-G3 · G4 · G8 (`w62-b16` §2, screen 117): «Απόδειξη» refused because the appointment changed under the page — its
 * receipt issued meanwhile (409 `ERP_CART_APPOINTMENT_ALREADY_ISSUED`), or a 422 of its codes: it is read again, the
 * server's words never shown. Not the office's other open receipt (the plain 409: the question «Υπάρχει ανοιχτή απόδειξη»).
 */
export function isTillAppointmentRefusal(error: unknown): boolean {
	if (!(error instanceof ApiError)) return false;
	if (error.status === 409) return names(error.message, 'ERP_CART_APPOINTMENT_ALREADY_ISSUED');
	return error.status === 422 && APPOINTMENT_REFUSALS.some((code) => names(error.message, code));
}

/** 🔴 D-W62-D1 · D4: the earlier payment that holds the WebECR terminal, by its id and its receipt's. */
export type TillSaleHeld = { attemptId: string; cartId: string };

/**
 * 🔴 D-W62-D1 · D4 · DD (`w62-b13` §4, screen 114 «Πρώτα μια προηγούμενη πληρωμή»): a checkout refused because the terminal
 * waits for a statement about an earlier payment of the same office (409 `WEBECR_TERMINAL_AWAITS_DECISION` with `details`)
 * — that payment's id and its receipt's, each a server id; `null` for any other refusal, for one without the ids (another
 * office's), and for one without the receipt (it opens from the till's «Θέλουν προσοχή», never from here).
 */
export function readTillSaleHeld(error: unknown): TillSaleHeld | null {
	if (!(error instanceof ApiError) || error.status !== 409) return null;
	if (!names(error.message, 'WEBECR_TERMINAL_AWAITS_DECISION')) return null;
	const { attemptId, cartId } = error.details ?? {};
	if (typeof attemptId !== 'string' || !isUuid(attemptId)) return null;
	if (typeof cartId !== 'string' || !isUuid(cartId)) return null;
	return { attemptId, cartId };
}

/**
 * 🔴 D-W63-0A · D-W63-20 (`w63-b2` §2 … §5, screens 112 / 125): why a write of a device (a station of the till) was refused,
 * a closed list — another active device of the office has the name (`name-taken`, 409 `PRINT_STATION_NAME_TAKEN`; never
 * the old sentence «stationName must be unique»), this device has a station in that office already (`device-in-office`,
 * 409 `PRINT_STATION_DEVICE_IN_OFFICE`), a card payment on it waits for a decision (`awaits-payment`, 409
 * `PRINT_STATION_AWAITS_PAYMENT`), it or the office is not there for the doctor (`gone`, 404), and the till's settings'
 * own refusals. The CODE counts only as a whole word; the server's words are never shown.
 */
export type TillDeviceFailure =
	| 'name-taken'
	| 'device-in-office'
	| 'awaits-payment'
	| 'gone'
	| TillWriteFailure;

const DEVICE_CODES: [string, TillDeviceFailure][] = [
	['PRINT_STATION_NAME_TAKEN', 'name-taken'],
	['PRINT_STATION_DEVICE_IN_OFFICE', 'device-in-office'],
	['PRINT_STATION_AWAITS_PAYMENT', 'awaits-payment']
];

/** 🔴 D-W63-20: a refused write of a device by the code the server writes in its 409, then by its status. */
export function readTillDeviceFailure(error: unknown): TillDeviceFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 409) {
		const coded = DEVICE_CODES.find(([code]) => names(error.message, code));
		if (coded) return coded[1];
	}
	if (error.status === 404) return 'gone';
	return readTillWriteFailure(error);
}

/**
 * 🔴 D-W63-0A · D-W63-26 (`w63-b2` §5, 125's «Δεν αφαιρείται ακόμη» ⇒ «Η πληρωμή που περιμένει»): the card payment that holds
 * a device, by its receipt's id and its own (`details { cartId, attemptId }` of a 409 `PRINT_STATION_AWAITS_PAYMENT`), each a
 * server id; `null` for any other refusal and for one without both ids (the window says why, without the way to it).
 */
export function readTillDeviceHeld(error: unknown): TillSaleHeld | null {
	if (readTillDeviceFailure(error) !== 'awaits-payment') return null;
	const { attemptId, cartId } = (error as ApiError).details ?? {};
	if (typeof attemptId !== 'string' || !isUuid(attemptId)) return null;
	if (typeof cartId !== 'string' || !isUuid(cartId)) return null;
	return { attemptId, cartId };
}

/**
 * 🔴 D-W63-43 (`w63-b4` §6 «Σφάλματα λογοτύπου», screen 127): why a write of the receipt's look was refused, a closed list —
 * the logo is narrower than the server takes (`small`, 422 `IMAGE_TOO_SMALL`), heavier (`size`, 422 «file size exceeds»)
 * or no picture of the three types (`type`, 422 «mimeType» / «not supported» / «mismatch»), the office or the settings are
 * not there for the doctor (`gone`, 404), and the till's settings' own refusals. The server's words are never shown.
 */
export type TillLookFailure = 'small' | 'size' | 'type' | 'gone' | TillWriteFailure;

/** 🔴 D-W63-43: a refused write of the look, by the server's code and words of its 422, then by its status. */
export function readTillLookFailure(error: unknown): TillLookFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 422) {
		if (names(error.message, 'IMAGE_TOO_SMALL')) return 'small';
		if (/\bfile size exceeds\b/u.test(error.message)) return 'size';
		if (/\bmimeType\b|\bnot supported\b|\bmismatch\b/u.test(error.message)) return 'type';
	}
	if (error.status === 404) return 'gone';
	return readTillWriteFailure(error);
}

/** 🔴 D-W63-43 («Αυτό έχει 120»): the width of a logo the server found too small (`details.width`), a whole number; else none. */
export function readTillLookSmallWidth(error: unknown): number | null {
	if (readTillLookFailure(error) !== 'small') return null;
	const width = (error as ApiError).details?.width;
	return typeof width === 'number' && Number.isSafeInteger(width) && width > 0 ? width : null;
}

/**
 * 🔴 D-W63-55 (`w63-b5` «Διαδρομές», screen 128 «Δοκιμή στο email σας»): why a write of «Αποστολή με email και SMS» was
 * refused, a closed list — the account has no email to send the test to (`no-email`, 422 `ACCOUNT_EMAIL_MISSING` as a whole
 * word), and the till's settings' own refusals (too many: 429 `erp-receipt-test-email` / `erp-settings-write`; an ended
 * licence or another's office: 403). The provider's refusal (502) and anything else is `unknown`; never the server's words.
 */
export type TillDeliveryFailure = 'no-email' | TillWriteFailure;

/** 🔴 D-W63-55: a refused write of 128, by the server's code in its 422, then by its status. */
export function readTillDeliveryFailure(error: unknown): TillDeliveryFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 422 && names(error.message, 'ACCOUNT_EMAIL_MISSING')) return 'no-email';
	return readTillWriteFailure(error);
}
