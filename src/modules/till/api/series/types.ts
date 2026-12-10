import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-document-series/document-series?financialBranchId[&archived]` as the contract writes it; it stays in `api/`. */
export type TillSeriesListView = ApiResponseData<'listErpDocumentSeries', 200>;

/** One row of either list, and what `start` / `restore` answer (the series as the active list shows it). */
export type TillSeriesView = ApiResponseData<'startErpDocumentSeries', 200>;

/** «Δημιουργία βασικών σειρών» as `bootstrap-defaults` answers it (201): how many it made, how many types were there. */
export type TillSeriesBootstrapView = ApiResponseData<'bootstrapErpDocumentSeriesDefaults', 201>;

/** 🔴 D-W61-52: the kind of a series' last document, read by the server from its myDATA type. */
export type TillSeriesDocumentKind = 'receipt' | 'invoice' | 'credit';

/**
 * FACTS of one series of an office (D-W61-52, screen 102), field by field — its id, its code (the abbreviation, «ΑΠΥ-Α»),
 * its words (the description, else its name), its myDATA type, what it is for (`isRetail` / `isInvoice` / `isCredit`,
 * the server's own fields, D-W61-5D), the flags AS THEY HOLD (D-W61-51), the number its next document takes, whether a
 * card payment holds one of its numbers (`busy`), when it was made (the order of two of one kind), when it was archived
 * (`null` active) and its last document (`null` none). Nothing else is kept (no office id, no `type`, no taxes; U-65.6).
 * 🔴 D-W62-92 (screen 110): whether it takes services only (`serviceOnly`, the server's rule — never a table of ours).
 */
export type TillSeriesFacts = {
	id: string;
	code: string;
	description: string;
	myDataType: string;
	isRetail: boolean;
	isInvoice: boolean;
	isCredit: boolean;
	isDefault: boolean;
	isStart: boolean;
	serviceOnly: boolean;
	nextNumber: number;
	busy: boolean;
	createdAt: string;
	archivedAt: string | null;
	lastDocument: { kind: TillSeriesDocumentKind; issuedAt: string } | null;
};

/** 🔴 D-W61-62 (screen 103): `GET …/{id}` (and what `POST` / `PATCH` answer) — the series with its counts and what follows it. */
export type TillSeriesDetailView = ApiResponseData<'getErpDocumentSeries', 200>;

/** 🔴 D-W61-61: `GET …/new-names?financialBranchId` — the next free name of each of the six kinds. */
export type TillSeriesNewNamesView = ApiResponseData<'listErpDocumentSeriesNewNames', 200>;

/** 🔴 D-W61-65: `GET …/{id}/taxes` and what `PUT …/taxes/{category}` answers — every tax rule of the series. */
export type TillSeriesTaxListView = ApiResponseData<'listErpDocumentSeriesTaxes', 200>;

/** 🔴 D-W61-65: `GET /erp-document-series/options/series-tax-categories` — the server's catalogue of the two taxes. */
export type TillTaxCatalogueView = ApiResponseData<'listErpDocumentSeriesTaxCategories', 200>;

/** 🔴 D-W61-A0: the body of «Δημιουργία βασικών σειρών» and of the first set-up's series (never a `tenantUserId`). */
export type TillSeriesBootstrapBody = ApiRequestBody<'bootstrapErpDocumentSeriesDefaults'>;

/**
 * 🔴 D-W61-A0 · U-248 «Συνεχίζω την αρίθμηση από άλλο πρόγραμμα»: the first number of an office's receipts of services
 * (ΑΠΥ, myDATA 11.2) and of their invoices (ΤΠΥ, 2.1), one or both — the only two kinds the server takes a number for.
 */
export type TillSeriesStartNumbers = Partial<Record<'11.2' | '2.1', number>>;

/** The bodies of the writes of screen 103, the contract's own (never a `tenantUserId`). */
export type TillSeriesCreateBody = ApiRequestBody<'createErpDocumentSeries'>;
export type TillSeriesUpdateBody = ApiRequestBody<'updateErpDocumentSeries'>;
export type TillSeriesTaxBody = ApiRequestBody<'putErpDocumentSeriesTaxes'>;

/** 🔴 D-W61-60 / 61: the six kinds of a new series, in the prototype's order (`till.js` `SE_KIND`); the myDATA code of each. */
export type TillSeriesKind = '11.2' | '11.1' | '2.1' | '1.1' | '11.4' | '5.2';

/** 🔴 D-W61-62: a series as the server names it in what follows a removal — its id and its code («ΑΠΥ-Κ»). */
export type TillSeriesRef = { id: string; code: string };

/**
 * FACTS of ONE series (D-W61-62, screen 103), field by field: the list's facts, the office it is of, its own description
 * (`null` none: the kind's words stand for it), the number it started from, whether it carries the invoice's taxes (`isTaxFee`,
 * the server's own rule: today the 2.1), how many documents it issued, whether it is the only active one of its kind in
 * its office, and what holds once it leaves — the default of its kind and the series «Νέα απόδειξη» opens with, each by
 * the server's rule (D-W61-51), `null` none. Nothing else is kept (U-65.6).
 */
export type TillSeriesDetailFacts = TillSeriesFacts & {
	officeId: string;
	ownDescription: string | null;
	startNumber: number;
	isTaxFee: boolean;
	issuedCount: number;
	isOnlyOfKind: boolean;
	afterRemoval: { defaultSeries: TillSeriesRef | null; startSeries: TillSeriesRef | null };
};

/** 🔴 D-W61-61: the next free name of each kind (`null`: every letter of its prefix is taken). */
export type TillSeriesNewNames = Record<TillSeriesKind, string | null>;

/** 🔴 D-W61-60: «Δημιουργία σειράς» — the office, ONE name (sent as both `series` and `abbreviation`), the kind, the rest. */
export type TillSeriesInput = {
	officeId: string;
	name: string;
	kind: TillSeriesKind;
	description: string | null;
	startNumber: number;
	isDefault: boolean;
};

/** 🔴 D-W61-63: a change of a series — ONLY what changed (`description: null` gives it the kind's words back). */
export type TillSeriesChange = Partial<{
	name: string;
	description: string | null;
	startNumber: number;
	isDefault: boolean;
}>;

/** 🔴 D-W61-65: the two taxes of an invoice, as the server names them. */
export type TillTaxCategory = 'WITHHOLDING_TAX' | 'DIGITAL_TRANSACTION_FEE';

/** 🔴 D-W61-65: when a tax goes on («Όχι» is no rule at all). */
export type TillTaxPolicy = 'DISABLED' | 'ASK_AT_PAYMENT' | 'AUTO' | 'AUTO_OVER_THRESHOLD';

/**
 * FACTS of one tax rule of a series: its tax, when it goes on, the catalogue's code it is and its rate (the server's, never
 * ours), and the invoice's gross amount above which it goes on by itself (cents; 0 for the other policies).
 */
export type TillSeriesTaxRule = {
	category: TillTaxCategory;
	policy: Exclude<TillTaxPolicy, 'DISABLED'>;
	taxCategory: number;
	percent: number;
	thresholdInCents: number;
};

/** One line of the server's catalogue of a tax: its code, its words AS THE SERVER WRITES THEM, its rate. */
export type TillTaxOption = { code: number; label: string; percent: number };

/** 🔴 D-W61-6E: the server's catalogue of the two taxes, each in its own order. */
export type TillTaxCatalogue = Record<TillTaxCategory, TillTaxOption[]>;

/** 🔴 D-W61-65: one tax of the series written — «Όχι» alone, or its policy, its code, and its amount for «Μόνο πάνω από». */
export type TillSeriesTaxInput =
	| { policy: 'DISABLED' }
	| { policy: 'ASK_AT_PAYMENT' | 'AUTO'; taxCategory: number }
	| { policy: 'AUTO_OVER_THRESHOLD'; taxCategory: number; thresholdInCents: number };
