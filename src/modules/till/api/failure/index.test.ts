import { describe, expect, it } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	isFinalTillRefusal,
	isTillAppointmentRefusal,
	readTillBranchFailure,
	readTillCustomerFailure,
	readTillCustomerHolder,
	readTillCreditFailure,
	readTillCustomersFailure,
	readTillDeliveryFailure,
	readTillDeviceFailure,
	readTillDeviceHeld,
	readTillFixFailure,
	readTillItemFormFailure,
	readTillItemsFailure,
	readTillLiveFailure,
	readTillPaymentMethodsFailure,
	readTillRefundCashFailure,
	readTillSaleFailure,
	readTillSaleHeld,
	readTillSeedFailure,
	readTillSeriesFailure,
	readTillTerminalsFailure,
	readTillWebEcrActivationFailure,
	readTillWebEcrFailure,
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

	it('🔴 D-W62-10 · D-W62-14 (card w62-w1, screen 120): none that WORKS — the same `none-offered`; an office gone — `gone`; the session, too many, no network', () => {
		expect(
			readTillPaymentMethodsFailure(
				words(
					422,
					'Validation Error: PAYMENT_METHODS_NONE_OFFERED: no method of the menu works; switch on, at a visible position, at least one the office is set up for.',
					'EC422'
				)
			)
		).toBe('none-offered');
		expect(readTillPaymentMethodsFailure(words(404, 'Not found', 'EC404'))).toBe('gone');
		expect(readTillPaymentMethodsFailure(words(401, 'Unauthorized', 'EC401'))).toBe('session');
		expect(readTillPaymentMethodsFailure(words(429, 'Too many', 'EC429'))).toBe('rate-limited');
		expect(readTillPaymentMethodsFailure(new TypeError('Failed to fetch'))).toBe('unknown');
	});
});

describe('a refused write of «Τερματικά καρτών» (wave 6.2, card w62-w2, screen 121; `w62-b2` §5 «Κωδικοί άρνησης»)', () => {
	const words = (status: number, message: string, code: string) =>
		new ApiError(message, status, '/erp-financial-settings', code);

	it('🔴 D-W62-27 / 28: a closed list — a device, its card or the stored row gone (404), changed meanwhile (409; a provider the office no longer has, 422 `IRIS_PROVIDER_NOT_IN_OFFICE`), then the till’s settings’ own', () => {
		expect(readTillTerminalsFailure(words(404, 'Not found', 'EC404'))).toBe('gone');
		expect(readTillTerminalsFailure(words(409, 'Already exist: x', 'EC415'))).toBe('changed');
		expect(
			readTillTerminalsFailure(
				words(422, 'Validation Error: IRIS_PROVIDER_NOT_IN_OFFICE:viva', 'EC422')
			)
		).toBe('changed');
		expect(
			readTillTerminalsFailure(words(422, 'Validation Error: STATION_CARD_TID_LENGTH', 'EC422'))
		).toBe('invalid');
		expect(readTillTerminalsFailure(words(403, 'Forbidden', 'EC403'))).toBe('forbidden');
		expect(readTillTerminalsFailure(words(401, 'Unauthorized', 'EC401'))).toBe('session');
		expect(readTillTerminalsFailure(words(429, 'Too many', 'EC429'))).toBe('rate-limited');
		expect(readTillTerminalsFailure(new TypeError('Failed to fetch'))).toBe('unknown');
		expect(readTillTerminalsFailure(null)).toBe('unknown');
	});

	it('(negative) the IRIS code only as the prefix of the server’s words, under a 422', () => {
		expect(
			readTillTerminalsFailure(words(422, 'the IRIS_PROVIDER_NOT_IN_OFFICE rule', 'EC422'))
		).toBe('invalid');
		expect(
			readTillTerminalsFailure(words(500, 'Error: IRIS_PROVIDER_NOT_IN_OFFICE:viva', 'EC500'))
		).toBe('unknown');
	});
});

