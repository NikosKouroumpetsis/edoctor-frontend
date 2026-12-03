import { httpSessionGet, httpSessionPut } from '$shared/lib/http';
import { mapTillServicesVat, mapTillServicesVatChange, toTillServicesVatBody } from './map';
import type {
	TillServicesVatChange,
	TillServicesVatChangeFacts,
	TillServicesVatChangeView,
	TillServicesVatFacts,
	TillServicesVatView
} from './types';

export const TILL_SERVICES_VAT_PATH = '/erp-item/items/defaults';

/** D-W61-25: the VAT of the session's own doctor's services (with the cookies); `null` for an answer that is no pair. */
export async function getTillServicesVat(
	signal?: AbortSignal
): Promise<TillServicesVatFacts | null> {
	return mapTillServicesVat(
		await httpSessionGet<TillServicesVatView>(TILL_SERVICES_VAT_PATH, { signal })
	);
}

/**
 * 🔴 D-W61-22 / 25: `PUT /erp-item/items/defaults` — the doctor's choice, and with the box his active services of the
 * outgoing VAT moved to the new one in the same transaction (the server's; goods never). The facts it now keeps.
 */
export async function setTillServicesVat(
	change: TillServicesVatChange
): Promise<TillServicesVatChangeFacts | null> {
	return mapTillServicesVatChange(
		await httpSessionPut<TillServicesVatChangeView>(TILL_SERVICES_VAT_PATH, {
			body: toTillServicesVatBody(change)
		})
	);
}
