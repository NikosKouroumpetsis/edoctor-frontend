import {
	ApiError,
	httpSessionAttachment,
	httpSessionGet,
	httpSessionPost,
	httpSessionPut
} from '$shared/lib/http';
import {
	mapTillExportPreview,
	mapTillExportSend,
	mapTillExportSends,
	mapTillExportSettings
} from './map';
import type {
	TillExportAutoMonthlyBody,
	TillExportEmailBody,
	TillExportPeriodQuery,
	TillExportPreview,
	TillExportPreviewView,
	TillExportSend,
	TillExportSendBody,
	TillExportSendView,
	TillExportSends,
	TillExportSendsView,
	TillExportSettings,
	TillExportSettingsView
} from './types';

// 🔴 D-W64-91 … 95 (screen 138 «Εξαγωγή για τον λογιστή»): the doctor's routes of the export, under the documents' module.
export const TILL_EXPORT_PATH = '/erp-financial-document/accountant-export';
export const TILL_EXPORT_PREVIEW_PATH = `${TILL_EXPORT_PATH}/preview`;
export const TILL_EXPORT_SETTINGS_PATH = `${TILL_EXPORT_PATH}/settings`;
export const TILL_EXPORT_EMAIL_PATH = `${TILL_EXPORT_SETTINGS_PATH}/email`;
export const TILL_EXPORT_AUTO_PATH = `${TILL_EXPORT_SETTINGS_PATH}/auto-monthly`;
export const TILL_EXPORT_SENDS_PATH = `${TILL_EXPORT_PATH}/sends`;
export const TILL_EXPORT_PDF_PATH = `${TILL_EXPORT_PATH}/pdf`;

/** A period's query words: its two days and one office, only when one is named (every office else). */
const periodParams = (query: TillExportPeriodQuery) => ({
	from: query.from,
	to: query.to,
	officeId: query.officeId ?? undefined
});

/** 🔴 D-W64-95 (screen 138 «Τι θα πάρει»): ONE period of the session's doctor, with the cookies. */
export async function getTillExportPreview(
	query: TillExportPeriodQuery,
	signal?: AbortSignal
): Promise<TillExportPreview> {
	return mapTillExportPreview(
		await httpSessionGet<TillExportPreviewView>(TILL_EXPORT_PREVIEW_PATH, {
			params: periodParams(query),
			signal
		})
	);
}

/** 🔴 D-W64-92 · U-169: the accountant as the server keeps him — ONLY masked — and «Κάθε μήνα αυτόματα». */
export async function getTillExportSettings(signal?: AbortSignal): Promise<TillExportSettings> {
	return mapTillExportSettings(
		await httpSessionGet<TillExportSettingsView>(TILL_EXPORT_SETTINGS_PATH, { signal })
	);
}

/**
 * 🔴 D-W64-92 · U-65.6: the accountant's email, ONE `PUT` — the server checks its form and its 254 after the trim and
 * answers ONLY the mask; the address typed never comes back.
 */
export async function saveTillExportEmail(email: string): Promise<TillExportSettings> {
	const body: TillExportEmailBody = { email };
	return mapTillExportSettings(
		await httpSessionPut<TillExportSettingsView>(TILL_EXPORT_EMAIL_PATH, { body })
	);
}

/** 🔴 D-W64-94: «Κάθε μήνα αυτόματα», ONE `PUT` (without an email the server answers 422 `ACCOUNTANT_EMAIL_MISSING`). */
export async function saveTillExportAutoMonthly(autoMonthly: boolean): Promise<TillExportSettings> {
	const body: TillExportAutoMonthlyBody = { autoMonthly };
	return mapTillExportSettings(
		await httpSessionPut<TillExportSettingsView>(TILL_EXPORT_AUTO_PATH, { body })
	);
}

/**
 * 🔴 D-W64-93 (screen 138 «Αποστολή στον λογιστή»): ONE send of a period — its days, its office when one is named and the
 * doctor's note (`null` none; plain text, the server's 500 and its refusal of characters of control); the send as the
 * history keeps it, or `null` for an answer that is none.
 */
export async function sendTillExport(
	query: TillExportPeriodQuery,
	note: string | null
): Promise<TillExportSend | null> {
	const body: TillExportSendBody = {
		from: query.from,
		to: query.to,
		...(query.officeId ? { officeId: query.officeId } : {}),
		note
	};
	return mapTillExportSend(
		await httpSessionPost<TillExportSendView>(TILL_EXPORT_SENDS_PATH, { body })
	);
}

/** 🔴 D-W64-93: «Αποστολές» — the last sends of the doctor, the newest first. */
export async function getTillExportSends(signal?: AbortSignal): Promise<TillExportSends> {
	return mapTillExportSends(
		await httpSessionGet<TillExportSendsView>(TILL_EXPORT_SENDS_PATH, { signal })
	);
}

/**
 * 🔴 D-W64-91 · D-W64-96 (screen 138 «Λήψη PDF»): the PDF of one period and office, with the name the server gave it (`null`
 * when the browser may not read it); anything but a PDF is refused, never handed over as one (131's way).
 */
export async function downloadTillExportPdf(
	query: TillExportPeriodQuery,
	signal?: AbortSignal
): Promise<{ blob: Blob; fileName: string | null }> {
	const file = await httpSessionAttachment(TILL_EXPORT_PDF_PATH, signal, periodParams(query));
	if (file.blob.type.split(';')[0].trim().toLowerCase() !== 'application/pdf') {
		throw new ApiError('The export is not a PDF', 200, TILL_EXPORT_PDF_PATH);
	}
	return file;
}
