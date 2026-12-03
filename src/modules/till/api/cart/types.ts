import type { ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-cart/carts/active?officeId` as the contract writes it: the office's ACTIVE cart, or `null`; it stays in `api/`. */
export type TillActiveCartView = ApiResponseData<'getActiveErpCart', 200>;

/**
 * FACTS of the office's open receipt (D-W61-B6, screen 96 «Ανοιχτή απόδειξη»): the customer's name as the cart froze it
 * (`null`: none chosen, «Ιδιώτης»), the descriptions of its lines in their order, how many lines it holds (D-W61-BB «{ν}
 * είδη»), and its total in cents. Nothing else of the answer is kept — no id, no tax number, no address, phone or email of
 * the customer, no notes (U-169, U-65.6).
 */
export type TillOpenCartFacts = {
	customer: string | null;
	lines: string[];
	count: number;
	totalInCents: number;
};
