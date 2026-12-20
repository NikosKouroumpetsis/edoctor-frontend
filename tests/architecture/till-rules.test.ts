import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AFM_LENGTH } from '$shared/lib/form';
import {
	TILL_ACCOUNT_FIELD_MAX_LENGTH,
	TILL_ACTIVITY_MAX_LENGTH,
	TILL_CUSTOMER_ACTIVITY_MAX_LENGTH,
	TILL_CUSTOMER_ADDRESS_MAX_LENGTH,
	TILL_CUSTOMER_CITY_MAX_LENGTH,
	TILL_CUSTOMER_EMAIL_MAX_LENGTH,
	TILL_CUSTOMER_EMAIL_MIN_LENGTH,
	TILL_CUSTOMER_NAME_MAX_LENGTH,
	TILL_CUSTOMER_PHONE_MAX_LENGTH,
	TILL_CUSTOMER_POSTAL_CODE_MAX_LENGTH,
	TILL_CUSTOMER_TAX_OFFICE_MAX_LENGTH,
	TILL_CUSTOMERS_ARCHIVED_ROWS,
	TILL_CUSTOMERS_PAGE_ROWS,
	TILL_CUSTOMERS_SEARCH_MAX_LENGTH,
	TILL_DOCUMENTS_PAGE_ROWS,
	TILL_DOCUMENTS_SEARCH_MAX_LENGTH,
	TILL_HOME_LATEST_ROWS,
	TILL_HOME_UNBILLED_STATUSES,
	TILL_BUSINESS_NAME_MAX_LENGTH,
	TILL_FROM_SERVICES_MAX_ROWS,
	TILL_ITEM_AMOUNT_MAX_CENTS,
	TILL_ITEM_DESCRIPTION_MAX_LENGTH,
	TILL_ITEM_QUANTITY_MAX,
	TILL_ITEMS_PAGE_ROWS,
	TILL_ITEMS_SEARCH_MAX_LENGTH,
	TILL_LOOK_LOGO_LEAST_ACROSS,
	TILL_LOOK_LOGO_MAX_BYTES,
	TILL_LOOK_LOGO_RENDITION_MOST,
	TILL_LOOK_LOGO_TYPES,
	TILL_LOOK_MESSAGE_MAX_LENGTH,
	TILL_PAYMENT_METHODS_MAX_ROWS,
	TILL_PHONE_MAX_LENGTH,
	TILL_SALE_AMOUNT_DECIMALS,
	TILL_SALE_AMOUNT_DIGITS,
	TILL_SALE_NOTE_MAX_LENGTH,
	TILL_SALE_PAY_CASH_GIVEN_MAX_CENTS,
	TILL_SALE_PAY_EMAIL_MAX_LENGTH,
	TILL_SALE_PAY_MOBILE_MAX_LENGTH,
	TILL_SALE_PAY_REFERENCE_MAX_LENGTH,
	TILL_SALE_QR_URL_MAX_LENGTH,
	TILL_SALE_QUANTITY_DECIMALS,
	TILL_SERIES_DESCRIPTION_MAX_LENGTH,
	TILL_SERIES_NAME_MAX_LENGTH,
	TILL_SERIES_START_LENGTH,
	TILL_SERIES_START_MAX,
	TILL_TAX_NUMBER_LENGTH,
	TILL_TAX_THRESHOLD_MAX_CENTS,
	TILL_WEBECR_CODE_MAX_LENGTH,
	TILL_WEBECR_NAME_MAX_LENGTH,
	TILL_WEBECR_TID_MAX_LENGTH,
	TILL_WEBECR_TID_MIN_LENGTH,
	TILL_ATTENTION_ROWS
} from '$modules/till/config';
import { mapTillAttention, TILL_TRANSMISSION_DOCUMENTS_PATH } from '$modules/till/api/documents';
import { mapTillReport, TILL_REPORT_SUMMARY_PATH } from '$modules/till/api/reports';
import {
	TILL_EXPORT_AUTO_PATH,
	TILL_EXPORT_EMAIL_PATH,
	TILL_EXPORT_PDF_PATH,
	TILL_EXPORT_PREVIEW_PATH,
	TILL_EXPORT_SENDS_PATH,
	TILL_EXPORT_SETTINGS_PATH
} from '$modules/till/api/accountant-export';
import { TILL_ITEM_CATALOGUE_CODES } from '$modules/till/api/items';
import { mapTillCreditPreview } from '$modules/till/api/credit';
import { mapTillRefundRun, readTillSaleRunKind } from '$modules/till/api/attempts';
import {
	mapTillSaleIssued,
	TILL_DOCUMENT_PATH,
	TILL_DOCUMENT_PDF_PATH
} from '$modules/till/api/issued';
import { tillSaleLineStep } from '$modules/till/lib/sale-line';
import { tillPhoneTyped } from '$modules/till/lib/business';
import { TILL_EU_COUNTRIES } from '$modules/till/lib/customers';
import { TILL_DOCUMENTS_PAYS, TILL_DOCUMENTS_STATES } from '$modules/till/lib/documents';
import { TILL_PAY_METHOD_KINDS } from '$modules/till/lib/pay-methods';
import { TILL_SETUP_CONTINUED_KINDS } from '$modules/till/lib/setup';
import { tillWebEcrAcquirerName, tillWorldlineTyped } from '$modules/till/lib/terminals';
import { mapTillCardTerminals } from '$modules/till/api/terminals';
import { mapTillWebEcrRoutes } from '$modules/till/api/webecr';
import {
	tillWebEcrCodeTyped,
	tillWebEcrNameTyped,
	tillWebEcrTidProblem
} from '$modules/till/lib/webecr';
import { projectRoot, readSourceFiles } from './source-scan';

/**
 * 🔴 D-W61-23 / 24 (wave 6.1, screen 99, card w61-w2; the `service-rules` / `credential-rules` way): what «Στοιχεία
 * επιχείρησης» keeps in its fields is the server's own rule, read where it lives — the backend's `ErpIssuerPolicy`: the
 * business name and the activity at most 255, the phone at most 32 and only the characters of `TELEPHONE_CHARACTERS`, the
 * tax number the nine digits of `GreekIdPolicy`. A server that says it otherwise fails here (S-22: ask), never the field.
 */
const readBackend = (path: string) => readFileSync(join(projectRoot, '../backend', path), 'utf8');
const issuerPolicy = () => readBackend('src/modules/erp-issuer/domain/policies/issuer/Policy.ts');

type IssuerRules = {
	phoneCharacters: string | null;
	businessNameMax: number | null;
	activityMax: number | null;
	phoneMax: number | null;
};

const maxOf = (text: string, field: string) => {
	const found = new RegExp(`'${field}', \\{ min: 1, max: (\\d+) \\}`, 'u').exec(text)?.[1];
	return found ? Number(found) : null;
};

/** The policy's bounds and the phone's character class, as its text writes them (`null` what it no longer says). */
function issuerRules(text: string): IssuerRules {
	return {
		phoneCharacters:
			/const TELEPHONE_CHARACTERS = \/\^\[([^\]]+)\]\+\$\/;/u.exec(text)?.[1] ?? null,
		businessNameMax: maxOf(text, 'businessName'),
		activityMax: maxOf(text, 'jobTitle'),
		phoneMax: maxOf(text, 'telephoneNumber')
	};
}

/** Every difference between the server's rules and the web's, one line each. */
function drift(rules: IssuerRules): string[] {
	const found: string[] = [];
	if (rules.businessNameMax !== TILL_BUSINESS_NAME_MAX_LENGTH) {
		found.push(`businessName max ${rules.businessNameMax} ≠ ${TILL_BUSINESS_NAME_MAX_LENGTH}`);
	}
	if (rules.activityMax !== TILL_ACTIVITY_MAX_LENGTH) {
		found.push(`jobTitle max ${rules.activityMax} ≠ ${TILL_ACTIVITY_MAX_LENGTH}`);
	}
	if (rules.phoneMax !== TILL_PHONE_MAX_LENGTH) {
		found.push(`telephoneNumber max ${rules.phoneMax} ≠ ${TILL_PHONE_MAX_LENGTH}`);
	}
	if (rules.phoneCharacters === null) {
		found.push('telephoneNumber characters: not read');
		return found;
	}
	const server = new RegExp(`^[${rules.phoneCharacters}]+$`, 'u');
	// Every printable character of ASCII, a letter of Greek, and the look-alikes of a digit or a dash: the field keeps
	// one exactly when the server would take it.
	const vectors = [
		...Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)),
		'α',
		'Ω',
		'０',
		'٣',
		'–',
		'—',
		'​'
	];
	for (const character of vectors) {
		if ((tillPhoneTyped(character) === character) !== server.test(character)) {
			found.push(`telephoneNumber character ${JSON.stringify(character)}`);
		}
	}
	return found;
}

describe('🔴 D-W61-23 / 24 · «Στοιχεία επιχείρησης» keep the server’s bounds (wave 6.1, card w61-w2)', () => {
	it('🔴 D-W61-23 / 24: the name and the activity 255, the phone 32 of the server’s characters, the tax number nine digits — read from `ErpIssuerPolicy`', () => {
		const rules = issuerRules(issuerPolicy());
		expect(rules).toEqual({
			phoneCharacters: '0-9 +\\-()',
			businessNameMax: 255,
			activityMax: 255,
			phoneMax: 32
		});
		expect(drift(rules)).toEqual([]);
		expect(TILL_TAX_NUMBER_LENGTH).toBe(AFM_LENGTH);
	});

	it('🔴 D-W61-23 (negative, planted): a server that says it otherwise is reported — a bound changed, a character more or less, a rule gone', () => {
		const text = issuerPolicy();
		expect(
			drift(
				issuerRules(
					text
						.replace("'businessName', { min: 1, max: 255 }", "'businessName', { min: 1, max: 200 }")
						.replace(
							"'telephoneNumber', { min: 1, max: 32 }",
							"'telephoneNumber', { min: 1, max: 20 }"
						)
				)
			)
		).toEqual(['businessName max 200 ≠ 255', 'telephoneNumber max 20 ≠ 32']);
		expect(drift(issuerRules(text.replace('/^[0-9 +\\-()]+$/;', '/^[0-9 +()]+$/;')))).toEqual([
			'telephoneNumber character "-"'
		]);
		expect(drift(issuerRules(text.replace('/^[0-9 +\\-()]+$/;', '/^[0-9 +\\-().]+$/;')))).toEqual([
			'telephoneNumber character "."'
		]);
		expect(drift(issuerRules(text.replace('TELEPHONE_CHARACTERS =', 'PHONE =')))).toEqual([
			'telephoneNumber characters: not read'
		]);
	});
});

/**
 * 🔴 D-W61-60 / 63 / 65 (wave 6.1, screen 103, card w61-w6; the `appointment-rules` way): what «Η σειρά» keeps in its fields
 * is the contract's own bound, read where the web reads the contract — the vendored `openapi.json` of the server: the name
 * the abbreviation's 50 (it goes into `series` too, 255), the description 255, the start number 1 … 9 999 999 (seven
 * digits), a tax's threshold the column's cents. A contract that says it otherwise fails here (S-22: ask), never the field.
 */
type Bound = { maximum?: number; maxLength?: number; minimum?: number };
type SeriesBodies = Record<string, Bound>;
type Operation = {
	requestBody?: { content?: Record<string, { schema?: { properties?: SeriesBodies } }> };
};
const contract = () =>
	JSON.parse(readFileSync(join(projectRoot, 'src/generated/api/openapi.json'), 'utf8')) as {
		paths: Record<string, Record<string, Operation>>;
	};
const bodyOf = (path: string, method: string): SeriesBodies =>
	contract().paths[path]?.[method]?.requestBody?.content?.['application/json']?.schema
		?.properties ?? {};

/** Every difference between a series' body in the contract and the page's bounds, one line each. */
function seriesDrift(body: SeriesBodies): string[] {
	const found: string[] = [];
	if (body.abbreviation?.maxLength !== TILL_SERIES_NAME_MAX_LENGTH) {
		found.push(
			`abbreviation maxLength ${body.abbreviation?.maxLength} ≠ ${TILL_SERIES_NAME_MAX_LENGTH}`
		);
	}
	if ((body.series?.maxLength ?? 0) < TILL_SERIES_NAME_MAX_LENGTH) {
		found.push(`series maxLength ${body.series?.maxLength} < ${TILL_SERIES_NAME_MAX_LENGTH}`);
	}
	if (body.description?.maxLength !== TILL_SERIES_DESCRIPTION_MAX_LENGTH) {
		found.push(
			`description maxLength ${body.description?.maxLength} ≠ ${TILL_SERIES_DESCRIPTION_MAX_LENGTH}`
		);
	}
	if (body.startNumber?.minimum !== 1)
		found.push(`startNumber minimum ${body.startNumber?.minimum} ≠ 1`);
	if (body.startNumber?.maximum !== TILL_SERIES_START_MAX) {
		found.push(`startNumber maximum ${body.startNumber?.maximum} ≠ ${TILL_SERIES_START_MAX}`);
	}
	return found;
}

const SERIES_WRITES = [
	['/erp-document-series/document-series', 'post'],
	['/erp-document-series/document-series/{documentSeriesId}', 'patch']
] as const;

describe('🔴 D-W61-60 / 63 / 65 · «Η σειρά» keeps the contract’s bounds (wave 6.1, card w61-w6)', () => {
	it('🔴 D-W61-60 / 63: the name 50 (the abbreviation’s; `series` holds more), the description 255, the start number 1 … 9 999 999 in seven digits — on `POST` and `PATCH`', () => {
		for (const [path, method] of SERIES_WRITES) {
			expect(seriesDrift(bodyOf(path, method)), method).toEqual([]);
		}
		expect(String(TILL_SERIES_START_MAX)).toHaveLength(TILL_SERIES_START_LENGTH);
	});

	it('🔴 D-W61-65: a tax’s threshold in the cents the contract takes, a code of the catalogue from 1', () => {
		const body = bodyOf(
			'/erp-document-series/document-series/{documentSeriesId}/taxes/{category}',
			'put'
		);
		expect(body.thresholdGrossAmountInCents?.maximum).toBe(TILL_TAX_THRESHOLD_MAX_CENTS);
		expect(body.taxCategory?.minimum).toBe(1);
	});

	it('🔴 D-W61-60 (negative, planted): a contract whose bound moved is reported — each change on its own line', () => {
		const body = bodyOf(SERIES_WRITES[0][0], SERIES_WRITES[0][1]);
		expect(
			seriesDrift({
				...body,
				abbreviation: { ...body.abbreviation, maxLength: 40 },
				startNumber: { ...body.startNumber, maximum: 99 }
			})
		).toEqual(['abbreviation maxLength 40 ≠ 50', 'startNumber maximum 99 ≠ 9999999']);
		expect(seriesDrift({})).toHaveLength(5);
	});
});

/**
 * 🔴 D-W61-79 (wave 6.1, screen 104, card w61-w7): «Αναζήτηση είδους» keeps the contract's bound of a search of the items
 * (the server's `search`, though the page searches in the browser), and the list is read in pages of the contract's most
 * (`limit`). A contract that says it otherwise fails here (S-22: ask), never the field.
 */
type Parameter = { name: string; schema?: Bound & { anyOf?: Bound[] } };
const listParameters = (): Parameter[] =>
	(contract().paths['/erp-item/items']?.get as unknown as { parameters?: Parameter[] } | undefined)
		?.parameters ?? [];

/** Every difference between the list's parameters in the contract and the page's bounds, one line each. */
function itemsDrift(parameters: Parameter[]): string[] {
	const found: string[] = [];
	const search = parameters.find((parameter) => parameter.name === 'search')?.schema;
	if (search?.maxLength !== TILL_ITEMS_SEARCH_MAX_LENGTH) {
		found.push(`search maxLength ${search?.maxLength} ≠ ${TILL_ITEMS_SEARCH_MAX_LENGTH}`);
	}
	const limit = parameters.find((parameter) => parameter.name === 'limit')?.schema;
	const most =
		limit?.anyOf?.find((bound) => bound.maximum !== undefined)?.maximum ?? limit?.maximum;
	if (most !== TILL_ITEMS_PAGE_ROWS) found.push(`limit maximum ${most} ≠ ${TILL_ITEMS_PAGE_ROWS}`);
	return found;
}

describe('🔴 D-W61-79 · «Είδη και τιμές» keeps the contract’s bounds (wave 6.1, card w61-w7)', () => {
	it('🔴 D-W61-79: «Αναζήτηση είδους» at most 200 (the server’s `search`), the list in pages of 100 (its `limit`)', () => {
		expect(itemsDrift(listParameters())).toEqual([]);
	});

	it('🔴 D-W61-79 (negative, planted): a contract whose bound moved is reported — each change on its own line', () => {
		const moved = listParameters().map((parameter) =>
			parameter.name === 'search'
				? { ...parameter, schema: { ...parameter.schema, maxLength: 100 } }
				: parameter.name === 'limit'
					? { ...parameter, schema: { anyOf: [{ maximum: 50 }] } }
					: parameter
		);
		expect(itemsDrift(moved)).toEqual(['search maxLength 100 ≠ 200', 'limit maximum 50 ≠ 100']);
		expect(itemsDrift([])).toHaveLength(2);
	});
});

/**
 * 🔴 D-W61-83 / 89 (wave 6.1, screen 105, card w61-w8): what «Το είδος» keeps in its fields is the contract's own bound, read
 * where the web reads the contract — the description 1 to 500, the final price and the price limit in the cents of the
 * column, the quantity limit 9 999 999, a reason of exemption 1 to 31, the four rates; on `POST` and `PATCH`. A contract that
 * says it otherwise fails here (S-22: ask), never the field.
 */
type ItemBound = Bound & { anyOf?: Bound[]; enum?: unknown[] };
const itemBodyOf = (path: string, method: string) =>
	bodyOf(path, method) as unknown as Record<string, ItemBound | undefined>;
const boundOf = (bound: ItemBound | undefined, key: 'maximum' | 'minimum') =>
	bound?.[key] ?? bound?.anyOf?.find((entry) => entry[key] !== undefined)?.[key];

/** Every difference between an item's body in the contract and the form's bounds, one line each. */
function itemDrift(body: Record<string, ItemBound | undefined>): string[] {
	const found: string[] = [];
	if (body.description?.maxLength !== TILL_ITEM_DESCRIPTION_MAX_LENGTH) {
		found.push(
			`description maxLength ${body.description?.maxLength} ≠ ${TILL_ITEM_DESCRIPTION_MAX_LENGTH}`
		);
	}
	for (const name of ['totalAmountInCents', 'maxSellingPriceInCents']) {
		const most = boundOf(body[name], 'maximum');
		if (most !== TILL_ITEM_AMOUNT_MAX_CENTS)
			found.push(`${name} maximum ${most} ≠ ${TILL_ITEM_AMOUNT_MAX_CENTS}`);
	}
	const quantity = boundOf(body.maxSellingQuantity, 'maximum');
	if (quantity !== TILL_ITEM_QUANTITY_MAX) {
		found.push(`maxSellingQuantity maximum ${quantity} ≠ ${TILL_ITEM_QUANTITY_MAX}`);
	}
	const reasons = [boundOf(body.vatExemption, 'minimum'), boundOf(body.vatExemption, 'maximum')];
	if (reasons.join('…') !== '1…31') found.push(`vatExemption ${reasons.join('…')} ≠ 1…31`);
	if (JSON.stringify(body.vatRate?.enum) !== '[24,13,6,0]') {
		found.push(`vatRate enum ${JSON.stringify(body.vatRate?.enum)} ≠ [24,13,6,0]`);
	}
	return found;
}

const ITEM_WRITES = [
	['/erp-item/items', 'post'],
	['/erp-item/items/{itemId}', 'patch']
] as const;

describe('🔴 D-W61-83 / 89 · «Το είδος» keeps the contract’s bounds (wave 6.1, card w61-w8)', () => {
	it('🔴 D-W61-83 / 89: the description 500, the prices in the column’s cents, the quantity 9 999 999, the reasons 1…31, the four rates — on `POST` and `PATCH`', () => {
		for (const [path, method] of ITEM_WRITES) {
			expect(itemDrift(itemBodyOf(path, method)), method).toEqual([]);
		}
	});

	it('🔴 D-W61-83 (negative, planted): a contract whose bound moved is reported — each change on its own line', () => {
		const body = itemBodyOf(ITEM_WRITES[0][0], ITEM_WRITES[0][1]);
		expect(
			itemDrift({
				...body,
				description: { ...body.description, maxLength: 255 },
				maxSellingQuantity: { anyOf: [{ maximum: 999 }] }
			})
		).toEqual(['description maxLength 255 ≠ 500', 'maxSellingQuantity maximum 999 ≠ 9999999']);
		expect(itemDrift({})).toHaveLength(6);
	});
});

/**
 * 🔴 D-W61-90 / 94 (wave 6.1, screen 106, card w61-w9): what «Από τις υπηρεσίες μου» sends is the contract's own bound, read
 * where the web reads the contract — 1 to 100 rows, each a service's uuid, its text 1 to 500 (as «Το είδος»), its final price
 * in the column's cents; a reason 1 to 31; nothing else in a row or in the body (no VAT, type, unit or doctor). A contract
 * that says it otherwise fails here (S-22: ask), never the page.
 */
type ArrayBound = Bound & {
	type?: string;
	minItems?: number;
	maxItems?: number;
	additionalProperties?: boolean;
	required?: string[];
	format?: string;
	minLength?: number;
	items?: {
		properties?: Record<string, ArrayBound>;
		additionalProperties?: boolean;
		required?: string[];
	};
};
const FROM_SERVICES = '/erp-item/items/actions/from-services';
const fromServicesSchema = (): ArrayBound & { properties?: Record<string, ArrayBound> } =>
	(contract().paths[FROM_SERVICES]?.post?.requestBody?.content?.['application/json']?.schema ??
		{}) as ArrayBound & { properties?: Record<string, ArrayBound> };

/** Every difference between the body of «Από τις υπηρεσίες μου» in the contract and the page's bounds, one line each. */
function fromServicesDrift(
	schema: ArrayBound & { properties?: Record<string, ArrayBound> }
): string[] {
	const found: string[] = [];
	const items = schema.properties?.items;
	if (items?.minItems !== 1) found.push(`items minItems ${items?.minItems} ≠ 1`);
	if (items?.maxItems !== TILL_FROM_SERVICES_MAX_ROWS) {
		found.push(`items maxItems ${items?.maxItems} ≠ ${TILL_FROM_SERVICES_MAX_ROWS}`);
	}
	const row = items?.items;
	const fields = Object.keys(row?.properties ?? {})
		.sort()
		.join(',');
	if (fields !== 'description,doctorServiceId,totalAmountInCents')
		found.push(`row fields ${fields}`);
	if (row?.additionalProperties !== false) found.push('row additionalProperties');
	if (row?.properties?.doctorServiceId?.format !== 'uuid') found.push('doctorServiceId format');
	const description = row?.properties?.description;
	if (description?.minLength !== 1 || description?.maxLength !== TILL_ITEM_DESCRIPTION_MAX_LENGTH) {
		found.push(`description ${description?.minLength}…${description?.maxLength}`);
	}
	const price = row?.properties?.totalAmountInCents;
	if (price?.minimum !== 0 || price?.maximum !== TILL_ITEM_AMOUNT_MAX_CENTS) {
		found.push(`totalAmountInCents ${price?.minimum}…${price?.maximum}`);
	}
	const reason = schema.properties?.vatExemption;
	if (reason?.minimum !== 1 || reason?.maximum !== 31) {
		found.push(`vatExemption ${reason?.minimum}…${reason?.maximum}`);
	}
	const body = Object.keys(schema.properties ?? {})
		.sort()
		.join(',');
	if (body !== 'items,vatExemption') found.push(`body fields ${body}`);
	if (schema.additionalProperties !== false) found.push('body additionalProperties');
	return found;
}

