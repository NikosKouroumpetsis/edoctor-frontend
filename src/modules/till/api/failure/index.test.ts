import { describe, expect, it } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	isFinalTillRefusal,
	readTillBranchFailure,
	readTillItemFormFailure,
	readTillItemsFailure,
	readTillLiveFailure,
	readTillPaymentMethodsFailure,
	readTillSeedFailure,
	readTillSeriesFailure,
	readTillWriteFailure
} from './index';

const refusal = (status: number, code?: string) => new ApiError('x', status, '/erp', code);

describe('a refused write of the till’s settings (wave 6.1, D-W61-2G; `w61-b2` §8 «Κωδικοί άρνησης»)', () => {
	it('🔴 D-W61-2G: a closed list — the locked tax number by its code first, then the session, the bound, the check, the licence', () => {
		expect(readTillWriteFailure(refusal(403, 'USER_LOCKED'))).toBe('locked');
		expect(readTillWriteFailure(refusal(401))).toBe('session');
		expect(readTillWriteFailure(refusal(429, 'EC429'))).toBe('rate-limited');
		expect(readTillWriteFailure(refusal(422, 'EC422'))).toBe('invalid');
		expect(readTillWriteFailure(refusal(403, 'EC403'))).toBe('forbidden');
		expect(readTillWriteFailure(refusal(409, 'EC415'))).toBe('unknown');
		expect(readTillWriteFailure(refusal(0))).toBe('unknown');
		expect(readTillWriteFailure(new Error('x'))).toBe('unknown');
		expect(readTillWriteFailure(null)).toBe('unknown');
	});

	it('(negative) a word like the code is not the code (`user_locked`, a code inside a message)', () => {
		expect(readTillWriteFailure(refusal(403, 'user_locked'))).toBe('forbidden');
		expect(readTillWriteFailure(new ApiError('USER_LOCKED', 422, '/erp', 'EC422'))).toBe('invalid');
	});

	it('a read’s refusal that is an answer (401, 403, 404) is final; anything else may be asked once more', () => {
		for (const status of [401, 403, 404]) expect(isFinalTillRefusal(refusal(status))).toBe(true);
		for (const status of [0, 409, 429, 500, 503])
			expect(isFinalTillRefusal(refusal(status))).toBe(false);
		expect(isFinalTillRefusal(new Error('x'))).toBe(false);
	});
});

