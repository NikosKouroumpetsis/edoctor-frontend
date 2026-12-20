import { isUuid } from '$shared/lib/ids';
import type { TillPaymentProvider } from '$modules/till/api/payment-methods';
import { tillSalePlaceOf } from '$modules/till/api/issued';
import type {
	TillCreditCashView,
	TillCreditIssued,
	TillCreditIssuedView,
	TillCreditKind,
	TillCreditMethod,
	TillCreditPreview,
	TillCreditPreviewView,
	TillCreditRefusal,
	TillCreditUnavailable,
	TillCreditWay
} from './types';

// A code past 50 is no series' abbreviation; a masked recipient past 320 no word of the page; an id past 64 no server id.
const MAX_CODE = 50;
const MAX_MASKED = 320;
const MAX_ID = 64;
// The server answers cash and, at most, the card or the IRIS of the payment: more entries are no answer of its.
const MAX_WAYS = 4;

const REFUSALS: Record<string, TillCreditRefusal> = {
	LICENCE_NOT_ACTIVE: 'licence-not-active',
	NOT_COMPLETED: 'not-completed',
	CREDIT_NOTE: 'credit-note',
	ALREADY_CREDITED: 'already-credited',
	NO_CREDIT_SERIES: 'no-credit-series'
};
const KINDS: Record<string, TillCreditKind> = {
	RETAIL_CREDIT: 'retail',
	INVOICE_CREDIT: 'invoice'
};
const METHODS: Record<string, TillCreditMethod> = { cash: 'cash', pos: 'pos', iris: 'iris' };
const UNAVAILABLE: Record<string, TillCreditUnavailable> = {
	REFUND_PROVIDER_UNSUPPORTED: 'provider-unsupported',
	REFUND_IRIS_VIVA_ONLY: 'iris-viva-only'
};
const DELIVERIES: Record<string, TillCreditPreview['delivery']['method']> = {
	PRINT: 'PRINT',
	SMS: 'SMS',
	EMAIL: 'EMAIL'
};
const PROVIDERS: readonly TillPaymentProvider[] = [
	'viva',
	'epay',
	'nbg',
	'nexi',
	'worldline',
	'webecr'
];

/** A word of a closed list by its own key alone (never `constructor` or another key of every object); else none. */
const own = <T>(list: Record<string, T>, value: unknown): T | null =>
	typeof value === 'string' && Object.hasOwn(list, value) ? list[value] : null;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A word of the answer, trimmed, within its bound; else none. */
function text(value: unknown, max: number): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= max ? read : null;
}

/** An id of the server's (a UUID), else none. */
function serverId(value: unknown): string | null {
	const id = text(value, MAX_ID);
	return id && isUuid(id) ? id : null;
}

/** 🔴 U-169: a recipient ONLY as the server masked it — a value without a mask (`•`, `*`) is never kept. */
function maskedOf(value: unknown): string | null {
	const masked = text(value, MAX_MASKED);
	return masked && /[•*]/u.test(masked) ? masked : null;
}

/** 🔴 D-W64-32: the series the credit note takes and its next number (a whole number from 1); else none. */
function seriesOf(value: unknown): TillCreditPreview['series'] {
	const series = record(value);
	const code = text(series?.abbreviation, MAX_CODE);
	const next = series?.nextNumber;
	const nextNumber =
		typeof next === 'number' && Number.isSafeInteger(next) && next >= 1 ? next : null;
	return code && nextNumber !== null ? { code, nextNumber } : null;
}

/**
 * 🔴 D-W64-41 · D-W64-47: the place a card or an IRIS was paid at (115's rule, `tillSalePlaceOf`) with the server's id of
 * its station or terminal — a server id alone, none for the device that asked for it (the server finds that one).
 */
function placeOf(value: unknown): TillCreditWay['place'] {
	const place = tillSalePlaceOf(value);
	if (!place) return null;
	return { ...place, id: place.kind === 'this-device' ? null : serverId(record(value)?.id) };
}

/** 🔴 D-W64-33 (R-2): one way back from its closed lists — any other method is none; a provider off the list none. */
function wayOf(value: unknown): TillCreditWay | null {
	const way = record(value);
	const method = own(METHODS, way?.method);
	if (!way || !method) return null;
	const available = way.available === true;
	return {
		method,
		provider: PROVIDERS.find((entry) => entry === way.provider) ?? null,
		place: method === 'cash' ? null : placeOf(way.place),
		available,
		unavailable: available ? null : own(UNAVAILABLE, way.unavailableReason)
	};
}

/**
 * 🔴 D-W64-33 · U-65.6 · U-169 (`w64-b3` §8): the preview's closed fields alone — `allowed` only when the server says so AND
 * names the series it takes (the page writes its number); the refusal, the kind and the ways from their closed lists; the
 * recipient only masked; a busy series with its payment's id only as a server id. Anything else of the answer is never
 * read; an answer that is no preview is `null`.
 */
export function mapTillCreditPreview(
	view: TillCreditPreviewView | null | undefined
): TillCreditPreview | null {
	const preview = record(view);
	if (!preview) return null;
	const series = seriesOf(preview.series);
	const allowed = preview.allowed === true && series !== null;
	const delivery = record(preview.delivery);
	const notices = record(preview.notices);
	const busy = record(notices?.busySeries);
	const ways: TillCreditWay[] = [];
	for (const entry of Array.isArray(preview.refundMethods)
		? preview.refundMethods.slice(0, MAX_WAYS)
		: []) {
		const way = wayOf(entry);
		if (way && !ways.some((each) => each.method === way.method)) ways.push(way);
	}
	return {
		allowed,
		reason: allowed
			? null
			: (own(REFUSALS, preview.reason) ?? (series === null ? 'no-credit-series' : null)),
		kind: own(KINDS, preview.kind),
		series,
		ways,
		delivery: {
			method: own(DELIVERIES, delivery?.defaultMethod) ?? 'PRINT',
			recipientMasked: maskedOf(delivery?.recipientMasked)
		},
		notices: {
			notTransmitted: notices?.originalNotTransmitted === true,
			busy: busy ? { attemptId: serverId(busy.attemptId) } : null
		}
	};
}

/**
 * 🔴 D-W64-34 · D-W64-47 · D-W64-44: the credit note a refund issued — its id (the 131 it opens reads the rest) and, for a
 * refund to the card / IRIS, the id of the payment that runs for it (133); `null` none.
 */
export function mapTillCreditIssued(
	view: TillCreditIssuedView | TillCreditCashView | null | undefined
): TillCreditIssued | null {
	const answer = record(view);
	const documentId = serverId(answer?.id);
	return documentId
		? { documentId, attemptId: serverId(record(answer?.paymentAttempt)?.id) }
		: null;
}