describe('a refused write of a WebECR terminal (wave 6.2, card w62-w3, screen 122; `w62-b3` §5 «Κωδικοί άρνησης»)', () => {
	const words = (status: number, message: string, code: string) =>
		new ApiError(message, status, '/erp-financial-settings', code);

	it('🔴 D-W62-30 … 35: a closed list by the CODE in the server’s words — the four of the TID, the same terminal, activated meanwhile, its last office, a payment that waits, gone; then the till’s settings’ own', () => {
		for (const [code, reason] of [
			['WEBECR_TID_REQUIRED', 'tid-required'],
			['WEBECR_TID_SPACES', 'tid-spaces'],
			['WEBECR_TID_CHARACTERS', 'tid-characters'],
			['WEBECR_TID_LENGTH', 'tid-length'],
			['WEBECR_TERMINAL_DISABLED', 'gone']
		] as const) {
			expect(readTillWebEcrFailure(words(422, `Validation Error: ${code}`, 'EC422')), code).toBe(
				reason
			);
		}
		expect(
			readTillWebEcrFailure(words(409, 'Already exist: WEBECR_TERMINAL_ALREADY_EXISTS', 'EC415'))
		).toBe('exists');
		expect(
			readTillWebEcrFailure(words(409, 'Already exist: WEBECR_ALREADY_PROVISIONED', 'EC415'))
		).toBe('activated');
		expect(
			readTillWebEcrFailure(words(409, 'Conflict: WEBECR_TERMINAL_LAST_OFFICE', 'EC409'))
		).toBe('last-office');
		expect(
			readTillWebEcrFailure(
				words(
					409,
					'Conflict: WEBECR_TERMINAL_PAYMENT_UNDECIDED:0199a0d0-0000-7000-8000-0000000000c1',
					'EC409'
				)
			)
		).toBe('undecided');
		expect(readTillWebEcrFailure(words(404, 'Not found', 'EC404'))).toBe('gone');
		expect(
			readTillWebEcrFailure(
				words(422, 'Validation Error: WEBECR_ROUTE_NOT_CONFIGURED:x/y', 'EC422')
			)
		).toBe('invalid');
		expect(readTillWebEcrFailure(words(403, 'Forbidden', 'EC403'))).toBe('forbidden');
		expect(readTillWebEcrFailure(words(401, 'Unauthorized', 'EC401'))).toBe('session');
		expect(readTillWebEcrFailure(words(429, 'Too many', 'EC429'))).toBe('rate-limited');
		expect(readTillWebEcrFailure(new TypeError('Failed to fetch'))).toBe('unknown');
	});

	it('(negative) a code only as a whole word and under its own status — never a part of a longer code, never under another status', () => {
		expect(readTillWebEcrFailure(words(422, 'Validation Error: WEBECR_TID_LENGTHS', 'EC422'))).toBe(
			'invalid'
		);
		expect(readTillWebEcrFailure(words(422, 'Validation Error: XWEBECR_TID_SPACES', 'EC422'))).toBe(
			'invalid'
		);
		expect(
			readTillWebEcrFailure(words(500, 'Error: WEBECR_TERMINAL_ALREADY_EXISTS', 'EC500'))
		).toBe('unknown');
		expect(readTillWebEcrFailure(words(409, 'Already exist: x', 'EC415'))).toBe('unknown');
	});

	it('🔴 D-W62-39 · D-129 Α5: an activation the bank refused — a code that is not valid (422), no terminal with this TID (404), the terminal closed to the account (502 of the key / terminal), no answer (every other 502 / 503 / 504), activated meanwhile (409), gone', () => {
		expect(
			readTillWebEcrActivationFailure(
				words(422, 'Validation Error: WEBECR_INVALID_AUTH_CODE', 'EC422')
			)
		).toBe('code');
		expect(
			readTillWebEcrActivationFailure(words(404, 'Not found: WEBECR_TERMINAL_NOT_IN_NSP', 'EC404'))
		).toBe('not-found');
		for (const code of [
			'WEBECR_TERMINAL_NOT_PROVISIONED',
			'WEBECR_TERMINAL_KEY_INVALID',
			'WEBECR_TERMINAL_KEY_MISSING',
			'WEBECR_PROVIDER_DATA_REQUIRED'
		]) {
			expect(
				readTillWebEcrActivationFailure(words(502, `Bad Gateway: ${code}:${code}`, 'EC502')),
				code
			).toBe('closed');
		}
		for (const message of [
			'Bad Gateway: WEBECR_NSP_ERROR:WEBECR_SERVER_ERROR',
			'Bad Gateway: WEBECR_NSP_ERROR:PAYMENT_TIMEOUT',
			'Bad Gateway: WEBECR_AUTH_ERROR:WEBECR_AUTH_ERROR'
		]) {
			expect(readTillWebEcrActivationFailure(words(502, message, 'EC502')), message).toBe(
				'no-answer'
			);
		}
		expect(readTillWebEcrActivationFailure(words(504, 'Gateway Timeout', 'EC504'))).toBe(
			'no-answer'
		);
		expect(
			readTillWebEcrActivationFailure(
				words(409, 'Already exist: WEBECR_ALREADY_PROVISIONED', 'EC415')
			)
		).toBe('activated');
		expect(readTillWebEcrActivationFailure(words(404, 'Not found', 'EC404'))).toBe('gone');
		expect(
			readTillWebEcrActivationFailure(
				words(422, 'Validation Error: WEBECR_TERMINAL_DISABLED', 'EC422')
			)
		).toBe('gone');
		expect(readTillWebEcrActivationFailure(words(429, 'Too many', 'EC429'))).toBe('rate-limited');
		expect(readTillWebEcrActivationFailure(words(401, 'Unauthorized', 'EC401'))).toBe('session');
		expect(readTillWebEcrActivationFailure(words(403, 'Forbidden', 'EC403'))).toBe('forbidden');
		expect(readTillWebEcrActivationFailure(new TypeError('Failed to fetch'))).toBe('unknown');
	});

	it('(negative) the bank’s codes only under their own status — a «not in NSP» under a 422, an invalid code under a 502, any other 422 is the check’s', () => {
		expect(
			readTillWebEcrActivationFailure(
				words(422, 'Validation Error: WEBECR_TERMINAL_NOT_IN_NSP', 'EC422')
			)
		).toBe('invalid');
		expect(
			readTillWebEcrActivationFailure(words(502, 'Bad Gateway: WEBECR_INVALID_AUTH_CODE', 'EC502'))
		).toBe('no-answer');
		expect(readTillWebEcrActivationFailure(words(422, 'Validation Error: authCode', 'EC422'))).toBe(
			'invalid'
		);
	});
});