describe('a refused write of «Έδρα και ιατρεία» (wave 6.1 · screen 100, D-W61-38; `w61-b3` §8 «Κωδικοί άρνησης»)', () => {
	const said = (status: number, message: string, code = 'EC415') =>
		new ApiError(message, status, '/erp-issuer/branches', code);

	it('🔴 D-W61-33 / 34: a 409 by the code its words START with (the server’s prefix) — the number, the seat, a payment in progress, a till already there', () => {
		expect(
			readTillBranchFailure(
				said(
					409,
					'Already exist: ISSUER_BRANCH_CODE_TAKEN: another office of the doctor holds this branch number.'
				)
			)
		).toBe('code-taken');
		expect(
			readTillBranchFailure(
				said(
					409,
					'ISSUER_BRANCH_CODE_TAKEN: another office of the doctor holds this branch number.'
				)
			)
		).toBe('code-taken');
		expect(
			readTillBranchFailure(
				said(
					409,
					'Already exist: ISSUER_BRANCH_IS_HQ: move the headquarters to another branch before deleting this one.'
				)
			)
		).toBe('seat');
		expect(
			readTillBranchFailure(
				said(
					409,
					'Already exist: ISSUER_BRANCH_CHECKOUT_IN_PROGRESS: a payment is in progress at this office; remove its till once it is over.'
				)
			)
		).toBe('checkout');
		expect(
			readTillBranchFailure(
				said(409, 'Already exist: ERP issuer branch already exists for office.')
			)
		).toBe('exists');
	});

	it('🔴 D-W61-3A: no «Στοιχεία επιχείρησης» (422) and an office without a till (404); then the till’s settings’ own words', () => {
		expect(
			readTillBranchFailure(
				said(
					422,
					'Validation error: ERP issuer must exist before creating an issuer branch.',
					'EC422'
				)
			)
		).toBe('no-issuer');
		expect(readTillBranchFailure(said(404, 'Not found', 'EC404'))).toBe('gone');
		expect(readTillBranchFailure(said(422, 'Validation error', 'EC422'))).toBe('invalid');
		expect(readTillBranchFailure(said(429, 'Too many', 'EC429'))).toBe('rate-limited');
		expect(readTillBranchFailure(said(403, 'Forbidden', 'EC403'))).toBe('forbidden');
		expect(readTillBranchFailure(said(401, 'Unauthorized', 'EC401'))).toBe('session');
		expect(readTillBranchFailure(said(409, 'Already exist: something else'))).toBe('unknown');
		expect(readTillBranchFailure(new Error('ISSUER_BRANCH_CODE_TAKEN'))).toBe('unknown');
		expect(readTillBranchFailure(null)).toBe('unknown');
	});

	it('(negative) a code inside a sentence, another status, another case or a longer word is not the code', () => {
		expect(
			readTillBranchFailure(said(409, 'Already exist: see ISSUER_BRANCH_CODE_TAKEN later'))
		).toBe('unknown');
		expect(readTillBranchFailure(said(422, 'ISSUER_BRANCH_CODE_TAKEN: x', 'EC422'))).toBe(
			'invalid'
		);
		expect(readTillBranchFailure(said(409, 'Already exist: issuer_branch_code_taken: x'))).toBe(
			'unknown'
		);
		expect(readTillBranchFailure(said(409, 'Already exist: ISSUER_BRANCH_CODE_TAKEN_X: x'))).toBe(
			'unknown'
		);
		expect(
			readTillBranchFailure(
				said(422, 'Validation error: the ERP issuer must exist before', 'EC422')
			)
		).toBe('invalid');
	});
});

describe('a refused live write of screen 101 (D-W61-4G, D-W61-4H; `w61-b4` «Κωδικοί άρνησης»)', () => {
	const live = (status: number, words: string, code?: string) =>
		new ApiError(words, status, '/erp-financial-settings', code);

	it('🔴 D-W61-4G: the server’s codes as the prefix of its words, by account — refused (422), does not answer (502), half an API user, gone (404), there already (409)', () => {
		expect(
			readTillLiveFailure(
				live(422, 'Validation Error: ESP_CREDENTIALS_INVALID: status 401', 'EC422'),
				'provider'
			)
		).toBe('refused');
		expect(
			readTillLiveFailure(
				live(502, 'Upstream provider error: PROVIDER_UNAVAILABLE: TIMEOUT'),
				'provider'
			)
		).toBe('down');
		expect(
			readTillLiveFailure(
				live(
					422,
					'Validation Error: GSIS_CREDENTIALS_INVALID: RG_WS_PUBLIC_TOKEN_USERNAME_NOT_AUTHENTICATED',
					'EC422'
				),
				'registry'
			)
		).toBe('refused');
		expect(
			readTillLiveFailure(
				live(502, 'Upstream provider error: REGISTRY_UNAVAILABLE: no verdict'),
				'registry'
			)
		).toBe('down');
		expect(
			readTillLiveFailure(
				live(
					422,
					'Parochos login failed: the API user requires both apiUserName and apiLoginCode.',
					'EC422'
				),
				'provider'
			)
		).toBe('api-pair');
		expect(readTillLiveFailure(live(404, 'Not found', 'EC404'), 'provider')).toBe('gone');
		expect(readTillLiveFailure(live(409, 'Already exist', 'EC415'), 'registry')).toBe('exists');
		expect(readTillLiveFailure(live(429, 'Too many', 'EC429'), 'provider')).toBe('rate-limited');
		expect(readTillLiveFailure(live(403, 'Doctor PAYMENTS license…', 'EC403'), 'registry')).toBe(
			'forbidden'
		);
		expect(readTillLiveFailure(live(401, 'Unauthorized', 'EC401'), 'provider')).toBe('session');
		expect(readTillLiveFailure(live(0, 'Failed to fetch'), 'provider')).toBe('unknown');
		expect(readTillLiveFailure(new Error('ESP_CREDENTIALS_INVALID'), 'provider')).toBe('unknown');
	});

	it('(negative) another account’s code, a code under another status, inside a sentence or with another spelling is not the code', () => {
		expect(
			readTillLiveFailure(
				live(422, 'Validation Error: ESP_CREDENTIALS_INVALID: status 401', 'EC422'),
				'registry'
			)
		).toBe('invalid');
		expect(
			readTillLiveFailure(
				live(422, 'Validation Error: GSIS_CREDENTIALS_INVALID: x', 'EC422'),
				'provider'
			)
		).toBe('invalid');
		expect(
			readTillLiveFailure(
				live(502, 'Upstream provider error: ESP_CREDENTIALS_INVALID: status 401'),
				'provider'
			)
		).toBe('unknown');
		expect(
			readTillLiveFailure(
				live(422, 'Upstream provider error: PROVIDER_UNAVAILABLE: x', 'EC422'),
				'provider'
			)
		).toBe('invalid');
		expect(
			readTillLiveFailure(
				live(422, 'Validation Error: see ESP_CREDENTIALS_INVALID later', 'EC422'),
				'provider'
			)
		).toBe('invalid');
		expect(
			readTillLiveFailure(
				live(422, 'Validation Error: esp_credentials_invalid: x', 'EC422'),
				'provider'
			)
		).toBe('invalid');
		expect(
			readTillLiveFailure(
				live(502, 'Upstream provider error: PROVIDER_UNAVAILABLE_X: x'),
				'provider'
			)
		).toBe('unknown');
	});
});

