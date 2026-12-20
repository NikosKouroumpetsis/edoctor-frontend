import { isUuid } from '$shared/lib/ids';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';
import type {
	TillReport,
	TillReportAmount,
	TillReportItem,
	TillReportOffice,
	TillReportPoint,
	TillReportSummaryView,
	TillReportUnit,
	TillReportVat,
	TillReportWay
} from './types';

// The contract's ways (`ErpFinancialDocumentPaymentMethod`, D-W62-19: the application's values `iris-remote`,
// `web-banking`); a way off the list is dropped, never shown in the server's words.
const METHODS: readonly TillPaymentMethod[] = [
	'cash',
	'pos',
	'iris',
	'deposit',
	'iris-remote',
	'web-banking',
	'check',
	'credit',
	'free'
];
// A text past this is no name of an item or label of an exemption; a period holds far fewer rows than these.
const MAX_TEXT = 500;
const MAX_ROWS = 1000;
// 🔴 D-W64-82: a series has at most 366 days, or the months of ten years.
const MAX_UNITS = 3660;
const MAX_ITEM_NAMES = 3;
const DAY = /^\d{4}-\d{2}-\d{2}$/u;
const MONTH = /^\d{4}-\d{2}$/u;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

const list = (value: unknown, max = MAX_ROWS): unknown[] =>
	Array.isArray(value) ? value.slice(0, max) : [];