describe('🔴 D-W61-90 / 94 · «Από τις υπηρεσίες μου» keeps the contract’s bounds (wave 6.1, card w61-w9)', () => {
	it('🔴 D-W61-90: 1 to 100 rows, each a service’s uuid, its text 1 to 500, its final price in the column’s cents; a reason 1…31; nothing else', () => {
		expect(fromServicesDrift(fromServicesSchema())).toEqual([]);
	});

	it('🔴 D-W61-90 (negative, planted): a contract whose bound moved is reported — each change on its own line', () => {
		const schema = fromServicesSchema();
		const items = schema.properties?.items ?? {};
		const row = items.items ?? {};
		expect(
			fromServicesDrift({
				...schema,
				properties: {
					...schema.properties,
					items: {
						...items,
						maxItems: 50,
						items: {
							...row,
							properties: {
								...row.properties,
								vatRate: { maximum: 24 },
								description: { ...row.properties?.description, maxLength: 255 }
							}
						}
					}
				}
			})
		).toEqual([
			'items maxItems 50 ≠ 100',
			'row fields description,doctorServiceId,totalAmountInCents,vatRate',
			'description 1…255'
		]);
		expect(fromServicesDrift({})).toHaveLength(10);
	});
});

/**
 * 🔴 D-W61-A0 / A1 / A2 (wave 6.1, screen 97, card w61-w10): what the first set-up sends is the contract's own bound, read
 * where the web reads the contract — the first numbers only of the ΑΠΥ (11.2) and the ΤΠΥ (2.1), 1 … 9 999 999; the starter
 * items by the six codes of the catalogue (1 to 6), their prices in the column's cents; a menu of payment of 1 to 19 rows
 * (🔴 D-W62-14, `w62-b1`: one per pair of the server, `iris-remote` the nineteenth, U-289), each at a place of -1 … 19. A
 * contract that says it otherwise fails here (S-22: ask), never the step.
 */
type SetupSchema = ArrayBound & {
	minProperties?: number;
	enum?: string[];
	properties?: Record<string, SetupSchema>;
	items?: SetupSchema;
};
const setupBody = (path: string, method: string): SetupSchema =>
	(contract().paths[path]?.[method]?.requestBody?.content?.['application/json']?.schema ??
		{}) as SetupSchema;
const SETUP_BOOTSTRAP = '/erp-document-series/document-series/bootstrap-defaults';
const SETUP_SEED = '/erp-item/items/actions/seed-defaults';
const SETUP_PAYMENTS = '/erp-financial-settings/office/payment-methods';

/** Every difference between the first set-up's three bodies in the contract and the steps' bounds, one line each. */
function setupDrift(bootstrap: SetupSchema, seed: SetupSchema, payments: SetupSchema): string[] {
	const found: string[] = [];
	const numbers = bootstrap.properties?.startNumbers;
	const kinds = Object.keys(numbers?.properties ?? {})
		.sort()
		.join(',');
	if (kinds !== [...TILL_SETUP_CONTINUED_KINDS].sort().join(','))
		found.push(`startNumbers kinds ${kinds}`);
	if (numbers?.minProperties !== 1)
		found.push(`startNumbers minProperties ${numbers?.minProperties}`);
	for (const kind of TILL_SETUP_CONTINUED_KINDS) {
		const bound = numbers?.properties?.[kind];
		if (bound?.minimum !== 1 || bound?.maximum !== TILL_SERIES_START_MAX) {
			found.push(`startNumbers ${kind} ${bound?.minimum}…${bound?.maximum}`);
		}
	}
	const codes = seed.properties?.codes;
	if ((codes?.items?.enum ?? []).join(',') !== TILL_ITEM_CATALOGUE_CODES.join(',')) {
		found.push(`codes enum ${(codes?.items?.enum ?? []).join(',')}`);
	}
	if (codes?.minItems !== 1 || codes?.maxItems !== TILL_ITEM_CATALOGUE_CODES.length) {
		found.push(`codes ${codes?.minItems}…${codes?.maxItems}`);
	}
	const price = seed.properties?.prices?.items?.properties?.totalAmountInCents;
	if (price?.minimum !== 0 || price?.maximum !== TILL_ITEM_AMOUNT_MAX_CENTS) {
		found.push(`prices totalAmountInCents ${price?.minimum}…${price?.maximum}`);
	}
	const methods = payments.properties?.methods;
	if (methods?.minItems !== 1 || methods?.maxItems !== TILL_PAYMENT_METHODS_MAX_ROWS) {
		found.push(`methods ${methods?.minItems}…${methods?.maxItems}`);
	}
	const priority = methods?.items?.properties?.priority;
	if (priority?.minimum !== -1 || priority?.maximum !== TILL_PAYMENT_METHODS_MAX_ROWS) {
		found.push(`priority ${priority?.minimum}…${priority?.maximum}`);
	}
	return found;
}

describe('🔴 D-W61-A0 / A1 / A2 · «Οδηγός πρώτης ρύθμισης» keeps the contract’s bounds (wave 6.1, card w61-w10)', () => {
	// Rewrites «a menu of 1 … 18 rows at -1 … 18» by D-W62-14 (card w62-w1; `w62-b1` §Φρουροί, 18 ⇒ 19 accepted by the
	// orchestrator): the bound is still the contract's own, read from it.
	it('🔴 D-W61-A0 / A1 / A2: the first numbers of 11.2 / 2.1 only, 1 … 9 999 999; the six codes, prices in cents; a menu of 1 … 19 rows at -1 … 19', () => {
		expect(
			setupDrift(
				setupBody(SETUP_BOOTSTRAP, 'post'),
				setupBody(SETUP_SEED, 'post'),
				setupBody(SETUP_PAYMENTS, 'put')
			)
		).toEqual([]);
	});

	it('🔴 D-W61-A0 (negative, planted): a contract whose bound moved is reported — each change on its own line', () => {
		const bootstrap = setupBody(SETUP_BOOTSTRAP, 'post');
		const seed = setupBody(SETUP_SEED, 'post');
		const payments = setupBody(SETUP_PAYMENTS, 'put');
		const numbers = bootstrap.properties?.startNumbers ?? {};
		const methods = payments.properties?.methods ?? {};
		expect(
			setupDrift(
				{
					...bootstrap,
					properties: {
						...bootstrap.properties,
						startNumbers: {
							...numbers,
							properties: { ...numbers.properties, '11.1': { minimum: 1, maximum: 99 } }
						}
					}
				},
				seed,
				{
					...payments,
					properties: { ...payments.properties, methods: { ...methods, maxItems: 30 } }
				}
			)
		).toEqual(['startNumbers kinds 11.1,11.2,2.1', 'methods 1…30']);
		expect(setupDrift({}, {}, {})).toHaveLength(9);
	});
});

/**
 * 🔴 D-W62-14 · U-289 (wave 6.2, screen 120, card w62-w1): the ways «Τρόποι πληρωμής» shows are the contract's own ways
 * of the menu (`ErpPaymentMethodKind`, the `PUT`'s `method`), `free` alone left out (documents without a payment); and
 * every way of a document the till names (`ErpFinancialDocumentPaymentMethod`, 96's «Εισπράξεις σήμερα», D-W62-19) is one
 * of them. A contract that grew a way fails here (S-22: ask), never the page.
 */
type EnumSchema = { enum?: string[] };
const enumOf = (name: string) =>
	(
		(
			JSON.parse(readFileSync(join(projectRoot, 'src/generated/api/openapi.json'), 'utf8')) as {
				components: { schemas: Record<string, EnumSchema> };
			}
		).components.schemas[name]?.enum ?? []
	).slice();

function waysDrift(menu: readonly string[], documents: readonly string[]): string[] {
	const page = [...TILL_PAY_METHOD_KINDS, 'free'].sort();
	const found: string[] = [];
	if ([...menu].sort().join(',') !== page.join(','))
		found.push(`menu ${[...menu].sort().join(',')}`);
	if ([...documents].sort().join(',') !== page.join(',')) {
		found.push(`documents ${[...documents].sort().join(',')}`);
	}
	return found;
}

describe('🔴 D-W62-14 · U-289 · «Τρόποι πληρωμής» keeps the contract’s ways (wave 6.2, card w62-w1)', () => {
	it('🔴 D-W62-14 · U-289: the page’s eight ways and `free` are the menu’s and the documents’ nine, `iris-remote` among them', () => {
		const menu = enumOf('ErpPaymentMethodKind');
		expect(menu).toContain('iris-remote');
		expect(waysDrift(menu, enumOf('ErpFinancialDocumentPaymentMethod'))).toEqual([]);
	});

	it('🔴 D-W62-14 (negative, planted): a contract with a way more, or one less, is reported — each list on its own line', () => {
		const menu = enumOf('ErpPaymentMethodKind');
		expect(
			waysDrift(
				[...menu, 'crypto'],
				menu.filter((way) => way !== 'iris-remote')
			)
		).toEqual([
			`menu ${[...menu, 'crypto'].sort().join(',')}`,
			`documents ${menu
				.filter((way) => way !== 'iris-remote')
				.sort()
				.join(',')}`
		]);
	});
});

/**
 * 🔴 D-W62-28 · D-W62-2C (wave 6.2, screen 121, card w62-w2): what «Τερματικά καρτών» reads and writes is the contract's own —
 * every provider of a station's card and of the IRIS is one the page reads and names, every bank of a WebECR terminal has
 * its name, and the Worldline name keeps exactly what the server takes (1 … 255, no character of control, C0 or C1). A
 * contract that grew a provider or a bank, or moved the name's rule, fails here (S-22: ask), never the page.
 */
type BodySchema = { properties?: Record<string, { maxLength?: number; pattern?: string }> };
const terminalsContract = () =>
	JSON.parse(readFileSync(join(projectRoot, 'src/generated/api/openapi.json'), 'utf8')) as {
		paths: Record<
			string,
			Record<string, { requestBody?: { content: Record<string, { schema: BodySchema }> } }>
		>;
		components: { schemas: Record<string, EnumSchema> };
	};
const worldlineLogin = () =>
	terminalsContract().paths['/erp-financial-settings/doctor/worldline-doctor-settings']?.post
		?.requestBody?.content?.['application/json']?.schema?.properties?.login ?? {};

/** Every difference between the contract and the page's reading of it, one line each. */
function terminalsDrift(
	cardProviders: readonly string[],
	irisProviders: readonly string[],
	acquirers: readonly string[],
	login: { maxLength?: number; pattern?: string }
): string[] {
	const found: string[] = [];
	for (const provider of cardProviders) {
		const read = mapTillCardTerminals({
			officeId: 'x',
			stations: [
				{
					id: '0199a0d0-0000-7000-8000-0000000000a1',
					name: 'X',
					platform: 'android',
					// The contract (regenerated with card w62-w9) names 112's `prints` of a station; 121 does not read it.
					// Nor its device key (`deviceKey`, in the contract regenerated with card w63-w4: the server of 126).
					deviceKey: null,
					prints: false,
					providers: [],
					card: { provider: provider as never, tid: 'AB12' },
					cardWorks: true,
					stopsIris: false
				}
			],
			iris: { provider: null, configured: false, options: [] },
			worldline: { required: false, missing: false, account: null }
		});
		if (read.stations[0]?.card?.provider !== provider) found.push(`card provider ${provider}`);
	}
	for (const provider of irisProviders) {
		const read = mapTillCardTerminals({
			officeId: 'x',
			stations: [],
			iris: { provider: provider as never, configured: true, options: [provider as never] },
			worldline: { required: false, missing: false, account: null }
		});
		if (!read.iris.configured) found.push(`IRIS provider ${provider}`);
	}
	for (const acquirer of acquirers) {
		const name = tillWebEcrAcquirerName(acquirer as never, 'el');
		if (!name || name === 'WebECR') {
			found.push(`bank ${acquirer}`);
		}
	}
	if (login.maxLength !== TILL_ACCOUNT_FIELD_MAX_LENGTH) found.push(`login max ${login.maxLength}`);
	if (!login.pattern) {
		found.push('login pattern: not read');
		return found;
	}
	const server = new RegExp(login.pattern, 'u');
	for (let code = 0; code < 0x100; code++) {
		const character = String.fromCharCode(code);
		if ((tillWorldlineTyped(character) === character) !== server.test(character)) {
			found.push(`login character U+${code.toString(16).padStart(4, '0')}`);
		}
	}
	return found;
}

describe('🔴 D-W62-28 · D-W62-2C · «Τερματικά καρτών» keeps the contract’s providers, banks and bounds (wave 6.2, card w62-w2)', () => {
	it('🔴 D-W62-28: the five providers of a station’s card, the six of the IRIS, every bank of a WebECR terminal; the Worldline name 1 … 255 without a character of control', () => {
		const { components } = terminalsContract();
		expect(
			terminalsDrift(
				components.schemas.ErpStationCardProvider?.enum ?? [],
				components.schemas.ErpIrisPaymentServiceProvider?.enum ?? [],
				components.schemas.WebEcrAcquirerType?.enum ?? [],
				worldlineLogin()
			)
		).toEqual([]);
		expect(components.schemas.ErpStationCardProvider?.enum).toHaveLength(5);
	});

	it('🔴 D-W62-28 (negative, planted): a provider, an IRIS provider or a bank more, a bound or a rule moved — each on its own line', () => {
		expect(
			terminalsDrift(['viva', 'paypal'], ['webecr', 'crypto'], ['nbg', 'revolut'], {
				maxLength: 128,
				pattern: '^[^\\u0000-\\u001f]*$'
			})
		).toEqual([
			'card provider paypal',
			'IRIS provider crypto',
			'bank revolut',
			'login max 128',
			...Array.from(
				{ length: 0x21 },
				(_, index) => `login character U+${(0x7f + index).toString(16).padStart(4, '0')}`
			)
		]);
	});
});

/**
 * 🔴 D-W62-30 / 32 / 39 (wave 6.2, screen 122, card w62-w3): what «Τερματικό WebECR» keeps in its fields is the server's own
 * rule, read where it lives — the TID 4 … 64 Latin letters or digits (the backend's `ERP_WEBECR_TID_*`), the name 1 … 120
 * without a character of control, C0 or C1 (the contract's `label`), the code 1 … 128 (its `authCode`), and every network a
 * bank answers through (`WebEcrNspType`). A server that says it otherwise fails here (S-22: ask), never the page.
 */
type WebEcrBound = { maxLength?: number; pattern?: string };
const webEcrContract = () =>
	JSON.parse(readFileSync(join(projectRoot, 'src/generated/api/openapi.json'), 'utf8')) as {
		paths: Record<
			string,
			Record<
				string,
				{
					requestBody?: {
						content: Record<string, { schema: { properties?: Record<string, WebEcrBound> } }>;
					};
				}
			>
		>;
		components: { schemas: Record<string, { enum?: string[] }> };
	};
const webEcrBody = (path: string, method: string) =>
	webEcrContract().paths[path]?.[method]?.requestBody?.content?.['application/json']?.schema
		?.properties ?? {};
const webEcrCommon = () => readBackend('src/shared/config/erp-payments/common/index.ts');

/** Every difference between the server / the contract and the page's bounds of 122, one line each. */
function webEcrDrift(
	common: string,
	label: WebEcrBound,
	code: WebEcrBound,
	nsps: readonly string[]
): string[] {
	const found: string[] = [];
	const constant = (name: string) => {
		const value = new RegExp(`export const ${name} = (\\d+);`, 'u').exec(common)?.[1];
		return value === undefined ? null : Number(value);
	};
	if (constant('ERP_WEBECR_TID_MIN_LENGTH') !== TILL_WEBECR_TID_MIN_LENGTH) found.push('TID min');
	if (constant('ERP_WEBECR_TID_MAX_LENGTH') !== TILL_WEBECR_TID_MAX_LENGTH) found.push('TID max');
	if (constant('ERP_WEBECR_LABEL_MAX_LENGTH') !== TILL_WEBECR_NAME_MAX_LENGTH) {
		found.push('label max (backend)');
	}
	// The page's TID rule at its edges: 3 too short, 4 and 64 pass, 65 too long.
	for (const [length, passes] of [
		[TILL_WEBECR_TID_MIN_LENGTH - 1, false],
		[TILL_WEBECR_TID_MIN_LENGTH, true],
		[TILL_WEBECR_TID_MAX_LENGTH, true],
		[TILL_WEBECR_TID_MAX_LENGTH + 1, false]
	] as const) {
		if ((tillWebEcrTidProblem('A'.repeat(length)) === null) !== passes) found.push(`TID ${length}`);
	}
	if (label.maxLength !== TILL_WEBECR_NAME_MAX_LENGTH) found.push(`label max ${label.maxLength}`);
	if (code.maxLength !== TILL_WEBECR_CODE_MAX_LENGTH) found.push(`authCode max ${code.maxLength}`);
	if (tillWebEcrCodeTyped('1'.repeat(TILL_WEBECR_CODE_MAX_LENGTH + 1)).length !== code.maxLength) {
		found.push('authCode kept');
	}
	for (const nsp of nsps) {
		if (mapTillWebEcrRoutes([{ nspType: nsp, acquirerType: 'nbg' }] as never).length !== 1) {
			found.push(`network ${nsp}`);
		}
	}
	if (!label.pattern) {
		found.push('label pattern: not read');
		return found;
	}
	const server = new RegExp(label.pattern, 'u');
	for (let point = 0; point < 0x100; point++) {
		const character = String.fromCharCode(point);
		if ((tillWebEcrNameTyped(character) === character) !== server.test(character)) {
			found.push(`label character U+${point.toString(16).padStart(4, '0')}`);
		}
	}
	return found;
}

describe('🔴 D-W62-30 / 32 / 39 · «Τερματικό WebECR» keeps the server’s rules (wave 6.2, card w62-w3)', () => {
	it('🔴 D-W62-30 / 32 / 39: the TID 4 … 64, the name 1 … 120 without a character of control, the code 128 — on `POST` and `PATCH`; every network of the contract', () => {
		const base = '/erp-financial-settings/doctor/webecr-terminals';
		const nsps = webEcrContract().components.schemas.WebEcrNspType?.enum ?? [];
		expect(nsps.length).toBeGreaterThan(0);
		for (const method of ['post', 'patch']) {
			const path = method === 'post' ? base : `${base}/{terminalId}`;
			expect(
				webEcrDrift(
					webEcrCommon(),
					webEcrBody(path, method).label ?? {},
					webEcrBody(`${base}/{terminalId}/provision`, 'post').authCode ?? {},
					nsps
				),
				method
			).toEqual([]);
		}
	});

	it('🔴 D-W62-30 (negative, planted): a server whose bound or rule moved, a network more — each on its own line', () => {
		expect(
			webEcrDrift(
				'export const ERP_WEBECR_TID_MIN_LENGTH = 5;\nexport const ERP_WEBECR_TID_MAX_LENGTH = 64;\nexport const ERP_WEBECR_LABEL_MAX_LENGTH = 100;',
				{ maxLength: 100, pattern: '^[^\\u0000-\\u001f]*$' },
				{ maxLength: 64 },
				['mellon', 'cardlink']
			)
		).toEqual([
			'TID min',
			'label max (backend)',
			'label max 100',
			'authCode max 64',
			'authCode kept',
			'network cardlink',
			...Array.from(
				{ length: 0x21 },
				(_, index) => `label character U+${(0x7f + index).toString(16).padStart(4, '0')}`
			)
		]);
	});
});

/**
 * 🔴 D-W61-B1 (wave 6.1, screen 96, card w61-w11) · 🔴 D-W62-G5 (card w62-w16): what «Ραντεβού χωρίς απόδειξη» asks is the
 * contract's own, read where it lives — since screen 117 ONE read of the appointments that arrived or were completed, its
 * `status` the comma list of the vendored `openapi.json` (each value one of its words); «Τελευταίες αποδείξεις» asks fewer
 * than the backend's `ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT`. A contract that says it otherwise fails here (S-22: ask), never
 * the page: a read past it is a 422.
 */
type QuerySchema = { pattern?: string; maxItems?: number; anyOf?: QuerySchema[] };
type QueryOperation = { parameters?: { name: string; schema?: QuerySchema }[] };
const contractParameter = (path: string, name: string): QuerySchema =>
	(
		JSON.parse(readFileSync(join(projectRoot, 'src/generated/api/openapi.json'), 'utf8')) as {
			paths: Record<string, Record<string, QueryOperation>>;
		}
	).paths[path]?.get?.parameters?.find((parameter) => parameter.name === name)?.schema ?? {};
const documentsConstants = () =>
	readBackend('src/modules/erp-financial-document/application/constants.ts');

/** Every difference between the contract / the backend and the page's reads, one line each. */
function unbilledDrift(status: QuerySchema, constants: string): string[] {
	const found: string[] = [];
	const comma = status.anyOf?.find((form) => form.pattern !== undefined)?.pattern ?? '';
	if (!comma || !new RegExp(comma, 'u').test(TILL_HOME_UNBILLED_STATUSES)) {
		found.push(
			`status comma list ${comma ? 'refuses' : 'not read'} ${TILL_HOME_UNBILLED_STATUSES}`
		);
	}
	const limit = /export const ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = (\d+);/u.exec(constants)?.[1];
	if (limit === undefined) found.push('list limit not read');
	if (limit !== undefined && TILL_HOME_LATEST_ROWS > Number(limit)) {
		found.push(`latest receipts ${TILL_HOME_LATEST_ROWS} > ${limit}`);
	}
	return found;
}

describe('🔴 D-W61-B1 · D-W62-G5 · «Ραντεβού χωρίς απόδειξη» keeps the contract’s bounds (cards w61-w11, w62-w16)', () => {
	// Rewritten by D-W62-G5 (card w62-w16): the documents' read of 50 appointment ids left the page — «ήρθε» +
	// «ολοκληρώθηκε» in ONE read with the server's `receipt` (`w62-b16` §8.9: `status` a list of values).
	it('🔴 D-W62-G5: «ήρθε» and «ολοκληρώθηκε» are ONE comma list the contract takes; the latest receipts within the backend’s 200', () => {
		expect(
			unbilledDrift(contractParameter('/appointment/appointments', 'status'), documentsConstants())
		).toEqual([]);
		expect(TILL_HOME_UNBILLED_STATUSES.split(',')).toEqual(['checked_in', 'completed']);
	});

	it('🔴 D-W62-G5 (negative, planted): a contract that takes one value, or a backend whose bound moved, is reported — each on its own line', () => {
		const status = contractParameter('/appointment/appointments', 'status');
		const single: QuerySchema = {
			anyOf: (status.anyOf ?? []).map((form) =>
				form.pattern ? { ...form, pattern: (form.pattern ?? '').replace('{0,8}', '{0,0}') } : form
			)
		};
		expect(
			unbilledDrift(
				single,
				documentsConstants().replace(
					'ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = 200',
					'ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = 4'
				)
			)
		).toEqual([
			`status comma list refuses ${TILL_HOME_UNBILLED_STATUSES}`,
			'latest receipts 5 > 4'
		]);
		expect(unbilledDrift({}, '')).toEqual([
			`status comma list not read ${TILL_HOME_UNBILLED_STATUSES}`,
			'list limit not read'
		]);
	});
});

/**
 * 🔴 D-W62-48 · D-W62-49 (wave 6.2, screen 118, card w62-w4): «Επωνυμία ή ΑΦΜ» keeps the contract's bound of a search of the
 * businesses (`listErpTraders` `search`: 1 … 200, no character of control — the page drops them), the pages are within the
 * contract's `limit`, and the list asks the customers alone (`type` knows `customer`). A contract that says it otherwise
 * fails here (S-22: ask), never the field.
 */
type TraderParameter = {
	name: string;
	schema?: Bound & { anyOf?: Bound[]; pattern?: string; enum?: unknown[] };
};
const traderParameters = (): TraderParameter[] =>
	(
		contract().paths['/erp-trader/traders']?.get as unknown as
			| { parameters?: TraderParameter[] }
			| undefined
	)?.parameters ?? [];

