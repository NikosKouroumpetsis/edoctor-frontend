import { httpSessionGet, httpSessionPatch, httpSessionPost } from '$shared/lib/http';
import { TILL_PRINT_PREFERENCES_PATH } from '$modules/till/api/receipt-print';
import {
	mapTillDeliveryPreview,
	mapTillDeliverySettings,
	mapTillDeliveryTestSentTo,
	toTillDeliveryWaysBody
} from './map';
import type {
	TillDeliveryPreferencesView,
	TillDeliveryPreview,
	TillDeliveryPreviewView,
	TillDeliverySettings,
	TillDeliveryTestBody,
	TillDeliveryTestView
} from './types';

export const TILL_DELIVERY_TEST_PATH = `${TILL_PRINT_PREFERENCES_PATH}/test-email`;
export const TILL_DELIVERY_PREVIEW_PATH = '/erp-print-station/office/receipt-message-preview';

/**
 * 🔴 D-W63-50 (screen 128, `w63-b5` «Διαδρομές»): the doctor's ways for every office and who sends the SMS with its units —
 * the page's ONE read, with the cookies; nothing in the request names a doctor.
 */
export async function getTillDeliverySettings(
	signal?: AbortSignal
): Promise<TillDeliverySettings | null> {
	return mapTillDeliverySettings(
		await httpSessionGet<TillDeliveryPreferencesView>(TILL_PRINT_PREFERENCES_PATH, { signal })
	);
}

/**
 * 🔴 D-W63-56 (screen 128 «Τι παίρνει ο ασθενής»): the email and the SMS of the office's latest receipt (or the sample) as
 * data — read, never written; `null` an answer that is none.
 */
export async function getTillDeliveryPreview(
	officeId: string,
	signal?: AbortSignal
): Promise<TillDeliveryPreview | null> {
	return mapTillDeliveryPreview(
		await httpSessionGet<TillDeliveryPreviewView>(TILL_DELIVERY_PREVIEW_PATH, {
			params: { officeId },
			signal
		})
	);
}

/** 🔴 D-W63-51 (screen 128): a switch — ONE `PATCH` of the open ways (Email / SMS; PRINT is the server's, always). */
export async function saveTillDeliveryWays(ways: { email: boolean; sms: boolean }): Promise<void> {
	await httpSessionPatch<unknown>(TILL_PRINT_PREFERENCES_PATH, {
		body: toTillDeliveryWaysBody(ways)
	});
}

/**
 * 🔴 D-W63-55 (screen 128 «Δοκιμή στο email σας»): ONE test email with the sample and the office's logo and message, to the
 * account's own address — answered ONLY masked (`null`: an answer without a mask is never shown).
 */
export async function sendTillDeliveryTest(officeId: string): Promise<string | null> {
	const body: TillDeliveryTestBody = { officeId };
	return mapTillDeliveryTestSentTo(
		await httpSessionPost<TillDeliveryTestView>(TILL_DELIVERY_TEST_PATH, { body })
	);
}
