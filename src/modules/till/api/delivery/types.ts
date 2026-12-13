import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';
import type { TillSaleDeliveryRefusal } from '$modules/till/api/cart';

/** `GET /erp-print-station/delivery/documents/{id}/follow-up` as the contract writes it (D-W62-E1); it stays in `api/`. */
export type TillSaleFollowUpView = ApiResponseData<'getErpDeliveryDocumentFollowUp', 200>;

/** `POST /erp-print-station/delivery/jobs` (D-W62-E1 · E8): «Στείλτε ξανά» and the «Ξανά» of the issuance's SMS. */
export type TillSaleSendBody = ApiRequestBody<'createErpDeliveryJob'>;

/** `POST …/delivery/jobs/{jobId}/actions` (D-W62-E1 · E7): «Ξανά» of a send that failed, on its job. */
export type TillSaleActionBody = ApiRequestBody<'actOnErpDeliveryJob'>;

/** `POST /erp-print-station/delivery/jobs` 201 as the contract writes it (D-W63-6S: the job, `isCopy`, `createdAt`). */
export type TillSaleDeliveryRunView = ApiResponseData<'createErpDeliveryJob', 201>;

/** `POST …/delivery/jobs/{jobId}/actions/ack` (D-W63-6S): the browser's print recorded, ONE time. */
export type TillSaleAckBody = ApiRequestBody<'ackErpDeliveryJob'>;

/**
 * 🔴 D-W63-6S (screen 115): ONE print of this browser as the server holds it — its job (the ONE the print records) and, for a
 * reprint («Αντίγραφο»), the job's time (ms of the server); `null` for a first print.
 */
export type TillSaleBrowserPrint = { jobId: string; copyAt: number | null };

/** Whether a way may send the receipt again now, and the server's reason when not (its closed list). */
export type TillSaleFollowUpWay = { allowed: boolean; refusal: TillSaleDeliveryRefusal | null };

/**
 * FACTS of what may be sent again (D-W62-E1 · E8, U-169): SMS and email each as the server allows them now, and the
 * recipient the receipt kept ONLY as the server masked it (the whole phone and email are never read).
 */
export type TillSaleFollowUp = {
	sms: TillSaleFollowUpWay;
	email: TillSaleFollowUpWay;
	phoneMasked: string | null;
	emailMasked: string | null;
};

/**
 * ONE send again (D-W62-E8): by SMS or email to the recipient the receipt kept (none named here: the server sends to it,
 * the page never holds it) or to the one typed now.
 */
export type TillSaleAgain = {
	method: 'SMS' | 'EMAIL';
	phone?: string;
	email?: string;
};
