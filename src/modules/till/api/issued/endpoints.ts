import { ApiError, httpSessionAttachment, httpSessionGet } from '$shared/lib/http';
import { mapTillSaleIssued } from './map';
import type { TillSaleIssued, TillSaleIssuedView } from './types';

export const TILL_DOCUMENT_PATH = '/erp-financial-document/documents';

/** 🔴 D-W64-29: the PDF of one document (`renderErpDocumentReceipt`), the print station's path. */
export const TILL_DOCUMENT_PDF_PATH = '/erp-print-station/documents';

/**
 * 🔴 D-W62-E0 · E4 (screen 115): ONE issued receipt of the session's doctor by its document's id (escaped), with the cookies
 * — its page's facts; `null` for an answer that is no receipt of the page. A read only: opening the page writes nothing.
 * 🔴 D-W64-21: the same read is the page of any document (131).
 */
export async function getTillSaleIssued(
	documentId: string,
	signal?: AbortSignal
): Promise<TillSaleIssued | null> {
	const path = `${TILL_DOCUMENT_PATH}/${encodeURIComponent(documentId)}`;
	return mapTillSaleIssued(await httpSessionGet<TillSaleIssuedView>(path, { signal }));
}

/**
 * 🔴 D-W64-29 · D-W64-2I (screen 131 «Λήψη PDF»): the PDF of one document in its office, with the name the server gave it
 * (`null` when the browser may not read it); anything but a PDF is refused, never handed over as one.
 */
export async function downloadTillDocumentPdf(
	documentId: string,
	officeId: string,
	signal?: AbortSignal
): Promise<{ blob: Blob; fileName: string | null }> {
	const path = `${TILL_DOCUMENT_PDF_PATH}/${encodeURIComponent(documentId)}/receipt`;
	const file = await httpSessionAttachment(path, signal, { officeId, format: 'pdf' });
	if (file.blob.type.split(';')[0].trim().toLowerCase() !== 'application/pdf') {
		throw new ApiError('The document is not a PDF', 200, path);
	}
	return file;
}
