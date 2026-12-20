import { isUuid } from '$shared/lib/ids';
import { readTillDocumentMethod, readTillDocumentsSummary } from '$modules/till/api/documents';
import type {
	TillCustomerCard,
	TillCustomerChange,
	TillCustomerCheck,
	TillCustomerDocument,
	TillCustomerDocumentState,
	TillCustomerFacts,
	TillCustomerNew,
	TillCustomersPage,
	TillCustomersPageView,
	TillCustomerUpdateBody,
	TillCustomerCreateBody,
	TillCustomerView,
	TillLookup,
	TillPatientLink,
	TillRegistryChange,
	TillRegistryCheck,
	TillRegistryDetails,
	TillRegistryField
} from './types';

// The server's bounds (`erp-trader` schema, `trader.schema.ts`): a name and a city of 1 to 255.
const MAX_NAME = 255;
const MAX_CITY = 255;
// 🔴 U-169: what the page keeps of a tax number — the four last letters or digits a mask shows, never more.
const TAX_TAIL = 4;
// The server's domestic country (`GREEK_COUNTRY_CODE`); an empty code is the domestic one there too.
const DOMESTIC = 'GR';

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

/** An instant the calendar has, as the server wrote it; else none. */
function instant(value: unknown): string | null {
	return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
}

