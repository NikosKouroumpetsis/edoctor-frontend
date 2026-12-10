import { httpSessionGet } from '$shared/lib/http';
import { mapTillSaleIssued } from './map';
import type { TillSaleIssued, TillSaleIssuedView } from './types';

export const TILL_DOCUMENT_PATH = '/erp-financial-document/documents';

/**
 * 🔴 D-W62-E0 · E4 (screen 115): ONE issued receipt of the session's doctor by its document's id (escaped), with the cookies
 * — its page's facts; `null` for an answer that is no receipt of the page. A read only: opening the page writes nothing.
 */
export async function getTillSaleIssued(
	documentId: string,
	signal?: AbortSignal
): Promise<TillSaleIssued | null> {
	const path = `${TILL_DOCUMENT_PATH}/${encodeURIComponent(documentId)}`;
	return mapTillSaleIssued(await httpSessionGet<TillSaleIssuedView>(path, { signal }));
}