describe('a refused write of «Σειρές παραστατικών» (wave 6.1 · screen 102, D-W61-53 / 54; `w61-b5` «Κωδικοί άρνησης»)', () => {
	const said = (status: number, message: string, code = 'EC415') =>
		new ApiError(message, status, '/erp-document-series/document-series', code);

	it('🔴 D-W61-53 / 54: the server’s codes as the prefix of its words — a credit series (422), an archived one (422), a start at the same moment (409), a name another active series took (409), gone (404)', () => {
		expect(
			readTillSeriesFailure(
				said(422, 'Validation Error: SERIES_START_CREDIT: a credit series cannot open.', 'EC422')
			)
		).toBe('credit');
		expect(
			readTillSeriesFailure(said(422, 'Validation Error: SERIES_ARCHIVED: archived.', 'EC422'))
		).toBe('archived');
		expect(readTillSeriesFailure(said(409, 'Already exist: SERIES_START_TAKEN: race.'))).toBe(
			'raced'
		);
		expect(
			readTillSeriesFailure(said(409, 'Already exist: SERIES_NAME_TAKEN: …series name.'))
		).toBe('name-taken');
		expect(readTillSeriesFailure(said(409, 'SERIES_NAME_TAKEN'))).toBe('name-taken');
		expect(readTillSeriesFailure(said(404, 'Not found', 'EC404'))).toBe('gone');
	});

	it('then the till’s settings’ own: the session, the licence, too many, anything else (no network too)', () => {
		expect(readTillSeriesFailure(said(401, 'x', 'EC401'))).toBe('session');
		expect(
			readTillSeriesFailure(
				said(403, 'Doctor PAYMENTS license must be active before ERP module access.', 'EC403')
			)
		).toBe('forbidden');
		expect(readTillSeriesFailure(said(429, 'Too many', 'EC429'))).toBe('rate-limited');
		expect(readTillSeriesFailure(new ApiError('Failed to fetch', 0, '/erp'))).toBe('unknown');
		expect(readTillSeriesFailure(new Error('x'))).toBe('unknown');
	});

	it('(negative) a code inside a sentence, under another status, or spelt otherwise is not the code', () => {
		expect(
			readTillSeriesFailure(said(409, 'Already exist: the SERIES_NAME_TAKEN rule refused it.'))
		).toBe('unknown');
		expect(
			readTillSeriesFailure(said(422, 'Validation Error: SERIES_NAME_TAKEN: x', 'EC422'))
		).toBe('invalid');
		expect(readTillSeriesFailure(said(409, 'Already exist: SERIES_START_CREDIT: x'))).toBe(
			'unknown'
		);
		expect(readTillSeriesFailure(said(409, 'Already exist: series_name_taken: x'))).toBe('unknown');
		expect(readTillSeriesFailure(said(409, 'Already exist: SERIES_NAME_TAKENX: x'))).toBe(
			'unknown'
		);
	});
});