describe('🔴 D-W62-42 · a refused «Επαναφορά» of a business (wave 6.2, screen 118; `w62-b4` §6 «Κωδικοί άρνησης»)', () => {
	const said = (status: number, message: string, code: string) =>
		new ApiError(message, status, '/erp-trader', code);

	it('🔴 D-W62-42: a closed list by the status alone — the same tax number or patient active (409), gone (404), the till’s own refusals', () => {
		expect(
			readTillCustomersFailure(
				said(409, 'Already exist: ERP trader taxNumber already exists for doctor.', 'EC415')
			)
		).toBe('taken');
		expect(
			readTillCustomersFailure(
				said(409, 'Already exist: ERP trader is already linked to this patient.', 'EC415')
			)
		).toBe('taken');
		// D-W62-4C (round 2): the live 409 carries the server's own word, not a code of the page — still `taken`.
		expect(readTillCustomersFailure(said(409, 'Already exist', 'ALREADY_EXIST'))).toBe('taken');
		expect(readTillCustomersFailure(said(404, 'Not found', 'EC404'))).toBe('gone');
		expect(
			readTillCustomersFailure(said(403, 'Doctor PAYMENTS license must be active', 'EC403'))
		).toBe('forbidden');
		expect(readTillCustomersFailure(said(429, 'Too many', 'EC429'))).toBe('rate-limited');
		expect(readTillCustomersFailure(said(401, 'Unauthorized', 'EC401'))).toBe('session');
		expect(readTillCustomersFailure(said(422, 'Validation Error', 'EC422'))).toBe('invalid');
	});

	it('(negative) never the server’s words: a 409 with any words is `taken`, a network failure or nothing `unknown`', () => {
		expect(readTillCustomersFailure(said(409, '<b>x</b>', 'EC415'))).toBe('taken');
		expect(readTillCustomersFailure(said(500, 'Internal', 'EC500'))).toBe('unknown');
		expect(readTillCustomersFailure(new TypeError('Failed to fetch'))).toBe('unknown');
		expect(readTillCustomersFailure(undefined)).toBe('unknown');
	});
});

