import { isUuid } from '$shared/lib/ids';
import { tillTaxTail } from '$modules/till/api/traders';
import { TILL_SALE_MAX_LINES } from '$modules/till/config';
import type {
	TillActiveCartView,
	TillOpenCartFacts,
	TillSaleAppointment,
	TillSaleAppointmentService,
	TillSaleBlocker,
	TillSaleCart,
	TillSaleCheckedOut,
	TillSaleCheckoutView,
	TillSaleDeliveryRefusal,
	TillSaleCustomer,
	TillSaleGoodsSeries,
	TillSaleLine,
	TillSalePatient,
	TillSalePatientKey,
	TillSalePayment,
	TillSalePayMethod,
	TillSalePayProvider,
	TillSalePayRow,
	TillSaleRecipientSource,
	TillSaleSeries,
	TillSaleTax,
	TillSaleTaxProceed,
	TillSaleTotals,
	TillSaleVatRow
} from './types';

// A receipt holds a handful of lines; more is a broken answer, cut here. A text past these is no text of a cart's.
const MAX_LINES = 50;
const MAX_TEXT = 500;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A word of the answer, trimmed, within its bound; else none. */
function text(value: unknown, max = MAX_TEXT): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= max ? read : null;
}

/** An amount of cents: a whole number from 0, else none. */
function cents(value: unknown): number | null {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/**
 * 🔴 D-W61-B6 · D-W61-BB · U-65.6 · U-169 (screen 96): the office's open receipt as FACTS — an ACTIVE cart with at least
 * one line (an empty one is nothing begun), its customer's name alone, its lines' descriptions and how many lines, its total
 * and (D-W62-ED) its server id; `null` for none, for one in another state and for an answer that is no cart.
 */
export function mapTillOpenCart(
	view: TillActiveCartView | null | undefined
): TillOpenCartFacts | null {
	const cart = record(view);
	if (!cart || cart.status !== 'ACTIVE') return null;
	const rows = (Array.isArray(cart.lines) ? cart.lines : []).slice(0, MAX_LINES).flatMap((line) => {
		const row = record(line);
		return row ? [row] : [];
	});
	const lines = rows.flatMap((row) => {
		const description = text(row.description);
		return description ? [description] : [];
	});
	const total = cents(record(cart.totals)?.totalAmountInCents);
	const id = serverId(cart.id);
	if (lines.length === 0 || total === null || !id) return null;
	const counterpart = record(cart.counterpart);
	return {
		id,
		customer: text(record(counterpart?.snapshot)?.name),
		lines,
		count: rows.length,
		totalInCents: total
	};
}

const MAX_CODE = 50;
const MAX_NAME = 255;
const MAX_OLD_NOTES = 4000;
const MAX_WARNINGS = 20;
const MAX_WARNING = 64;
const MAX_ROWS = 20;
const MAX_ID = 64;
const DOMESTIC = 'GR';
const UNITS: readonly TillSaleLine['unit'][] = ['piece', 'litre', 'kilogram', 'cubicMetre'];
const TYPES: readonly TillSaleLine['type'][] = ['service', 'good', 'product'];
const BLOCKERS: readonly TillSaleBlocker[] = [
	'ACCOUNT_BLOCKED',
	'SERIES_BUSY',
	'CART_NOT_ACTIVE',
	'SERIES_MISSING',
	'CART_EMPTY',
	'COUNTERPART_REQUIRED',
	'TAX_ANSWER_MISSING',
	'CART_RULES',
	'APPOINTMENT_ITEM_MISSING'
];
const TAX_KINDS: Record<string, TillSaleTax['kind']> = {
	WITHHOLDING_TAX: 'withholding',
	DIGITAL_TRANSACTION_FEE: 'fee'
};
const PROCEEDS: readonly TillSaleTaxProceed[] = [
	'DISABLED',
	'NOT_ASKED_YET',
	'GRANTED_AT_ASKED',
	'NOT_GRANTED_AT_ASKED',
	'AUTO_GRANTED',
	'AUTO_GRANTED_OVER'
];

/** A whole number from `min`, else none. */
function whole(value: unknown, min = 0): number | null {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= min ? value : null;
}

/** A number above 0 (a quantity, a limit), else none. */
function positive(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

/** A rate of VAT or of a tax: a number from 0 to 100, else none. */
function rate(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
		? value
		: null;
}

/** An id of the server's (a UUID), else none. */
function serverId(value: unknown): string | null {
	const id = text(value, MAX_ID);
	return id && isUuid(id) ? id : null;
}

/** One of a closed list, else `fallback`. */
function oneOf<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
	return list.find((entry) => entry === value) ?? fallback;
}

/** The array of the answer, or none (an array that is too long is a broken answer: none of it). */
function rows(value: unknown, max: number): unknown[] {
	return Array.isArray(value) && value.length <= max ? value : [];
}

/** 🔴 D-W62-72: the goods' series of the office the server names, field by field, else none. */
function goodsSeriesOf(value: unknown): TillSaleGoodsSeries | null {
	const row = record(value);
	const id = serverId(row?.id);
	const code = text(row?.abbreviation, MAX_CODE);
	const myDataType = text(row?.myDataType, MAX_CODE);
	if (!row || !id || !code || !myDataType) return null;
	return {
		id,
		code,
		name: text(row.description, MAX_NAME),
		myDataType,
		nextNumber: whole(row.nextNumberPeek, 1)
	};
}

/**
 * 🔴 D-W62-6B · U-275 · D-W62-72 · D-W62-A2: the receipt's series — its code, its words, an invoice or not, the number its
 * next document takes, whether it takes services only, the goods' series and the business / private series it moves to.
 */
function seriesOf(value: unknown): TillSaleSeries | null {
	const row = record(value);
	const id = serverId(row?.id);
	const code = text(row?.abbreviation, MAX_CODE);
	if (!row || !id || !code) return null;
	const serviceOnly = row.serviceOnly === true;
	const isInvoice = record(row.characteristics)?.isInvoice === true;
	return {
		id,
		code,
		name: text(row.description, MAX_NAME) ?? text(row.series, MAX_NAME) ?? code,
		isInvoice,
		nextNumber: whole(row.nextNumberPeek, 1),
		serviceOnly,
		goodsSeries: serviceOnly ? goodsSeriesOf(row.goodsSeries) : null,
		businessSeries: isInvoice ? null : goodsSeriesOf(row.businessSeries),
		privateSeries: isInvoice ? goodsSeriesOf(row.privateSeries) : null
	};
}

/**
 * 🔴 D-W62-63 · U-169: the receipt's customer — a patient by name alone; a business by name, the four last characters of
 * the server's MASK (`taxNumberMasked`; a `taxNumber`, were one ever sent, is never read), its country, city and the
 * business it is (D-W62-AB: the row 111 marks). No address, phone, job or tax office is kept.
 */
function customerOf(value: unknown): TillSaleCustomer | null {
	const counterpart = record(value);
	const snapshot = record(counterpart?.snapshot);
	const name = text(snapshot?.name, MAX_NAME);
	if (!counterpart || !snapshot || !name) return null;
	if (counterpart.source === 'PATIENT') {
		return { kind: 'patient', name, taxTail: '', country: DOMESTIC, city: null, traderId: null };
	}
	const country = typeof snapshot.country === 'string' ? snapshot.country.trim().toUpperCase() : '';
	return {
		kind: 'business',
		name,
		taxTail: tillTaxTail(snapshot.taxNumberMasked),
		country: /^[A-Z]{2}$/u.test(country) ? country : DOMESTIC,
		city: text(snapshot.city, MAX_NAME),
		traderId: serverId(snapshot.sourceErpTraderId)
	};
}

const PATIENT_KEY_KINDS: readonly TillSalePatientKey['kind'][] = ['account', 'relative', 'record'];

/**
 * 🔴 D-W62-A0 · D-W62-AC · U-169: the patient linked to the receipt, as the server reads it now — its key of «Οι ασθενείς
 * μου», its name, a patient without an eDoctor account (`RECORD`) or not, the hour of today's appointment; else none.
 */
function patientOf(value: unknown): TillSalePatient | null {
	const row = record(value);
	const key = record(row?.key);
	const kind = PATIENT_KEY_KINDS.find((entry) => entry === key?.kind);
	const id = serverId(key?.id);
	const name = text(row?.displayName, MAX_NAME);
	if (!row || !kind || !id || !name) return null;
	const start = text(record(row.appointmentToday)?.startTime, MAX_ID);
	return {
		key: { kind, id },
		name,
		record: row.kind === 'RECORD',
		todayAt: start && Number.isFinite(Date.parse(start)) ? start : null
	};
}

// The services of one appointment are a handful (the server's own bound is far below this).
const MAX_SERVICES = 20;

/** 🔴 D-W62-G5 · GA: one active service of the receipt's appointment, field by field; else none. */
function appointmentServiceOf(value: unknown): TillSaleAppointmentService | null {
	const row = record(value);
	const serviceId = serverId(row?.doctorServiceId);
	const title = text(row?.title, MAX_NAME);
	const amountInCents = cents(row?.amountInCents);
	if (!row || !serviceId || !title || amountInCents === null) return null;
	return {
		serviceId,
		title,
		amountInCents,
		itemId: serverId(row.itemId),
		missingItem: row.missingItem === true
	};
}

/**
 * 🔴 D-W62-G5 · G9 · U-65.6 (screen 117): the appointment the receipt is cut for — its id, its start (an instant), its active
 * services; none without the id or the start. Its status and anything of the person are not kept (U-169).
 */
function appointmentOf(value: unknown): TillSaleAppointment | null {
	const row = record(value);
	const id = serverId(row?.id);
	const start = text(row?.startTime, MAX_ID);
	if (!row || !id || !start || !Number.isFinite(Date.parse(start))) return null;
	return {
		id,
		startTime: start,
		services: rows(row.services, MAX_SERVICES).flatMap((entry) => {
			const service = appointmentServiceOf(entry);
			return service ? [service] : [];
		})
	};
}

/**
 * 🔴 D-W62-6B: one line field by field — without its id, number, words, quantity, amounts and rate it is none; 🔴 D-W62-80
 * · D-W62-82 its item's limits as they are now (the maximum LINE amount, the maximum quantity) and its item's own price.
 */
function lineOf(value: unknown): TillSaleLine | null {
	const row = record(value);
	if (!row) return null;
	const id = text(row.id, MAX_ID);
	const number = whole(row.lineNumber, 1);
	const description = text(row.description);
	const quantity = positive(row.quantity);
	const unitInCents = cents(row.grossUnitAmountInCents);
	const totalInCents = cents(row.totalAmountInCents);
	const vatRate = rate(row.vatRate);
	if (
		!id ||
		number === null ||
		!description ||
		quantity === null ||
		unitInCents === null ||
		totalInCents === null ||
		vatRate === null
	) {
		return null;
	}
	return {
		id,
		number,
		itemId: serverId(row.sourceErpItemId),
		description,
		unit: oneOf(UNITS, row.measurementUnit, 'piece'),
		type: oneOf(TYPES, row.type, 'service'),
		quantity,
		unitInCents,
		totalInCents,
		vatRate,
		exempt: vatRate === 0 || whole(row.vatExemption, 1) !== null,
		maxLineInCents: whole(row.maxSellingPriceInCents, 1),
		maxQuantity: positive(row.maxSellingQuantity),
		itemUnitInCents: cents(row.itemGrossUnitAmountInCents),
		ownPrice: row.ownPrice === true,
		warnings: rows(row.warnings, MAX_WARNINGS).flatMap((warning) => {
			const code = text(warning, MAX_WARNING);
			return code ? [code] : [];
		})
	};
}

/** 🔴 D-W62-6A: one rate of the server's VAT table, else none. */
function vatRowOf(value: unknown): TillSaleVatRow | null {
	const row = record(value);
	const vat = rate(row?.vatRate);
	const net = cents(row?.netAmountInCents);
	const amount = cents(row?.vatAmountInCents);
	const total = cents(row?.totalAmountInCents);
	if (vat === null || net === null || amount === null || total === null) return null;
	return { rate: vat, netInCents: net, vatInCents: amount, totalInCents: total };
}

/** 🔴 D-W62-6A: the server's totals; one that is not whole cents makes the answer no receipt. */
function totalsOf(value: unknown): TillSaleTotals | null {
	const row = record(value);
	const net = cents(row?.netAmountInCents);
	const vat = cents(row?.vatAmountInCents);
	const fee = cents(row?.feeAmountInCents);
	const tax = cents(row?.taxAmountInCents);
	const total = cents(row?.totalAmountInCents);
	if (net === null || vat === null || fee === null || tax === null || total === null) return null;
	return {
		netInCents: net,
		vatInCents: vat,
		feeInCents: fee,
		taxInCents: tax,
		totalInCents: total
	};
}

/**
 * 🔴 D-W62-6B · D-W62-90 · D-W62-91 (screen 110): one tax of an invoice (withholding or the fee) field by field — its id of
 * this version and its series' rule, where it stands (an unknown state is none of the asking ones: `DISABLED`), its
 * threshold, its amount now and its amount were it on, the server's both; else none.
 */
function taxOf(value: unknown): TillSaleTax | null {
	const row = record(value);
	const id = text(row?.id, MAX_ID);
	const kind = TAX_KINDS[String(row?.category)];
	const percent = rate(row?.taxPercent);
	const amount = cents(kind === 'fee' ? row?.feeAmountInCents : row?.taxAmountInCents);
	if (!row || !id || !kind || percent === null || amount === null) return null;
	return {
		id,
		seriesTaxId: serverId(row.sourceDocumentSeriesTaxId),
		kind,
		percent,
		taxCategory: whole(row.taxCategory, 1),
		proceed: oneOf(PROCEEDS, row.proceed, 'DISABLED'),
		needsAnswer: row.needsAnswer === true,
		thresholdInCents: cents(row.thresholdGrossAmountInCents) ?? 0,
		amountInCents: amount,
		ifGrantedInCents: cents(row.amountIfGrantedInCents) ?? amount,
		willBePaid: row.willBePaid === true
	};
}

const PAY_METHODS: readonly TillSalePayMethod[] = [
	'cash',
	'credit',
	'deposit',
	'web-banking',
	'check',
	'free',
	'pos',
	'iris',
	'iris-remote'
];
const PAY_PROVIDERS: readonly TillSalePayProvider[] = [
	'viva',
	'worldline',
	'nexi',
	'nbg',
	'epay',
	'webecr'
];
const SOURCES: readonly TillSaleRecipientSource[] = ['PATIENT', 'TRADER', 'MANUAL'];
const REFUSALS: readonly TillSaleDeliveryRefusal[] = [
	'DELIVERY_METHOD_NOT_ENABLED',
	'DELIVERY_METHOD_UNAVAILABLE',
	'DELIVERY_RECIPIENT_MISSING',
	'NO_SMS_UNITS',
	'RECEIPT_NOT_TRANSMITTED',
	'RECEIPT_NOT_DELIVERABLE'
];
const MAX_PAY_ROWS = 19;
const MAX_MASKED = 254;

/**
 * 🔴 D-W62-B4 · D-W62-B9: one way of the office as the checkout reads it — its method, who runs it (`null` none; one the
 * page does not know drops the row), its place, switched on, set up, payable now and why not (`down`: the provider).
 */
function payRowOf(value: unknown): TillSalePayRow | null {
	const row = record(value);
	const method = PAY_METHODS.find((entry) => entry === row?.method);
	const priority = typeof row?.priority === 'number' && Number.isSafeInteger(row.priority);
	if (!row || !method || !priority) return null;
	const named = row.provider !== null && row.provider !== undefined && row.provider !== 'none';
	const provider = PAY_PROVIDERS.find((entry) => entry === row.provider) ?? null;
	if (named && provider === null) return null;
	return {
		method,
		provider,
		priority: row.priority as number,
		enabled: row.enabled === true,
		configured: row.configured === true,
		available: row.available === true,
		down: row.unavailableReason === 'PROVIDER_DOWN'
	};
}

/** 🔴 U-169 · D-W62-B2: a recipient ONLY as the server masked it — a value without a mask (`•`, `*`) is never kept. */
function maskedOf(value: unknown): string | null {
	const masked = text(value, MAX_MASKED);
	return masked && /[•*]/u.test(masked) ? masked : null;
}

/**
 * 🔴 D-W62-B2 · D-W62-B4 · U-169 (screen 112): what the payment reads of the receipt — the office's ways, the mobile and the
 * email ONLY masked with where they came from (the whole `smsRecipient` / `email` are never read), whether an SMS goes now
 * and 🔴 D-W62-BJ the SMS units left: a whole number ≥ 0 when the platform sends it, else `null` (the receipt provider).
 * 🔴 D-W63-52: and the doctor's open ways (`readiness.receiptDelivery.enabledMethods`, the read the checkout decides on) —
 * SMS / Email each open only when the list names it; an answer without the list (a server before 128) keeps both open.
 */
function paymentOf(cart: Record<string, unknown>): TillSalePayment {
	const sms = record(record(cart.readiness)?.receiptSms);
	const ways = record(record(cart.readiness)?.receiptDelivery)?.enabledMethods;
	return {
		methods: rows(cart.allowedPaymentMethods, MAX_PAY_ROWS).flatMap((value) => {
			const row = payRowOf(value);
			return row ? [row] : [];
		}),
		smsMasked: maskedOf(cart.smsRecipientMasked),
		smsSource: SOURCES.find((entry) => entry === cart.smsRecipientSource) ?? null,
		emailMasked: maskedOf(cart.emailMasked),
		emailSource: SOURCES.find((entry) => entry === cart.emailSource) ?? null,
		sms: {
			available: sms?.available !== false,
			refusal: REFUSALS.find((entry) => entry === sms?.reason) ?? null,
			unitsLeft: whole(sms?.unitsLeft)
		},
		enabled: Array.isArray(ways)
			? { sms: ways.includes('SMS'), email: ways.includes('EMAIL') }
			: { sms: true, email: true }
	};
}

/**
 * 🔴 D-W62-BD (screen 112): what a checkout answered, as the next page needs it — the document's id and, for a card or an
 * IRIS, the payment's; `null` for an answer that is none.
 */
export function mapTillSaleCheckout(
	view: TillSaleCheckoutView | null | undefined
): TillSaleCheckedOut | null {
	const answer = record(view);
	const documentId = serverId(record(answer?.document)?.id);
	if (!documentId) return null;
	return { documentId, attemptId: serverId(record(answer?.paymentAttempt)?.id) };
}

/**
 * 🔴 D-W62-6B · D-W62-67 · U-65.6 · U-169 (screen 107 «Νέα απόδειξη»): the whole OPEN receipt as FACTS, field by field — its
 * id, `version`, office, series, customer (never a whole tax number, phone or email), lines, VAT table, totals, taxes, note,
 * the checkout's blockers and whether the provider's account is blocked. `null` for a receipt that is not open any more
 * (paid, being paid or cancelled on another device) and for an answer that is no receipt.
 */
export function mapTillSaleCart(view: unknown): TillSaleCart | null {
	const cart = record(view);
	if (!cart || cart.status !== 'ACTIVE') return null;
	const id = serverId(cart.id);
	const officeId = serverId(cart.officeId);
	const version = whole(cart.version, 1);
	const totals = totalsOf(cart.totals);
	const readiness = record(cart.readiness);
	if (!id || !officeId || version === null || !totals) return null;
	if (Array.isArray(cart.lines) && cart.lines.length > TILL_SALE_MAX_LINES) return null;
	const pick = <T>(value: unknown, max: number, read: (row: unknown) => T | null): T[] =>
		rows(value, max).flatMap((row) => {
			const fact = read(row);
			return fact === null ? [] : [fact];
		});
	const blockers = rows(readiness?.checkoutBlockers, BLOCKERS.length * 2);
	return {
		id,
		version,
		officeId,
		series: seriesOf(cart.series),
		customer: customerOf(cart.counterpart),
		patient: patientOf(cart.patient),
		appointment: appointmentOf(cart.appointment),
		lines: pick(cart.lines, TILL_SALE_MAX_LINES, lineOf),
		vatTable: pick(cart.vatTable, MAX_ROWS, vatRowOf),
		totals,
		taxes: pick(cart.taxes, MAX_ROWS, taxOf),
		notes: text(cart.notes, MAX_OLD_NOTES),
		blockers: [
			...new Set(
				blockers.flatMap((code) => {
					const known = BLOCKERS.find((entry) => entry === code);
					return known ? [known] : [];
				})
			)
		],
		accountBlocked: record(readiness?.account)?.blocked === true,
		payment: paymentOf(cart)
	};
}
