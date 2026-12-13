import {
	ApiError,
	httpSessionDelete,
	httpSessionFile,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost,
	httpSessionUpload
} from '$shared/lib/http';
import {
	getTillSaleReceiptLayout,
	mapTillSaleReceipt,
	TILL_PRINT_PREFERENCES_PATH,
	TILL_PRINT_TEMPLATES_PATH,
	type TillSaleReceiptPrint
} from '$modules/till/api/receipt-print';
import {
	mapTillLookDesign,
	mapTillLookOffice,
	toTillLookCopyBody,
	toTillLookMessageBody
} from './map';
import type {
	TillLookCopyWhat,
	TillLookDesign,
	TillLookDesignBody,
	TillLookLogoBody,
	TillLookLogoFile,
	TillLookLogoRemoveBody,
	TillLookOffice,
	TillLookPreferencesView,
	TillLookPreviewView,
	TillLookRoll,
	TillLookSettingsView,
	TillLookTemplatesView
} from './types';

export const TILL_LOOK_SETTINGS_PATH = '/erp-financial-settings/office/print-settings';
export const TILL_LOOK_PREVIEW_PATH = '/erp-print-station/office/receipt-preview';

/**
 * 🔴 D-W63-43 · D-W63-44 (screen 127, `w63-b4` §6): the look of the session's doctor's offices — each one's print settings
 * (its message and its logo), read side by side (one answer for the page: the office shown and the others «Ίδιο … και στο
 * ιατρείο …» compares it with), with the cookies; nothing in the request names a doctor.
 */
export async function getTillLookOffices(
	officeIds: readonly string[],
	signal?: AbortSignal
): Promise<Record<string, TillLookOffice>> {
	const views = await Promise.all(
		officeIds.map((officeId) =>
			httpSessionGet<TillLookSettingsView>(TILL_LOOK_SETTINGS_PATH, {
				params: { officeId },
				signal
			})
		)
	);
	return Object.fromEntries(
		officeIds.map((officeId, index) => [officeId, mapTillLookOffice(views[index])])
	);
}

/**
 * 🔴 D-W63-46 (screen 127 «A4 και PDF»): the two colour designs the server offers and the doctor's choice — the colour
 * templates and the doctor's preferences, read together.
 */
export async function getTillLookDesign(signal?: AbortSignal): Promise<TillLookDesign> {
	const [templates, preferences] = await Promise.all([
		httpSessionGet<TillLookTemplatesView>(TILL_PRINT_TEMPLATES_PATH, {
			params: { channel: 'COLOR_BROWSER_PRINT' },
			signal
		}),
		httpSessionGet<TillLookPreferencesView>(TILL_PRINT_PREFERENCES_PATH, { signal })
	]);
	return mapTillLookDesign(templates, preferences);
}

/**
 * 🔴 D-W63-41 (screen 127 «Προεπισκόπηση», 57 / 80 mm): the server's picture of the roll — the office's latest receipt (or
 * its sample) as the printer would print it, a 1-bit PNG — as bytes; anything but a PNG is no preview.
 */
export async function getTillLookRoll(
	officeId: string,
	roll: TillLookRoll,
	signal?: AbortSignal
): Promise<Blob> {
	const picture = await httpSessionFile(TILL_LOOK_PREVIEW_PATH, signal, {
		officeId,
		paper: roll,
		format: 'png'
	});
	if (picture.type.split(';')[0].trim().toLowerCase() !== 'image/png') {
		throw new ApiError('The preview is not a picture', 200, TILL_LOOK_PREVIEW_PATH);
	}
	return picture;
}

/**
 * 🔴 D-W63-41 (screen 127 «Προεπισκόπηση», A4; the closed page: «the A4 preview of the web is the same component»): the
 * office's latest receipt (or its sample) as the web's print model with its logo and message, beside the doctor's design —
 * the A4 paper the browser prints; `null` an answer that is no receipt.
 */
export async function getTillLookA4(
	officeId: string,
	signal?: AbortSignal
): Promise<TillSaleReceiptPrint | null> {
	const [model, layout] = await Promise.all([
		httpSessionGet<TillLookPreviewView>(TILL_LOOK_PREVIEW_PATH, {
			params: { officeId, paper: 'A4', format: 'json' },
			signal
		}),
		getTillSaleReceiptLayout(signal)
	]);
	const receipt = mapTillSaleReceipt(model);
	return receipt ? { receipt, layout } : null;
}

/** 🔴 D-W63-45 (screen 127): «Αποθήκευση» of the message at the end (an upsert; empty is none). */
export async function saveTillLookMessage(officeId: string, message: string): Promise<void> {
	await httpSessionPatch<unknown>(TILL_LOOK_SETTINGS_PATH, {
		body: toTillLookMessageBody(officeId, message)
	});
}

/**
 * 🔴 D-W63-43 (screen 127): the logo put in place — ONE `PUT` (an upsert) of the file's `data:` text inside the JSON, that
 * tells how much of it has been sent; nothing else of the file (not its name) leaves the device.
 */
export async function uploadTillLookLogo(
	officeId: string,
	file: TillLookLogoFile,
	onProgress?: (fraction: number) => void,
	signal?: AbortSignal
): Promise<void> {
	const body: TillLookLogoBody = { officeId, receiptLogo: { file: file.dataUri } };
	await httpSessionUpload<unknown>('PUT', `${TILL_LOOK_SETTINGS_PATH}/logo`, {
		body,
		onProgress,
		signal
	});
}

/** 🔴 D-W63-43 · U-255 (screen 127): «Αφαίρεση λογοτύπου», after its question. */
export async function removeTillLookLogo(officeId: string): Promise<void> {
	const body: TillLookLogoRemoveBody = { officeId };
	await httpSessionDelete<unknown>(`${TILL_LOOK_SETTINGS_PATH}/logo`, { body });
}

/** 🔴 D-W63-44 (screen 127): «Ίδιο λογότυπο / μήνυμα και στο ιατρείο …» — ONE copy to the other office. */
export async function copyTillLook(
	fromOfficeId: string,
	toOfficeId: string,
	what: TillLookCopyWhat
): Promise<void> {
	await httpSessionPost<unknown>(`${TILL_LOOK_SETTINGS_PATH}/copy`, {
		body: toTillLookCopyBody(fromOfficeId, toOfficeId, what)
	});
}

/** 🔴 D-W63-46 (screen 127 «A4 και PDF»): the doctor's design, by its template's server id (one for every office). */
export async function saveTillLookDesign(templateId: string): Promise<void> {
	const body: TillLookDesignBody = { defaultColorPrintTemplateId: templateId };
	await httpSessionPatch<unknown>(TILL_PRINT_PREFERENCES_PATH, { body });
}
