import { isUuid } from '$shared/lib/ids';
import { tillSaleQrLinkOf } from '$modules/till/api/issued';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';
import {
	TILL_LOOK_LOGO_DATA_MAX_LENGTH,
	TILL_LOOK_LOGO_RENDITION_MOST,
	TILL_LOOK_MESSAGE_MAX_LENGTH,
	TILL_SALE_PRINT_PALETTE
} from '$modules/till/config';
import type {
	TillReceiptBranding,
	TillReceiptLogo,
	TillSaleReceipt,
	TillSaleReceiptCardSigning,
	TillSaleReceiptLayout,
	TillSaleReceiptLine,
	TillSaleReceiptModelView,
	TillSaleReceiptPalette,
	TillSaleReceiptPart,
	TillSaleReceiptParty,
	TillSaleReceiptPreferencesView,
	TillSaleReceiptTax,
	TillSaleReceiptTemplateView,
	TillSaleReceiptVat
} from './types';

// A word of the paper past these is none (a name, a code, a description or a note of the server's own bounds).
const MAX_NAME = 255;
const MAX_CODE = 64;
const MAX_POSTAL = 16;
const MAX_TEXT = 500;
const MAX_ID = 64;
// A card's provider signature and AADE transaction id (the payment's own bound, 255 each).
const MAX_CARD = 255;

/** 🔴 D-W62-E9: the receipt's parts in the order a template names none (`ics-vcr` `ReceiptTemplate`: header ⇒ footer). */
export const TILL_SALE_RECEIPT_PARTS: readonly TillSaleReceiptPart[] = [
	'title',
	'issuer',
	'customer',
	'lines',
	'totals',
	'signing'
];

/**
 * 🔴 D-W62-E9: the template's sections (`seeded-templates.ts` classic / modern) as the receipt's parts — anything else is
 * dropped; `footer` and `qr` both hold the transmission, `header` and `hero` the title.
 */
const SECTIONS: Record<string, TillSaleReceiptPart> = {
	header: 'title',
	hero: 'title',
	issuer: 'issuer',
	meta: 'customer',
	items: 'lines',
	totals: 'totals',
	footer: 'signing',
	qr: 'signing'
};
const METHODS: Record<string, TillPaymentMethod> = {
	cash: 'cash',
	pos: 'pos',
	iris: 'iris',
	'iris-remote': 'iris-remote',
	deposit: 'deposit',
	'web-banking': 'web-banking',
	check: 'check',
	credit: 'credit',
	free: 'free'
};
// The myDATA tax type of the series' rule (`erp-tax-options`): 1 withholding, 4 the digital transaction fee.
const TAXES: Record<string, TillSaleReceiptTax['kind']> = { '1': 'withholding', '4': 'fee' };
const COLOUR = /^#[0-9a-fA-F]{6}$/u;
// 🔴 D-W63-40: the ONE picture a paper of the web draws — a `data:` image of the three types, base64 alone (never a link,
// never SVG or another type that could carry a script).
const LOGO_DATA = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/u;

/** 🔴 D-W62-E9: the layout of a template that is not read (or is no colour layout) — the parts in order, the server's colours. */
export const TILL_SALE_RECEIPT_DEFAULT_LAYOUT: TillSaleReceiptLayout = {
	style: 'classic',
	parts: [...TILL_SALE_RECEIPT_PARTS],
	palette: { ...TILL_SALE_PRINT_PALETTE }
};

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

/** A whole number from `min`, else none. */
function whole(value: unknown, min = 0): number | null {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= min ? value : null;
}

