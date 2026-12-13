import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';
import type { TillReceiptLogo } from '$modules/till/api/receipt-print';

/** `GET /erp-financial-settings/office/print-settings?officeId` as the contract writes it (`w63-b4` §6); it stays in `api/`. */
export type TillLookSettingsView = ApiResponseData<'getErpPrintSettings', 200>;
/** `GET /erp-print-station/templates?channel=COLOR_BROWSER_PRINT`: the colour templates (`LAYOUT_JSON`). */
export type TillLookTemplatesView = ApiResponseData<'listErpPrintTemplates', 200>;
/** `GET /erp-print-station/doctor/delivery-preferences`: which colour template the doctor prints with. */
export type TillLookPreferencesView = ApiResponseData<'getErpDoctorDeliveryPreferences', 200>;
/** `GET /erp-print-station/office/receipt-preview?…&paper=A4&format=json`: the web's print model with its `branding`. */
export type TillLookPreviewView = ApiResponseData<'renderErpReceiptPreview', 200>;

/** The bodies of the writes, the contract's own (never a `tenantUserId`). */
export type TillLookMessageBody = ApiRequestBody<'updateErpPrintSettings'>;
export type TillLookLogoBody = ApiRequestBody<'upsertErpPrintSettingsLogo'>;
export type TillLookLogoRemoveBody = ApiRequestBody<'deleteErpPrintSettingsLogo'>;
export type TillLookCopyBody = ApiRequestBody<'copyErpPrintSettings'>;
export type TillLookDesignBody = ApiRequestBody<'updateErpDoctorDeliveryPreferences'>;

/**
 * 🔴 D-W63-40 · D-W63-43 (screen 127, FACTS of one office's look): its message at the end (`null` none) and its logo — the
 * colour rendition as a `data:` image and its size (`null` none). Never a storage key, a link or a hash (U-169).
 */
export type TillLookOffice = { message: string | null; logo: TillReceiptLogo | null };

/** 🔴 D-W63-46: the two A4 designs, the colour templates' own `layout`. */
export type TillLookStyle = 'classic' | 'modern';

/**
 * 🔴 D-W63-46 (screen 127 «A4 και PDF»): the server ids of «Κλασική» and «Μοντέρνα» (`null` one the server does not offer)
 * and the one the doctor prints with (`null` neither of them).
 */
export type TillLookDesign = {
	classic: string | null;
	modern: string | null;
	chosen: TillLookStyle | null;
};

/** 🔴 D-W63-41: a roll of the preview, the server's word (`58` is «57 mm», U-298.4). */
export type TillLookRoll = '58' | '80';

/** 🔴 D-W63-44: what «Ίδιο … και στο ιατρείο …» copies. */
export type TillLookCopyWhat = 'logo' | 'message';

/** 🔴 D-W63-43: the logo as it leaves the device — the file's `data:` text, read on the device (nothing else of it). */
export type TillLookLogoFile = { dataUri: string };
