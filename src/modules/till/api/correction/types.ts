import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** 🔴 D-W64-51 … 55 (screen 134 «Διόρθωση»): the five writes on a refused document, their bodies as the contract writes them. */
export type TillFixRestoreBody = ApiRequestBody<'restoreErpFinancialDocumentTransmission'>;
export type TillFixIssueDateBody = ApiRequestBody<'updateErpFinancialDocumentIssueDate'>;
export type TillFixCounterpartBody = ApiRequestBody<'updateErpFinancialDocumentCounterpart'>;
export type TillFixSeriesNumberBody = ApiRequestBody<'updateErpFinancialDocumentSeriesNumber'>;
export type TillFixCancelBody = ApiRequestBody<'cancelErpFinancialDocument'>;

/** `GET …/documents/{id}/next-series-number` as the contract writes it; it stays in `api/`. */
export type TillNextNumberView = ApiResponseData<'getErpFinancialDocumentNextSeriesNumber', 200>;

/**
 * 🔴 D-W64-51 (screen 134 «Αλλαγή αριθμού»): the next free number of the document's own series — a preview the doctor
 * confirms, never a reservation — and whether a card payment that did not end holds the series now.
 */
export type TillNextNumber = { number: number; busy: boolean };

/**
 * 🔴 D-W64-51 … 55: what ONE press writes on a refused document — send it again as it is, its issue date (an instant of
 * the server's form), a stored customer by its id (D-W64-52: the rest is the server's own), the series' next number the
 * doctor saw, or the cancel. Each with its reason (D-W64-53: the till's own words; the cancel's typed by the doctor).
 */
export type TillFix =
	| { kind: 'restore' }
	| { kind: 'issue-date'; issueDate: string }
	| { kind: 'counterpart'; traderId: string }
	| { kind: 'series-number'; number: number }
	| { kind: 'cancel' };