describe('a refused write of «Η σειρά» (wave 6.1 · screen 103, D-W61-6F; `w61-b6` «Κωδικοί άρνησης»)', () => {
	const said = (status: number, message: string, code = 'EC415') =>
		new ApiError(message, status, '/erp-document-series/document-series', code);

	it('🔴 D-W61-6F: the server’s codes as the prefix of its words — locked by a document (409), a card payment (409), documents on a deletion (409), a default at the same moment (409), the kind and the office (422), taxes on another type (422)', () => {
		expect(
			readTillSeriesFailure(said(409, 'Already exist: SERIES_LOCKED: the series issued.'))
		).toBe('series-locked');
		expect(readTillSeriesFailure(said(409, 'Already exist: SERIES_BUSY: a card payment.'))).toBe(
			'busy'
		);
		expect(
			readTillSeriesFailure(said(409, 'Already exist: SERIES_HAS_DOCUMENTS: archive it.'))
		).toBe('has-documents');
		expect(
			readTillSeriesFailure(said(409, 'Already exist: SERIES_DEFAULT_TAKEN: another default.'))
		).toBe('default-raced');
		expect(
			readTillSeriesFailure(
				said(
					422,
					'Validation Error: Entity Validation Error: SERIES_KIND_LOCKED: the kind never changes.',
					'EC422'
				)
			)
		).toBe('kind-locked');
		expect(
			readTillSeriesFailure(
				said(422, 'Validation Error: Entity Validation Error: SERIES_OFFICE_LOCKED: x', 'EC422')
			)
		).toBe('office-locked');
		expect(
			readTillSeriesFailure(
				said(422, 'Validation Error: SERIES_TAXES_NOT_ALLOWED: myDATA type "11.2"…', 'EC422')
			)
		).toBe('taxes-refused');
	});

	it('🔴 D-W61-6F: a tax’s two fields by their name in the server’s words under a 422 — the threshold, the code', () => {
		expect(
			readTillSeriesFailure(
				said(
					422,
					'Validation Error: thresholdGrossAmountInCents must be greater than 0 for the AUTO_OVER_THRESHOLD policy.',
					'EC422'
				)
			)
		).toBe('threshold');
		expect(
			readTillSeriesFailure(
				said(
					422,
					'Validation Error: taxCategory 5 is not available for category WITHHOLDING_TAX.',
					'EC422'
				)
			)
		).toBe('tax-category');
		expect(
			readTillSeriesFailure(
				said(422, 'Validation failed fields: "taxCategory" is required', 'EC422')
			)
		).toBe('tax-category');
	});

	it('(negative) a code inside a sentence, under another status, or spelt otherwise is not the code; a field’s name under another status is nothing', () => {
		expect(
			readTillSeriesFailure(said(409, 'Already exist: the SERIES_LOCKED rule refused it.'))
		).toBe('unknown');
		expect(readTillSeriesFailure(said(422, 'Validation Error: SERIES_BUSY: x', 'EC422'))).toBe(
			'invalid'
		);
		expect(readTillSeriesFailure(said(409, 'Already exist: SERIES_KIND_LOCKED: x'))).toBe(
			'unknown'
		);
		expect(readTillSeriesFailure(said(409, 'Already exist: series_locked: x'))).toBe('unknown');
		expect(readTillSeriesFailure(said(409, 'Already exist: SERIES_LOCKEDX: x'))).toBe('unknown');
		expect(readTillSeriesFailure(said(409, 'taxCategory thresholdGrossAmountInCents'))).toBe(
			'unknown'
		);
		expect(readTillSeriesFailure(said(422, 'Validation failed fields: "series"', 'EC422'))).toBe(
			'invalid'
		);
	});
});