/** A count or an amount of cents: a whole number from 0, else none. */
function whole(value: unknown): number | null {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** A quantity or a rate: a finite number from 0, else none. */
function amount(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/** A word of the answer, trimmed, within its bound; else none. */
function text(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= MAX_TEXT ? read : null;
}

const methodOf = (value: unknown): TillPaymentMethod | null =>
	METHODS.find((method) => method === value) ?? null;

/** A part of the answer the page cannot do without: its absence is an answer we do not know. */
class TillReportBroken extends Error {
	constructor(part: string) {
		super(`till report: ${part} unreadable`);
		this.name = 'TillReportBroken';
	}
}

function amountOf(value: unknown, part: string): TillReportAmount {
	const read = record(value);
	const documents = whole(read?.documents);
	const totalInCents = whole(read?.totalAmountInCents);
	if (documents === null || totalInCents === null) throw new TillReportBroken(part);
	return { documents, totalInCents };
}

function pointOf(value: unknown, unit: TillReportUnit): TillReportPoint | null {
	const read = record(value);
	const key = typeof read?.unit === 'string' ? read.unit : '';
	const documents = whole(read?.documents);
	const salesInCents = whole(read?.salesAmountInCents);
	const creditsInCents = whole(read?.creditsAmountInCents);
	if (!(unit === 'day' ? DAY : MONTH).test(key)) return null;
	if (documents === null || salesInCents === null || creditsInCents === null) return null;
	return { unit: key, documents, salesInCents, creditsInCents };
}

function wayOf(value: unknown): TillReportWay | null {
	const read = record(value);
	const method = methodOf(read?.paymentMethod);
	const documents = whole(read?.documents);
	const totalInCents = whole(read?.totalAmountInCents);
	return method && documents !== null && totalInCents !== null
		? { method, documents, totalInCents }
		: null;
}

function vatOf(value: unknown): TillReportVat | null {
	const read = record(value);
	const rate = amount(read?.vatRate);
	const exemption = read?.vatExemption === null ? null : whole(read?.vatExemption);
	const documents = whole(read?.documents);
	const netInCents = whole(read?.netAmountInCents);
	const vatInCents = whole(read?.vatAmountInCents);
	const totalInCents = whole(read?.totalAmountInCents);
	if (rate === null || documents === null || netInCents === null) return null;
	if (vatInCents === null || totalInCents === null) return null;
	if (read?.vatExemption !== null && exemption === null) return null;
	return {
		rate,
		exemption,
		exemptionLabel: text(read?.exemptionLabel),
		documents,
		netInCents,
		vatInCents,
		totalInCents,
		items: list(read?.itemDescriptions, MAX_ITEM_NAMES)
			.map(text)
			.filter((name): name is string => name !== null)
	};
}

function itemOf(value: unknown): TillReportItem | null {
	const read = record(value);
	const description = text(read?.description);
	const documents = whole(read?.documents);
	const quantity = amount(read?.quantity);
	const totalInCents = whole(read?.totalAmountInCents);
	if (!description || documents === null || quantity === null || totalInCents === null) return null;
	const id = read?.sourceErpItemId;
	return {
		itemId: typeof id === 'string' && isUuid(id) ? id : null,
		description,
		documents,
		quantity,
		totalInCents
	};
}

function officeOf(value: unknown): TillReportOffice | null {
	const read = record(value);
	const officeId =
		typeof read?.officeId === 'string' && isUuid(read.officeId) ? read.officeId : null;
	const documents = whole(read?.documents);
	const totalInCents = whole(read?.totalAmountInCents);
	return officeId && documents !== null && totalInCents !== null
		? { officeId, documents, totalInCents }
		: null;
}

const present = <T>(entry: T | null): entry is T => entry !== null;

/**
 * 🔴 D-W64-81 · D-W64-88 · U-65.6 (screen 137 «Αναφορές»): the server's summary of one period, as the page reads it — the
 * sales and the credit notes apart (positive), the series in its order (a unit of another shape dropped), the ways, VAT,
 * items and offices of the sales (a row of no known way, no whole amount or no name dropped; every word a bounded text),
 * the appointments (`null` as the server says: D-W64-K1) and the period compared. An answer without its sales, credit
 * notes or unit is no answer: it fails (D-W64-88: never «0,00 €» for what we do not know).
 */
export function mapTillReport(view: TillReportSummaryView | null | undefined): TillReport {
	const read = record(view);
	if (!read) throw new TillReportBroken('answer');
	const unit: TillReportUnit | null =
		read.groupBy === 'day' || read.groupBy === 'month' ? read.groupBy : null;
	if (!unit) throw new TillReportBroken('groupBy');
	const from = typeof read.from === 'string' && DAY.test(read.from) ? read.from : null;
	const to = typeof read.to === 'string' && DAY.test(read.to) ? read.to : null;
	if (!from || !to) throw new TillReportBroken('period');
	const sales = record(read.sales);
	const receipts = whole(sales?.receipts);
	const invoices = whole(sales?.invoices);
	const total = amountOf(sales, 'sales');
	if (receipts === null || invoices === null) throw new TillReportBroken('sales');
	const appointments = record(read.appointments);
	const comparison = record(read.comparison);
	const compareFrom =
		typeof comparison?.from === 'string' && DAY.test(comparison.from) ? comparison.from : null;
	const compareTo =
		typeof comparison?.to === 'string' && DAY.test(comparison.to) ? comparison.to : null;
	const compareDocuments = whole(comparison?.documents);
	const compareSales = whole(comparison?.salesAmountInCents);
	return {
		from,
		to,
		unit,
		sales: { documents: total.documents, receipts, invoices, totalInCents: total.totalInCents },
		credits: amountOf(read.credits, 'credits'),
		series: list(read.series, MAX_UNITS)
			.map((entry) => pointOf(entry, unit))
			.filter(present),
		ways: list(read.paymentMethods).map(wayOf).filter(present),
		vat: list(read.vat).map(vatOf).filter(present),
		items: list(read.items).map(itemOf).filter(present),
		offices: list(read.offices).map(officeOf).filter(present),
		appointments: appointments
			? {
					withAppointment: amountOf(appointments.withAppointment, 'appointments'),
					withoutAppointment: amountOf(appointments.withoutAppointment, 'appointments')
				}
			: null,
		comparison:
			compareFrom && compareTo && compareDocuments !== null && compareSales !== null
				? {
						from: compareFrom,
						to: compareTo,
						documents: compareDocuments,
						salesInCents: compareSales
					}
				: null
	};
}