/** Every difference between the list's parameters in the contract and the page's bounds, one line each. */
function customersDrift(parameters: TraderParameter[]): string[] {
	const found: string[] = [];
	const of = (name: string) => parameters.find((parameter) => parameter.name === name)?.schema;
	const search = of('search');
	if (search?.maxLength !== TILL_CUSTOMERS_SEARCH_MAX_LENGTH) {
		found.push(`search maxLength ${search?.maxLength} ≠ ${TILL_CUSTOMERS_SEARCH_MAX_LENGTH}`);
	}
	if (!search?.pattern?.includes('\\u0000-\\u001f'))
		found.push('search control characters: not refused');
	const limit = of('limit');
	const most =
		limit?.anyOf?.find((bound) => bound.maximum !== undefined)?.maximum ?? limit?.maximum;
	if (
		most === undefined ||
		TILL_CUSTOMERS_PAGE_ROWS > most ||
		TILL_CUSTOMERS_ARCHIVED_ROWS > most
	) {
		found.push(
			`limit maximum ${most} < ${Math.max(TILL_CUSTOMERS_PAGE_ROWS, TILL_CUSTOMERS_ARCHIVED_ROWS)}`
		);
	}
	if (!of('type')?.enum?.includes('customer')) found.push('type customer: not offered');
	if (!of('archived')) found.push('archived: not offered');
	return found;
}

describe('🔴 D-W62-48 · D-W62-49 · «Πελατολόγιο» keeps the contract’s bounds (wave 6.2, card w62-w4)', () => {
	it('🔴 D-W62-48 · D-W62-49: «Επωνυμία ή ΑΦΜ» at most 200 without a character of control, pages within `limit`, `type=customer`, `archived`', () => {
		expect(customersDrift(traderParameters())).toEqual([]);
	});

	it('🔴 D-W62-48 (negative, planted): a contract whose bound or word moved is reported — each change on its own line', () => {
		const moved = traderParameters().map((parameter) =>
			parameter.name === 'search'
				? { ...parameter, schema: { ...parameter.schema, maxLength: 100, pattern: undefined } }
				: parameter.name === 'limit'
					? { ...parameter, schema: { anyOf: [{ maximum: 20 }] } }
					: parameter.name === 'type'
						? { ...parameter, schema: { enum: ['supplier'] } }
						: parameter
		);
		expect(customersDrift(moved)).toEqual([
			'search maxLength 100 ≠ 200',
			'search control characters: not refused',
			'limit maximum 20 < 200',
			'type customer: not offered'
		]);
		expect(customersDrift([])).toHaveLength(5);
	});
});

/**
 * 🔴 D-W64-12 … 15 (wave 6.4, screen 130 «Παραστατικά», card w64-w1; `w64-b1` §1): what the list asks is the contract's
 * own, read where it lives — the search at most the server's 100, the kinds, states and ways the filters offer each a word
 * of its closed lists (every kind and state of it offered; 🔴 D-W64-1H «Πληρωμή» is the prototype's four rows, so each way
 * they ask for is the contract's and no other is offered), the read by the cursor (`pageByCursor`, `cursor`), a page within
 * the backend's `ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT`. A contract that says it otherwise fails here (S-22: ask), never
 * the page: a read past it is a 422.
 */
type DocumentsParameter = {
	name: string;
	schema?: Bound & { anyOf?: { items?: { enum?: string[] } }[] };
};
const documentsParameters = (): DocumentsParameter[] =>
	(
		contract().paths['/erp-financial-document/documents']?.get as unknown as
			| { parameters?: DocumentsParameter[] }
			| undefined
	)?.parameters ?? [];
const DOCUMENT_KINDS = ['RECEIPT', 'INVOICE', 'CREDIT'];

/** Every difference between the list's parameters in the contract / the backend and the page's reads, one line each. */
function documentsDrift(parameters: DocumentsParameter[], constants: string): string[] {
	const found: string[] = [];
	const of = (name: string) => parameters.find((parameter) => parameter.name === name)?.schema;
	const words = (name: string) =>
		of(name)?.anyOf?.find((form) => form.items?.enum)?.items?.enum ?? [];
	const search = of('search');
	if (search?.maxLength !== TILL_DOCUMENTS_SEARCH_MAX_LENGTH) {
		found.push(`search maxLength ${search?.maxLength} ≠ ${TILL_DOCUMENTS_SEARCH_MAX_LENGTH}`);
	}
	// Rewritten by D-W64-1H (97 §4.1): «Πληρωμή» offers the prototype's four rows, no longer every way of the contract's.
	for (const [name, page, whole] of [
		['kinds', DOCUMENT_KINDS, true],
		['states', TILL_DOCUMENTS_STATES, true],
		['paymentMethods', TILL_DOCUMENTS_PAYS.flatMap((pay) => pay.methods), false]
	] as const) {
		const server = words(name);
		for (const word of page) if (!server.includes(word)) found.push(`${name} refuses ${word}`);
		for (const word of whole ? server : []) {
			if (!(page as readonly string[]).includes(word)) found.push(`${name} ${word}: not offered`);
		}
	}
	for (const name of ['pageByCursor', 'cursor']) if (!of(name)) found.push(`${name}: not offered`);
	const limit = /export const ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = (\d+);/u.exec(constants)?.[1];
	if (limit === undefined) found.push('list limit not read');
	if (limit !== undefined && TILL_DOCUMENTS_PAGE_ROWS > Number(limit)) {
		found.push(`a page of ${TILL_DOCUMENTS_PAGE_ROWS} > ${limit}`);
	}
	return found;
}

describe('🔴 D-W64-12 … 15 · «Παραστατικά» asks what the contract names (wave 6.4, card w64-w1)', () => {
	it('🔴 D-W64-12 · D-W64-13 · D-W64-15 · D-W64-1H: the search at most 100, the three kinds, five states and the ways of the four rows of «Πληρωμή» all the contract’s, the read by the cursor, a page within the backend’s 200', () => {
		expect(documentsDrift(documentsParameters(), documentsConstants())).toEqual([]);
	});

	it('🔴 D-W64-12 (negative, planted): a contract whose bound or word moved, or a backend whose limit fell, is reported — each on its own line', () => {
		const moved = documentsParameters()
			.filter((parameter) => parameter.name !== 'cursor')
			.map((parameter) =>
				parameter.name === 'search'
					? { ...parameter, schema: { ...parameter.schema, maxLength: 200 } }
					: parameter.name === 'states'
						? { ...parameter, schema: { anyOf: [{ items: { enum: ['REJECTED', 'VOIDED'] } }] } }
						: parameter.name === 'paymentMethods'
							? {
									...parameter,
									schema: {
										anyOf: [{ items: { enum: ['cash', 'pos', 'iris', 'deposit', 'check'] } }]
									}
								}
							: parameter
			);
		expect(
			documentsDrift(
				moved,
				documentsConstants().replace(
					'ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = 200',
					'ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = 20'
				)
			)
		).toEqual([
			'search maxLength 200 ≠ 100',
			'states refuses AWAITING_TRANSMISSION',
			'states refuses CARD_IN_PROGRESS',
			'states refuses CANCELED_BY_CREDIT',
			'states refuses NOT_ISSUED',
			'states VOIDED: not offered',
			// 🔴 D-W64-1H: a contract that dropped IRIS from afar; a way beyond the four rows is no drift.
			'paymentMethods refuses iris-remote',
			'cursor: not offered',
			'a page of 25 > 20'
		]);
		// Rewritten by D-W64-1H: the page asks for 5 ways (cash, pos, iris, iris-remote, deposit), no longer 9.
		expect(documentsDrift([], '')).toHaveLength(17);
	});
});

/**
 * 🔴 D-W62-48 (wave 6.2, screen 118, card w62-w4; the application's `trader-countries`): «ΑΦΜ ΕΕ» and a country's name are
 * for the 27 states of the backend's `EuMemberState` — read where it lives. A server that says it otherwise fails here.
 */
const euMemberStates = (text: string) =>
	[
		...(/export const EuMemberState = \{([^}]*)\}/u.exec(text)?.[1] ?? '').matchAll(
			/: '([A-Z]{2})'/gu
		)
	]
		.map((match) => match[1])
		.sort();

describe('🔴 D-W62-48 · «ΑΦΜ ΕΕ» is for the states of the EU the server knows (wave 6.2, card w62-w4)', () => {
	it('🔴 D-W62-48: the page’s 27 are the backend’s `EuMemberState`, Greece among them', () => {
		const server = euMemberStates(readBackend('src/shared/config/countries/index.ts'));
		expect(server).toHaveLength(27);
		expect([...TILL_EU_COUNTRIES].sort()).toEqual(server);
	});

	it('🔴 D-W62-48 (negative, planted): a state more or less on the server is a difference', () => {
		const text = readBackend('src/shared/config/countries/index.ts');
		expect(euMemberStates(text.replace("  SWEDEN: 'SE',\n", ''))).toHaveLength(26);
		expect(euMemberStates(text.replace('EuMemberState = {', 'EuMemberStates = {'))).toEqual([]);
	});
});

/**
 * 🔴 D-W62-57 (wave 6.2, screen 119, card w62-w5; `w62-b5` §2): what «Ο πελάτης» keeps in its fields is within the contract's
 * bounds on `POST` and `PATCH` of a business — a name, an address, a city, a tax office and an activity at most 255 (the
 * page's are not more), a postal code within 50, a phone within 20, an email 3 … 254, every text without a character of
 * control. A contract that says it otherwise fails here (S-22: ask), never the field.
 */
type TraderBound = Bound & { minLength?: number; pattern?: string };
type TraderBody = { properties?: Record<string, TraderBound & { anyOf?: TraderBound[] }> };
const traderBody = (method: 'post' | 'patch'): TraderBody => {
	const path = method === 'post' ? '/erp-trader/traders' : '/erp-trader/traders/{traderId}';
	const operation = (contract().paths as Record<string, Record<string, unknown>>)[path]?.[
		method
	] as { requestBody?: { content?: { 'application/json'?: { schema?: TraderBody } } } } | undefined;
	return operation?.requestBody?.content?.['application/json']?.schema ?? {};
};

/** Every difference between a body of the contract and the page's bounds, one line each. */
function customerBodyDrift(body: TraderBody): string[] {
	const found: string[] = [];
	const most = (field: string, page: number, label = field) => {
		const schema = body.properties?.[field];
		const bound = schema?.maxLength ?? schema?.anyOf?.find((entry) => entry.maxLength)?.maxLength;
		const pattern = schema?.pattern ?? schema?.anyOf?.find((entry) => entry.pattern)?.pattern;
		if (bound === undefined || page > bound) found.push(`${label} maxLength ${bound} < ${page}`);
		if (!pattern?.includes('\\u0000-\\u001f'))
			found.push(`${label} control characters: not refused`);
	};
	most('name', TILL_CUSTOMER_NAME_MAX_LENGTH);
	most('address', TILL_CUSTOMER_ADDRESS_MAX_LENGTH);
	most('city', TILL_CUSTOMER_CITY_MAX_LENGTH);
	most('taxOffice', TILL_CUSTOMER_TAX_OFFICE_MAX_LENGTH);
	most('jobTitle', TILL_CUSTOMER_ACTIVITY_MAX_LENGTH);
	most('postalCode', TILL_CUSTOMER_POSTAL_CODE_MAX_LENGTH);
	most('phoneNumber', TILL_CUSTOMER_PHONE_MAX_LENGTH);
	most('email', TILL_CUSTOMER_EMAIL_MAX_LENGTH);
	const email = body.properties?.email?.anyOf?.find((entry) => entry.minLength !== undefined);
	if (email?.minLength !== TILL_CUSTOMER_EMAIL_MIN_LENGTH) {
		found.push(`email minLength ${email?.minLength} ≠ ${TILL_CUSTOMER_EMAIL_MIN_LENGTH}`);
	}
	return found;
}

describe('🔴 D-W62-57 · «Ο πελάτης» keeps the contract’s bounds (wave 6.2, card w62-w5)', () => {
	it('🔴 D-W62-57: the details 255, the postal code 50, the phone 20, the email 3 … 254, none with a character of control — on `POST` and `PATCH`', () => {
		expect(customerBodyDrift(traderBody('post'))).toEqual([]);
		expect(customerBodyDrift(traderBody('patch'))).toEqual([]);
	});

	it('🔴 D-W62-57 (negative, planted): a contract whose bound or rule moved is reported — each change on its own line', () => {
		const body = traderBody('patch');
		const moved: TraderBody = {
			properties: {
				...body.properties,
				name: { maxLength: 100 },
				email: { anyOf: [{ minLength: 5, maxLength: 120 }] }
			}
		};
		expect(customerBodyDrift(moved)).toEqual([
			'name maxLength 100 < 255',
			'name control characters: not refused',
			'email maxLength 120 < 254',
			'email control characters: not refused',
			'email minLength 5 ≠ 3'
		]);
		expect(customerBodyDrift({})).toHaveLength(17);
	});
});

type CartNote = { anyOf?: { maxLength?: number; pattern?: string }[] };
const cartPatchNote = (): CartNote | undefined => {
	const operation = (contract().paths as Record<string, Record<string, unknown>>)[
		'/erp-cart/carts/{cartId}'
	]?.patch as
		| {
				requestBody?: {
					content?: { 'application/json'?: { schema?: { properties?: { notes?: CartNote } } } };
				};
		  }
		| undefined;
	return operation?.requestBody?.content?.['application/json']?.schema?.properties?.notes;
};

/** D-W62-61: what the contract's note and the server's quantity say otherwise than the page, one line each. */
function saleDrift(note: CartNote | undefined, policy: string): string[] {
	const found: string[] = [];
	const bound = note?.anyOf?.find((entry) => entry.maxLength !== undefined);
	if (bound?.maxLength !== TILL_SALE_NOTE_MAX_LENGTH) {
		found.push(`notes maxLength ${bound?.maxLength} ≠ ${TILL_SALE_NOTE_MAX_LENGTH}`);
	}
	if (!bound?.pattern?.includes('\\u0000-\\u0009'))
		found.push('notes control characters: not refused');
	const precision = /QUANTITY_SCHEMA = Joi\.number\(\)\.greater\(0\)\.precision\((\d+)\)/u.exec(
		policy
	)?.[1];
	if (Number(precision) !== TILL_SALE_QUANTITY_DECIMALS) {
		found.push(`quantity precision ${precision} ≠ ${TILL_SALE_QUANTITY_DECIMALS}`);
	}
	return found;
}

describe('🔴 D-W62-61 · «Νέα απόδειξη» keeps the contract’s bounds (wave 6.2, card w62-w6)', () => {
	const policy = () => readBackend('src/modules/erp-cart/domain/policies/cart/Policy.ts');

	it('D-W62-61: «Σημείωση» at most 500, no control character but the line feed (the contract’s `PATCH`); a quantity of three decimals (the server’s policy)', () => {
		expect(saleDrift(cartPatchNote(), policy())).toEqual([]);
	});

	it('D-W62-61 (negative, planted): a contract or a policy whose bound moved is reported — each change on its own line', () => {
		expect(
			saleDrift(
				{ anyOf: [{ maxLength: 4000, pattern: '^.*$' }] },
				'const QUANTITY_SCHEMA = Joi.number().greater(0).precision(2)'
			)
		).toEqual([
			'notes maxLength 4000 ≠ 500',
			'notes control characters: not refused',
			'quantity precision 2 ≠ 3'
		]);
	});
});

/** D-W62-73 · D-W62-78: what the contract's new line says otherwise than 108's price and amount, one line each. */
function lineDrift(body: SeriesBodies, digits: number, decimals: number): string[] {
	const found: string[] = [];
	const price = body.grossUnitPriceInCents;
	if (price?.maximum !== TILL_ITEM_AMOUNT_MAX_CENTS) {
		found.push(`grossUnitPriceInCents maximum ${price?.maximum} ≠ ${TILL_ITEM_AMOUNT_MAX_CENTS}`);
	}
	if (price?.minimum !== 0) found.push(`grossUnitPriceInCents minimum ${price?.minimum} ≠ 0`);
	if (!('documentSeriesId' in body)) found.push('documentSeriesId: not in the body');
	const typed = Number('9'.repeat(digits)) * 10 ** Math.max(0, 2 - decimals);
	if (!(typed <= TILL_ITEM_AMOUNT_MAX_CENTS)) {
		found.push(`${digits} digits with ${decimals} decimals pass the bound`);
	}
	return found;
}

describe('🔴 D-W62-73 · D-W62-78 · «Προσθήκη στην απόδειξη» keeps the contract’s bound of a line’s price (wave 6.2, card w62-w7)', () => {
	it('D-W62-73: the price of this receipt is 0 … the bound of an item’s price, the goods’ series rides in the same body; 7 digits typed never pass it', () => {
		expect(
			lineDrift(
				bodyOf('/erp-cart/carts/{cartId}/lines', 'post'),
				TILL_SALE_AMOUNT_DIGITS,
				TILL_SALE_AMOUNT_DECIMALS
			)
		).toEqual([]);
	});

	it('D-W62-73 (negative, planted): a contract whose bound moved, a body without the series, digits that pass the bound — each on its own line', () => {
		expect(lineDrift({ grossUnitPriceInCents: { minimum: 1, maximum: 99 } }, 12, 0)).toEqual([
			'grossUnitPriceInCents maximum 99 ≠ 2147483647',
			'grossUnitPriceInCents minimum 1 ≠ 0',
			'documentSeriesId: not in the body',
			'12 digits with 0 decimals pass the bound'
		]);
	});
});

/** D-W62-81: what the contract's change of a line says otherwise than 109's quantity and price, one line each. */
function lineChangeDrift(change: SeriesBodies, added: SeriesBodies, top: number): string[] {
	const found: string[] = [];
	for (const [name, body] of [
		['PATCH', change],
		['POST', added]
	] as const) {
		if (body.quantity?.maximum !== TILL_ITEM_QUANTITY_MAX) {
			found.push(`${name} quantity maximum ${body.quantity?.maximum} ≠ ${TILL_ITEM_QUANTITY_MAX}`);
		}
		if (body.grossUnitPriceInCents?.maximum !== TILL_ITEM_AMOUNT_MAX_CENTS) {
			found.push(
				`${name} grossUnitPriceInCents maximum ${body.grossUnitPriceInCents?.maximum} ≠ ${TILL_ITEM_AMOUNT_MAX_CENTS}`
			);
		}
	}
	if (top > TILL_ITEM_QUANTITY_MAX) found.push(`«+» passes the quantity's bound: ${top}`);
	return found;
}

describe('🔴 D-W62-81 · «Η γραμμή» keeps the contract’s bounds of a line (wave 6.2, card w62-w8)', () => {
	it('D-W62-81: the quantity at most 9 999 999 and the price at most the bound of an item’s price, on `PATCH lines/{n}` and `POST lines`; «+» of 109 stops there', () => {
		expect(
			lineChangeDrift(
				bodyOf('/erp-cart/carts/{cartId}/lines/{lineNumber}', 'patch'),
				bodyOf('/erp-cart/carts/{cartId}/lines', 'post'),
				tillSaleLineStep(TILL_ITEM_QUANTITY_MAX, 1)
			)
		).toEqual([]);
	});

	it('D-W62-81 (negative, planted): a contract whose bound moved or is gone, a «+» past the bound — each on its own line', () => {
		expect(
			lineChangeDrift(
				{ quantity: { maximum: 99 }, grossUnitPriceInCents: {} },
				{ quantity: {}, grossUnitPriceInCents: { maximum: 1 } },
				TILL_ITEM_QUANTITY_MAX + 1
			)
		).toEqual([
			'PATCH quantity maximum 99 ≠ 9999999',
			'PATCH grossUnitPriceInCents maximum undefined ≠ 2147483647',
			'POST quantity maximum undefined ≠ 9999999',
			'POST grossUnitPriceInCents maximum 1 ≠ 2147483647',
			"«+» passes the quantity's bound: 10000000"
		]);
	});
});

type ListRow = { properties?: Record<string, { type?: string }>; required?: string[] };

/**
 * D-W62-92 · D-W62-96: where «takes services only» of 110 comes from, one line per difference — the contract's row of the
 * office's series carries it (a required boolean), and the sale's code reads it and keeps no table of myDATA codes.
 */