describe('a refused write of «Είδη και τιμές» (wave 6.1 · screen 104, D-W61-7D; `w61-b7` «Κωδικοί άρνησης»)', () => {
	it('🔴 D-W61-7D: an item that is not the doctor’s (any more) is `gone` (404); then the till’s settings’ own — the session, the licence, too many, anything else (no network too)', () => {
		expect(readTillItemsFailure(refusal(404, 'EC404'))).toBe('gone');
		expect(readTillItemsFailure(refusal(401))).toBe('session');
		expect(readTillItemsFailure(refusal(403, 'EC403'))).toBe('forbidden');
		expect(readTillItemsFailure(refusal(429, 'EC429'))).toBe('rate-limited');
		expect(readTillItemsFailure(refusal(422, 'EC422'))).toBe('invalid');
		expect(readTillItemsFailure(refusal(409, 'EC415'))).toBe('unknown');
		expect(readTillItemsFailure(new TypeError('Failed to fetch'))).toBe('unknown');
		expect(readTillItemsFailure(null)).toBe('unknown');
	});

	it('(negative) the server’s words never make another outcome — a 409 that says `ITEM_SERVICE_TAKEN`, a 404’s words', () => {
		expect(
			readTillItemsFailure(
				new ApiError('Already exist: ITEM_SERVICE_TAKEN: x', 409, '/erp', 'EC415')
			)
		).toBe('unknown');
		expect(readTillItemsFailure(new ApiError('USER_LOCKED', 404, '/erp', 'EC404'))).toBe('gone');
	});
});

describe('a refused write of «Το είδος» (wave 6.1, screen 105, D-W61-8A; `w61-b8` «Κωδικοί άρνησης»)', () => {
	const said = (status: number, words: string, code: string) =>
		new ApiError(words, status, '/erp', code);

	it('🔴 D-W61-8A: the codes the server writes as a prefix of its words, each under its status, then the item’s and the till’s own', () => {
		expect(
			readTillItemFormFailure(
				said(404, 'Resource not found: ITEM_SERVICE_NOT_FOUND: Doctor service not found.', 'EC404')
			)
		).toBe('service-gone');
		expect(
			readTillItemFormFailure(
				said(
					422,
					'Validation Error: Entity Validation Error: ITEM_LINK_REQUIRES_SERVICE: x',
					'EC422'
				)
			)
		).toBe('link-type');
		expect(
			readTillItemFormFailure(
				said(
					422,
					'Validation Error: Entity Validation Error: ITEM_VAT_IN_EXEMPT_REGIME: x',
					'EC422'
				)
			)
		).toBe('vat-regime');
		expect(readTillItemFormFailure(refusal(404, 'EC404'))).toBe('gone');
		expect(readTillItemFormFailure(refusal(422, 'EC422'))).toBe('invalid');
		expect(readTillItemFormFailure(refusal(401))).toBe('session');
		expect(readTillItemFormFailure(refusal(403, 'EC403'))).toBe('forbidden');
		expect(readTillItemFormFailure(refusal(429, 'EC429'))).toBe('rate-limited');
		expect(readTillItemFormFailure(new TypeError('Failed to fetch'))).toBe('unknown');
		expect(readTillItemFormFailure(null)).toBe('unknown');
	});

	it('(negative) a code inside a sentence, under another status, in small letters or longer is not the code', () => {
		expect(readTillItemFormFailure(said(422, 'the ITEM_VAT_IN_EXEMPT_REGIME rule', 'EC422'))).toBe(
			'invalid'
		);
		expect(
			readTillItemFormFailure(said(409, 'Validation Error: ITEM_VAT_IN_EXEMPT_REGIME: x', 'EC415'))
		).toBe('unknown');
		expect(
			readTillItemFormFailure(said(404, 'Resource not found: item_service_not_found: x', 'EC404'))
		).toBe('gone');
		expect(
			readTillItemFormFailure(said(422, 'Validation Error: ITEM_VAT_IN_EXEMPT_REGIMEX: x', 'EC422'))
		).toBe('invalid');
	});
});

