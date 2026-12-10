import type { QueryClient } from '@tanstack/svelte-query';
import { tillQueryKeys } from '$modules/till/api/keys';

/**
 * 🔴 D-W62-38 (card w62-w3 §1): what a write of a WebECR terminal makes old — 121's lists and the terminal's own page
 * (`terminals()`), 120's menus with their `configured` and their line (`paymentMethods()`), and the till's readiness (96 /
 * 98, `readiness()`), read now; then the screen's (the doctor's readiness).
 */
export async function refreshAfterWebEcrWrite(
	client: QueryClient,
	onWrite?: () => void
): Promise<void> {
	await Promise.all([
		client.invalidateQueries({ queryKey: tillQueryKeys.terminals() }),
		client.invalidateQueries({ queryKey: tillQueryKeys.paymentMethods() }),
		client.invalidateQueries({ queryKey: tillQueryKeys.readiness() })
	]);
	onWrite?.();
}