function serviceOnlyDrift(
	row: ListRow,
	readers: { path: string; text: string }[],
	window: { path: string; text: string }[]
): string[] {
	const found: string[] = [];
	if (row.properties?.serviceOnly?.type !== 'boolean')
		found.push('serviceOnly: not a boolean of the row');
	if (!row.required?.includes('serviceOnly')) found.push('serviceOnly: not required');
	for (const { path, text } of readers) {
		if (!/\bserviceOnly\b/u.test(text)) found.push(`${path}: reads no serviceOnly`);
	}
	for (const { path, text } of window) {
		if (/['"](?:11\.[1-4]|[1-5]\.\d)['"]/u.test(text))
			found.push(`${path}: a table of myDATA codes`);
	}
	return found;
}

const SERVICE_ONLY_READERS = [
	'src/modules/till/api/series/map.ts',
	'src/modules/till/lib/sale-series/index.ts'
];
const SERIES_WINDOW = [
	'src/modules/till/lib/sale-series/index.ts',
	'src/modules/till/ui/sale/hooks/use-series.svelte.ts',
	'src/modules/till/ui/sale/components/series-sheet.svelte'
];
const sourceOf = (path: string) => ({ path, text: readFileSync(join(projectRoot, path), 'utf8') });

describe('🔴 D-W62-92 · D-W62-96 · «Παραστατικό για αυτή την απόδειξη» reads «μόνο υπηρεσίες» from the server (wave 6.2, card w62-w9)', () => {
	it('D-W62-92 · D-W62-96: the contract’s row of the office’s series carries `serviceOnly`; the window’s rule and the series’ mapper read it, no code table of ours', () => {
		const spec = JSON.parse(
			readFileSync(join(projectRoot, 'src/generated/api/openapi.json'), 'utf8')
		) as { components: { schemas: Record<string, ListRow> } };
		expect(
			serviceOnlyDrift(
				spec.components.schemas.ErpDocumentSeriesListItemView ?? {},
				SERVICE_ONLY_READERS.map(sourceOf),
				SERIES_WINDOW.map(sourceOf)
			)
		).toEqual([]);
	});

	it('D-W62-92 · D-W62-96 (negative, planted): a row without the flag, a reader that does not read it, a table of codes — each on its own line', () => {
		expect(
			serviceOnlyDrift(
				{ properties: { serviceOnly: { type: 'string' } } },
				[{ path: 'a.ts', text: 'const closed = series.isRetail;' }],
				[{ path: 'b.ts', text: "const SERVICE_ONLY = ['11.2', '2.1'];" }]
			)
		).toEqual([
			'serviceOnly: not a boolean of the row',
			'serviceOnly: not required',
			'a.ts: reads no serviceOnly',
			'b.ts: a table of myDATA codes'
		]);
	});
});

type CustomerBody = {
	properties?: Record<
		string,
		{
			anyOf?: { properties?: { kind?: { enum?: string[] } } }[];
			properties?: Record<string, unknown>;
		}
	>;
};
const SALE_PATIENT_KINDS = ['account', 'relative', 'record'];
const schemaOf = (path: string, method: string): CustomerBody =>
	(contract().paths[path]?.[method]?.requestBody?.content?.['application/json']?.schema ??
		{}) as CustomerBody;

/** D-W62-A0 · A2 · A3 · AE: what 111's writes send and the contract does not name, one line each. */
function customerDrift(
	patch: CustomerBody,
	counterpart: CustomerBody,
	create: CustomerBody
): string[] {
	const found: string[] = [];
	const kinds = patch.properties?.patient?.anyOf?.find((entry) => entry.properties)?.properties
		?.kind?.enum;
	if (JSON.stringify(kinds) !== JSON.stringify(SALE_PATIENT_KINDS)) {
		found.push(`PATCH patient kinds ${JSON.stringify(kinds)}`);
	}
	if (!patch.properties?.documentSeriesId) found.push('PATCH documentSeriesId: not in the body');
	if (!counterpart.properties?.registry?.properties?.receiptId) {
		found.push('PUT counterpart registry.receiptId: not in the body');
	}
	if (!counterpart.properties?.documentSeriesId) {
		found.push('PUT counterpart documentSeriesId: not in the body');
	}
	if (!create.properties?.receiptId) found.push('POST traders receiptId: not in the body');
	return found;
}

describe('🔴 D-W62-A0 · D-W62-A2 · D-W62-A3 · D-W62-AE · «Πελάτης» sends what the contract names (wave 6.2, card w62-w10)', () => {
	it('D-W62-A0 · A2 · A3 · AE: the patient by its key of «Οι ασθενείς μου» (account, relative, record) with a series beside it; the business with the registry’s receipt and a series; a new customer from the receipt', () => {
		expect(
			customerDrift(
				schemaOf('/erp-cart/carts/{cartId}', 'patch'),
				schemaOf('/erp-cart/carts/{cartId}/counterpart', 'put'),
				schemaOf('/erp-trader/traders', 'post')
			)
		).toEqual([]);
	});

	it('D-W62-A0 · A3 (negative, planted): another key, a body without the series or the receipt — each on its own line', () => {
		expect(
			customerDrift(
				{ properties: { patient: { anyOf: [{ properties: { kind: { enum: ['account'] } } }] } } },
				{ properties: { registry: { properties: {} } } },
				{ properties: {} }
			)
		).toEqual([
			'PATCH patient kinds ["account"]',
			'PATCH documentSeriesId: not in the body',
			'PUT counterpart registry.receiptId: not in the body',
			'PUT counterpart documentSeriesId: not in the body',
			'POST traders receiptId: not in the body'
		]);
	});
});

type CheckoutBody = {
	properties?: {
		payment?: { properties?: Record<string, { maxLength?: number; format?: string }> };
		delivery?: { properties?: Record<string, { maxLength?: number }> };
		print?: { properties?: Record<string, { format?: string }> };
	};
};
type StationBody = {
	properties?: { stationType?: { enum?: string[] }; platform?: { enum?: string[] } };
};

/** D-W62-B0 … BD: what 112 sends and the contract does not name (or bounds otherwise), one line each. */
function checkoutDrift(checkout: CheckoutBody, station: StationBody): string[] {
	const found: string[] = [];
	const payment = checkout.properties?.payment?.properties ?? {};
	const delivery = checkout.properties?.delivery?.properties ?? {};
	if (payment.targetStationId?.format !== 'uuid')
		found.push('payment.targetStationId: not a uuid of the body');
	if (payment.reference?.maxLength !== TILL_SALE_PAY_REFERENCE_MAX_LENGTH) {
		found.push(
			`payment.reference ${payment.reference?.maxLength} ≠ ${TILL_SALE_PAY_REFERENCE_MAX_LENGTH}`
		);
	}
	if (!payment.terminalId) found.push('payment.terminalId: not in the body');
	if (!delivery.smsRecipient) found.push('delivery.smsRecipient: not in the body');
	if (delivery.email?.maxLength !== TILL_SALE_PAY_EMAIL_MAX_LENGTH) {
		found.push(`delivery.email ${delivery.email?.maxLength} ≠ ${TILL_SALE_PAY_EMAIL_MAX_LENGTH}`);
	}
	if (checkout.properties?.print?.properties?.stationId?.format !== 'uuid') {
		found.push('print.stationId: not a uuid of the body');
	}
	if (!station.properties?.stationType?.enum?.includes('BROWSER_CLIENT')) {
		found.push('station BROWSER_CLIENT: not in the body');
	}
	if (!station.properties?.platform?.enum?.includes('web'))
		found.push('station web: not in the body');
	return found;
}

describe('🔴 D-W62-B0 … BD · «Πληρωμή» sends what the contract names (wave 6.2, card w62-w11)', () => {
	it('D-W62-B0 · B2 · B3 · BB: the target device, the bank reference (40), the recipient typed now, the email (254), this browser’s station', () => {
		expect(
			checkoutDrift(
				schemaOf('/erp-cart/carts/{cartId}/checkout', 'post') as unknown as CheckoutBody,
				schemaOf('/erp-print-station/office/stations', 'post') as unknown as StationBody
			)
		).toEqual([]);
	});

	it('D-W62-B0 … BD (negative, planted): a contract without them, or with other bounds — each on its own line', () => {
		expect(
			checkoutDrift(
				{
					properties: {
						payment: { properties: { reference: { maxLength: 60 } } },
						delivery: { properties: {} }
					}
				},
				{ properties: { stationType: { enum: ['DEVICE_APP'] }, platform: { enum: ['android'] } } }
			)
		).toEqual([
			'payment.targetStationId: not a uuid of the body',
			'payment.reference 60 ≠ 40',
			'payment.terminalId: not in the body',
			'delivery.smsRecipient: not in the body',
			'delivery.email undefined ≠ 254',
			'print.stationId: not a uuid of the body',
			'station BROWSER_CLIENT: not in the body',
			'station web: not in the body'
		]);
	});
});

type RunContract = {
	components?: {
		schemas?: Record<string, { properties?: Record<string, unknown>; enum?: string[] }>;
	};
	paths?: Record<string, Record<string, { requestBody?: unknown; responses?: unknown }>>;
};
type RunCancelBody = {
	properties?: Record<string, { enum?: string[]; maxLength?: number }>;
	required?: string[];
};

const RUN_READ = '/erp-financial-document/payment-attempts/{attemptId}';
// The page's closed fields (D-W62-C0) the mapper reads, and the phases and places it knows (D-W62-C7).
const RUN_FIELDS = [
	'phase',
	'place',
	'method',
	'amountInCents',
	'series',
	'itemCount',
	'customerName',
	'delivery',
	'expiresAt',
	'serverNow',
	'pollIntervalMs',
	'cancellable',
	'documentId',
	'cartId'
];
const RUN_PHASES = [
	'STARTED',
	'AWAITING_TARGET',
	'AT_PROVIDER',
	'ASKING_PROVIDER',
	'APPROVED',
	'DECLINED',
	'CANCELLED',
	'FAILED',
	'EXPIRED',
	'UNCERTAIN',
	'MANUAL_REVIEW'
];

/** D-W62-C0 · C1 · C7: what 113 reads and sends and the contract does not name (or names otherwise), one line each. */
function runDrift(api: RunContract): string[] {
	const found: string[] = [];
	const schemas = api.components?.schemas ?? {};
	const view = schemas.ErpFinancialDocumentPaymentAttemptPageView?.properties ?? {};
	for (const field of RUN_FIELDS)
		if (!(field in view)) found.push(`read ${field}: not in the view`);
	const phases = schemas.ErpFinancialDocumentPaymentRunPhase?.enum ?? [];
	if (JSON.stringify(phases) !== JSON.stringify(RUN_PHASES)) {
		found.push(`phases ${JSON.stringify(phases)}`);
	}
	const places = schemas.ErpFinancialDocumentPaymentPlaceKind?.enum ?? [];
	if (JSON.stringify(places) !== JSON.stringify(['THIS_DEVICE', 'WEBECR', 'TARGET_DEVICE'])) {
		found.push(`places ${JSON.stringify(places)}`);
	}
	if (!api.paths?.[RUN_READ]?.get)
		found.push('GET …/payment-attempts/{attemptId}: not in the contract');
	const cancel = ((
		api.paths?.[`${RUN_READ}/cancel`]?.post?.requestBody as {
			content?: Record<string, { schema?: RunCancelBody }>;
		}
	)?.content?.['application/json']?.schema ?? {}) as RunCancelBody;
	if (!cancel.properties?.reason?.enum?.includes('user_cancelled_before_launch')) {
		found.push('cancel reason user_cancelled_before_launch: not in the body');
	}
	if (!cancel.required?.includes('clientResultId'))
		found.push('cancel clientResultId: not required');
	if ((cancel.properties?.clientResultId?.maxLength ?? 0) < 36) {
		found.push('cancel clientResultId: shorter than a uuid');
	}
	return found;
}

describe('🔴 D-W62-C0 · C1 · C7 · «Κάρτα σε εξέλιξη» reads and sends what the contract names (wave 6.2, card w62-w12)', () => {
	it('D-W62-C0 · C1 · C7: the page’s closed fields, its phases and places, the read and the cancel `user_cancelled_before_launch` with a uuid of the press', () => {
		expect(runDrift(contract() as unknown as RunContract)).toEqual([]);
	});

	it('D-W62-C0 · C1 · C7 (negative, planted): a contract without them, another phase, a cancel without the press’s id — each on its own line', () => {
		expect(
			runDrift({
				components: {
					schemas: {
						ErpFinancialDocumentPaymentAttemptPageView: { properties: { phase: {}, place: {} } },
						ErpFinancialDocumentPaymentRunPhase: { enum: ['STARTED', 'SENT_TO_NSP'] },
						ErpFinancialDocumentPaymentPlaceKind: { enum: ['THIS_DEVICE'] }
					}
				},
				paths: {
					[`${RUN_READ}/cancel`]: {
						post: {
							requestBody: {
								content: {
									'application/json': {
										schema: {
											properties: {
												reason: { enum: ['user_cancelled_waiting'] },
												clientResultId: { maxLength: 16 }
											},
											required: ['reason']
										}
									}
								}
							}
						}
					}
				}
			})
		).toEqual([
			...RUN_FIELDS.filter((field) => !['phase', 'place'].includes(field)).map(
				(field) => `read ${field}: not in the view`
			),
			'phases ["STARTED","SENT_TO_NSP"]',
			'places ["THIS_DEVICE"]',
			'GET …/payment-attempts/{attemptId}: not in the contract',
			'cancel reason user_cancelled_before_launch: not in the body',
			'cancel clientResultId: not required',
			'cancel clientResultId: shorter than a uuid'
		]);
	});
});

// D-W62-D0 · D2 (card w62-w13, screen 114): how a payment ended, as the mapper reads it from the read and from the answers of
// `decision` / `verify`; the outcomes and the provider's words it knows.
const FAIL_FIELDS = [
	'outcome',
	'startedAt',
	'awaitsDecision',
	'closesAt',
	'providerSays',
	'providerCheckedAt'
];
const FAIL_OUTCOMES = [
	'DECLINED',
	'CANCELLED_AT_TERMINAL',
	'CANCELLED_IN_PROVIDER_APP',
	'CANCELLED_ON_DEVICE',
	'CANCELLED_BEFORE_START',
	'TIMED_OUT',
	'CLOSED_WITHOUT_ANSWER',
	'FAILED',
	'UNCERTAIN',
	'DECLARED_NOT_PAID',
	'MANUAL_REVIEW',
	'AWAITING_TARGET_ANSWER'
];

/** D-W62-D0 · D2 · D7: what 114 reads and sends and the contract does not name (or names otherwise), one line each. */
function failDrift(api: RunContract): string[] {
	const found: string[] = [];
	const schemas = api.components?.schemas ?? {};
	for (const name of [
		'ErpFinancialDocumentPaymentAttemptPageView',
		'ErpFinancialDocumentWebEcrVerificationPageView'
	]) {
		const view = schemas[name]?.properties ?? {};
		for (const field of [...FAIL_FIELDS, ...RUN_FIELDS]) {
			if (!(field in view)) found.push(`${name} ${field}: not in the view`);
		}
	}
	const outcomes = schemas.ErpFinancialDocumentPaymentOutcome?.enum ?? [];
	if (JSON.stringify(outcomes) !== JSON.stringify(FAIL_OUTCOMES)) {
		found.push(`outcomes ${JSON.stringify(outcomes)}`);
	}
	const says = schemas.ErpFinancialDocumentPaymentProviderSays?.enum ?? [];
	if (JSON.stringify(says) !== JSON.stringify(['APPROVED', 'DECLINED', 'CANCELLED', 'NO_ANSWER'])) {
		found.push(`provider says ${JSON.stringify(says)}`);
	}
	const decision = ((
		api.paths?.[`${RUN_READ}/decision`]?.post?.requestBody as {
			content?: Record<string, { schema?: RunCancelBody }>;
		}
	)?.content?.['application/json']?.schema ?? {}) as RunCancelBody;
	const claims = decision.properties?.decision?.enum ?? [];
	if (JSON.stringify(claims) !== JSON.stringify(['approve', 'decline'])) {
		found.push(`decision ${JSON.stringify(claims)}`);
	}
	if (!api.paths?.[`${RUN_READ}/verify`]?.post) found.push('POST …/verify: not in the contract');
	return found;
}

describe('🔴 D-W62-D0 · D2 · «Η πληρωμή δεν ολοκληρώθηκε» reads and sends what the contract names (wave 6.2, card w62-w13)', () => {
	it('D-W62-D0 · D2 · D7: the outcome’s closed fields in the read and in the answers of `decision` / `verify`, the twelve outcomes, the provider’s four words, `approve` / `decline`', () => {
		expect(failDrift(contract() as unknown as RunContract)).toEqual([]);
	});

	it('D-W62-D0 · D2 (negative, planted): a contract without them, another outcome, a statement of another word — each on its own line', () => {
		expect(
			failDrift({
				components: {
					schemas: {
						ErpFinancialDocumentPaymentAttemptPageView: {
							properties: Object.fromEntries(
								[...FAIL_FIELDS, ...RUN_FIELDS].map((field) => [field, {}])
							)
						},
						ErpFinancialDocumentPaymentOutcome: { enum: ['DECLINED', 'ISSUED'] },
						ErpFinancialDocumentPaymentProviderSays: { enum: ['APPROVED'] }
					}
				},
				paths: {
					[`${RUN_READ}/decision`]: {
						post: {
							requestBody: {
								content: {
									'application/json': {
										schema: { properties: { decision: { enum: ['paid', 'not-paid'] } } }
									}
								}
							}
						}
					}
				}
			})
		).toEqual([
			...[...FAIL_FIELDS, ...RUN_FIELDS].map(
				(field) => `ErpFinancialDocumentWebEcrVerificationPageView ${field}: not in the view`
			),
			'outcomes ["DECLINED","ISSUED"]',
			'provider says ["APPROVED"]',
			'decision ["paid","not-paid"]',
			'POST …/verify: not in the contract'
		]);
	});
});

// D-W62-E0 · E1 · EH (card w62-w14, screen 115): what the page reads of the issued receipt, the states and words it knows,
// and what «Στείλτε ξανά» / «Ξανά» send.
const DONE_READ = '/erp-financial-document/documents/{documentId}';
const DONE_FIELDS = [
	'id',
	'officeId',
	'amountInCents',
	'series',
	'itemCount',
	'customerName',
	'issuedAt',
	'paidWith',
	'transmission',
	'delivery',
	'smsUnits',
	'serverNow',
	'pollIntervalMs',
	'trader'
];
const DONE_STATES = [
	'TRANSMITTED',
	'TRANSMITTING',
	'DEFERRED',
	'AWAITING_CARD_CONFIRMATION',
	'REJECTED',
	'NOT_TRANSMITTED',
	'NOT_ISSUED'
];
const DONE_REASONS = [
	'INVALID_DATA',
	'TOTALS_MISMATCH',
	'CARD_PAYMENT_MISSING',
	'CARD_AMOUNT_MISMATCH',
	'CARD_PAYMENT_UNEXPECTED',
	'CARD_PAYMENT_INVALID',
	'AADE_REFUSED'
];
const DONE_STATUSES = ['PENDING', 'DONE', 'AWAITING_TRANSMISSION', 'RETRYING', 'FAILED'];

type DoneSchema = {
	properties?: Record<string, DoneSchema & { enum?: string[]; maxLength?: number }>;
	enum?: string[];
	required?: string[];
};
type DoneContract = {
	components?: { schemas?: Record<string, DoneSchema> };
	paths?: Record<
		string,
		Record<
			string,
			{ requestBody?: { content?: Record<string, { schema?: DoneSchema }> } } | undefined
		>
	>;
};

/** D-W62-E0 · E1 · EH: what 115 reads and sends and the contract does not name (or names otherwise), one line each. */
function doneDrift(api: DoneContract): string[] {
	const found: string[] = [];
	const schemas = api.components?.schemas ?? {};
	const view = schemas.ErpFinancialDocumentPageView?.properties ?? {};
	for (const field of DONE_FIELDS)
		if (!(field in view)) found.push(`read ${field}: not in the view`);
	const transmission = view.transmission?.properties ?? {};
	for (const field of ['state', 'mark', 'qrUrl', 'rejectionReason']) {
		if (!(field in transmission)) found.push(`transmission.${field}: not in the view`);
	}
	const same = (name: string, expected: string[]) => {
		const values = schemas[name]?.enum ?? [];
		if (JSON.stringify(values) !== JSON.stringify(expected)) {
			found.push(`${name} ${JSON.stringify(values)}`);
		}
	};
	same('ErpFinancialDocumentIssuedTransmissionState', DONE_STATES);
	same('ErpFinancialDocumentRejectionReason', DONE_REASONS);
	same('ErpFinancialDocumentIssuedDeliveryStatus', DONE_STATUSES);
	if (!api.paths?.[DONE_READ]?.get) found.push('GET …/documents/{documentId}: not in the contract');
	const followUp = schemas.DeliveryDocumentFollowUpView?.properties?.recipient?.properties ?? {};
	for (const field of ['phoneMasked', 'emailMasked']) {
		if (!(field in followUp)) found.push(`follow-up recipient.${field}: not in the view`);
	}
	const body = (path: string) =>
		api.paths?.[path]?.post?.requestBody?.content?.['application/json']?.schema ?? {};
	const send = body('/erp-print-station/delivery/jobs');
	for (const field of ['officeId', 'stationId', 'documentId', 'method']) {
		if (!send.required?.includes(field)) found.push(`send ${field}: not required`);
	}
	if (JSON.stringify(send.properties?.method?.enum) !== JSON.stringify(['PRINT', 'SMS', 'EMAIL'])) {
		found.push(`send method ${JSON.stringify(send.properties?.method?.enum)}`);
	}
	if ((send.properties?.phone?.maxLength ?? 0) < TILL_SALE_PAY_MOBILE_MAX_LENGTH) {
		found.push(
			`send phone ${send.properties?.phone?.maxLength} < ${TILL_SALE_PAY_MOBILE_MAX_LENGTH}`
		);
	}
	if ((send.properties?.email?.maxLength ?? 0) < TILL_SALE_PAY_EMAIL_MAX_LENGTH) {
		found.push(
			`send email ${send.properties?.email?.maxLength} < ${TILL_SALE_PAY_EMAIL_MAX_LENGTH}`
		);
	}
	const action = body('/erp-print-station/delivery/jobs/{jobId}/actions');
	if (JSON.stringify(action.properties?.action?.enum) !== JSON.stringify(['SMS', 'EMAIL'])) {
		found.push(`action ${JSON.stringify(action.properties?.action?.enum)}`);
	}
	return found;
}

describe('🔴 D-W62-E0 · E1 · EH · «Εκδόθηκε» reads and sends what the contract names (wave 6.2, card w62-w14)', () => {
	it('D-W62-E0 · E1 · EH: the page’s closed fields with `transmission.qrUrl`, the seven states, the seven reasons, the five statuses; the send and «Ξανά» with their bodies; the kept recipient masked', () => {
		expect(doneDrift(contract() as unknown as DoneContract)).toEqual([]);
		expect(TILL_SALE_QR_URL_MAX_LENGTH).toBe(1_000);
	});

	it('D-W62-E0 · E1 · EH (negative, planted): a contract without them, another state, a send of other ways — each on its own line', () => {
		expect(
			doneDrift({
				components: {
					schemas: {
						ErpFinancialDocumentPageView: {
							properties: { id: {}, transmission: { properties: { qrUrlAADE: {} } } }
						},
						ErpFinancialDocumentIssuedTransmissionState: { enum: ['TRANSMITTED'] },
						ErpFinancialDocumentRejectionReason: { enum: DONE_REASONS },
						ErpFinancialDocumentIssuedDeliveryStatus: { enum: DONE_STATUSES }
					}
				},
				paths: {
					'/erp-print-station/delivery/jobs': {
						post: {
							requestBody: {
								content: {
									'application/json': {
										schema: {
											required: ['officeId', 'documentId', 'method'],
											properties: {
												method: { enum: ['SMS', 'EMAIL'] },
												phone: { maxLength: 16 },
												email: { maxLength: 320 }
											}
										}
									}
								}
							}
						}
					}
				}
			})
		).toEqual([
			...DONE_FIELDS.filter((field) => !['id', 'transmission'].includes(field)).map(
				(field) => `read ${field}: not in the view`
			),
			'transmission.state: not in the view',
			'transmission.mark: not in the view',
			'transmission.qrUrl: not in the view',
			'transmission.rejectionReason: not in the view',
			'ErpFinancialDocumentIssuedTransmissionState ["TRANSMITTED"]',
			'GET …/documents/{documentId}: not in the contract',
			'follow-up recipient.phoneMasked: not in the view',
			'follow-up recipient.emailMasked: not in the view',
			'send stationId: not required',
			'send method ["SMS","EMAIL"]',
			`send phone 16 < ${TILL_SALE_PAY_MOBILE_MAX_LENGTH}`,
			'action undefined'
		]);
	});
});

// 🔴 D-W63-6S (card w63-w6c, screen 129, `w63-b6d`): what the browser's print reads and writes, as the contract names it.
const ACK_PATH = '/erp-print-station/delivery/jobs/{jobId}/actions/ack';
type BrowserPrintSchema = {
	properties?: Record<string, BrowserPrintSchema>;
	anyOf?: BrowserPrintSchema[];
	enum?: string[];
	required?: string[];
};
type BrowserPrintContract = {
	components?: { schemas?: Record<string, BrowserPrintSchema> };
	paths?: Record<
		string,
		Record<string, { requestBody?: { content?: Record<string, { schema?: BrowserPrintSchema }> } }>
	>;
};

/**
 * 🔴 D-W63-6S: the receipt's `delivery.printKind` (DEVICE / BROWSER), the job's `id` / `isCopy` / `createdAt` that «Αντίγραφο ·
 * {ώρα}» draws, and the ack's body — its office and `outcome` PRINTED, required — each missing one on its own line.
 */
function browserPrintDrift(api: BrowserPrintContract): string[] {
	const found: string[] = [];
	const schemas = api.components?.schemas ?? {};
	const delivery = schemas.ErpFinancialDocumentPageView?.properties?.delivery;
	const fields = { ...delivery?.properties, ...delivery?.anyOf?.[0]?.properties };
	if (!('printKind' in fields)) found.push('delivery.printKind: not in the view');
	const kinds = schemas.PrintJobKind?.enum ?? [];
	if (JSON.stringify(kinds) !== JSON.stringify(['DEVICE', 'BROWSER'])) {
		found.push(`PrintJobKind ${JSON.stringify(kinds)}`);
	}
	const job = schemas.DeliveryJobView?.properties ?? {};
	for (const field of ['id', 'isCopy', 'createdAt']) {
		if (!(field in job)) found.push(`job ${field}: not in the view`);
	}
	const ack = api.paths?.[ACK_PATH]?.post?.requestBody?.content?.['application/json']?.schema;
	if (!ack) return [...found, `POST ${ACK_PATH}: not in the contract`];
	for (const field of ['officeId', 'outcome']) {
		if (!ack.required?.includes(field)) found.push(`ack ${field}: not required`);
	}
	if (!ack.properties?.outcome?.enum?.includes('PRINTED')) found.push('ack outcome: no PRINTED');
	return found;
}

/** 🔴 D-W64-21 … 2C (screen 131): what the page of any document reads beside 115's, and the way the PDF is read. */
const PAGE_FIELDS = [
	'pageActions',
	'creditedBy',
	'creditOf',
	'cardInProgress',
	'issuedFrom',
	'deliveries',
	'history',
	'customer',
	'appointment'
];
const PDF_READ = `${TILL_DOCUMENT_PDF_PATH}/{documentId}/receipt`;
const CHECKOUT = '/erp-cart/carts/{cartId}/checkout';

type PageSchema = {
	properties?: Record<string, PageSchema>;
	enum?: string[];
	maximum?: number;
};
type PageContract = {
	components?: { schemas?: Record<string, PageSchema> };
	paths?: Record<
		string,
		Record<
			string,
			| {
					parameters?: { name: string; schema?: PageSchema }[];
					requestBody?: { content?: Record<string, { schema?: PageSchema }> };
			  }
			| undefined
		>
	>;
};

/** A word of the contract the page's ONE mapper reads (`api/issued`): `field` with `value` kept, else not. */
function pageReads(field: 'pageActions' | 'history', value: string): boolean {
	const facts = mapTillSaleIssued({
		id: '0199a0d0-0000-7000-8000-0000000000dd',
		officeId: '0199a0d0-0000-7000-8000-0000000000b1',
		amountInCents: 100,
		series: { name: null, abbreviation: 'ΑΠΥ-Α', number: 1 },
		transmission: { state: 'TRANSMITTED' },
		[field]: field === 'history' ? [{ kind: value, at: '2026-12-06T13:08:00.000Z' }] : [value]
	} as never)?.document;
	return (field === 'history' ? facts?.history.length : facts?.actions.length) === 1;
}

/**
 * 🔴 D-W64-21 … 2C: what 131 reads and sends and the contract does not name (or names otherwise), one line each — the
 * page's fields, an action or a kind of «Ιστορικό» the mapper does not know, the three kinds of customer, the PDF's read
 * (its office, `format=pdf` alone) and «Δόθηκαν» of the checkout within the server's bound.
 */
function documentPageDrift(api: PageContract): string[] {
	const found: string[] = [];
	const schemas = api.components?.schemas ?? {};
	const view = schemas.ErpFinancialDocumentPageView?.properties ?? {};
	for (const field of PAGE_FIELDS)
		if (!(field in view)) found.push(`read ${field}: not in the view`);
	for (const action of schemas.ErpFinancialDocumentPageAction?.enum ?? ['none']) {
		if (!pageReads('pageActions', action)) found.push(`pageAction ${action}: not read`);
	}
	for (const kind of schemas.ErpFinancialDocumentHistoryKind?.enum ?? ['none']) {
		if (!pageReads('history', kind)) found.push(`history ${kind}: not read`);
	}
	const kinds = JSON.stringify(schemas.ErpFinancialDocumentCustomerKind?.enum ?? []);
	if (kinds !== JSON.stringify(['PATIENT', 'TRADER', 'PRIVATE'])) found.push(`customer ${kinds}`);
	const pdf = api.paths?.[PDF_READ]?.get;
	if (!pdf) found.push(`GET ${PDF_READ}: not in the contract`);
	else {
		const param = (name: string) => pdf.parameters?.find((entry) => entry.name === name);
		if (!param('officeId')) found.push('pdf officeId: not a parameter');
		const format = JSON.stringify(param('format')?.schema?.enum ?? []);
		if (format !== JSON.stringify(['pdf'])) found.push(`pdf format ${format}`);
	}
	const payment =
		api.paths?.[CHECKOUT]?.post?.requestBody?.content?.['application/json']?.schema?.properties
			?.payment?.properties ?? {};
	const given = payment.cashGivenInCents?.maximum;
	if (given !== TILL_SALE_PAY_CASH_GIVEN_MAX_CENTS)
		found.push(`checkout cashGivenInCents ≤ ${given}`);
	return found;
}

describe('🔴 D-W64-21 … 2C · «Το παραστατικό» reads and sends what the contract names (wave 6.4, card w64-w2)', () => {
	it('🔴 D-W64-21 … 2C: the page’s nine fields, every action and kind of «Ιστορικό» read by the ONE mapper, three customers, the PDF of an office (`format=pdf`), «Δόθηκαν» ≤ 1 000 000', () => {
		expect(documentPageDrift(contract() as unknown as PageContract)).toEqual([]);
		expect(TILL_SALE_PAY_CASH_GIVEN_MAX_CENTS).toBe(1_000_000);
	});

	it('🔴 D-W64-21 (negative, planted): a contract with a field less, an action or a kind the web does not read, another format, another bound — each on its own line', () => {
		expect(
			documentPageDrift({
				components: {
					schemas: {
						ErpFinancialDocumentPageView: { properties: { pageActions: {}, history: {} } },
						ErpFinancialDocumentPageAction: { enum: ['SEND_AGAIN', 'REFUND_NOW'] },
						ErpFinancialDocumentHistoryKind: { enum: ['ISSUED', 'ARCHIVED'] },
						ErpFinancialDocumentCustomerKind: { enum: ['PATIENT', 'TRADER'] }
					}
				},
				paths: {
					[PDF_READ]: {
						get: { parameters: [{ name: 'format', schema: { enum: ['pdf', 'png'] } }] }
					},
					[CHECKOUT]: {
						post: {
							requestBody: {
								content: {
									'application/json': {
										schema: {
											properties: {
												payment: { properties: { cashGivenInCents: { maximum: 99_999_999 } } }
											}
										}
									}
								}
							}
						}
					}
				}
			})
		).toEqual([
			...PAGE_FIELDS.filter((field) => !['pageActions', 'history'].includes(field)).map(
				(field) => `read ${field}: not in the view`
			),
			'pageAction REFUND_NOW: not read',
			'history ARCHIVED: not read',
			'customer ["PATIENT","TRADER"]',
			'pdf officeId: not a parameter',
			'pdf format ["pdf","png"]',
			'checkout cashGivenInCents ≤ 99999999'
		]);
	});
});

/** 🔴 D-W64-33 … 3A (screen 132 «Πιστωτικό»): the preview the page reads and the refund it sends. */
const PREVIEW_READ = `${TILL_DOCUMENT_PATH}/{documentId}/refund-preview`;
const REFUND = `${TILL_DOCUMENT_PATH}/{documentId}/actions/refund`;
const PREVIEW_FIELDS = [
	'allowed',
	'reason',
	'kind',
	'series',
	'refundMethods',
	'delivery',
	'notices'
];

type CreditSchema = {
	properties?: Record<string, CreditSchema>;
	required?: string[];
	enum?: string[];
};
type CreditContract = {
	components?: { schemas?: Record<string, CreditSchema> };
	paths?: Record<
		string,
		Record<
			string,
			{ requestBody?: { content?: Record<string, { schema?: CreditSchema }> } } | undefined
		>
	>;
};

/** One preview of the contract's words through the page's ONE mapper (`api/credit`). */
const previewOf = (change: Record<string, unknown>) =>
	mapTillCreditPreview({
		allowed: false,
		series: { abbreviation: 'ΠΣΛ-Α', nextNumber: 4 },
		...change
	} as never);

/**
 * 🔴 D-W64-33 … 3A: what 132 reads and sends and the contract does not name (or names otherwise), one line each — the
 * preview's read and its fields, every refusal, kind, way back and reason of a way the mapper does not know, the refund's
 * series that must stay the server's (D-W64-32), cash among its ways, this browser's station and the recipient typed.
 */
function creditDrift(api: CreditContract): string[] {
	const found: string[] = [];
	const schemas = api.components?.schemas ?? {};
	if (!api.paths?.[PREVIEW_READ]?.get) found.push(`GET ${PREVIEW_READ}: not in the contract`);
	const view = schemas.ErpFinancialDocumentRefundPreviewView?.properties ?? {};
	for (const field of PREVIEW_FIELDS)
		if (!(field in view)) found.push(`preview ${field}: not in the view`);
	for (const reason of schemas.ErpFinancialDocumentCreditRefusal?.enum ?? ['none']) {
		if (previewOf({ reason })?.reason === null) found.push(`refusal ${reason}: not read`);
	}
	for (const kind of schemas.ErpFinancialDocumentCreditKind?.enum ?? ['none']) {
		if (previewOf({ kind })?.kind === null) found.push(`kind ${kind}: not read`);
	}
	for (const method of schemas.ErpFinancialDocumentRefundMethod?.enum ?? ['none']) {
		if (previewOf({ refundMethods: [{ method }] })?.ways.length !== 1) {
			found.push(`way ${method}: not read`);
		}
	}
	for (const reason of schemas.ErpFinancialDocumentRefundUnavailableReason?.enum ?? ['none']) {
		const way = previewOf({
			refundMethods: [{ method: 'pos', available: false, unavailableReason: reason }]
		})?.ways[0];
		if (!way?.unavailable) found.push(`unavailable ${reason}: not read`);
	}
	const body = api.paths?.[REFUND]?.post?.requestBody?.content?.['application/json']?.schema;
	if (!body) return [...found, `POST ${REFUND}: not in the contract`];
	if (body.required?.includes('documentSeries')) found.push('refund documentSeries: required');
	if (!body.properties?.payment?.properties?.method?.enum?.includes('cash')) {
		found.push('refund payment cash: not a way');
	}
	if (!body.properties?.print?.properties?.stationId) found.push('refund print.stationId: none');
	for (const field of ['phone', 'email']) {
		if (!body.properties?.delivery?.properties?.[field])
			found.push(`refund delivery.${field}: none`);
	}
	return found;
}

describe('🔴 D-W64-33 … 3A · «Πιστωτικό» reads and sends what the contract names (wave 6.4, card w64-w3)', () => {
	it('🔴 D-W64-33 · D-W64-32 · D-W64-3A: the preview’s seven fields, every refusal, kind, way back and reason read by the ONE mapper; the refund without a series of the page, in cash, with this browser’s station and a recipient typed', () => {
		expect(creditDrift(contract() as unknown as CreditContract)).toEqual([]);
	});

	it('🔴 D-W64-33 (negative, planted): a contract with a field less, a word the web does not read, a series made required, no cash, no station — each on its own line', () => {
		expect(
			creditDrift({
				components: {
					schemas: {
						ErpFinancialDocumentRefundPreviewView: { properties: { allowed: {}, reason: {} } },
						ErpFinancialDocumentCreditRefusal: { enum: ['NOT_COMPLETED', 'TOO_OLD'] },
						ErpFinancialDocumentCreditKind: { enum: ['RETAIL_CREDIT', 'GOODS_CREDIT'] },
						ErpFinancialDocumentRefundMethod: { enum: ['cash', 'cheque'] },
						ErpFinancialDocumentRefundUnavailableReason: {
							enum: ['REFUND_IRIS_VIVA_ONLY', 'REFUND_LATER']
						}
					}
				},
				paths: {
					[REFUND]: {
						post: {
							requestBody: {
								content: {
									'application/json': {
										schema: {
											required: ['documentSeries', 'delivery'],
											properties: {
												payment: { properties: { method: { enum: ['pos'] } } },
												delivery: { properties: { phone: {} } }
											}
										}
									}
								}
							}
						}
					}
				}
			})
		).toEqual([
			`GET ${PREVIEW_READ}: not in the contract`,
			...PREVIEW_FIELDS.filter((field) => !['allowed', 'reason'].includes(field)).map(
				(field) => `preview ${field}: not in the view`
			),
			'refusal TOO_OLD: not read',
			'kind GOODS_CREDIT: not read',
			'way cheque: not read',
			'unavailable REFUND_LATER: not read',
			'refund documentSeries: required',
			'refund payment cash: not a way',
			'refund print.stationId: none',
			'refund delivery.email: none'
		]);
	});
});

/** 🔴 D-W64-41 … 4E (screen 133 «Επιστροφή σε εξέλιξη»): «Μετρητά αντί για κάρτα» and the refund it starts to the card. */
const CASH_INSTEAD = `${RUN_READ}/cash-instead`;

/** One refund of the contract's words through the page's ONE mapper (`api/attempts`). */
const refundOf = (kind: string) =>
	mapTillRefundRun(
		{
			id: '0199a0d0-0000-7000-8000-0000000000a4',
			kind,
			phase: 'STARTED',
			place: { kind: 'TARGET_DEVICE', id: null, name: 'x', provider: 'viva' },
			method: 'pos',
			amountInCents: 1,
			series: { name: null, abbreviation: 'ΠΣΛ-Α', number: 1 },
			outcome: null,
			refund: {
				creditNote: {
					id: '0199a0d0-0000-7000-8000-0000000000c4',
					abbreviation: 'ΠΣΛ-Α',
					number: 1
				},
				original: null
			}
		} as never,
		0
	);

/**
 * 🔴 D-W64-41 · 42 · 44 · 4D: what 133 reads and sends and the contract does not name (or names otherwise), one line each —
 * the page's `kind` and `refund` (its credit note and original by id, code and number), REFUND among the attempt's kinds,
 * «Μετρητά αντί για κάρτα» with this browser's station, the refund to the card with `targetStationId` and its provider.
 */
function refundDrift(api: CreditContract): string[] {
	const found: string[] = [];
	const schemas = api.components?.schemas ?? {};
	const view = schemas.ErpFinancialDocumentPaymentAttemptPageView?.properties ?? {};
	for (const field of ['kind', 'refund'])
		if (!(field in view)) found.push(`read ${field}: not in the view`);
	const kinds = schemas.ErpFinancialDocumentPaymentAttemptKind?.enum ?? [];
	if (!kinds.includes('REFUND') || refundOf('REFUND') === null) found.push('kind REFUND: not read');
	if (readTillSaleRunKind({ kind: 'SALE' }) !== 'sale' || !kinds.includes('SALE'))
		found.push('kind SALE: not read');
	const reference = schemas.ErpFinancialDocumentPaymentRefundView?.properties ?? {};
	for (const field of ['creditNote', 'original'])
		if (!(field in reference)) found.push(`refund ${field}: not in the view`);
	const document = schemas.ErpFinancialDocumentPaymentDocumentRefView?.properties ?? {};
	for (const field of ['id', 'abbreviation', 'number'])
		if (!(field in document)) found.push(`refund document ${field}: not in the view`);
	const cash = api.paths?.[CASH_INSTEAD]?.post;
	if (!cash) found.push(`POST ${CASH_INSTEAD}: not in the contract`);
	else if (
		!cash.requestBody?.content?.['application/json']?.schema?.properties?.print?.properties
			?.stationId
	) {
		found.push('cash-instead print.stationId: none');
	}
	const body = api.paths?.[REFUND]?.post?.requestBody?.content?.['application/json']?.schema;
	const payment = body?.properties?.payment?.properties ?? {};
	if (!payment.targetStationId) found.push('refund payment.targetStationId: none');
	if (!payment.provider) found.push('refund payment.provider: none');
	for (const method of ['pos', 'iris'])
		if (!payment.method?.enum?.includes(method)) found.push(`refund payment ${method}: not a way`);
	return found;
}

describe('🔴 D-W64-41 … 4E · «Επιστροφή σε εξέλιξη» reads and sends what the contract names (wave 6.4, card w64-w4)', () => {
	it('🔴 D-W64-42 · D-W64-44 · D-W64-41: the page’s kind and refund, REFUND read by the ONE mapper, «Μετρητά αντί για κάρτα» with the browser’s station, the refund to the card with its device and provider', () => {
		expect(refundDrift(contract() as unknown as CreditContract)).toEqual([]);
	});

	it('🔴 D-W64-42 (negative, planted): a contract without them is named, each on its own line', () => {
		expect(
			refundDrift({
				components: {
					schemas: {
						ErpFinancialDocumentPaymentAttemptPageView: { properties: { phase: {} } },
						ErpFinancialDocumentPaymentAttemptKind: { enum: ['SALE'] },
						ErpFinancialDocumentPaymentRefundView: { properties: { creditNote: {} } },
						ErpFinancialDocumentPaymentDocumentRefView: { properties: { id: {} } }
					}
				},
				paths: {
					[REFUND]: {
						post: {
							requestBody: {
								content: {
									'application/json': {
										schema: {
											properties: { payment: { properties: { method: { enum: ['cash', 'pos'] } } } }
										}
									}
								}
							}
						}
					}
				}
			})
		).toEqual([
			'read kind: not in the view',
			'read refund: not in the view',
			'kind REFUND: not read',
			'refund original: not in the view',
			'refund document abbreviation: not in the view',
			'refund document number: not in the view',
			`POST ${CASH_INSTEAD}: not in the contract`,
			'refund payment.targetStationId: none',
			'refund payment.provider: none',
			'refund payment iris: not a way'
		]);
	});

	/**
	 * 🔴 D-W64-4D (`w64-b4` §8: `paymentAttempt.kind` is the attempt's kind now, SALE / REFUND; the instruction's kind lives in
	 * `instruction.kind`): the web reads the attempt's kind in ONE place — the attempts' mapper, from its closed list — and no
	 * file reads `paymentAttempt.kind` or an instruction's kind (`instructionKind`) as what a payment is.
	 */
	it('🔴 D-W64-4D: the attempt’s kind is read in ONE place (`api/attempts/map.ts`, its closed list); no file reads `paymentAttempt.kind` or the instruction’s kind', () => {
		const files = readSourceFiles().filter(
			(file) =>
				file.path.startsWith('src/') &&
				!file.path.startsWith('src/generated/') &&
				!/\.test\.ts$|\.sample\.ts$/u.test(file.path)
		);
		const readers = files.filter((file) =>
			/readTillSaleRunKind|\bKINDS: Record<string, TillSaleRunKind>/u.test(file.text)
		);
		expect(readers.map((file) => file.path).filter((path) => !path.endsWith('/index.ts'))).toEqual([
			'src/modules/till/api/attempts/map.ts'
		]);
		expect(
			files
				.filter((file) =>
					/paymentAttempt\??\.kind\b|\binstructionKind\b|instruction\??\.kind\b/u.test(file.text)
				)
				.map((file) => file.path)
		).toEqual([]);
	});
});

describe('🔴 w64-w4c D-W64-4F · the words of a card that runs live in ONE place (wave 6.4, card w64-w4c)', () => {
	it('🔴 w64-w4c D-W64-4F: «Πληρωμή / Επιστροφή με κάρτα σε εξέλιξη» of 130’s row and 131’s note come from ONE map, `tillCardStateName` (w64-w7d / w64-w7e) — no other file of the till writes those two words', () => {
		const files = readSourceFiles().filter(
			(file) =>
				file.path.startsWith('src/modules/till/') && !/\.test\.ts$|\.sample\.ts$/u.test(file.path)
		);
		const writers = (key: string) =>
			files.filter((file) => file.text.includes(`m.${key}(`)).map((file) => file.path);
		expect(writers('till_document_refund_card')).toEqual([
			'src/modules/till/lib/documents/index.ts'
		]);
		expect(writers('till_documents_card')).toEqual(['src/modules/till/lib/documents/index.ts']);
		// Rewritten by w64-w7d (🔴 D-W64-7D) and w64-w7e (🔴 D-W64-7E): the ONE place is the map «κατάσταση ⇒ όνομα»
		// `tillCardStateName` of 131’s note, 135 / 96’s card and 130’s row (before: `tillDocumentsCardText` for 130 / 131,
		// `tillDocumentsRunText` for 135 / 96 — both gone).
		const users = (name: string) =>
			files
				.filter((file) => new RegExp(`\\b${name}\\(`, 'u').test(file.text))
				.map((file) => file.path)
				.sort();
		expect(users('tillDocumentsCardText')).toEqual([]);
		expect(users('tillDocumentsRunText')).toEqual([]);
		expect(users('tillCardStateName')).toEqual([
			'src/modules/till/lib/attention/index.ts',
			'src/modules/till/lib/document/index.ts',
			'src/modules/till/lib/documents/index.ts'
		]);
	});
});

describe('🔴 D-W63-6S · the browser’s print is recorded as the contract names it (wave 6.3, card w63-w6c)', () => {
	it('D-W63-6S: `delivery.printKind` DEVICE / BROWSER, the job’s `isCopy` and `createdAt`, the ack with its office and PRINTED', () => {
		expect(browserPrintDrift(contract() as unknown as BrowserPrintContract)).toEqual([]);
	});

	it('D-W63-6S (negative, planted): a contract without them is named, each on its own line', () => {
		expect(
			browserPrintDrift({
				components: {
					schemas: {
						ErpFinancialDocumentPageView: {
							properties: { delivery: { anyOf: [{ properties: { jobId: {} } }] } }
						},
						PrintJobKind: { enum: ['DEVICE'] },
						DeliveryJobView: { properties: { id: {} } }
					}
				},
				paths: {}
			})
		).toEqual([
			'delivery.printKind: not in the view',
			'PrintJobKind ["DEVICE"]',
			'job isCopy: not in the view',
			'job createdAt: not in the view',
			`POST ${ACK_PATH}: not in the contract`
		]);
		expect(
			browserPrintDrift({
				paths: {
					[ACK_PATH]: {
						post: {
							requestBody: {
								content: {
									'application/json': {
										schema: { required: ['outcome'], properties: { outcome: { enum: ['FAILED'] } } }
									}
								}
							}
						}
					}
				}
			}).slice(-2)
		).toEqual(['ack officeId: not required', 'ack outcome: no PRINTED']);
	});
});

/**
 * 🔴 D-W62-09 · E4 · EC: the files that write 115's address — a call of its path or the address written whole (the doctor's
 * paths, which own it, and the tests' harnesses and stories aside).
 */
function doneOpeners(files: { path: string; text: string }[]): string[] {
	return files
		.filter((file) => file.path !== 'src/modules/doctor-dashboard/lib/paths/index.ts')
		.filter((file) => !/\.(?:harness|stories)\.svelte$/u.test(file.path))
		.filter((file) => /\bdoctorTillSaleDonePath\s*\(|till-sale\/done\//u.test(file.text))
		.map((file) => file.path);
}

/** 🔴 D-W62-EC: the till's pages that lead to 115 — through the screen's `links.done` alone. */
const DONE_LEAVERS = [
	'src/modules/till/ui/sale/hooks/use-pay.svelte.ts',
	'src/modules/till/ui/run/hooks/use-run.svelte.ts',
	'src/modules/till/ui/run/hooks/use-fail.svelte.ts'
];

describe('🔴 D-W62-09 · E4 · EC: who opens 115 (wave 6.2, cards w62-w14, w62-w14b)', () => {
	// Rewritten by D-W62-E9 (card w62-w14p, as the card orders): the browser's print opened and its gate left as a notion —
	// its guard is «D-W62-E9» below. Rewritten by D-W62-EC (card w62-w14b, round B of 115, as the card orders): «no page
	// links to 115 yet; the checkout stays closed» — the gate is gone as a notion; 112 / 113 / 114 lead to 115 through the
	// sale's screen alone (its ONE writer of the address), never writing it themselves; 96 opens no 115 (D-W62-ED: its
	// «Τελευταίες αποδείξεις» stay 6.4's).
	// Rewritten by D-W62-G7 · G8 (card w62-w16, screen 117, as the card orders: «Δείτε την απόδειξη» ⇒ the 115 of the
	// document): «the sale's screen alone» — the screens of 66 («Σήμερα»), 68 («Το ραντεβού») and the calendar's 68 write
	// it too, each for the till's «Απόδειξη» it composes (`receiptLinks.done`); the till's slice reaches it by `links.done`.
	it('D-W62-EC · G8: the sale’s screen and the three doctor’s screens of 117 alone write 115’s address; 112 / 113 / 114 and 117’s slice reach it by `links.done`; no gate in the till', () => {
		expect(doneOpeners(readSourceFiles())).toEqual([
			'src/screens/doctor/appointments/[...path]/hooks/use-screen.svelte.ts',
			'src/screens/doctor/calendar/[...path]/hooks/use-screen.svelte.ts',
			'src/screens/doctor/hooks/use-screen.svelte.ts',
			'src/screens/doctor/till-sale/[...path]/hooks/use-screen.svelte.ts'
		]);
		const files = readSourceFiles();
		for (const path of DONE_LEAVERS) {
			const text = files.find((file) => file.path === path)?.text ?? '';
			expect(text, path).toMatch(/\blinks(?:\(\))?\.done\(/u);
		}
		expect(
			files.find(
				(file) => file.path === 'src/modules/till/ui/appointment-receipt/page/index.svelte'
			)?.text ?? ''
		).toMatch(/doneHref=\{links\.done\}/u);
		expect(
			files
				.filter((file) => file.path.startsWith('src/modules/till/'))
				.filter((file) => /\bTILL_SALE_CHECKOUT_OPEN\b|\bCHECKOUT_OPEN\b/u.test(file.text))
				.map((file) => file.path)
		).toEqual([]);
	});

	it('D-W62-09 · E4 (negative, planted): a page that calls the path or writes the address is named', () => {
		expect(
			doneOpeners([
				{
					path: 'src/modules/till/ui/home/page/index.svelte',
					text: 'href={doctorTillSaleDonePath(id)}'
				},
				{
					path: 'src/modules/till/ui/run/hooks/use-run.svelte.ts',
					text: 'goto(`/doctor/till-sale/done/${id}`)'
				},
				{
					path: 'src/modules/doctor-dashboard/lib/paths/index.ts',
					text: 'doctorTillSaleDonePath(id)'
				},
				{
					path: 'src/modules/shell/ui/site-frame/lib/frame.ts',
					text: String.raw`\/till-sale\/done\/`
				}
			])
		).toEqual([
			'src/modules/till/ui/home/page/index.svelte',
			'src/modules/till/ui/run/hooks/use-run.svelte.ts'
		]);
	});
});

const PRINT_MODEL = '/erp-financial-document/documents/{documentId}/print-model';
const PRINT_PREFERENCES = '/erp-print-station/doctor/delivery-preferences';
const PRINT_TEMPLATE = '/erp-print-station/templates/{templateId}';
const PRINT_FIELDS = [
	'kind',
	'series',
	'issueDate',
	'issuer',
	'counterpart',
	'lines',
	'vatTable',
	'taxes',
	'totals',
	'payment',
	'signing',
	// D-W62-EJ (card w62-w14q): a card payment's two lines.
	'cardSigning',
	'qr',
	'transmissionState',
	'notes',
	// Widened by D-W63-40 (card w63-w4, screen 127): the office's logo and message beside the model.
	'branding'
];
type PrintContract = {
	components?: { schemas?: Record<string, DoneSchema> };
	paths?: Record<string, Record<string, unknown> | undefined>;
};

/** D-W62-E2 · E9: what the browser's print reads and the contract does not name (or names otherwise), one line each. */
function printDrift(api: PrintContract): string[] {
	const found: string[] = [];
	const schemas = api.components?.schemas ?? {};
	for (const path of [PRINT_MODEL, PRINT_PREFERENCES, PRINT_TEMPLATE]) {
		if (!api.paths?.[path]?.get) found.push(`GET ${path}: not in the contract`);
	}
	const model = schemas.ErpFinancialDocumentPrintModelView?.properties ?? {};
	for (const field of PRINT_FIELDS)
		if (!(field in model)) found.push(`print ${field}: not in the view`);
	const states = schemas.ErpFinancialDocumentTransmissionState?.enum ?? [];
	if (JSON.stringify(states) !== JSON.stringify(['confirmed', 'deferred'])) {
		found.push(`transmissionState ${JSON.stringify(states)}`);
	}
	const template = schemas.PrintTemplateView?.properties ?? {};
	for (const field of ['channel', 'contentType', 'layoutSchemaJson']) {
		if (!(field in template)) found.push(`template ${field}: not in the view`);
	}
	if (
		!('defaultColorPrintTemplateId' in (schemas.DoctorDeliveryPreferencesView?.properties ?? {}))
	) {
		found.push('preferences defaultColorPrintTemplateId: not in the view');
	}
	return found;
}

const PRINT_DONE_HOOK = 'src/modules/till/ui/done/hooks/use-done.svelte.ts';
/**
 * Widened by D-W64-88 (card w64-w8, screen 137 — «Κάτω: «Εκτύπωση» μόνο στο web (εκτύπωση του browser με στυλ εκτύπωσης)»): the
 * reports' ONE `window.print()`, in their hook; their paper is a print sheet of their own (`ui/reports/components/print`),
 * the receipt's way (`[data-print-sheet]`). Every other print stays a finding.
 */
const PRINT_REPORTS_HOOK = 'src/modules/till/ui/reports/hooks/use-reports.svelte.ts';
const PRINT_HOOKS = [PRINT_DONE_HOOK, PRINT_REPORTS_HOOK];
// Widened by D-W63-40 / D-W63-41 (card w63-w4, screen 127): the paper moved to its own slice (`ui/receipt`, 115's print and
// 127's A4 preview); the files of the print are the same.
const PRINT_FILES =
	/^src\/modules\/till\/(?:api\/receipt-print|lib\/sale-print|ui\/receipt\/|ui\/done\/page\/index)/u;
// Rewritten by D-W63-40 (card w63-w4): a picture is no longer a way out of its own — ONE is the paper's (below).
const PRINT_WAYS_OUT = /\{@html\b|\binnerHTML\b|<iframe\b|\bsrcdoc\b|\bwindow\.open\s*\(/u;
/**
 * 🔴 D-W63-40 (card w63-w4, screen 127): the paper's ONE picture — the office's logo, in the receipt alone, its `src` the
 * `data:` image of PNG / JPEG / WebP the mapper let through; any other picture of the print is named.
 */
const PRINT_RECEIPT = 'src/modules/till/ui/receipt/page/index.svelte';
const PRINT_LOGO = /<img\b[^>]*\bsrc=\{sheet\.logo\.dataUri\}/u;
const PRINT_LOGO_DATA = 'data:image\\/(?:png|jpeg|webp);base64,';

/** 🔴 D-W62-E9: where the browser's print would break its rules — a gate left as a notion, a print elsewhere, raw HTML. */
function printFindings(files: { path: string; text: string }[]): string[] {
	const found: string[] = [];
	for (const file of files) {
		if (/\bTILL_SALE_BROWSER_PRINT_OPEN\b|\bprintOpen\b/u.test(file.text)) {
			found.push(`${file.path}: the print's gate`);
		}
		if (/\bwindow\.print\s*\(/u.test(file.text) && !PRINT_HOOKS.includes(file.path)) {
			found.push(`${file.path}: window.print()`);
		}
		if (PRINT_FILES.test(file.path) && PRINT_WAYS_OUT.test(file.text)) {
			found.push(`${file.path}: raw HTML, a frame or a window`);
		}
		const pictures = PRINT_FILES.test(file.path) ? (file.text.match(/<img\b/gu)?.length ?? 0) : 0;
		const logo = file.path === PRINT_RECEIPT && pictures === 1 && PRINT_LOGO.test(file.text);
		if (pictures > 0 && !logo) found.push(`${file.path}: a picture other than the logo`);
	}
	return found;
}

describe('🔴 D-W62-E9 · the browser’s print of «Εκτύπωση» (wave 6.2, card w62-w14p)', () => {
	it('D-W62-E9 · E2: the print model, the preferences and the colour template are in the contract with what the paper reads', () => {
		expect(printDrift(contract() as unknown as PrintContract)).toEqual([]);
	});

	it('D-W62-E9 (negative, planted): a contract without them is named, each on its own line', () => {
		expect(
			printDrift({
				components: {
					schemas: {
						ErpFinancialDocumentPrintModelView: { properties: { series: {}, qr: {} } },
						ErpFinancialDocumentTransmissionState: { enum: ['confirmed'] },
						PrintTemplateView: { properties: { channel: {} } }
					}
				},
				paths: { [PRINT_MODEL]: { get: {} } }
			})
		).toEqual([
			`GET ${PRINT_PREFERENCES}: not in the contract`,
			`GET ${PRINT_TEMPLATE}: not in the contract`,
			...PRINT_FIELDS.filter((field) => !['series', 'qr'].includes(field)).map(
				(field) => `print ${field}: not in the view`
			),
			'transmissionState ["confirmed"]',
			'template contentType: not in the view',
			'template layoutSchemaJson: not in the view',
			'preferences defaultColorPrintTemplateId: not in the view'
		]);
	});

	it('🔴 D-W62-E9: the gate is gone as a notion, ONE `window.print()` (115’s hook), no raw HTML / frame / window in the print; read anew, never kept; for the printer alone', () => {
		const files = readSourceFiles();
		expect(printFindings(files)).toEqual([]);
		const hook = files.find((file) => file.path === PRINT_DONE_HOOK)?.text ?? '';
		expect(hook.match(/\bwindow\.print\s*\(/gu)).toHaveLength(1);
		expect(hook).toMatch(/addEventListener\('afterprint'/u);
		// Widened by D-W64-88 (card w64-w8): the reports' ONE print, their sheet in the body the receipt's way.
		const reports = files.find((file) => file.path === PRINT_REPORTS_HOOK)?.text ?? '';
		expect(reports.match(/\bwindow\.print\s*\(/gu)).toHaveLength(1);
		const sheet = files.find(
			(file) => file.path === 'src/modules/till/ui/reports/components/print.svelte'
		)?.text;
		expect(sheet).toMatch(/use:portal\s+data-print-sheet=""/u);
		expect(sheet).toMatch(/class="hidden text-foreground print:block"/u);
		expect(sheet).not.toMatch(PRINT_WAYS_OUT);
		const query = files.find(
			(file) => file.path === 'src/modules/till/api/receipt-print/queries.ts'
		)?.text;
		expect(query).toMatch(/gcTime: 0,/u);
		expect(query).toMatch(/retry: false,/u);
		const page = files.find((file) => file.path === 'src/modules/till/ui/done/page/index.svelte');
		expect(page?.text).toMatch(/use:portal\s+data-print-sheet=""/u);
		expect(page?.text).toMatch(/class="hidden print:block"/u);
		const css = readFileSync(join(projectRoot, 'src/routes/layout.css'), 'utf8');
		expect(css).toMatch(
			/body:has\(> \[data-print-sheet\]\) > :not\(\[data-print-sheet\]\) \{\s*display: none !important;/u
		);
	});

	/**
	 * 🔴 D-W63-6A (wave 6.3, card w63-w6, screen 129, `study/w63-print-web.md` §4): the browser's print keeps its four fixes —
	 * the template's colours on the SHEET (never on the `body`), a page without a margin (no header / footer of the browser
	 * with the document's address) and the 48 inside the sheet on every page, the page's title derived from the sheet being
	 * printed, and on an iPhone / iPad no `afterprint` ending (it comes early).
	 */
	it('🔴 D-W63-6A: the four fixes of the browser’s print', () => {
		const css = readFileSync(join(projectRoot, 'src/routes/layout.css'), 'utf8');
		const sheetRule = css.match(/body > \[data-print-sheet\] \{([^}]*)\}/u)?.[1] ?? '';
		expect(sheetRule).toMatch(/\bpage: print-sheet;/u);
		expect(sheetRule).toMatch(/(?<!-)print-color-adjust: exact;/u);
		expect(sheetRule).toMatch(/-webkit-print-color-adjust: exact;/u);
		expect(sheetRule).toMatch(/padding: --theme\(--spacing-section-lg inline\);/u);
		expect(sheetRule).toMatch(/(?<!-)box-decoration-break: clone;/u);
		expect(css).not.toMatch(/body(?::has\([^)]*\))? \{[^}]*print-color-adjust/u);
		const page = css.match(/@page print-sheet \{([^}]*)\}/u)?.[1] ?? '';
		expect(page).toMatch(/size: A4;/u);
		expect(page).toMatch(/margin: 0;/u);
		const files = readSourceFiles();
		const done = files.find((file) => file.path === 'src/modules/till/ui/done/page/index.svelte');
		expect(done?.text).toMatch(/<title>\{heading\}<\/title>/u);
		expect(done?.text).toMatch(
			/done\.sheet\s*\?\s*m\.payments_sale_done_print_title\(\{ number: done\.sheet\.title\.number \}/u
		);
		expect(done?.text).not.toMatch(/document\.title\s*=/u);
		const hook = files.find((file) => file.path === PRINT_DONE_HOOK)?.text ?? '';
		expect(hook).toMatch(/system === 'iPhone' \|\| system === 'iPad'/u);
		expect(hook).toMatch(/if \(early\) \{\s*stopListening = listenForReturn\(done\);/u);
		for (const event of ['pointerdown', 'pagehide', 'blur', 'focus']) {
			expect(hook).toContain(`window.addEventListener('${event}'`);
		}
	});

	// Rewritten by D-W63-40 (card w63-w4): the receipt's path (`ui/receipt`) and the words of a way out without the picture,
	// which has its own guard below.
	it('D-W62-E9 (negative, planted): a gate left, a print elsewhere, HTML or a frame in the print are each named', () => {
		expect(
			printFindings([
				{
					path: 'src/modules/till/config/index.ts',
					text: 'export const TILL_SALE_BROWSER_PRINT_OPEN = true;'
				},
				{ path: 'src/modules/till/ui/run/hooks/use-run.svelte.ts', text: 'window.print();' },
				{ path: PRINT_RECEIPT, text: '{@html sheet.notes}' },
				{ path: 'src/modules/till/lib/sale-print/index.ts', text: '\'<iframe srcdoc="x">\'' },
				{ path: PRINT_DONE_HOOK, text: 'window.print();' }
			])
		).toEqual([
			"src/modules/till/config/index.ts: the print's gate",
			'src/modules/till/ui/run/hooks/use-run.svelte.ts: window.print()',
			`${PRINT_RECEIPT}: raw HTML, a frame or a window`,
			'src/modules/till/lib/sale-print/index.ts: raw HTML, a frame or a window'
		]);
	});
});

/** D-W62-G0 · G1 · G5: what 117 reads and sends, and the contract does not name (or names otherwise), one line each. */
function appointmentReceiptDrift(api: DoneContract): string[] {
	const found: string[] = [];
	const schemas = api.components?.schemas ?? {};
	const body = (path: string) =>
		api.paths?.[path]?.post?.requestBody?.content?.['application/json']?.schema ?? {};
	if (body('/erp-cart/carts').properties?.appointmentId === undefined) {
		found.push('create appointmentId: not in the body');
	}
	const line = body('/erp-cart/carts/{cartId}/lines').properties ?? {};
	for (const field of ['sourceErpItemId', 'sourceDoctorServiceId', 'linkDoctorService']) {
		if (!(field in line)) found.push(`line ${field}: not in the body`);
	}
	const receipt = schemas.AppointmentReceiptState?.enum ?? [];
	if (JSON.stringify(receipt) !== JSON.stringify(['NONE', 'OPEN', 'ISSUED'])) {
		found.push(`AppointmentReceiptState ${JSON.stringify(receipt)}`);
	}
	const document = schemas.AppointmentReceiptDocumentView?.properties ?? {};
	for (const field of ['id', 'abbreviation', 'number', 'totalAmountInCents', 'paymentMethod']) {
		if (!(field in document)) found.push(`receipt document ${field}: not in the view`);
	}
	if (!('appointment' in (schemas.ErpCartView?.properties ?? {}))) {
		found.push('cart appointment: not in the view');
	}
	const service = schemas.ErpCartAppointmentServiceView?.properties ?? {};
	for (const field of ['doctorServiceId', 'title', 'amountInCents', 'itemId', 'missingItem']) {
		if (!(field in service)) found.push(`appointment service ${field}: not in the view`);
	}
	if (!(schemas.ErpCartCheckoutBlocker?.enum ?? []).includes('APPOINTMENT_ITEM_MISSING')) {
		found.push('blocker APPOINTMENT_ITEM_MISSING: not in the contract');
	}
	return found;
}

describe('🔴 D-W62-G7 … GB · «Απόδειξη από ραντεβού» reads and sends what the contract names (wave 6.2, card w62-w16)', () => {
	it('D-W62-G0 · G1 · G5: the appointment in the new receipt’s body, both sources and the tie in a line’s, the receipt beside an appointment (three states), the cart’s appointment and its services, the blocker', () => {
		expect(appointmentReceiptDrift(contract() as unknown as DoneContract)).toEqual([]);
	});

	it('D-W62-G0 · G1 · G5 (negative, planted): a contract without them, another state — each on its own line', () => {
		expect(
			appointmentReceiptDrift({
				components: {
					schemas: {
						AppointmentReceiptState: { enum: ['NONE', 'PAID'] },
						ErpCartView: { properties: {} },
						ErpCartCheckoutBlocker: { enum: ['CART_EMPTY'] }
					}
				},
				paths: {}
			})
		).toEqual([
			'create appointmentId: not in the body',
			'line sourceErpItemId: not in the body',
			'line sourceDoctorServiceId: not in the body',
			'line linkDoctorService: not in the body',
			'AppointmentReceiptState ["NONE","PAID"]',
			'receipt document id: not in the view',
			'receipt document abbreviation: not in the view',
			'receipt document number: not in the view',
			'receipt document totalAmountInCents: not in the view',
			'receipt document paymentMethod: not in the view',
			'cart appointment: not in the view',
			'appointment service doctorServiceId: not in the view',
			'appointment service title: not in the view',
			'appointment service amountInCents: not in the view',
			'appointment service itemId: not in the view',
			'appointment service missingItem: not in the view',
			'blocker APPOINTMENT_ITEM_MISSING: not in the contract'
		]);
	});

	it('🔴 D-W62-G8 · G1 (source): «Απόδειξη» sends the office and the appointment alone (never a patient); «Διαλέξτε είδος» never a quantity or a price', () => {
		const source = readFileSync(
			join(projectRoot, 'src/modules/till/api/cart/endpoints.ts'),
			'utf8'
		);
		const create = /export async function createTillSaleCart[\s\S]*?\n\}/u.exec(source)?.[0] ?? '';
		const service =
			/export async function addTillSaleServiceLine[\s\S]*?\n\}/u.exec(source)?.[0] ?? '';
		expect(create).toMatch(/appointmentId/u);
		expect(create).not.toMatch(/patientId/u);
		expect(service).toMatch(/sourceDoctorServiceId: line\.serviceId/u);
		expect(service).not.toMatch(/quantity|grossUnitPriceInCents/u);
	});
});

/**
 * 🔴 D-W63-40 … 46 (wave 6.3, screen 127 «Εμφάνιση απόδειξης», card w63-w4): what the page reads and sends is the contract's
 * own, and its bounds the server's, read where they live — the backend's `erp-payments/print` config (the message 255, the
 * logo 2 MB, 200 pixels across, its A4 rendition 600) and its image types (`files.ts`), the two colour designs of the seeded
 * templates (`layout: 'classic' | 'modern'`). A server that says it otherwise fails here (S-22: ask), never the page.
 */
const LOOK_SETTINGS = '/erp-financial-settings/office/print-settings';
const LOOK_PREVIEW = '/erp-print-station/office/receipt-preview';
type LookContract = {
	components?: { schemas?: Record<string, { properties?: Record<string, unknown> }> };
	paths?: Record<
		string,
		Record<string, { parameters?: { name: string; schema?: { enum?: string[] } }[] } | undefined>
	>;
};

/** Every difference between the contract / the backend and the page's reading of them, one line each. */
function lookDrift(api: LookContract, config: string, files: string, templates: string): string[] {
	const found: string[] = [];
	const ops: [string, string][] = [
		[LOOK_SETTINGS, 'get'],
		[LOOK_SETTINGS, 'patch'],
		[`${LOOK_SETTINGS}/logo`, 'put'],
		[`${LOOK_SETTINGS}/logo`, 'delete'],
		[`${LOOK_SETTINGS}/copy`, 'post'],
		[LOOK_PREVIEW, 'get'],
		['/erp-print-station/templates', 'get'],
		['/erp-print-station/doctor/delivery-preferences', 'patch']
	];
	for (const [path, method] of ops) {
		if (!api.paths?.[path]?.[method])
			found.push(`${method.toUpperCase()} ${path}: not in the contract`);
	}
	const parameter = (name: string) =>
		api.paths?.[LOOK_PREVIEW]?.get?.parameters?.find((entry) => entry.name === name)?.schema;
	if (JSON.stringify(parameter('paper')?.enum) !== JSON.stringify(['58', '80', 'A4'])) {
		found.push(`preview paper ${JSON.stringify(parameter('paper')?.enum)}`);
	}
	if (JSON.stringify(parameter('format')?.enum) !== JSON.stringify(['png', 'pdf', 'json'])) {
		found.push(`preview format ${JSON.stringify(parameter('format')?.enum)}`);
	}
	const schemas = api.components?.schemas ?? {};
	for (const field of ['receiptFooter', 'logo']) {
		if (!(field in (schemas.ErpPrintSettingsView?.properties ?? {}))) {
			found.push(`settings ${field}: not in the view`);
		}
	}
	for (const field of ['dataUri', 'width', 'height']) {
		if (!(field in (schemas.ErpReceiptLogoView?.properties ?? {}))) {
			found.push(`logo ${field}: not in the view`);
		}
	}
	for (const field of ['message', 'logo']) {
		if (!(field in (schemas.ErpReceiptBrandingView?.properties ?? {}))) {
			found.push(`branding ${field}: not in the view`);
		}
	}
	const number = (name: string) =>
		new RegExp(`export const ${name} = ([\\d_ *]+);`, 'u').exec(config)?.[1];
	// A number as the config writes it: its digits, `_` between them, or a product (`2 * 1024 * 1024`).
	const value = (name: string) => {
		const read = number(name);
		if (read === undefined) return null;
		return read
			.split('*')
			.map((factor) => Number(factor.replace(/_/gu, '').trim()))
			.reduce((product, factor) => product * factor, 1);
	};
	if (value('ERP_RECEIPT_FOOTER_MAX_LENGTH') !== TILL_LOOK_MESSAGE_MAX_LENGTH) {
		found.push(
			`message max ${value('ERP_RECEIPT_FOOTER_MAX_LENGTH')} ≠ ${TILL_LOOK_MESSAGE_MAX_LENGTH}`
		);
	}
	if (value('ERP_PRINT_LOGO_MAX_BYTES') !== TILL_LOOK_LOGO_MAX_BYTES) {
		found.push(`logo bytes ${value('ERP_PRINT_LOGO_MAX_BYTES')} ≠ ${TILL_LOOK_LOGO_MAX_BYTES}`);
	}
	if (value('ERP_PRINT_LOGO_MIN_WIDTH_PX') !== TILL_LOOK_LOGO_LEAST_ACROSS) {
		found.push(
			`logo width ${value('ERP_PRINT_LOGO_MIN_WIDTH_PX')} ≠ ${TILL_LOOK_LOGO_LEAST_ACROSS}`
		);
	}
	if (value('ERP_PRINT_A4_LOGO_MAX_PX') !== TILL_LOOK_LOGO_RENDITION_MOST) {
		found.push(`A4 logo ${value('ERP_PRINT_A4_LOGO_MAX_PX')} ≠ ${TILL_LOOK_LOGO_RENDITION_MOST}`);
	}
	const types = /DEFAULT_SECURE_IMAGE_MIME_TYPES[^=]*=\s*\[([^\]]*)\]/u.exec(files)?.[1] ?? '';
	const listed = [...types.matchAll(/'([^']+)'/gu)].map((match) => match[1]);
	if (JSON.stringify(listed) !== JSON.stringify([...TILL_LOOK_LOGO_TYPES])) {
		found.push(`logo types ${JSON.stringify(listed)}`);
	}
	for (const style of ['classic', 'modern']) {
		if (!new RegExp(`layout: '${style}'`, 'u').test(templates))
			found.push(`design ${style}: not seeded`);
	}
	return found;
}

describe('🔴 D-W63-40 … 46 · «Εμφάνιση απόδειξης» reads and sends what the contract names (wave 6.3, card w63-w4)', () => {
	const config = () => readBackend('src/shared/config/erp-payments/print/index.ts');
	const files = () => readBackend('src/shared/config/files.ts');
	const templates = () =>
		readBackend('src/modules/erp-print-station/domain/helpers/seeded-templates.ts');

	it('D-W63-40 … 46: the five writes, the preview, the designs and the branding are in the contract; the bounds are the server’s', () => {
		expect(
			lookDrift(contract() as unknown as LookContract, config(), files(), templates())
		).toEqual([]);
	});

	it('D-W63-43 (negative, planted): a contract without them, other bounds or one design less are named, each on its own line', () => {
		expect(
			lookDrift(
				{ components: { schemas: {} }, paths: { [LOOK_SETTINGS]: { get: {} } } },
				'export const ERP_RECEIPT_FOOTER_MAX_LENGTH = 500;\nexport const ERP_PRINT_LOGO_MAX_BYTES = 4 * 1024 * 1024;',
				"export const DEFAULT_SECURE_IMAGE_MIME_TYPES: readonly SecureFileMimeType[] = [\n  'image/png',\n];",
				"layout: 'classic',"
			)
		).toEqual([
			`PATCH ${LOOK_SETTINGS}: not in the contract`,
			`PUT ${LOOK_SETTINGS}/logo: not in the contract`,
			`DELETE ${LOOK_SETTINGS}/logo: not in the contract`,
			`POST ${LOOK_SETTINGS}/copy: not in the contract`,
			`GET ${LOOK_PREVIEW}: not in the contract`,
			'GET /erp-print-station/templates: not in the contract',
			'PATCH /erp-print-station/doctor/delivery-preferences: not in the contract',
			'preview paper undefined',
			'preview format undefined',
			'settings receiptFooter: not in the view',
			'settings logo: not in the view',
			'logo dataUri: not in the view',
			'logo width: not in the view',
			'logo height: not in the view',
			'branding message: not in the view',
			'branding logo: not in the view',
			`message max 500 ≠ ${TILL_LOOK_MESSAGE_MAX_LENGTH}`,
			`logo bytes 4194304 ≠ ${TILL_LOOK_LOGO_MAX_BYTES}`,
			`logo width null ≠ ${TILL_LOOK_LOGO_LEAST_ACROSS}`,
			`A4 logo null ≠ ${TILL_LOOK_LOGO_RENDITION_MOST}`,
			'logo types ["image/png"]',
			'design modern: not seeded'
		]);
	});

	it('🔴 D-W63-40: the paper’s ONE picture is the logo — in the receipt alone, its `src` the `data:` image the mapper checks; the print waits for it', () => {
		const sources = readSourceFiles();
		const receipt = sources.find((file) => file.path === PRINT_RECEIPT)?.text ?? '';
		expect(receipt.match(/<img\b/gu)).toHaveLength(1);
		expect(receipt).toMatch(PRINT_LOGO);
		const map = sources.find(
			(file) => file.path === 'src/modules/till/api/receipt-print/map.ts'
		)?.text;
		expect(map).toContain(PRINT_LOGO_DATA);
		const hook = sources.find((file) => file.path === PRINT_DONE_HOOK)?.text ?? '';
		expect(hook.indexOf('await picturesDrawn();')).toBeGreaterThan(-1);
		expect(hook.indexOf('await picturesDrawn();')).toBeLessThan(hook.indexOf('window.print()'));
	});

	it('D-W63-40 (negative, planted): a second picture, a picture of another `src` or a picture elsewhere in the print is named; the logo alone is not', () => {
		const logo = '<img src={sheet.logo.dataUri} alt="" />';
		expect(
			printFindings([
				{ path: PRINT_RECEIPT, text: logo },
				{ path: 'src/modules/till/ui/receipt/page/other.svelte', text: logo },
				{ path: PRINT_RECEIPT.replace('index', 'index2'), text: '<img src={x} />' },
				{ path: 'src/modules/till/lib/sale-print/index.ts', text: '`<img src="${url}">`' }
			])
		).toEqual([
			'src/modules/till/ui/receipt/page/other.svelte: a picture other than the logo',
			'src/modules/till/ui/receipt/page/index2.svelte: a picture other than the logo',
			'src/modules/till/lib/sale-print/index.ts: a picture other than the logo'
		]);
		expect(printFindings([{ path: PRINT_RECEIPT, text: `${logo}${logo}` }])).toEqual([
			`${PRINT_RECEIPT}: a picture other than the logo`
		]);
		expect(printFindings([{ path: PRINT_RECEIPT, text: '<img src={sheet.qr} />' }])).toEqual([
			`${PRINT_RECEIPT}: a picture other than the logo`
		]);
	});
});

/**
 * 🔴 D-W63-50 … 56 · D-W63-59 (wave 6.3, screen 128 «Αποστολή με email και SMS», card w63-w5): what the page and «Πληρωμή»
 * read and send is the contract's own — the doctor's ways with who sends the SMS and its units, the test with the office
 * alone answered masked, the patient's email and SMS as data (the code `authenticationCode`, never `authCode`: that word is
 * the WebECR secret's, the server's `erp-secret-exposure`), the cart's open ways. A contract that says it otherwise fails here
 * (S-22: ask), never the page.
 */
const DELIVERY_PREFERENCES = '/erp-print-station/doctor/delivery-preferences';
const DELIVERY_PREVIEW = '/erp-print-station/office/receipt-message-preview';
const DELIVERY_MAIL_FIELDS = [
	'subject',
	'fromName',
	'logo',
	'documentNumber',
	'issuerLine',
	'amount',
	'paymentMethod',
	'documentUrl',
	'mark',
	'uid',
	'authenticationCode',
	'message',
	'address',
	'phone',
	'attachmentName'
];
type DeliverySchema = {
	properties?: Record<string, { format?: string } | undefined>;
	required?: string[];
	enum?: string[];
};
type DeliveryContract = {
	components?: { schemas?: Record<string, DeliverySchema | undefined> };
	paths?: Record<
		string,
		| Record<
				string,
				{ requestBody?: { content?: Record<string, { schema?: DeliverySchema }> } } | undefined
		  >
		| undefined
	>;
};

/** Every difference between the contract and what 128 / 112 read and send, one line each. */
function deliveryDrift(api: DeliveryContract): string[] {
	const found: string[] = [];
	const ops: [string, string][] = [
		[DELIVERY_PREFERENCES, 'get'],
		[DELIVERY_PREFERENCES, 'patch'],
		[`${DELIVERY_PREFERENCES}/test-email`, 'post'],
		[DELIVERY_PREVIEW, 'get'],
		['/erp-cart/carts/{cartId}', 'get']
	];
	for (const [path, method] of ops) {
		if (!api.paths?.[path]?.[method])
			found.push(`${method.toUpperCase()} ${path}: not in the contract`);
	}
	const schemas = api.components?.schemas ?? {};
	const has = (schema: string, field: string) => field in (schemas[schema]?.properties ?? {});
	if (!has('DoctorDeliveryPreferencesPageView', 'receiptSms')) {
		found.push('preferences receiptSms: not in the view');
	}
	for (const field of ['sender', 'unitsLeft']) {
		if (!has('DoctorReceiptSmsView', field)) found.push(`receiptSms ${field}: not in the view`);
	}
	if (JSON.stringify(schemas.ErpReceiptSmsSender?.enum) !== '["PROVIDER","PLATFORM"]') {
		found.push(`sms sender ${JSON.stringify(schemas.ErpReceiptSmsSender?.enum)}`);
	}
	for (const field of DELIVERY_MAIL_FIELDS) {
		if (!has('PrintStationReceiptEmailPreviewView', field)) {
			found.push(`email ${field}: not in the view`);
		}
	}
	if (has('PrintStationReceiptEmailPreviewView', 'authCode'))
		found.push('email authCode: a secret’s word');
	for (const field of ['text', 'units']) {
		if (!has('PrintStationReceiptSmsPreviewView', field))
			found.push(`sms ${field}: not in the view`);
	}
	if (!has('DoctorDeliveryPreferencesTestEmailView', 'sentTo'))
		found.push('test sentTo: not in the view');
	const test =
		api.paths?.[`${DELIVERY_PREFERENCES}/test-email`]?.post?.requestBody?.content?.[
			'application/json'
		]?.schema;
	if (test?.properties?.officeId?.format !== 'uuid' || !test.required?.includes('officeId')) {
		found.push('test officeId: not a required uuid of the body');
	}
	if (!has('ErpCartReceiptDeliveryView', 'enabledMethods')) {
		found.push('cart receiptDelivery enabledMethods: not in the view');
	}
	if (JSON.stringify(schemas.ErpReceiptDeliveryMethod?.enum) !== '["PRINT","SMS","EMAIL"]') {
		found.push(`ways ${JSON.stringify(schemas.ErpReceiptDeliveryMethod?.enum)}`);
	}
	return found;
}

const DELIVERY_UI = /^src\/modules\/till\/ui\/delivery\//u;
const DELIVERY_MAIL = 'src/modules/till/ui/delivery/components/mail.svelte';
const DELIVERY_LOGO = /<img\b[^>]*\bsrc=\{mail\.logo\.dataUri\}/u;

/**
 * 🔴 D-W63-56 · D-W62-E9: where «Τι παίρνει ο ασθενής» would break its rules — raw HTML, a frame or a window anywhere in its
 * slice, a picture other than the email's ONE logo (its `data:` image, in the email alone).
 */
function deliveryFindings(files: { path: string; text: string }[]): string[] {
	const found: string[] = [];
	for (const file of files) {
		if (!DELIVERY_UI.test(file.path)) continue;
		if (PRINT_WAYS_OUT.test(file.text)) found.push(`${file.path}: raw HTML, a frame or a window`);
		const pictures = file.text.match(/<img\b/gu)?.length ?? 0;
		const logo = file.path === DELIVERY_MAIL && pictures === 1 && DELIVERY_LOGO.test(file.text);
		if (pictures > 0 && !logo) found.push(`${file.path}: a picture other than the logo`);
	}
	return found;
}

describe('🔴 D-W63-50 … 56 · «Αποστολή με email και SMS» and «Πληρωμή» read and send what the contract names (wave 6.3, card w63-w5)', () => {
	it('D-W63-50 … 56 · D-W63-59: the ways with who sends the SMS, the test, the email and the SMS as data, the cart’s open ways are in the contract', () => {
		expect(deliveryDrift(contract() as unknown as DeliveryContract)).toEqual([]);
	});

	it('D-W63-56 (negative, planted): a contract without them, or with the secret’s word, is named — each on its own line', () => {
		expect(
			deliveryDrift({
				components: {
					schemas: {
						PrintStationReceiptEmailPreviewView: { properties: { subject: {}, authCode: {} } },
						ErpReceiptSmsSender: { enum: ['PROVIDER'] }
					}
				},
				paths: { [DELIVERY_PREFERENCES]: { get: {} } }
			})
		).toEqual([
			`PATCH ${DELIVERY_PREFERENCES}: not in the contract`,
			`POST ${DELIVERY_PREFERENCES}/test-email: not in the contract`,
			`GET ${DELIVERY_PREVIEW}: not in the contract`,
			'GET /erp-cart/carts/{cartId}: not in the contract',
			'preferences receiptSms: not in the view',
			'receiptSms sender: not in the view',
			'receiptSms unitsLeft: not in the view',
			'sms sender ["PROVIDER"]',
			...DELIVERY_MAIL_FIELDS.filter((field) => field !== 'subject').map(
				(field) => `email ${field}: not in the view`
			),
			'email authCode: a secret’s word',
			'sms text: not in the view',
			'sms units: not in the view',
			'test sentTo: not in the view',
			'test officeId: not a required uuid of the body',
			'cart receiptDelivery enabledMethods: not in the view',
			'ways undefined'
		]);
	});

	it('🔴 D-W63-56 · D-W62-E9: the page draws the patient’s email from data — no raw HTML, no frame; its ONE picture the logo’s `data:` image, checked in the mapper', () => {
		const sources = readSourceFiles();
		expect(deliveryFindings(sources)).toEqual([]);
		const mail = sources.find((file) => file.path === DELIVERY_MAIL)?.text ?? '';
		expect(mail.match(/<img\b/gu)).toHaveLength(1);
		const map =
			sources.find((file) => file.path === 'src/modules/till/api/delivery-settings/map.ts')?.text ??
			'';
		expect(map).toMatch(/logo: tillReceiptLogoOf\(email\.logo\)/u);
	});

	it('D-W63-56 (negative, planted): raw HTML, a frame, a second picture or one of another `src` are named', () => {
		const logo = '<img src={mail.logo.dataUri} alt="" />';
		expect(
			deliveryFindings([
				{ path: DELIVERY_MAIL, text: logo },
				{ path: DELIVERY_MAIL.replace('mail', 'sms'), text: logo },
				{ path: 'src/modules/till/ui/delivery/page/index.svelte', text: '{@html mail.html}' },
				{
					path: 'src/modules/till/ui/delivery/components/preview.svelte',
					text: '<iframe srcdoc={x} />'
				},
				{ path: 'src/modules/till/ui/look/page/index.svelte', text: '<img src={x} />' }
			])
		).toEqual([
			'src/modules/till/ui/delivery/components/sms.svelte: a picture other than the logo',
			'src/modules/till/ui/delivery/page/index.svelte: raw HTML, a frame or a window',
			'src/modules/till/ui/delivery/components/preview.svelte: raw HTML, a frame or a window'
		]);
		expect(deliveryFindings([{ path: DELIVERY_MAIL, text: `${logo}${logo}` }])).toEqual([
			`${DELIVERY_MAIL}: a picture other than the logo`
		]);
		expect(deliveryFindings([{ path: DELIVERY_MAIL, text: '<img src={mail.url} />' }])).toEqual([
			`${DELIVERY_MAIL}: a picture other than the logo`
		]);
	});
});

/** 🔴 D-W64-51 … 56 (screen 134 «Διόρθωση απορριφθέντος»): the five writes on a refused document and the series' number. */
const FIX_WRITES: [string, string][] = [
	[`${TILL_DOCUMENT_PATH}/{documentId}/actions/restore-transmission`, 'post'],
	[`${TILL_DOCUMENT_PATH}/{documentId}/issue-date`, 'patch'],
	[`${TILL_DOCUMENT_PATH}/{documentId}/counterpart`, 'patch'],
	[`${TILL_DOCUMENT_PATH}/{documentId}/series-number`, 'patch'],
	[`${TILL_DOCUMENT_PATH}/{documentId}/actions/cancel`, 'post']
];
const FIX_NEXT = `${TILL_DOCUMENT_PATH}/{documentId}/next-series-number`;
// The five categories the page's ONE mapper (`api/issued`) reads, in the contract's words.
const FIX_CATEGORIES = [
	'CARD_PAYMENT_NOT_FOUND',
	'NUMBER_TAKEN',
	'CUSTOMER_DETAILS',
	'ISSUE_DATE',
	'PROVIDER_MAY_HOLD'
];

type FixSchema = {
	properties?: Record<string, FixSchema>;
	required?: string[];
	enum?: string[];
	format?: string;
	allOf?: { if?: { required?: string[] }; else?: { required?: string[] } }[];
};
type FixContract = {
	components?: { schemas?: Record<string, FixSchema> };
	paths?: Record<
		string,
		Record<
			string,
			{ requestBody?: { content?: Record<string, { schema?: FixSchema }> } } | undefined
		>
	>;
};

/** One refusal of the contract's words through the page's ONE mapper. */
const categoryOf = (reason: string) =>
	mapTillSaleIssued({
		id: '0199a0d0-0000-7000-8000-000000000125',
		officeId: '0199a0d0-0000-7000-8000-0000000000b1',
		amountInCents: 1,
		series: { abbreviation: 'ΑΠΥ-Α', number: 1 },
		transmission: { state: 'REJECTED' },
		rejection: { reason, suggestedAction: null, actions: [], cancel: null }
	} as never)?.document.rejection?.reason ?? null;

/**
 * 🔴 D-W64-51 · 52 · 53 · 55 · 58: what 134, 131 and 130 read and send and the contract does not name (or names otherwise),
 * one line each — `rejection` on the page, the list and `pending`, `corrections` on the page, the five categories read,
 * each write with its required `reason`, the date an instant, a stored customer by its id alone, the number, the series'
 * next number.
 */
function fixDrift(api: FixContract): string[] {
	const found: string[] = [];
	const schemas = api.components?.schemas ?? {};
	for (const view of [
		'ErpFinancialDocumentPageView',
		'ErpFinancialDocumentListItemView',
		'ErpFinancialDocumentPendingItemView'
	]) {
		if (!('rejection' in (schemas[view]?.properties ?? {})))
			found.push(`${view} rejection: not in the view`);
	}
	if (!('corrections' in (schemas.ErpFinancialDocumentPageView?.properties ?? {})))
		found.push('page corrections: not in the view');
	const page = schemas.ErpFinancialDocumentRejectionPageView?.properties ?? {};
	for (const field of ['reason', 'suggestedAction', 'actions', 'cancel'])
		if (!(field in page)) found.push(`rejection ${field}: not in the view`);
	const categories = schemas.ErpFinancialDocumentRejectionCategory?.enum ?? [];
	for (const category of FIX_CATEGORIES)
		if (!categories.includes(category) || categoryOf(category) === null)
			found.push(`category ${category}: not read`);
	for (const category of categories)
		if (!FIX_CATEGORIES.includes(category)) found.push(`category ${category}: not known`);
	for (const [path, method] of FIX_WRITES) {
		const body = api.paths?.[path]?.[method]?.requestBody?.content?.['application/json']?.schema;
		if (!body) found.push(`${method.toUpperCase()} ${path}: not in the contract`);
		else if (!body.required?.includes('reason')) found.push(`${path} reason: not required`);
	}
	const date =
		api.paths?.[FIX_WRITES[1][0]]?.patch?.requestBody?.content?.['application/json']?.schema
			?.properties?.issueDate;
	if (date?.format !== 'date-time') found.push('issueDate: not an instant');
	const counterpart =
		api.paths?.[FIX_WRITES[2][0]]?.patch?.requestBody?.content?.['application/json']?.schema
			?.properties?.counterpart;
	if (!counterpart?.properties?.id) found.push('counterpart id: none');
	if (
		counterpart?.required?.length ||
		!counterpart?.allOf?.some((rule) => rule.if?.required?.includes('id'))
	)
		found.push('counterpart id: not enough alone');
	const number =
		api.paths?.[FIX_WRITES[3][0]]?.patch?.requestBody?.content?.['application/json']?.schema
			?.properties?.number;
	if (!number) found.push('series-number number: none');
	if (!api.paths?.[FIX_NEXT]) found.push(`GET ${FIX_NEXT}: not in the contract`);
	return found;
}

describe('🔴 D-W64-51 … 58 · «Διόρθωση απορριφθέντος» reads and sends what the contract names (wave 6.4, card w64-w5)', () => {
	it('🔴 D-W64-51 · D-W64-52 · D-W64-58: the refusal on the page, the list and «Θέλουν προσοχή», the five categories by the ONE mapper, the five writes each with its reason, the date an instant, a stored customer by its id alone', () => {
		expect(fixDrift(contract() as unknown as FixContract)).toEqual([]);
	});

	it('🔴 D-W64-51 (negative, planted): a contract without them is named, each on its own line', () => {
		expect(
			fixDrift({
				components: {
					schemas: {
						ErpFinancialDocumentPageView: { properties: { rejection: {} } },
						ErpFinancialDocumentListItemView: { properties: {} },
						ErpFinancialDocumentPendingItemView: { properties: { rejection: {} } },
						ErpFinancialDocumentRejectionPageView: { properties: { reason: {}, actions: {} } },
						ErpFinancialDocumentRejectionCategory: {
							enum: [
								'CARD_PAYMENT_NOT_FOUND',
								'NUMBER_TAKEN',
								'CUSTOMER_DETAILS',
								'ISSUE_DATE',
								'TOTALS'
							]
						}
					}
				},
				paths: {
					[FIX_WRITES[1][0]]: {
						patch: {
							requestBody: {
								content: {
									'application/json': {
										schema: { required: ['issueDate'], properties: { issueDate: {} } }
									}
								}
							}
						}
					},
					[FIX_WRITES[2][0]]: {
						patch: {
							requestBody: {
								content: {
									'application/json': {
										schema: {
											required: ['reason'],
											properties: {
												counterpart: { required: ['taxNumber'], properties: { id: {} } }
											}
										}
									}
								}
							}
						}
					}
				}
			})
		).toEqual([
			'ErpFinancialDocumentListItemView rejection: not in the view',
			'page corrections: not in the view',
			'rejection suggestedAction: not in the view',
			'rejection cancel: not in the view',
			'category PROVIDER_MAY_HOLD: not read',
			'category TOTALS: not known',
			`POST ${FIX_WRITES[0][0]}: not in the contract`,
			`${FIX_WRITES[1][0]} reason: not required`,
			`PATCH ${FIX_WRITES[3][0]}: not in the contract`,
			`POST ${FIX_WRITES[4][0]}: not in the contract`,
			'issueDate: not an instant',
			'counterpart id: not enough alone',
			'series-number number: none',
			`GET ${FIX_NEXT}: not in the contract`
		]);
	});

	/**
	 * 🔴 D-W64-53 · U-65.6: the reason of a correction is written in ONE place (`lib/fix`, `tillFixReason`) and only the cancel's
	 * is typed; no file of 134 draws raw HTML or a frame.
	 */
	it('🔴 D-W64-53 · U-65.6: the corrections’ reasons come from `tillFixReason` alone; 134 draws no raw HTML', () => {
		const files = readSourceFiles().filter((file) =>
			/src\/modules\/till\/(?:ui|lib)\/fix\//u.test(file.path)
		);
		expect(files.length).toBeGreaterThan(6);
		const hook = files.find((file) => file.path.endsWith('use-fix.svelte.ts'))?.text ?? '';
		expect(hook.match(/tillFixReason\(/gu)?.length ?? 0).toBeGreaterThanOrEqual(5);
		expect(hook).not.toMatch(/reason: ['"`]/u);
		expect(
			files.filter((file) => /\{@html|innerHTML|<iframe/u.test(file.text)).map((file) => file.path)
		).toEqual([]);
	});
});

type AttentionSchema = { properties?: Record<string, unknown>; enum?: string[] };
type AttentionContract = {
	components?: { schemas?: Record<string, AttentionSchema> };
	paths?: Record<string, Record<string, unknown> | undefined>;
};
const ATTENTION_ITEM_FIELDS = [
	'category',
	'nextAction',
	'rejection',
	'office',
	'customer',
	'attempt',
	'deferredSince',
	'overdue',
	'device'
];
const ATTENTION_TRANSMIT =
	'/erp-transmission-financial-documents/documents/{documentId}/actions/transmit';

/** One pending row of the contract's `category` through the page's ONE mapper: its kind, else none. */
const attentionKindOf = (category: string) =>
	mapTillAttention({
		items: [
			{
				id: '0199a0d0-0000-7000-8000-000000000135',
				category,
				totalAmountInCents: 1,
				documentSeries: { abbreviation: 'ΑΠΥ-Α', number: 1 }
			}
		]
	} as never).rows[0]?.kind ?? null;
const blockOf = (reason: string) =>
	mapTillAttention({ items: [], provider: { blocked: true, reason, since: null } } as never)
		.provider?.reason ?? null;

/**
 * 🔴 D-W64-61 … 66: what 96 and 135 read of the pending list and send for «Αποστολή τώρα» and the contract does not name
 * (or names otherwise), one line each — the provider's block and the count beside the rows, the row's fields, every
 * category and every reason of the block read by the ONE mapper, the attempt's two kinds, the send now, a page within the
 * backend's largest.
 */
function attentionDrift(api: AttentionContract, constants: string): string[] {
	const found: string[] = [];
	const schemas = api.components?.schemas ?? {};
	for (const field of ['provider', 'counters', 'items'])
		if (!(field in (schemas.ErpFinancialDocumentPendingView?.properties ?? {})))
			found.push(`pending ${field}: not in the view`);
	if (!('total' in (schemas.ErpFinancialDocumentPendingCounters?.properties ?? {})))
		found.push('counters total: not in the view');
	for (const field of ATTENTION_ITEM_FIELDS)
		if (!(field in (schemas.ErpFinancialDocumentPendingItemView?.properties ?? {})))
			found.push(`item ${field}: not in the view`);
	for (const category of schemas.ErpFinancialDocumentPendingCategory?.enum ?? ['none'])
		if (attentionKindOf(category) === null) found.push(`category ${category}: not read`);
	const reasons = schemas.ErpTransmissionAccountBlockReason?.enum ?? [];
	if (reasons.length === 0) found.push('block reasons: none');
	for (const reason of reasons)
		if (reason !== 'OTHER' && blockOf(reason) === 'other') found.push(`block ${reason}: not read`);
	const kinds = schemas.ErpFinancialDocumentPaymentAttemptKind?.enum ?? [];
	for (const kind of ['SALE', 'REFUND'])
		if (!kinds.includes(kind)) found.push(`attempt kind ${kind}: not in the contract`);
	if (!api.paths?.[ATTENTION_TRANSMIT]?.post)
		found.push(`POST ${ATTENTION_TRANSMIT}: not in the contract`);
	const limit = /export const ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = (\d+);/u.exec(constants)?.[1];
	if (limit === undefined) found.push('list limit not read');
	else if (TILL_ATTENTION_ROWS > Number(limit))
		found.push(`attention ${TILL_ATTENTION_ROWS} > ${limit}`);
	return found;
}

describe('🔴 D-W64-61 … 66 · «Θέλουν προσοχή» reads and sends what the contract names (wave 6.4, card w64-w6)', () => {
	it('🔴 D-W64-61 · D-W64-63 · D-W64-64 · D-W64-65: the block and the count, the row’s fields, every category and reason by the ONE mapper, SALE / REFUND, the send now, a page within the backend’s 200', () => {
		expect(
			attentionDrift(contract() as unknown as AttentionContract, documentsConstants())
		).toEqual([]);
		expect(TILL_TRANSMISSION_DOCUMENTS_PATH).toBe(
			'/erp-transmission-financial-documents/documents'
		);
	});

	it('🔴 D-W64-61 (negative, planted): a contract or a backend that says it otherwise is named, each on its own line', () => {
		expect(
			attentionDrift(
				{
					components: {
						schemas: {
							ErpFinancialDocumentPendingView: { properties: { counters: {}, items: {} } },
							ErpFinancialDocumentPendingCounters: { properties: { rejected: {} } },
							ErpFinancialDocumentPendingItemView: {
								properties: { category: {}, nextAction: {}, rejection: {}, office: {} }
							},
							ErpFinancialDocumentPendingCategory: { enum: ['rejected', 'stuckInLimbo'] },
							ErpTransmissionAccountBlockReason: { enum: ['CREDENTIALS', 'NO_SIGNAL'] },
							ErpFinancialDocumentPaymentAttemptKind: { enum: ['SALE', 'VOID'] }
						}
					},
					paths: {}
				},
				documentsConstants().replace(
					'ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = 200',
					'ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = 50'
				)
			)
		).toEqual([
			'pending provider: not in the view',
			'counters total: not in the view',
			'item customer: not in the view',
			'item attempt: not in the view',
			'item deferredSince: not in the view',
			'item overdue: not in the view',
			'item device: not in the view',
			'category stuckInLimbo: not read',
			'block NO_SIGNAL: not read',
			'attempt kind REFUND: not in the contract',
			`POST ${ATTENTION_TRANSMIT}: not in the contract`,
			'attention 200 > 50'
		]);
	});

	/**
	 * 🔴 D-W64-65 · D-W64-63 · U-65.6: «Αποστολή τώρα» is sent from ONE place (`ui/attention` `use-actions`); the provider's
	 * block is worded in `lib/attention` alone; no file of «Θέλουν προσοχή» draws raw HTML.
	 */
	it('🔴 D-W64-65 · D-W64-63 · U-65.6: the send now from ONE hook, the block’s words from `lib/attention` alone, no raw HTML', () => {
		const files = readSourceFiles().filter(
			(file) =>
				file.path.startsWith('src/') &&
				!file.path.startsWith('src/generated/') &&
				!/\.test\.ts$/u.test(file.path)
		);
		expect(
			files
				.filter((file) => /(?<!function )\btransmitTillDocument\(/u.test(file.text))
				.map((file) => file.path)
		).toEqual(['src/modules/till/ui/attention/hooks/use-actions.svelte.ts']);
		expect(
			files
				.filter((file) =>
					/m\.till_attention_provider_(?:credentials|credits|locked|other)\(/u.test(file.text)
				)
				.map((file) => file.path)
		).toEqual(['src/modules/till/lib/attention/index.ts']);
		const attention = files.filter((file) =>
			/src\/modules\/till\/(?:ui|lib)\/attention\//u.test(file.path)
		);
		expect(attention.length).toBeGreaterThan(5);
		expect(
			attention
				.filter((file) => /\{@html|innerHTML|<iframe/u.test(file.text))
				.map((file) => file.path)
		).toEqual([]);
	});

	/**
	 * 🔴 w64-w6c (D-W64-6H, `w64-b6` §13): a blocked account is read by ONE reader (the pending list's `provider` and the
	 * bundle's `account` alike) and worded in `lib/attention` alone — 107, 112 and 101 take its notice from there.
	 */
	it('🔴 w64-w6c · D-W64-6H (U-309): ONE reader of a block, ONE place of its words; 107, 112 and 101 take the notice from `lib/attention`', () => {
		const files = readSourceFiles().filter(
			(file) =>
				file.path.startsWith('src/') &&
				!file.path.startsWith('src/generated/') &&
				!/\.test\.ts$/u.test(file.path)
		);
		const using = (pattern: RegExp) =>
			files.filter((file) => pattern.test(file.text)).map((file) => file.path);
		expect(using(/(?<!function )\bmapTillProviderBlock\(/u)).toEqual([
			'src/modules/till/api/documents/map.ts',
			'src/modules/till/api/provider/map.ts'
		]);
		expect(
			using(
				/m\.till_attention_provider_(?:credentials|credits|locked|other|other_open|sale_tail|issue_tail)\(/u
			)
		).toEqual(['src/modules/till/lib/attention/index.ts']);
		expect(using(/(?<!function )\btillProviderBlockNotice\(/u)).toEqual([
			'src/modules/till/ui/provider/hooks/use-provider.svelte.ts',
			'src/modules/till/ui/sale/components/pay.svelte',
			'src/modules/till/ui/sale/page/index.svelte'
		]);
	});
});

type ReportSchema = { properties?: Record<string, unknown>; enum?: string[] };
type ReportParameter = { name?: string; required?: boolean; schema?: { enum?: string[] } };
type ReportContract = {
	components?: { schemas?: Record<string, ReportSchema> };
	paths?: Record<string, { get?: { parameters?: ReportParameter[] } } | undefined>;
};
const REPORT_PARAMETERS = ['from', 'to', 'groupBy', 'officeId', 'compareFrom', 'compareTo'];
const REPORT_FIELDS: Record<string, string[]> = {
	ErpFinancialDocumentReportSummaryView: [
		'from',
		'to',
		'groupBy',
		'sales',
		'credits',
		'series',
		'paymentMethods',
		'vat',
		'items',
		'offices',
		'appointments',
		'comparison'
	],
	ErpFinancialDocumentReportSummarySalesView: [
		'documents',
		'receipts',
		'invoices',
		'totalAmountInCents'
	],
	ErpFinancialDocumentReportSummaryUnitView: [
		'unit',
		'documents',
		'salesAmountInCents',
		'creditsAmountInCents'
	],
	ErpFinancialDocumentReportSummaryVatView: [
		'vatRate',
		'vatExemption',
		'exemptionLabel',
		'netAmountInCents',
		'vatAmountInCents',
		'totalAmountInCents',
		'itemDescriptions'
	],
	ErpFinancialDocumentReportSummaryItemView: [
		'sourceErpItemId',
		'description',
		'quantity',
		'totalAmountInCents'
	],
	ErpFinancialDocumentReportSummaryAppointmentsView: ['withAppointment', 'withoutAppointment'],
	ErpFinancialDocumentReportSummaryComparisonView: ['from', 'to', 'salesAmountInCents']
};

/** One way of the contract's through the page's ONE mapper: kept, else dropped. */
const reportWayRead = (paymentMethod: string) =>
	mapTillReport({
		from: '2026-11-01',
		to: '2026-11-30',
		groupBy: 'day',
		sales: { documents: 0, receipts: 0, invoices: 0, totalAmountInCents: 0 },
		credits: { documents: 0, totalAmountInCents: 0 },
		paymentMethods: [{ paymentMethod, documents: 1, totalAmountInCents: 1 }]
	} as never).ways.length === 1;

/**
 * 🔴 D-W64-81 · D-W64-82: what 137 asks and reads of the summary and the contract does not name (or names otherwise), one line
 * each — the read, its parameters (`groupBy` day / month), the answer's fields, every way of payment read by the ONE mapper.
 */
function reportDrift(api: ReportContract): string[] {
	const found: string[] = [];
	const read = api.paths?.[TILL_REPORT_SUMMARY_PATH]?.get;
	if (!read) return [`GET ${TILL_REPORT_SUMMARY_PATH}: not in the contract`];
	const parameters = read.parameters ?? [];
	for (const name of REPORT_PARAMETERS)
		if (!parameters.some((parameter) => parameter.name === name))
			found.push(`parameter ${name}: not in the contract`);
	const unit = parameters.find((parameter) => parameter.name === 'groupBy')?.schema?.enum ?? [];
	if (JSON.stringify(unit) !== JSON.stringify(['day', 'month']))
		found.push(`groupBy ${JSON.stringify(unit)}`);
	const schemas = api.components?.schemas ?? {};
	for (const [view, fields] of Object.entries(REPORT_FIELDS))
		for (const field of fields)
			if (!(field in (schemas[view]?.properties ?? {})))
				found.push(`${view} ${field}: not in the view`);
	for (const method of schemas.ErpFinancialDocumentPaymentMethod?.enum ?? ['none'])
		if (!reportWayRead(method)) found.push(`way ${method}: not read`);
	return found;
}

describe('🔴 D-W64-81 · D-W64-82 · «Αναφορές» reads what the contract names (wave 6.4, card w64-w8)', () => {
	it('🔴 D-W64-81 · D-W64-82: the summary’s read with its six parameters (`groupBy` day / month), every field the page reads, every way of payment by the ONE mapper', () => {
		expect(reportDrift(contract() as unknown as ReportContract)).toEqual([]);
		expect(TILL_REPORT_SUMMARY_PATH).toBe('/erp-financial-document/reports/summary');
	});

	it('🔴 D-W64-81 (negative, planted): a contract without them is named, each on its own line', () => {
		expect(reportDrift({ paths: {} })).toEqual([
			`GET ${TILL_REPORT_SUMMARY_PATH}: not in the contract`
		]);
		const fields = Object.entries(REPORT_FIELDS).flatMap(([view, names]) =>
			names.map((field) => `${view} ${field}: not in the view`)
		);
		expect(
			reportDrift({
				paths: {
					[TILL_REPORT_SUMMARY_PATH]: {
						get: {
							parameters: [
								{ name: 'from' },
								{ name: 'to' },
								{ name: 'groupBy', schema: { enum: ['day', 'week'] } }
							]
						}
					}
				},
				components: { schemas: { ErpFinancialDocumentPaymentMethod: { enum: ['cash', 'crypto'] } } }
			})
		).toEqual([
			'parameter officeId: not in the contract',
			'parameter compareFrom: not in the contract',
			'parameter compareTo: not in the contract',
			'groupBy ["day","week"]',
			...fields,
			'way crypto: not read'
		]);
	});

	it('🔴 w64-w8e Ε7 (screen 96): a way to a section of 96 stops with its title under the held pills — the stop is the sum of the held bar’s own parts (8 over, the 48 pill, 10 under, + 16), with the top bar from 744; every section title of 96 takes it', () => {
		const files = readSourceFiles();
		const text = (path: string) => files.find((file) => file.path === path)?.text ?? '';
		const css = text('src/routes/layout.css');
		const below = css.match(
			/@utility scroll-mt-till-top \{\s*scroll-margin-top: calc\(([^;]+)\);/u
		)?.[1];
		const wide = css.match(
			/@utility scroll-mt-till-top-bar \{\s*scroll-margin-top: calc\(([^;]+)\);/u
		)?.[1];
		const parts = (formula: string | undefined) => (formula ?? '').replace(/\s+/gu, ' ').trim();
		expect(parts(below)).toBe(
			'--spacing(2) + var(--spacing-touch) + --spacing(2.5) + --spacing(4)'
		);
		expect(parts(wide)).toBe(
			'var(--spacing-bar-top) + --spacing(2) + var(--spacing-touch) + --spacing(2.5) + --spacing(4)'
		);
		// The held bar those numbers measure: 8 over, 10 under, held under the top bar from 744; its pills 48 high.
		const page = text('src/modules/till/ui/home/page/index.svelte');
		const bar =
			page.match(/data-testid="till-home-top"\s+class="([^"]+)"/u)?.[1].split(/\s+/u) ?? [];
		expect(bar).toEqual(
			expect.arrayContaining(['sticky', 'top-0', 'pt-2', 'pb-2.5', 'tablet:top-bar-top'])
		);
		expect(text('src/shared/ui/molecules/pill-tabs/pill-tabs.svelte')).toMatch(
			/const pillClasses =\s*'flex min-h-touch /u
		);
		expect(text('src/modules/till/ui/home/components/section.svelte')).toMatch(
			/<h2\s+id=\{headingId\}\s+class="[^"]*\bscroll-mt-till-top\b[^"]*\btablet:scroll-mt-till-top-bar\b/u
		);
	});

	it('🔴 D-W64-8C · Ε4 (w64-w8c): ONE sign rule for the till’s money — euros are written in `lib/items` alone (and the chart’s whole-euro figure of a bar, sales never below 0); a sign built in place goes through `tillSignedAmountText`, never `tillAmountText`', () => {
		const files = readSourceFiles().filter(
			(file) => file.path.startsWith('src/modules/till/') && !/\.(test|stories)\./u.test(file.path)
		);
		const currency = files
			.filter((file) => /style:\s*'currency'/u.test(file.text))
			.map((file) => file.path);
		expect(currency.sort()).toEqual([
			'src/modules/till/lib/items/index.ts',
			'src/modules/till/lib/reports/index.ts'
		]);
		const reports = files.find((file) => file.path === 'src/modules/till/lib/reports/index.ts');
		expect(reports?.text.match(/style:\s*'currency'/gu)).toHaveLength(1);
		const signedInPlace = files.filter((file) =>
			/tillAmountText\(\s*(?:-|[^,()]*\?\s*-)/u.test(file.text)
		);
		expect(signedInPlace.map((file) => file.path)).toEqual([]);
		const items = files.find((file) => file.path === 'src/modules/till/lib/items/index.ts');
		expect(items?.text).toMatch(/const MINUS = '\\u2212';/u);
		expect(items?.text).toMatch(/cents < 0 \? tillSignedAmountText\(cents, locale\)/u);
	});

	it('🔴 D-W64-8C (w64-w8b Ε2): the same band, the same button — every page that draws the list of 130 beside it (131, 132, 133, 134) hands it 137’s address of a period, and so does 96’s pill', () => {
		const files = readSourceFiles();
		const pages = [
			'src/modules/till/ui/document/page/index.svelte',
			'src/modules/till/ui/credit/page/index.svelte',
			'src/modules/till/ui/refund/page/index.svelte',
			'src/modules/till/ui/fix/page/index.svelte'
		];
		const drawing = files.filter(
			(file) =>
				file.path.startsWith('src/modules/till/ui/') &&
				!file.path.endsWith('.test.ts') &&
				/<(?:TillDocumentList|List)\b[^>]*\bselected=\{documentId\}/u.test(file.text)
		);
		expect(drawing.map((file) => file.path).sort()).toEqual([...pages].sort());
		for (const file of drawing)
			expect(file.text, file.path).toMatch(/reportsHref=\{links\.reportsOf\}/u);
		const list = files.find(
			(file) => file.path === 'src/modules/till/ui/document/components/list.svelte'
		);
		expect(list?.text).toMatch(/\{reportsHref\}\s+\{onReports\}/u);
		const home = files.find((file) => file.path === 'src/modules/till/ui/home/page/index.svelte');
		expect(home?.text).toMatch(/reportsHref=\{links\.reportsOf\}/u);
	});

	it('🔴 D-W64-81 · D-W64-88 · U-65.6: ONE reader of the summary (`api/reports`), the page draws no raw HTML, the chart no library', () => {
		const files = readSourceFiles();
		const readers = files.filter(
			(file) =>
				file.path.startsWith('src/') &&
				!file.path.endsWith('.test.ts') &&
				file.text.includes('reports/summary')
		);
		expect(readers.map((file) => file.path)).toEqual(['src/modules/till/api/reports/endpoints.ts']);
		for (const file of files.filter((entry) =>
			entry.path.startsWith('src/modules/till/ui/reports/')
		))
			expect(file.text, file.path).not.toMatch(
				/\{@html\b|\binnerHTML\b|from '(?:chart|d3|echarts|layercake)/u
			);
	});
});

/**
 * 🔴 D-W64-91 … 95 (card w64-w9, screen 138 «Εξαγωγή για τον λογιστή»): what the page asks of the contract — each route
 * with its method, its query words or its body's fields, every field of the answers the page reads; the PDF a file.
 */
type ExportSchema = {
	properties?: Record<string, unknown>;
	$ref?: string;
};
type ExportOperation = {
	parameters?: { name: string }[];
	requestBody?: { content?: Record<string, { schema?: ExportSchema }> };
	responses?: Record<string, { content?: Record<string, unknown> }>;
};
type ExportContract = {
	components?: { schemas?: Record<string, ExportSchema> };
	paths?: Record<string, Record<string, ExportOperation> | undefined>;
};
const EXPORT_READS: [string, string, string[]][] = [
	[TILL_EXPORT_PREVIEW_PATH, 'get', ['from', 'to', 'officeId']],
	[TILL_EXPORT_PDF_PATH, 'get', ['from', 'to', 'officeId']],
	[TILL_EXPORT_SETTINGS_PATH, 'get', []],
	[TILL_EXPORT_SENDS_PATH, 'get', []]
];
const EXPORT_WRITES: [string, string, string[]][] = [
	[TILL_EXPORT_EMAIL_PATH, 'put', ['email']],
	[TILL_EXPORT_AUTO_PATH, 'put', ['autoMonthly']],
	[TILL_EXPORT_SENDS_PATH, 'post', ['from', 'to', 'officeId', 'note']]
];
const EXPORT_FIELDS: Record<string, string[]> = {
	ErpAccountantExportPreviewView: [
		'from',
		'to',
		'officeId',
		'receipts',
		'invoices',
		'credits',
		'takingsInCents',
		'pending',
		'sentAt'
	],
	ErpAccountantExportPendingView: ['rejected', 'awaitingTransmission'],
	ErpAccountantExportSettingsView: ['emailMasked', 'autoMonthly'],
	ErpAccountantExportSendView: [
		'id',
		'from',
		'to',
		'officeId',
		'trigger',
		'status',
		'recipientMasked',
		'documents',
		'sentAt',
		'settledAt'
	],
	ErpAccountantExportSendsView: ['items']
};

function exportDrift(api: ExportContract): string[] {
	const found: string[] = [];
	for (const [path, method, names] of EXPORT_READS) {
		const read = api.paths?.[path]?.[method];
		if (!read) {
			found.push(`${method.toUpperCase()} ${path}: not in the contract`);
			continue;
		}
		for (const name of names)
			if (!(read.parameters ?? []).some((parameter) => parameter.name === name))
				found.push(`${path} parameter ${name}: not in the contract`);
	}
	for (const [path, method, names] of EXPORT_WRITES) {
		const write = api.paths?.[path]?.[method];
		if (!write) {
			found.push(`${method.toUpperCase()} ${path}: not in the contract`);
			continue;
		}
		const body = write.requestBody?.content?.['application/json']?.schema?.properties ?? {};
		for (const name of names)
			if (!(name in body)) found.push(`${path} body ${name}: not in the contract`);
	}
	const pdf = api.paths?.[TILL_EXPORT_PDF_PATH]?.get?.responses?.['200']?.content ?? {};
	if (!('application/pdf' in pdf)) found.push(`${TILL_EXPORT_PDF_PATH}: not a PDF`);
	const schemas = api.components?.schemas ?? {};
	for (const [view, fields] of Object.entries(EXPORT_FIELDS))
		for (const field of fields)
			if (!(field in (schemas[view]?.properties ?? {})))
				found.push(`${view} ${field}: not in the view`);
	return found;
}

describe('🔴 D-W64-91 … 95 · «Εξαγωγή για τον λογιστή» reads and writes what the contract names (wave 6.4, card w64-w9)', () => {
	it('🔴 D-W64-91 … 95: the preview, the PDF (a file), the accountant, the switch, the sends and their history — each route, its words and every field the page reads', () => {
		expect(exportDrift(contract() as unknown as ExportContract)).toEqual([]);
		expect(TILL_EXPORT_SENDS_PATH).toBe('/erp-financial-document/accountant-export/sends');
	});

	it('🔴 D-W64-91 (negative, planted): a contract without them is named, each on its own line', () => {
		const fields = Object.entries(EXPORT_FIELDS).flatMap(([view, names]) =>
			names.map((field) => `${view} ${field}: not in the view`)
		);
		expect(exportDrift({ paths: {} })).toEqual([
			...EXPORT_READS.map(
				([path, method]) => `${method.toUpperCase()} ${path}: not in the contract`
			),
			...EXPORT_WRITES.map(
				([path, method]) => `${method.toUpperCase()} ${path}: not in the contract`
			),
			`${TILL_EXPORT_PDF_PATH}: not a PDF`,
			...fields
		]);
	});

	it('🔴 D-W64-91 … 95 · U-65.6 · U-169: ONE reader of the export (`api/accountant-export`), the page draws no raw HTML, the PDF goes by the shared `saveFile` alone, the accountant’s address only as the server masked it', () => {
		const files = readSourceFiles();
		const readers = files.filter(
			(file) =>
				file.path.startsWith('src/') &&
				!file.path.endsWith('.test.ts') &&
				file.text.includes('erp-financial-document/accountant-export')
		);
		expect(readers.map((file) => file.path)).toEqual([
			'src/modules/till/api/accountant-export/endpoints.ts'
		]);
		const page = files.filter((entry) => entry.path.startsWith('src/modules/till/ui/export/'));
		for (const file of page)
			expect(file.text, file.path).not.toMatch(
				/\{@html\b|\binnerHTML\b|\bwindow\.open\s*\(|<iframe\b/u
			);
		const hook = page.find((file) => file.path.endsWith('hooks/use-export.svelte.ts'))?.text ?? '';
		expect(hook).toMatch(
			/saveFile\(file\.blob, file\.fileName \?\? tillExportPdfName\(asking, options\.locale\(\)\)\)/u
		);
		expect(hook).not.toMatch(/createObjectURL/u);
		const map = files.find(
			(file) => file.path === 'src/modules/till/api/accountant-export/map.ts'
		)?.text;
		expect(map).toMatch(/\/\[\*•\]\/u\.test\(read\)/u);
	});
});
