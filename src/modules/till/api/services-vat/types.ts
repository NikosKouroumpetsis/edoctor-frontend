import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-item/items/defaults` as the contract writes it; it stays inside `api/`. */
export type TillServicesVatView = ApiResponseData<'getErpItemDefaults', 200>;

/** `PUT /erp-item/items/defaults` as the contract answers it; it stays inside `api/`. */
export type TillServicesVatChangeView = ApiResponseData<'putErpItemDefaults', 200>;

/** The body of the write, the contract's own. */
export type TillServicesVatBody = ApiRequestBody<'putErpItemDefaults'>;

/**
 * FACTS of «ΦΠΑ στις υπηρεσίες σας» (U-253, D-W61-25): whether every new service starts without VAT (article 22: 0 % with
 * a reason) or with the standard 24 %, whether that is the doctor's own choice (else the law of his profession), and how
 * many of his active services carry exactly that VAT now — the «{ν}» of «Αλλαγή και στις {ν} υπηρεσίες που έχω ήδη».
 */
export type TillServicesVatFacts = {
	exempt: boolean;
	chosenByDoctor: boolean;
	servicesOnDefault: number;
};

/** The answer of a write: the same facts as the server now keeps them, and how many services moved with it. */
export type TillServicesVatChangeFacts = TillServicesVatFacts & { changedItems: number };

/** 🔴 D-W61-22: a write — the choice, and `applyToExistingServices` ONLY when the doctor ticked the box. */
export type TillServicesVatChange = { exempt: boolean; applyToExistingServices: boolean };
