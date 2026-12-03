import { httpSessionGet } from '$shared/lib/http';
import { mapTillOpenCart } from './map';
import type { TillActiveCartView, TillOpenCartFacts } from './types';

export const TILL_ACTIVE_CART_PATH = '/erp-cart/carts/active';

/**
 * 🔴 D-W61-B6 (screen 96, `w61-b11` §4): the open receipt of one office of the session's own doctor, with the cookies —
 * `null` while there is none. A read only: nothing in the request names a doctor, nothing is written (D-W61-B5).
 */
export async function getTillOpenCart(
	officeId: string,
	signal?: AbortSignal
): Promise<TillOpenCartFacts | null> {
	return mapTillOpenCart(
		await httpSessionGet<TillActiveCartView>(TILL_ACTIVE_CART_PATH, {
			params: { officeId },
			signal
		})
	);
}