describe('🔴 D-W62-51 … 54 · a refused write of «Ο πελάτης» (wave 6.2, card w62-w5, screen 119; `w62-b5` §2 «Κωδικοί»)', () => {
	const said = (status: number, message: string, code: string, details?: Record<string, unknown>) =>
		new ApiError(message, status, '/erp-trader', code, details as never);
	const ID = '0199a0d0-0000-7000-8000-000000000102';

	it('🔴 D-W62-51 … 54: a closed list by the CODE the server writes as a prefix — the receipt, a locked detail, the patient, abroad, the rule «one per doctor», gone, then the till’s own', () => {
		expect(
			readTillCustomerFailure(
				said(409, 'Already exist: ERP_TRADER_REGISTRY_RECEIPT_INVALID: no receipt', 'EC415')
			)
		).toBe('receipt');
		expect(
			readTillCustomerFailure(
				said(409, 'Already exist: ERP_TRADER_REGISTRY_RECEIPT_EXPIRED: expired', 'EC415')
			)
		).toBe('receipt');
		expect(
			readTillCustomerFailure(
				said(
					409,
					'Already exist: ERP_TRADER_REGISTRY_FIELDS_LOCKED: address of a counterpart',
					'EC415'
				)
			)
		).toBe('locked-fields');
		expect(
			readTillCustomerFailure(
				said(422, 'Validation Error: ERP_TRADER_IDENTITY_LOCKED: tax', 'EC422')
			)
		).toBe('locked-fields');
		expect(
			readTillCustomerFailure(
				said(404, 'Not found: ERP_TRADER_PATIENT_NOT_FOUND: patient', 'EC404')
			)
		).toBe('patient-gone');
		expect(
			readTillCustomerFailure(
				said(422, 'Validation Error: ERP_TRADER_PATIENT_LINK_OUTSIDE_GREECE: abroad', 'EC422')
			)
		).toBe('abroad');
		expect(
			readTillCustomerFailure(
				said(409, 'Already exist: ERP trader is already linked to this patient.', 'EC415')
			)
		).toBe('taken');
		expect(readTillCustomerFailure(said(404, 'Not found', 'EC404'))).toBe('gone');
		expect(readTillCustomerFailure(said(403, 'Forbidden', 'EC403'))).toBe('forbidden');
		expect(readTillCustomerFailure(said(429, 'Too many', 'EC429'))).toBe('rate-limited');
		expect(readTillCustomerFailure(said(401, 'Unauthorized', 'EC401'))).toBe('session');
		expect(readTillCustomerFailure(said(422, 'Validation Error: email', 'EC422'))).toBe('invalid');
	});

	it('(negative) a code only as a prefix and under its own statuses — never inside a sentence, never under a 500; never the server’s words', () => {
		expect(
			readTillCustomerFailure(
				said(409, 'Already exist: something ERP_TRADER_REGISTRY_RECEIPT_INVALID said', 'EC415')
			)
		).toBe('taken');
		expect(
			readTillCustomerFailure(said(500, 'ERP_TRADER_REGISTRY_FIELDS_LOCKED: x', 'EC500'))
		).toBe('unknown');
		expect(readTillCustomerFailure(said(409, '<img src=x onerror=alert(1)>', 'EC415'))).toBe(
			'taken'
		);
		expect(readTillCustomerFailure(new TypeError('Failed to fetch'))).toBe('unknown');
		expect(readTillCustomerFailure(null)).toBe('unknown');
	});

	it('🔴 D-W62-54: the holder of a new tax number from the 409’s `details` — active, archived; nothing for anything else', () => {
		expect(
			readTillCustomerHolder(
				said(409, 'Already exist: ERP trader taxNumber already exists for doctor.', 'EC415', {
					traderId: ID
				})
			)
		).toEqual({ traderId: ID, archived: false });
		expect(
			readTillCustomerHolder(
				said(409, 'Already exist: ERP_TRADER_TAX_NUMBER_ARCHIVED: archived', 'EC415', {
					traderId: ID,
					archived: true
				})
			)
		).toEqual({ traderId: ID, archived: true });
	});

	it('(negative) a holder only as a server id under a 409 — a word, a path, another status or no details is none', () => {
		for (const traderId of ['x', '../traders', `${ID}/restore`, 42, null]) {
			expect(readTillCustomerHolder(said(409, 'Already exist', 'EC415', { traderId }))).toBeNull();
		}
		expect(readTillCustomerHolder(said(422, 'Validation', 'EC422', { traderId: ID }))).toBeNull();
		expect(readTillCustomerHolder(said(409, 'Already exist', 'EC415'))).toBeNull();
		expect(readTillCustomerHolder(new TypeError('Failed to fetch'))).toBeNull();
	});
});

