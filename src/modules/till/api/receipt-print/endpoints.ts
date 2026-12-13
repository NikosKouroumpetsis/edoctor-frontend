import { httpSessionGet } from '$shared/lib/http';
import { TILL_DOCUMENT_PATH } from '$modules/till/api/issued';
import {
	mapTillSaleReceipt,
	mapTillSaleReceiptLayout,
	TILL_SALE_RECEIPT_DEFAULT_LAYOUT,
	tillSaleReceiptTemplateIdOf
} from './map';
import type {
	TillSaleReceiptLayout,
	TillSaleReceiptModelView,
	TillSaleReceiptPreferencesView,
	TillSaleReceiptPrint,
	TillSaleReceiptTemplateView
} from './types';

export const TILL_PRINT_PREFERENCES_PATH = '/erp-print-station/doctor/delivery-preferences';
export const TILL_PRINT_TEMPLATES_PATH = '/erp-print-station/templates';

/**
 * 🔴 D-W62-E9: the doctor's colour template as the receipt's layout — the template of the doctor's preferences, by its id
 * (escaped); a template that is not read (any refusal, no answer, no id) is the default layout, never a failed print.
 * 🔴 D-W63-41: the A4 preview of screen 127 draws in it too.
 */
export async function getTillSaleReceiptLayout(
	signal?: AbortSignal
): Promise<TillSaleReceiptLayout> {
	try {
		const preferences = await httpSessionGet<TillSaleReceiptPreferencesView>(
			TILL_PRINT_PREFERENCES_PATH,
			{ signal }
		);
		const templateId = tillSaleReceiptTemplateIdOf(preferences);
		if (!templateId) return TILL_SALE_RECEIPT_DEFAULT_LAYOUT;
		const path = `${TILL_PRINT_TEMPLATES_PATH}/${encodeURIComponent(templateId)}`;
		return mapTillSaleReceiptLayout(
			await httpSessionGet<TillSaleReceiptTemplateView>(path, { signal })
		);
	} catch {
		return TILL_SALE_RECEIPT_DEFAULT_LAYOUT;
	}
}

/**
 * 🔴 D-W62-E2 · E9 (screen 115, the browser's print): ONE issued receipt of the session's doctor as the paper writes it — its
 * print model by its document's id (escaped), with the cookies, beside its template's layout; `null` for an answer that is
 * no receipt. A read only; its refusal (another doctor's: 404, too many: 429) is the press's failure.
 */
export async function getTillSaleReceiptPrint(
	documentId: string,
	signal?: AbortSignal
): Promise<TillSaleReceiptPrint | null> {
	const path = `${TILL_DOCUMENT_PATH}/${encodeURIComponent(documentId)}/print-model`;
	const [model, layout] = await Promise.all([
		httpSessionGet<TillSaleReceiptModelView>(path, { signal }),
		getTillSaleReceiptLayout(signal)
	]);
	const receipt = mapTillSaleReceipt(model);
	return receipt ? { receipt, layout } : null;
}
