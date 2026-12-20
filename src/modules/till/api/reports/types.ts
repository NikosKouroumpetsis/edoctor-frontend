import type { ApiResponseData } from '$shared/lib/api-client';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';

/** 🔴 D-W64-81 (screen 137 «Αναφορές»): the contract's answer of one period; it stays inside `api/`. */
export type TillReportSummaryView = ApiResponseData<'getErpReportSummary', 200>;

/** 🔴 D-W64-81: what a unit of the series stands for — a Greek day or a Greek month. */
export type TillReportUnit = 'day' | 'month';

/**
 * 🔴 D-W64-81 · D-W64-87: what the summary is asked for — the period's two days (`YYYY-MM-DD`, both included), its unit,
 * one office (`null` every office) and the period it is compared with (`null` none; the page's rule says which).
 */
export type TillReportQuery = {
	from: string;
	to: string;
	unit: TillReportUnit;
	officeId: string | null;
	compare: { from: string; to: string } | null;
};

/** How many documents and how much money (cents, positive). */
export type TillReportAmount = { documents: number; totalInCents: number };

/** 🔴 D-W64-81: one day (`YYYY-MM-DD`) or month (`YYYY-MM`) of the series, its sales documents and both amounts. */
export type TillReportPoint = {
	unit: string;
	documents: number;
	salesInCents: number;
	creditsInCents: number;
};

/** A way of payment of the sales: how many documents it took and their total. */
export type TillReportWay = { method: TillPaymentMethod; documents: number; totalInCents: number };

/**
 * 🔴 D-W64-81 · D-W64-88: the lines of the sales of one VAT rate and exemption — the exemption's myDATA code and the
 * server's label of it (`null` a rate), the net, the VAT, the total and its largest items' names.
 */
export type TillReportVat = {
	rate: number;
	exemption: number | null;
	exemptionLabel: string | null;
	documents: number;
	netInCents: number;
	vatInCents: number;
	totalInCents: number;
	items: string[];
};

/** One item of the sales (its id `null` for a line typed by hand), how many documents, how many times, its total. */
export type TillReportItem = {
	itemId: string | null;
	description: string;
	documents: number;
	quantity: number;
	totalInCents: number;
};

/** One office of the sales (its server id). */
export type TillReportOffice = { officeId: string; documents: number; totalInCents: number };

/**
 * FACTS of «Αναφορές» (D-W64-81, U-316.4): one period as the server summed it — the sales and the credit notes apart (the
 * net is the page's), every unit of the series (zeros between), the ways, VAT, items and offices of the sales, the
 * appointments (`null` for a doctor without the marketplace's licence, D-W64-K1) and the period compared (`null` none).
 */
export type TillReport = {
	from: string;
	to: string;
	unit: TillReportUnit;
	sales: { documents: number; receipts: number; invoices: number; totalInCents: number };
	credits: TillReportAmount;
	series: TillReportPoint[];
	ways: TillReportWay[];
	vat: TillReportVat[];
	items: TillReportItem[];
	offices: TillReportOffice[];
	appointments: { withAppointment: TillReportAmount; withoutAppointment: TillReportAmount } | null;
	comparison: { from: string; to: string; documents: number; salesInCents: number } | null;
};