describe('a refused write of «Νέα απόδειξη» (wave 6.2, screen 107, D-W62-69; `w62-b6` §2)', () => {
	it('D-W62-69: another device changed the receipt (409 of `expectedVersion`), the receipt is not there (404), then the till’s settings’ rules', () => {
		expect(readTillSaleFailure(refusal(409, 'EC415'))).toBe('changed');
		expect(readTillSaleFailure(refusal(404, 'EC404'))).toBe('gone');
		expect(readTillSaleFailure(refusal(422, 'EC422'))).toBe('invalid');
		expect(readTillSaleFailure(refusal(429, 'EC429'))).toBe('rate-limited');
		expect(readTillSaleFailure(refusal(401))).toBe('session');
		expect(readTillSaleFailure(refusal(403, 'EC403'))).toBe('forbidden');
		expect(readTillSaleFailure(refusal(500))).toBe('unknown');
	});

	it('D-W62-69 (negative): no answer of the server’s is no refusal of the receipt’s', () => {
		expect(readTillSaleFailure(new Error('Failed to fetch'))).toBe('unknown');
		expect(readTillSaleFailure(null)).toBe('unknown');
		expect(readTillSaleFailure(new ApiError('changed', 0, '/erp'))).toBe('unknown');
	});
});

describe('🔴 D-W62-D1 · D4 · DD · the earlier payment that holds the terminal (screen 114, card w62-w13; `w62-b13` §4)', () => {
	const HELD = '0199a0d0-0000-7000-8000-0000000000a0';
	const CART = '0199a0d0-0000-7000-8000-0000000000c0';
	const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000d0';
	const held = (
		details: Record<string, string | number | boolean | null> | undefined,
		message = `Already exist: WEBECR_TERMINAL_AWAITS_DECISION:${HELD}`,
		status = 409
	) => new ApiError(message, status, '/erp-cart/carts/x/checkout', 'EC415', details);

	it('D-W62-D1 · D4: the checkout’s 409 with its `details` names the earlier payment and its receipt', () => {
		expect(readTillSaleHeld(held({ attemptId: HELD, documentId: DOCUMENT, cartId: CART }))).toEqual(
			{
				attemptId: HELD,
				cartId: CART
			}
		);
	});

	it('D-W62-DD (negative): another office’s (no ids), no receipt, ids that are no server ids, another refusal — none', () => {
		expect(
			readTillSaleHeld(held(undefined, 'Already exist: WEBECR_TERMINAL_AWAITS_DECISION'))
		).toBeNull();
		expect(
			readTillSaleHeld(held({ attemptId: HELD, documentId: DOCUMENT, cartId: null }))
		).toBeNull();
		expect(readTillSaleHeld(held({ attemptId: '../x', cartId: CART }))).toBeNull();
		expect(readTillSaleHeld(held({ attemptId: HELD, cartId: '<b>' }))).toBeNull();
		expect(
			readTillSaleHeld(held({ attemptId: HELD, cartId: CART }, 'Already exist: SERIES_BUSY'))
		).toBeNull();
		expect(readTillSaleHeld(held({ attemptId: HELD, cartId: CART }, undefined, 422))).toBeNull();
		expect(readTillSaleHeld(new Error('offline'))).toBeNull();
	});
});

