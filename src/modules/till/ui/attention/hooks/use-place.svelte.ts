import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { tillPaymentPlaceQuery, type TillPaymentPlace } from '$modules/till/api/attempts';

/**
 * 🔴 D-W64-7C (screen 136, w64-w7c): where the payment of ONE card opens, read once in the browser for a sale card of 96 /
 * 135 (`attemptId`; `null` reads nothing) — so a payment with no receipt of its own shows «Το παραστατικό» before any
 * press. Until it answers (or when it does not) the card keeps its button.
 */
export function useTillPaymentPlace(attemptId: () => string | null) {
	const read = createQuery(() => ({
		...tillPaymentPlaceQuery(attemptId() ?? ''),
		enabled: browser && attemptId() !== null
	}));
	return {
		get place(): TillPaymentPlace | null {
			return attemptId() === null ? null : (read.data ?? null);
		}
	};
}