/** A finite number from 0 (a quantity, a rate), else none. */
function amount(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/** A time of the server's, in ms since the epoch; else none. */
function instant(value: unknown): number | null {
	if (typeof value !== 'string') return null;
	const at = Date.parse(value);
	return Number.isFinite(at) ? at : null;
}

/** A party's printed facts — `null` without a name. */
function partyOf(
	value: Record<string, unknown> | null,
	branch: unknown
): TillSaleReceiptParty | null {
	const name = text(value?.name ?? value?.businessName, MAX_NAME);
	if (!value || !name) return null;
	const where = record(branch) ?? value;
	return {
		name,
		jobTitle: text(where.jobTitle, MAX_NAME),
		address: text(where.address, MAX_NAME),
		postalCode: text(where.postalCode, MAX_POSTAL),
		city: text(where.city, MAX_NAME),
		taxNumber: text(value.taxNumber, MAX_CODE),
		taxOffice: text(where.taxOffice, MAX_NAME)
	};
}

/** A line with every amount it prints, else none (a line the paper cannot write is no line of it). */
function lineOf(value: unknown): TillSaleReceiptLine | null {
	const line = record(value);
	const number = whole(line?.lineNumber, 1);
	const quantity = amount(line?.quantity);
	const vatRate = amount(line?.vatRate);
	const netInCents = whole(line?.netAmountInCents);
	const totalInCents = whole(line?.totalAmountInCents);
	if (number === null || quantity === null || vatRate === null) return null;
	if (netInCents === null || totalInCents === null) return null;
	return {
		number,
		description: text(line?.description, MAX_TEXT) ?? '',
		quantity,
		vatRate,
		netInCents,
		totalInCents
	};
}

function vatOf(value: unknown): TillSaleReceiptVat | null {
	const row = record(value);
	const rate = amount(row?.vatRate);
	const netInCents = whole(row?.netAmountInCents);
	const vatInCents = whole(row?.vatAmountInCents);
	const totalInCents = whole(row?.totalAmountInCents);
	if (rate === null || netInCents === null || vatInCents === null || totalInCents === null) {
		return null;
	}
	return { rate, netInCents, vatInCents, totalInCents };
}

/** A tax that goes on the receipt (`willBePaid`), of a kind of the closed list, with its amount; else none. */
function taxOf(value: unknown): TillSaleReceiptTax | null {
	const tax = record(value);
	const kind = own(TAXES, tax?.taxType);
	if (!tax || !kind || tax.willBePaid !== true) return null;
	const amountInCents = whole(kind === 'fee' ? tax.feeAmountInCents : tax.taxAmountInCents);
	if (amountInCents === null || amountInCents === 0) return null;
	return { kind, percent: amount(tax.taxPercent), amountInCents };
}

const listOf = <T>(value: unknown, read: (entry: unknown) => T | null): T[] =>
	Array.isArray(value) ? value.map(read).filter((entry): entry is T => entry !== null) : [];

/**
 * 🔴 D-W62-EJ: a card payment's two lines (`ics-vcr` `ReceiptCardSigningSection`) — the provider's signature and the AADE
 * transaction id, both words within their bound; a half (one missing, empty or too long) is none.
 */
function cardSigningOf(value: unknown): TillSaleReceiptCardSigning | null {
	const card = record(value);
	const providerSignature = text(card?.providerSignature, MAX_CARD);
	const transactionId = text(card?.transactionId, MAX_CARD);
	return providerSignature && transactionId ? { providerSignature, transactionId } : null;
}

/**
 * 🔴 D-W63-40 · U-65.6: the office's A4 logo as the paper may draw it — a `data:` image of PNG, JPEG or WebP in base64
 * (its text within the rendition's bound) with whole sizes of 1 … 600; anything else (a link, SVG, a broken or huge
 * text, a size of nothing) is no logo.
 */
export function tillReceiptLogoOf(value: unknown): TillReceiptLogo | null {
	const logo = record(value);
	const dataUri = logo?.dataUri;
	const width = whole(logo?.width, 1);
	const height = whole(logo?.height, 1);
	if (typeof dataUri !== 'string' || dataUri.length > TILL_LOOK_LOGO_DATA_MAX_LENGTH) return null;
	if (!LOGO_DATA.test(dataUri) || width === null || height === null) return null;
	if (width > TILL_LOOK_LOGO_RENDITION_MOST || height > TILL_LOOK_LOGO_RENDITION_MOST) return null;
	return { dataUri, width, height };
}

/**
 * 🔴 D-W63-40 · D-W63-45: the office's message at the end of a receipt — trimmed, its line breaks kept, 255 characters at
 * most (as the server counts them, by code point); none, empty or longer is no message.
 */
export function tillReceiptMessageOf(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && [...read].length <= TILL_LOOK_MESSAGE_MAX_LENGTH ? read : null;
}

/** 🔴 D-W63-40: the look of the receipt beside its model (`branding`), each half on its own; none is neither. */
export function tillReceiptBrandingOf(value: unknown): TillReceiptBranding {
	const branding = record(value);
	return {
		message: tillReceiptMessageOf(branding?.message),
		logo: tillReceiptLogoOf(branding?.logo)
	};
}

/**
 * 🔴 D-W62-E2 · E9 · EJ · U-65.6 (the browser's print): ONE receipt's print model as FACTS, field by field from the closed
 * list — the kind, series and number, the issue's time, the issuer (its branch), the customer of an invoice (its tax number
 * as the invoice prints it), the lines, the VAT by rate, the taxes that go on, the totals, the way it was paid, the
 * signature, a card's two lines, the QR link (`https:`, no credentials, 1 000 at most) and a deferred transmission.
 * Everything else of the answer is dropped; an answer without a series, a number, an issuer or the totals is no receipt.
 * 🔴 D-W63-40: and the office's logo and message beside it (`branding`, each checked on its own).
 */
export function mapTillSaleReceipt(
	view: TillSaleReceiptModelView | null | undefined
): TillSaleReceipt | null {
	const model = record(view);
	const series = record(model?.series);
	const code = text(series?.abbreviation, MAX_CODE);
	const number = whole(series?.number, 1);
	const issuerView = record(model?.issuer);
	const issuer = partyOf(issuerView, issuerView?.branch);
	const totals = record(model?.totals);
	const totalInCents = whole(totals?.totalAmountInCents);
	if (!model || !code || number === null || !issuer || totalInCents === null) return null;
	const counterpart = record(model.counterpart);
	const customer = partyOf(counterpart, null);
	const payment = record(model.payment);
	const signing = record(model.signing);
	return {
		kind: text(model.kind, MAX_CODE),
		series: { code, number },
		issuedAt: instant(model.issueDate),
		issuer: { ...issuer, branch: whole(record(issuerView?.branch)?.branchCode, 1) },
		customer: customer ? { ...customer, country: text(counterpart?.country, MAX_CODE) } : null,
		lines: listOf(model.lines, lineOf),
		vat: listOf(model.vatTable, vatOf),
		taxes: listOf(model.taxes, taxOf),
		totals: {
			netInCents: whole(totals?.netAmountInCents) ?? 0,
			vatInCents: whole(totals?.vatAmountInCents) ?? 0,
			totalInCents
		},
		payment: {
			method: own(METHODS, payment?.method),
			amountInCents: whole(payment?.amountInCents) ?? totalInCents
		},
		signing: signing
			? {
					uid: text(signing.uid, MAX_CODE),
					mark: text(signing.mark, MAX_CODE),
					code: text(signing.authenticationCode, MAX_CODE)
				}
			: null,
		cardSigning: cardSigningOf(model.cardSigning),
		qr: tillSaleQrLinkOf(record(model.qr)?.value),
		deferred: model.transmissionState === 'deferred',
		notes: text(model.notes, MAX_TEXT),
		branding: tillReceiptBrandingOf(model.branding)
	};
}

/** The colour template the doctor prints with, by its id (a UUID); else none (the default layout). */
export function tillSaleReceiptTemplateIdOf(
	view: TillSaleReceiptPreferencesView | null | undefined
): string | null {
	const id = text(record(view)?.defaultColorPrintTemplateId, MAX_ID);
	return id && isUuid(id) ? id : null;
}

/**
 * 🔴 D-W62-E9: the template's sections as the receipt's parts in ITS order (an unknown one dropped, a repeated one once),
 * and every part it does not name in its own place — after the nearest part before it in the default order.
 */
function partsOf(sections: unknown): TillSaleReceiptPart[] {
	const named: TillSaleReceiptPart[] = [];
	for (const section of Array.isArray(sections) ? sections : []) {
		const part = own(SECTIONS, section);
		if (part && !named.includes(part)) named.push(part);
	}
	return TILL_SALE_RECEIPT_PARTS.reduce<TillSaleReceiptPart[]>((parts, part, index) => {
		if (parts.includes(part)) return parts;
		const before = TILL_SALE_RECEIPT_PARTS.slice(0, index).filter((entry) => parts.includes(entry));
		const at = before.length ? parts.indexOf(before[before.length - 1]) + 1 : 0;
		return [...parts.slice(0, at), part, ...parts.slice(at)];
	}, named);
}

/** 🔴 D-W62-E9 · E2: each colour of the template only as a `#rrggbb`, else the default's. */
function paletteOf(value: unknown): TillSaleReceiptPalette {
	const palette = record(value);
	const colour = (key: keyof TillSaleReceiptPalette) => {
		const read = palette?.[key];
		return typeof read === 'string' && COLOUR.test(read) ? read : TILL_SALE_PRINT_PALETTE[key];
	};
	return { accent: colour('accent'), background: colour('background'), text: colour('text') };
}

/**
 * 🔴 D-W62-E9 · E2 · U-65.6: the doctor's colour template as the receipt's layout — only a `COLOR_BROWSER_PRINT` of
 * `LAYOUT_JSON` (never its HTML or text bodies); its style, its sections as parts, its colours as `#rrggbb`. Anything else is
 * the default layout.
 */
export function mapTillSaleReceiptLayout(
	view: TillSaleReceiptTemplateView | null | undefined
): TillSaleReceiptLayout {
	const template = record(view);
	const layout = record(template?.layoutSchemaJson);
	if (
		!template ||
		template.channel !== 'COLOR_BROWSER_PRINT' ||
		template.contentType !== 'LAYOUT_JSON' ||
		!layout
	) {
		return TILL_SALE_RECEIPT_DEFAULT_LAYOUT;
	}
	return {
		style: layout.layout === 'modern' ? 'modern' : 'classic',
		parts: partsOf(layout.sections),
		palette: paletteOf(layout.palette)
	};
}
