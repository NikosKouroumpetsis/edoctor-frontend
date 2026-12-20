import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** The contract's answers of 138 (`w64-b9` §2); they stay inside `api/`. */
export type TillExportPreviewView = ApiResponseData<'getErpAccountantExportPreview', 200>;
export type TillExportSettingsView = ApiResponseData<'getErpAccountantExportSettings', 200>;
export type TillExportSendView = ApiResponseData<'sendErpAccountantExport', 201>;
export type TillExportSendsView = ApiResponseData<'listErpAccountantExportSends', 200>;

/** The bodies of the writes, the contract's own (never a `tenantUserId`). */
export type TillExportEmailBody = ApiRequestBody<'setErpAccountantExportEmail'>;
export type TillExportAutoMonthlyBody = ApiRequestBody<'setErpAccountantExportAutoMonthly'>;
export type TillExportSendBody = ApiRequestBody<'sendErpAccountantExport'>;

/** 🔴 D-W64-95: what 138 asks of a period — its two Greek days (`YYYY-MM-DD`, both included) and one office (`null` all). */
export type TillExportPeriodQuery = { from: string; to: string; officeId: string | null };

/**
 * FACTS of «Τι θα πάρει» (D-W64-95): the period's receipts, invoices and credit notes with its takings (the summary of 137),
 * what still waits in it (refused by the AADE, waiting for transmission) and when this very period was last sent (`null`
 * never).
 */
export type TillExportPreview = {
	from: string;
	to: string;
	officeId: string | null;
	receipts: number;
	invoices: number;
	credits: number;
	takingsInCents: number;
	pending: { rejected: number; awaitingTransmission: number };
	sentAt: string | null;
};

/** 🔴 D-W64-92 · U-169: the accountant ONLY masked (`null` none yet) and «Κάθε μήνα αυτόματα». */
export type TillExportSettings = { emailMasked: string | null; autoMonthly: boolean };

/** 🔴 D-W64-93: who sent an export — the monthly send of the 2nd (`AUTO`) or the doctor's press (`MANUAL`). */
export type TillExportTrigger = 'AUTO' | 'MANUAL';

/** 🔴 D-W64-93: a send as the queue settled it — queued or delivered (`SENT`), or failed for good (`FAILED`). */
export type TillExportSendStatus = 'SENT' | 'FAILED';

/**
 * FACTS of one send of the history (D-W64-93): its period and office (`null` every office), who sent it, how the queue
 * settled it, the address ONLY masked (U-169), how many documents it carried, when it was queued and when it settled.
 */
export type TillExportSend = {
	id: string;
	from: string;
	to: string;
	officeId: string | null;
	trigger: TillExportTrigger;
	status: TillExportSendStatus;
	recipientMasked: string;
	documents: number;
	sentAt: string;
	settledAt: string | null;
};

/** 🔴 D-W64-93: «Αποστολές», the newest first (at most twenty). */
export type TillExportSends = TillExportSend[];