describe('🔴 D-W62-G3 · G4 · G8 · «Απόδειξη» of an appointment refused because it changed (screen 117, card w62-w16; `w62-b16` §2)', () => {
	const DOCUMENT = '0199a0d0-0000-7000-8000-0000000011d0';
	const refused = (status: number, message: string, details?: Record<string, string>) =>
		new ApiError(message, status, '/erp-cart/carts', status === 409 ? 'EC415' : 'EC422', details);

	it('D-W62-G3 · G4: issued meanwhile (409 with its document), no longer «ήρθε», another office’s, not the doctor’s (Ζ-16) — read the appointment again', () => {
		expect(
			isTillAppointmentRefusal(
				refused(409, 'Already exist: ERP_CART_APPOINTMENT_ALREADY_ISSUED: issued', {
					documentId: DOCUMENT
				})
			)
		).toBe(true);
		expect(
			isTillAppointmentRefusal(
				refused(422, 'Validation Error: ERP_CART_APPOINTMENT_NOT_ARRIVED: x')
			)
		).toBe(true);
		expect(
			isTillAppointmentRefusal(
				refused(422, 'Validation Error: ERP_CART_APPOINTMENT_OF_ANOTHER_OFFICE: x')
			)
		).toBe(true);
		expect(isTillAppointmentRefusal(refused(422, 'Validation Error: trd0016: x'))).toBe(true);
	});

	it('D-W62-GC (negative): the office’s other open receipt (the plain 409) is the question, never this; another refusal is none of it', () => {
		expect(
			isTillAppointmentRefusal(
				refused(409, 'Already exist: An active cart already exists for this office.')
			)
		).toBe(false);
		expect(isTillAppointmentRefusal(refused(422, 'Validation Error: SERIES_MISSING'))).toBe(false);
		expect(
			isTillAppointmentRefusal(refused(403, 'Forbidden: ERP_CART_APPOINTMENT_NOT_ARRIVED'))
		).toBe(false);
		expect(isTillAppointmentRefusal(new Error('offline'))).toBe(false);
	});
});

describe('🔴 D-W63-0A · D-W63-20 · a refused write of a device (wave 6.3, card w63-w2, screens 112 / 125; `w63-b2` §2 … §5)', () => {
	const CART = '0199a0d0-0000-7000-8000-0000000000c0';
	const ATTEMPT = '0199a0d0-0000-7000-8000-0000000000a0';
	const refused = (
		status: number,
		message: string,
		details?: Record<string, string | number | boolean | null>
	) => new ApiError(message, status, '/erp-print-station/office/stations/x', 'EC415', details);

	it('D-W63-20: the server’s codes of a 409 — a name taken, the device in the office already, a card payment that waits; 404 gone; the rest the settings’ own', () => {
		expect(
			readTillDeviceFailure(
				refused(409, 'Already exist: PRINT_STATION_NAME_TAKEN: another active station …')
			)
		).toBe('name-taken');
		expect(
			readTillDeviceFailure(refused(409, 'Already exist: PRINT_STATION_DEVICE_IN_OFFICE: this …'))
		).toBe('device-in-office');
		expect(
			readTillDeviceFailure(
				refused(409, 'Already exist: PRINT_STATION_AWAITS_PAYMENT: a payment …')
			)
		).toBe('awaits-payment');
		expect(readTillDeviceFailure(refused(404, 'Not found'))).toBe('gone');
		expect(readTillDeviceFailure(refused(422, 'Validation Error: x'))).toBe('invalid');
		expect(readTillDeviceFailure(refused(429, 'Too many'))).toBe('rate-limited');
		expect(readTillDeviceFailure(refused(403, 'Forbidden'))).toBe('forbidden');
		expect(readTillDeviceFailure(refused(401, 'x'))).toBe('session');
		expect(readTillDeviceFailure(new Error('offline'))).toBe('unknown');
	});

	it('🔴 D-W63-20 (negative): the old sentence, a code inside a longer word, another status — never a code', () => {
		expect(
			readTillDeviceFailure(
				refused(422, 'Validation Error: stationName must be unique per office.')
			)
		).toBe('invalid');
		expect(
			readTillDeviceFailure(refused(409, 'Already exist: XPRINT_STATION_NAME_TAKEN_OF_SOMEONE'))
		).toBe('unknown');
		expect(readTillDeviceFailure(refused(422, 'PRINT_STATION_NAME_TAKEN'))).toBe('invalid');
	});

	it('D-W63-26: the card payment that holds a device — its receipt and its own id, each a server id; else none', () => {
		const message =
			'Already exist: PRINT_STATION_AWAITS_PAYMENT: a payment on this device waits for a decision.';
		expect(readTillDeviceHeld(refused(409, message, { cartId: CART, attemptId: ATTEMPT }))).toEqual(
			{
				cartId: CART,
				attemptId: ATTEMPT
			}
		);
		expect(
			readTillDeviceHeld(refused(409, message, { cartId: null, attemptId: ATTEMPT }))
		).toBeNull();
		expect(
			readTillDeviceHeld(refused(409, message, { cartId: '<b>', attemptId: ATTEMPT }))
		).toBeNull();
		expect(readTillDeviceHeld(refused(409, message))).toBeNull();
		expect(
			readTillDeviceHeld(
				refused(409, 'Already exist: PRINT_STATION_NAME_TAKEN', {
					cartId: CART,
					attemptId: ATTEMPT
				})
			)
		).toBeNull();
	});
});

