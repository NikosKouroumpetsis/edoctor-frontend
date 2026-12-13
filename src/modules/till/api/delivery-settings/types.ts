import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';
import type { TillReceiptLogo } from '$modules/till/api/receipt-print';

/** `GET /erp-print-station/doctor/delivery-preferences`: the page's one read (`w63-b5` «Διαδρομές»), it stays in `api/`. */
export type TillDeliveryPreferencesView = ApiResponseData<'getErpDoctorDeliveryPreferences', 200>;
/** `POST …/delivery-preferences/test-email`: where the test went, masked (U-169). */
export type TillDeliveryTestView = ApiResponseData<
	'sendErpDoctorDeliveryPreferencesTestEmail',
	200
>;
/** `GET /erp-print-station/office/receipt-message-preview?officeId`: the email and the SMS as data (D-W63-56). */
export type TillDeliveryPreviewView = ApiResponseData<'getErpReceiptMessagePreview', 200>;

/** The bodies of the writes, the contract's own (never a `tenantUserId`). */
export type TillDeliveryWaysBody = ApiRequestBody<'updateErpDoctorDeliveryPreferences'>;
export type TillDeliveryTestBody = ApiRequestBody<'sendErpDoctorDeliveryPreferencesTestEmail'>;

/** 🔴 D-W63-50: who sends the receipt SMS — the provider with the transmission, or eDoctor from the doctor's units. */
export type TillDeliverySmsSender = 'PROVIDER' | 'PLATFORM';

/**
 * 🔴 D-W63-50 · D-W63-51 (screen 128, FACTS of the doctor's settings): the two switches (PRINT is always on, never a switch
 * of this page), who sends the SMS and — ONLY when eDoctor sends it — the units left (the page's one source of them).
 */
export type TillDeliverySettings = {
	email: boolean;
	sms: boolean;
	smsSender: TillDeliverySmsSender;
	unitsLeft: number | null;
};

/** 🔴 D-W63-53 · D-W63-56: the small line of the transmission, each part only when there. */
export type TillDeliverySigning = {
	mark: string | null;
	uid: string | null;
	authenticationCode: string | null;
};

/**
 * 🔴 D-W63-56 (screen 128 «Τι παίρνει ο ασθενής», FACTS of the email): its sender and subject, the office's logo (the colour
 * rendition as a `data:` image, checked as the paper's), the head (the number, the issuer's line), the three rows, whether it
 * has the button (a provider's `https:` link — the link itself is never kept), the transmission's line, the message, the
 * office's address and phone, the PDF's name. Every value a word the server wrote; never HTML.
 */
export type TillDeliveryMail = {
	subject: string;
	fromName: string;
	logo: TillReceiptLogo | null;
	documentNumber: string;
	issuerLine: string | null;
	amount: string;
	paymentMethod: string;
	button: boolean;
	signing: TillDeliverySigning;
	message: string | null;
	address: string | null;
	phone: string | null;
	attachmentName: string;
};

/** 🔴 D-W63-56: the SMS eDoctor sends and the units it costs (both `null` when the provider sends it). */
export type TillDeliverySms = { text: string | null; units: number | null };

/** 🔴 D-W63-56: what the patient gets — the email (`null` an answer that is none) and the SMS. */
export type TillDeliveryPreview = { email: TillDeliveryMail | null; sms: TillDeliverySms };