describe('🔴 D-W61-A0 / A1 / A2 · the refusals of the first set-up (wave 6.1, screen 97, card w61-w10; `w61-b10` «Κωδικοί άρνησης»)', () => {
	const words = (status: number, message: string, code: string) =>
		new ApiError(message, status, '/erp', code);

	it('🔴 D-W61-A0: `bootstrap-defaults` with a number over a series that issued — 409 `SERIES_LOCKED`, the 103’s; 404 gone; 422 the check', () => {
		expect(readTillSeriesFailure(words(409, 'Already exist: SERIES_LOCKED: x', 'EC415'))).toBe(
			'series-locked'
		);
		expect(readTillSeriesFailure(words(404, 'Not found', 'EC404'))).toBe('gone');
		expect(
			readTillSeriesFailure(words(422, 'Validation Error: SERIES_START_NUMBER_TYPE: x', 'EC422'))
		).toBe('invalid');
	});

	it('🔴 D-W61-A1: «Έτοιμα είδη» left out by «Απαλλαγή από ΦΠΑ σε όλα» — `vat-regime`; any other its status', () => {
		expect(
			readTillSeedFailure(
				words(422, 'Validation Error: ITEM_CATALOGUE_CODE_EXCLUDED: consumables.', 'EC422')
			)
		).toBe('vat-regime');
		expect(
			readTillSeedFailure(words(422, 'Validation Error: ITEM_VAT_IN_EXEMPT_REGIME: x', 'EC422'))
		).toBe('vat-regime');
		expect(
			readTillSeedFailure(words(422, 'Validation Error: ITEM_CATALOGUE_CODE_TWICE: x', 'EC422'))
		).toBe('invalid');
		expect(readTillSeedFailure(words(429, 'Too many', 'EC429'))).toBe('rate-limited');
		expect(readTillSeedFailure(words(401, 'Unauthorized', 'EC401'))).toBe('session');
		expect(readTillSeedFailure(new TypeError('Failed to fetch'))).toBe('unknown');
	});

	it('🔴 D-W61-A1 (negative): the code inside a sentence, under another status or longer is not the code', () => {
		expect(readTillSeedFailure(words(422, 'the ITEM_CATALOGUE_CODE_EXCLUDED rule', 'EC422'))).toBe(
			'invalid'
		);
		expect(
			readTillSeedFailure(words(409, 'Validation Error: ITEM_VAT_IN_EXEMPT_REGIME: x', 'EC415'))
		).toBe('unknown');
		expect(
			readTillSeedFailure(words(422, 'Validation Error: ITEM_CATALOGUE_CODE_EXCLUDEDX: x', 'EC422'))
		).toBe('invalid');
	});

	it('🔴 D-W61-A2: a menu that offers nothing — `none-offered`; a duplicate — `changed`; the till’s own refusals', () => {
		expect(
			readTillPaymentMethodsFailure(
				words(422, 'Validation Error: PAYMENT_METHODS_NONE_OFFERED: x', 'EC422')
			)
		).toBe('none-offered');
		expect(
			readTillPaymentMethodsFailure(words(409, 'Already exist: PAYMENT_METHOD_DUPLICATE', 'EC415'))
		).toBe('changed');
		expect(readTillPaymentMethodsFailure(words(422, 'Validation failed', 'EC422'))).toBe('invalid');
		expect(readTillPaymentMethodsFailure(words(403, 'Forbidden', 'EC403'))).toBe('forbidden');
		expect(
			readTillPaymentMethodsFailure(words(422, 'no PAYMENT_METHODS_NONE_OFFERED here', 'EC422'))
		).toBe('invalid');
		expect(readTillPaymentMethodsFailure(null)).toBe('unknown');
	});
});