describe('🔴 D-W63-55 · a refused write of «Αποστολή με email και SMS» (wave 6.3, screen 128, card w63-w5)', () => {
	it('🔴 D-W63-55: an account without an email by the code of its 422 as a whole word; else the till’s settings’ own refusals', () => {
		const words = (status: number, message: string) => new ApiError(message, status, '/erp');
		expect(readTillDeliveryFailure(words(422, 'Validation Error: ACCOUNT_EMAIL_MISSING'))).toBe(
			'no-email'
		);
		expect(readTillDeliveryFailure(words(429, 'Too many'))).toBe('rate-limited');
		expect(readTillDeliveryFailure(words(401, 'x'))).toBe('session');
		expect(readTillDeliveryFailure(words(403, 'x'))).toBe('forbidden');
	});

	it('D-W63-55 (negative): the code inside a longer word, in another status, a provider’s refusal (502) or no answer are not «no email»', () => {
		const words = (status: number, message: string) => new ApiError(message, status, '/erp');
		expect(readTillDeliveryFailure(words(422, 'ACCOUNT_EMAIL_MISSING_X'))).toBe('invalid');
		expect(readTillDeliveryFailure(words(400, 'ACCOUNT_EMAIL_MISSING'))).toBe('unknown');
		expect(readTillDeliveryFailure(words(502, 'Bad gateway'))).toBe('unknown');
		expect(readTillDeliveryFailure(new Error('ACCOUNT_EMAIL_MISSING'))).toBe('unknown');
	});
});

describe('🔴 D-W64-3A · a refused credit note (wave 6.4, screen 132, card w64-w3)', () => {
	const words = (status: number, message: string) =>
		new ApiError(message, status, '/erp-financial-document/documents');

	it('🔴 D-W64-3A (`w64-b3` §8): by its status, then by the code the server names as a whole word — the session, gone, too many, the busy series, no credit series, a document that changed, the delivery’s reasons, a recipient refused', () => {
		expect(readTillCreditFailure(words(401, 'x'))).toBe('session');
		expect(readTillCreditFailure(words(403, 'Forbidden'))).toBe('gone');
		expect(readTillCreditFailure(words(404, 'Not found'))).toBe('gone');
		expect(readTillCreditFailure(words(429, 'Too many'))).toBe('rate-limited');
		expect(
			readTillCreditFailure(
				words(409, 'Already exist: SERIES_BUSY: a card payment of the series is pending.')
			)
		).toBe('busy');
		expect(
			readTillCreditFailure(
				words(409, 'This ERP financial document already carries a credit note.')
			)
		).toBe('changed');
		expect(
			readTillCreditFailure(
				words(
					422,
					'Validation Error: NO_CREDIT_SERIES: the office of this document has no active default credit series of its kind; name one in documentSeries.'
				)
			)
		).toBe('no-series');
		expect(
			readTillCreditFailure(words(422, 'Only a completed ERP financial document can be refunded.'))
		).toBe('changed');
		expect(readTillCreditFailure(words(422, 'Validation Error: NO_SMS_UNITS'))).toBe(
			'NO_SMS_UNITS'
		);
		expect(readTillCreditFailure(words(422, 'Validation Error: doc0037 phone'))).toBe('mobile');
		expect(readTillCreditFailure(words(422, 'The email address is not valid'))).toBe('email');
	});

	it('D-W64-3A (negative): a code inside a longer word, another status, a provider’s refusal or no answer are none of them', () => {
		expect(readTillCreditFailure(words(409, 'SERIES_BUSY_X'))).toBe('changed');
		expect(readTillCreditFailure(words(422, 'NO_CREDIT_SERIES_X'))).toBe('changed');
		expect(readTillCreditFailure(words(400, 'SERIES_BUSY'))).toBe('unknown');
		expect(readTillCreditFailure(words(502, 'Bad gateway'))).toBe('unknown');
		expect(readTillCreditFailure(new Error('SERIES_BUSY'))).toBe('unknown');
	});
});

