import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AFM_LENGTH } from '$shared/lib/form';
import {
	TILL_ACTIVITY_MAX_LENGTH,
	TILL_DOCUMENTS_APPOINTMENT_IDS_MAX,
	TILL_DOCUMENTS_LIST_MAX,
	TILL_HOME_LATEST_ROWS,
	TILL_BUSINESS_NAME_MAX_LENGTH,
	TILL_FROM_SERVICES_MAX_ROWS,
	TILL_ITEM_AMOUNT_MAX_CENTS,
	TILL_ITEM_DESCRIPTION_MAX_LENGTH,
	TILL_ITEM_QUANTITY_MAX,
	TILL_ITEMS_PAGE_ROWS,
	TILL_ITEMS_SEARCH_MAX_LENGTH,
	TILL_PAYMENT_METHODS_MAX_ROWS,
	TILL_PHONE_MAX_LENGTH,
	TILL_SERIES_DESCRIPTION_MAX_LENGTH,
	TILL_SERIES_NAME_MAX_LENGTH,
	TILL_SERIES_START_LENGTH,
	TILL_SERIES_START_MAX,
	TILL_TAX_NUMBER_LENGTH,
	TILL_TAX_THRESHOLD_MAX_CENTS
} from '$modules/till/config';
import { TILL_ITEM_CATALOGUE_CODES } from '$modules/till/api/items';
import { tillPhoneTyped } from '$modules/till/lib/business';
import { TILL_SETUP_CONTINUED_KINDS } from '$modules/till/lib/setup';
import { projectRoot } from './source-scan';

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
 * items by the six codes of the catalogue (1 to 6), their prices in the column's cents; a menu of payment of 1 to 18 rows,
 * each at a place of -1 … 18. A contract that says it otherwise fails here (S-22: ask), never the step.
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
	it('🔴 D-W61-A0 / A1 / A2: the first numbers of 11.2 / 2.1 only, 1 … 9 999 999; the six codes, prices in cents; a menu of 1 … 18 rows at -1 … 18', () => {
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
 * 🔴 D-W61-B1 (wave 6.1, screen 96, card w61-w11): what «Ραντεβού χωρίς απόδειξη» asks is the contract's own bound, read where
 * it lives — `appointmentIds` 50 at most (the array's `maxItems` and the comma list's repetitions in the vendored
 * `openapi.json`), a page of documents the backend's `ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT`; «Τελευταίες αποδείξεις» asks
 * fewer than that. A contract that says it otherwise fails here (S-22: ask), never the page: a read past it is a 422.
 */
type QuerySchema = { pattern?: string; maxItems?: number; anyOf?: QuerySchema[] };
type QueryOperation = { parameters?: { name: string; schema?: QuerySchema }[] };
const documentsParameter = (name: string): QuerySchema =>
	(
		JSON.parse(readFileSync(join(projectRoot, 'src/generated/api/openapi.json'), 'utf8')) as {
			paths: Record<string, Record<string, QueryOperation>>;
		}
	).paths['/erp-financial-document/documents']?.get?.parameters?.find(
		(parameter) => parameter.name === name
	)?.schema ?? {};
const documentsConstants = () =>
	readBackend('src/modules/erp-financial-document/application/constants.ts');

/** Every difference between the contract / the backend and the page's bounds of its reads, one line each. */
function unbilledDrift(ids: QuerySchema, constants: string): string[] {
	const found: string[] = [];
	const list = ids.anyOf?.find((form) => form.maxItems !== undefined);
	if (list?.maxItems !== TILL_DOCUMENTS_APPOINTMENT_IDS_MAX) {
		found.push(`appointmentIds maxItems ${list?.maxItems}`);
	}
	const comma = ids.anyOf?.find((form) => form.pattern !== undefined)?.pattern ?? '';
	const repeats = /\{0,(\d+)\}\$$/u.exec(comma)?.[1];
	if (repeats === undefined || Number(repeats) + 1 !== TILL_DOCUMENTS_APPOINTMENT_IDS_MAX) {
		found.push(
			`appointmentIds comma list ${repeats === undefined ? 'not read' : Number(repeats) + 1}`
		);
	}
	const limit = /export const ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = (\d+);/u.exec(constants)?.[1];
	if (limit === undefined || Number(limit) !== TILL_DOCUMENTS_LIST_MAX) {
		found.push(`list limit ${limit ?? 'not read'}`);
	}
	if (limit !== undefined && TILL_HOME_LATEST_ROWS > Number(limit)) {
		found.push(`latest receipts ${TILL_HOME_LATEST_ROWS} > ${limit}`);
	}
	return found;
}

describe('🔴 D-W61-B1 · «Ραντεβού χωρίς απόδειξη» keeps the contract’s bounds (wave 6.1, card w61-w11)', () => {
	it('🔴 D-W61-B1: 50 appointment ids a read (both forms of the parameter), a page of documents the backend’s 200', () => {
		expect(unbilledDrift(documentsParameter('appointmentIds'), documentsConstants())).toEqual([]);
	});

	it('🔴 D-W61-B1 (negative, planted): a contract or a backend whose bound moved is reported — each change on its own line', () => {
		const ids = documentsParameter('appointmentIds');
		const moved: QuerySchema = {
			anyOf: (ids.anyOf ?? []).map((form) =>
				form.maxItems !== undefined
					? { ...form, maxItems: 20 }
					: { ...form, pattern: (form.pattern ?? '').replace('{0,49}', '{0,19}') }
			)
		};
		expect(
			unbilledDrift(
				moved,
				documentsConstants().replace(
					'ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = 200',
					'ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT = 4'
				)
			)
		).toEqual([
			'appointmentIds maxItems 20',
			'appointmentIds comma list 20',
			'list limit 4',
			'latest receipts 5 > 4'
		]);
		expect(unbilledDrift({}, '')).toEqual([
			'appointmentIds maxItems undefined',
			'appointmentIds comma list not read',
			'list limit not read'
		]);
	});
});