/** A count of the server's: a whole number from 0, else 0. */
function count(value: unknown): number {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

/**
 * 🔴 D-W62-40 (U-169): the last four letters or digits of a masked tax number («•••••0152» ⇒ «0152», «•••••9B01» ⇒ «9B01»)
 * — whatever the server sent, a whole number among it, never more than four; nothing readable ⇒ `''`.
 */
export function tillTaxTail(value: unknown): string {
	if (typeof value !== 'string') return '';
	return value
		.toUpperCase()
		.replace(/[^0-9A-Z]/gu, '')
		.slice(-TAX_TAIL);
}

/** The country's two capitals (ISO), the domestic one for none or one the page cannot read. */
function countryOf(value: unknown): string {
	const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
	return /^[A-Z]{2}$/u.test(code) ? code : DOMESTIC;
}

/** 🔴 D-W62-48: VIES when the server says so, the registry for any other check, none when it was never checked. */
function checkOf(row: Record<string, unknown>): TillCustomerCheck {
	if (row.isValidated !== true) return 'none';
	return row.validationSource === 'VIES' ? 'vies' : 'registry';
}

/**
 * 🔴 U-65.6 · D-W62-40 / 48: one business field by field — without an id of the server's and a name it is none (`null`);
 * its tax number only as the four last characters of the server's mask (`taxNumberMasked`; a `taxNumber`, were one ever
 * sent, is never read); its latest invoice only when it has one.
 */
export function mapTillCustomer(view: unknown): TillCustomerFacts | null {
	const row = record(view);
	if (!row) return null;
	const id = text(row.id, 64);
	const name = text(row.name, MAX_NAME);
	if (!id || !isUuid(id) || !name) return null;
	const invoices = count(row.invoiceCount);
	return {
		id,
		name,
		taxTail: tillTaxTail(row.taxNumberMasked),
		country: countryOf(row.country),
		city: text(row.city, MAX_CITY),
		patient: typeof row.patientId === 'string' && isUuid(row.patientId),
		check: checkOf(row),
		invoices,
		lastInvoiceAt: invoices > 0 ? instant(row.lastInvoiceAt) : null,
		archivedAt: instant(row.archivedAt)
	};
}

/**
 * 🔴 D-W62-41 / 42 / 48: one page of the businesses in the server's order — at most the rows asked, each once, a broken row
 * none — with the count of the whole filter and of the archived ones (the same filter, without the search).
 */
export function mapTillCustomersPage(
	view: TillCustomersPageView | null | undefined,
	rowsAsked: number
): TillCustomersPage {
	const page = record(view);
	const rows = Array.isArray(page?.items) ? page.items.slice(0, rowsAsked) : [];
	const items: TillCustomerFacts[] = [];
	for (const row of rows) {
		const customer = mapTillCustomer(row);
		if (customer && !items.some((known) => known.id === customer.id)) items.push(customer);
	}
	return {
		items,
		total: Math.max(count(page?.total), items.length),
		archivedTotal: count(page?.archivedTotal),
		offset: count(page?.offset)
	};
}

/** The businesses read so far and the next ones, in order — an id already there (a page that moved meanwhile) not twice. */
export function mergeTillCustomers(
	known: readonly TillCustomerFacts[],
	next: readonly TillCustomerFacts[]
): TillCustomerFacts[] {
	const list = [...known];
	for (const customer of next) {
		if (!list.some((entry) => entry.id === customer.id)) list.push(customer);
	}
	return list;
}

/** 🔴 D-W62-42: what «Επαναφορά» keeps of its answer — the business's name for «Επανήλθε: {επωνυμία}», else none. */
export function mapTillCustomerRestored(view: TillCustomerView | null | undefined): string | null {
	return text(record(view)?.name, MAX_NAME);
}

// The server's bounds (`trader.schema.ts`): an address, a tax office, an activity 255; a postal code 50; a phone 20; an email
// 254; a document's series 20 (its abbreviation, `ErpDocumentSeries`).
const MAX_TEXT = 255;
const MAX_POSTAL_CODE = 50;
const MAX_PHONE = 20;
const MAX_EMAIL = 254;
const MAX_SERIES = 20;
// 🔴 D-W62-55: at most the five the server lists.
const RECENT = 5;
// 🔴 U-169 (the server's `maskEmailForDisplay`): the middle of an email's local part, hidden.
const HIDDEN_MIDDLE = '***';

// 🔴 D-W64-A5 (screen 139): and the two the list's first rows may be — refused by the AADE, a card payment still running.
const DOCUMENT_STATES: Record<string, TillCustomerDocumentState> = {
	ISSUED: 'issued',
	CANCELLED_BY_CREDIT: 'cancelled',
	CREDIT: 'credit',
	REJECTED: 'rejected',
	IN_PROGRESS: 'progress'
};

// 🔴 D-W62-52: the contract's word of each registry detail ⇒ the page's (`jobTitle` is the activity).
const REGISTRY_FIELDS: Record<string, TillRegistryField> = {
	name: 'name',
	taxOffice: 'taxOffice',
	address: 'address',
	postalCode: 'postalCode',
	city: 'city',
	jobTitle: 'activity'
};
const REGISTRY_KEYS = Object.keys(REGISTRY_FIELDS);

/** A count of cents of the server's: a whole number, else 0 (an amount less its credit notes may be below 0). */
function cents(value: unknown): number {
	return typeof value === 'number' && Number.isSafeInteger(value) ? value : 0;
}

/**
 * 🔴 D-W62-50 (U-169): an email for the invoices ONLY as the server's mask shows it («l***o@example.test») — what the
 * answer holds is masked again here if it is not, so a whole address is never kept; nothing that is no email ⇒ none.
 */
export function tillEmailMask(value: unknown): string | null {
	const read = text(value, MAX_EMAIL);
	if (!read) return null;
	const at = read.lastIndexOf('@');
	const local = Array.from(read.slice(0, Math.max(at, 0)));
	const domain = read.slice(at + 1);
	if (at <= 0 || !domain || /[\s@]/u.test(domain) || local.some((part) => /[\s@]/u.test(part))) {
		return null;
	}
	const hidden = local.join('').includes(HIDDEN_MIDDLE);
	if (hidden && local.length <= HIDDEN_MIDDLE.length + 2) return read;
	const last = local.length > 1 ? local[local.length - 1] : '';
	return `${local[0]}${HIDDEN_MIDDLE}${last}@${domain}`;
}

/** 🔴 D-W62-55: one document of the card, field by field — without an id, a series or an instant it is none. */
function mapDocument(view: unknown): TillCustomerDocument | null {
	const row = record(view);
	if (!row) return null;
	const id = text(row.id, 64);
	const series = text(row.abbreviation, MAX_SERIES);
	const number = row.number;
	const issuedAt = instant(row.issuedAt);
	const state = typeof row.state === 'string' ? DOCUMENT_STATES[row.state] : undefined;
	if (!id || !series || !issuedAt || !state) return null;
	if (typeof number !== 'number' || !Number.isSafeInteger(number) || number < 0) return null;
	const credited = record(row.creditOf);
	const creditSeries = credited ? text(credited.abbreviation, MAX_SERIES) : null;
	const creditNumber = credited?.number;
	const creditOf =
		state === 'credit' &&
		creditSeries &&
		typeof creditNumber === 'number' &&
		Number.isSafeInteger(creditNumber) &&
		creditNumber >= 0
			? `${creditSeries} ${creditNumber}`
			: null;
	return {
		id,
		label: `${series} ${number}`,
		issuedAt,
		amountCents: Math.abs(cents(row.totalAmountInCents)),
		state,
		creditOf,
		method: readTillDocumentMethod(row.paymentMethod)
	};
}

/**
 * 🔴 U-65.6 · D-W62-50 · D-W62-55 (U-169): one business's card field by field — without an id of the server's and a name it is
 * none; its tax number only as the four last characters of the server's mask, its email only masked, its five latest
 * documents each once; a `taxNumber` or an `email`, were one ever sent, is never read.
 */
export function mapTillCustomerCard(view: unknown): TillCustomerCard | null {
	const facts = mapTillCustomer(view);
	const row = record(view);
	if (!facts || !row) return null;
	const invoices = record(row.invoices);
	const recent: TillCustomerDocument[] = [];
	for (const entry of Array.isArray(invoices?.recent) ? invoices.recent : []) {
		const document = mapDocument(entry);
		if (document && !recent.some((known) => known.id === document.id)) recent.push(document);
		if (recent.length === RECENT) break;
	}
	const patientId =
		typeof row.patientId === 'string' && isUuid(row.patientId) ? row.patientId : null;
	return {
		id: facts.id,
		name: facts.name,
		taxTail: facts.taxTail,
		country: facts.country,
		address: text(row.address, MAX_TEXT),
		postalCode: text(row.postalCode, MAX_POSTAL_CODE),
		city: facts.city,
		taxOffice: text(row.taxOffice, MAX_TEXT),
		activity: text(row.jobTitle, MAX_TEXT),
		phone: text(row.phoneNumber, MAX_PHONE),
		emailMasked: tillEmailMask(row.emailMasked),
		check: facts.check,
		checkedAt: facts.check === 'none' ? null : instant(row.validatedAt),
		patientId,
		archivedAt: facts.archivedAt,
		invoices: {
			count: count(invoices?.invoiceCount),
			totalCents: cents(invoices?.totalAmountInCents),
			firstAt: instant(invoices?.firstInvoiceAt),
			lastAt: instant(invoices?.lastInvoiceAt),
			documents: Math.max(count(invoices?.documentCount), recent.length),
			recent,
			summary: readTillDocumentsSummary(invoices?.summary)
		}
	};
}

/** 🔴 D-W62-52: what the registry says of each detail, field by field (`null` where it says nothing or not a word). */
function mapRegistryDetails(view: unknown): TillRegistryDetails | null {
	const row = record(view);
	if (!row) return null;
	const details = {} as TillRegistryDetails;
	for (const key of REGISTRY_KEYS) {
		details[REGISTRY_FIELDS[key]] = text(
			row[key],
			key === 'postalCode' ? MAX_POSTAL_CODE : MAX_TEXT
		);
	}
	return details;
}

const OUTCOMES: Record<string, TillRegistryCheck['outcome']> = {
	SAME: 'same',
	CHANGED: 'changed',
	NOT_FOUND: 'not-found',
	UNAVAILABLE: 'unavailable'
};

/** The registry the server asked: the ΑΑΔΕ's (`GSIS`), VIES, or none. */
function providerOf(value: unknown): TillRegistryCheck['provider'] {
	if (value === 'GSIS') return 'registry';
	if (value === 'VIES') return 'vies';
	return 'none';
}

/**
 * 🔴 D-W62-52 (`w62-b5` §2, §9.5): the registry's check, field by field — its outcome (an unknown one reads as a registry
 * that does not answer: nothing is written then), which registry and when, each changed detail once (a change the page
 * cannot name is left out), the registry's details and the receipt (a server id) only for `changed`. The registry's code is
 * never kept.
 */
export function mapTillRegistryCheck(view: unknown): TillRegistryCheck | null {
	const row = record(view);
	if (!row) return null;
	const outcome = (typeof row.outcome === 'string' && OUTCOMES[row.outcome]) || 'unavailable';
	const changes: TillRegistryChange[] = [];
	for (const entry of Array.isArray(row.changes) ? row.changes : []) {
		const change = record(entry);
		const field = typeof change?.field === 'string' ? REGISTRY_FIELDS[change.field] : undefined;
		const current = typeof change?.current === 'string' ? change.current.slice(0, MAX_TEXT) : null;
		const registry = text(change?.registry, MAX_TEXT);
		if (field && current !== null && registry && !changes.some((known) => known.field === field)) {
			changes.push({ field, current: current.trim(), registry });
		}
	}
	const receiptId =
		typeof row.receiptId === 'string' && isUuid(row.receiptId) ? row.receiptId : null;
	const changed = outcome === 'changed' && receiptId !== null;
	return {
		outcome: outcome === 'changed' && !changed ? 'unavailable' : outcome,
		provider: providerOf(row.provider),
		checkedAt: instant(row.checkedAt),
		changes: changed ? changes : [],
		registry: changed ? mapRegistryDetails(row.registry) : null,
		receiptId: changed ? receiptId : null
	};
}

/** 🔴 D-W62-53: the doctor's links of a patient to a business, each patient once (a broken row none). */
export function mapTillPatientLinks(view: unknown): TillPatientLink[] {
	const rows = record(view)?.items;
	const links: TillPatientLink[] = [];
	for (const entry of Array.isArray(rows) ? rows : []) {
		const row = record(entry);
		const patientId = typeof row?.patientId === 'string' ? row.patientId : '';
		const traderId = typeof row?.traderId === 'string' ? row.traderId : '';
		const name = text(row?.name, MAX_NAME);
		if (!isUuid(patientId) || !isUuid(traderId) || !name) continue;
		if (!links.some((known) => known.patientId === patientId)) {
			links.push({ patientId, traderId, name });
		}
	}
	return links;
}

// `w62-b5` §2 · the backend's `ERP_TRADER_REGISTRY_NOT_FOUND_CODES`: the registry does not know the number, or it is not
// active; VIES refuses the number as written. Any other code is a registry that did not answer.
const NOT_FOUND_CODES = [
	'TAX_NUMBER_NOT_FOUND',
	'INACTIVE_TAX_NUMBER',
	'INVALID_VAT_NUMBER',
	'INVALID_INPUT'
];

/**
 * 🔴 D-W62-5C · D-W62-A3: the registry's answer to a new tax number — found with its details and its receipt (ΑΑΔΕ or VIES;
 * none without a receipt: nothing could be saved), not found, or it does not answer. The number it repeats is never read.
 */
export function mapTillLookup(view: unknown): TillLookup {
	const row = record(view);
	if (row?.success === true) {
		const provider = providerOf(row.provider);
		const details = mapRegistryDetails(row.trader);
		const receiptId =
			typeof row.receiptId === 'string' && isUuid(row.receiptId) ? row.receiptId : null;
		if (details && details.name && provider !== 'none' && receiptId) {
			return { kind: 'found', provider, checkedAt: instant(row.checkedAt), details, receiptId };
		}
		return { kind: 'down' };
	}
	const code = typeof row?.errorCode === 'string' ? row.errorCode : '';
	return NOT_FOUND_CODES.includes(code) ? { kind: 'not-found' } : { kind: 'down' };
}

/** What a write of one business keeps of its answer: its id and its name (the toast, the card it opens), else none. */
export function mapTillCustomerWritten(view: unknown): { id: string; name: string } | null {
	const row = record(view);
	const id = text(row?.id, 64);
	const name = text(row?.name, MAX_NAME);
	return id && isUuid(id) && name ? { id, name } : null;
}

/**
 * 🔴 D-W62-50 … 53: a change as the contract takes it — only what the page changed, in the contract's words (`jobTitle`,
 * `phoneNumber`); `null` removes the email, the phone, a tax office or an activity, and unlinks the patient.
 */
export function toTillCustomerUpdateBody(change: TillCustomerChange): TillCustomerUpdateBody {
	return {
		...(change.name !== undefined ? { name: change.name } : {}),
		...(change.address !== undefined ? { address: change.address } : {}),
		...(change.postalCode !== undefined ? { postalCode: change.postalCode } : {}),
		...(change.city !== undefined ? { city: change.city } : {}),
		...(change.taxOffice !== undefined ? { taxOffice: change.taxOffice } : {}),
		...(change.activity !== undefined ? { jobTitle: change.activity } : {}),
		...(change.phone !== undefined ? { phoneNumber: change.phone } : {}),
		...(change.email !== undefined ? { email: change.email } : {}),
		...(change.patientId !== undefined ? { patientId: change.patientId } : {})
	};
}

/**
 * 🔴 D-W62-54 · D-W62-5C · D-W62-AE: a new business as the contract takes it — a customer of the standard VAT; from the
 * registry ONLY its receipt beside the tax number (the server writes the registry's details), else the details typed.
 */
export function toTillCustomerCreateBody(customer: TillCustomerNew): TillCustomerCreateBody {
	if ('receiptId' in customer) {
		return {
			taxNumber: customer.taxNumber,
			country: customer.country,
			type: 'customer',
			vatCategory: 'standard',
			receiptId: customer.receiptId
		};
	}
	return {
		name: customer.name,
		taxNumber: customer.taxNumber,
		country: customer.country,
		type: 'customer',
		vatCategory: 'standard',
		address: customer.address,
		postalCode: customer.postalCode,
		city: customer.city,
		...(customer.taxOffice ? { taxOffice: customer.taxOffice } : {}),
		...(customer.activity ? { jobTitle: customer.activity } : {})
	};
}