describe('🔴 D-W64-44 · a refused «Μετρητά αντί για κάρτα» (wave 6.4, screen 133, card w64-w4)', () => {
	const words = (status: number, message: string) =>
		new ApiError(message, status, '/erp-financial-document/payment-attempts');

	it('D-W64-44 (`w64-b4` §8): by its status, then by the code the server names as a whole word — the session, gone (or no refund), too many, opened meanwhile, done meanwhile, another 409 / 422', () => {
		expect(readTillRefundCashFailure(words(401, 'x'))).toBe('session');
		expect(readTillRefundCashFailure(words(403, 'Forbidden'))).toBe('gone');
		expect(readTillRefundCashFailure(words(404, 'Not found'))).toBe('gone');
		expect(readTillRefundCashFailure(words(429, 'Too many'))).toBe('rate-limited');
		expect(readTillRefundCashFailure(words(409, 'Already exist: CASH_INSTEAD_NOT_A_REFUND'))).toBe(
			'gone'
		);
		expect(readTillRefundCashFailure(words(409, 'Already exist: CASH_INSTEAD_REFUND_OPENED'))).toBe(
			'opened'
		);
		expect(readTillRefundCashFailure(words(409, 'Already exist: CASH_INSTEAD_REFUND_DONE'))).toBe(
			'done'
		);
		expect(
			readTillRefundCashFailure(
				words(409, 'This ERP financial document already carries a credit note.')
			)
		).toBe('changed');
		expect(
			readTillRefundCashFailure(words(422, 'Validation Error: IDEMPOTENCY_KEY_REQUIRED'))
		).toBe('changed');
	});

	it('D-W64-44 (negative): a code inside a longer word, another status, no answer are none of them', () => {
		expect(readTillRefundCashFailure(words(409, 'CASH_INSTEAD_REFUND_OPENED_X'))).toBe('changed');
		expect(readTillRefundCashFailure(words(400, 'CASH_INSTEAD_REFUND_OPENED'))).toBe('unknown');
		expect(readTillRefundCashFailure(words(502, 'Bad gateway'))).toBe('unknown');
		expect(readTillRefundCashFailure(new Error('CASH_INSTEAD_REFUND_DONE'))).toBe('unknown');
	});
});

describe('🔴 D-W64-51 … 55 (card w64-w5, screen 134): a refused correction by its status alone', () => {
	it('D-W64-51: 401 the session, 403 / 404 gone, 429 too many, 409 another change first, 422 no longer taken, anything else unknown — never the server’s words', () => {
		const read = (status: number, message = 'ERP: x') =>
			readTillFixFailure(new ApiError(message, status, '/p'));
		expect([401, 403, 404, 429, 409, 422, 500, 0].map((status) => read(status))).toEqual([
			'session',
			'gone',
			'gone',
			'rate-limited',
			'changed',
			'refused',
			'unknown',
			'unknown'
		]);
		expect(readTillFixFailure(new Error('x'))).toBe('unknown');
	});
});
