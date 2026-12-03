import {
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost
} from '$shared/lib/http';
import { mapTillRegistry, toTillRegistryCreateBody, toTillRegistryUpdateBody } from './map';
import type {
	TillRegistryChange,
	TillRegistryFacts,
	TillRegistryInput,
	TillRegistryReadView,
	TillRegistryView
} from './types';

export const TILL_REGISTRY_PATH = '/erp-financial-settings/doctor/gsis-settings';

/**
 * The registry's codes of the session's own doctor, with the cookies — `null` while there are none («Δεν έχουν οριστεί ·
 * προαιρετικοί»), `undefined` for an answer that is no row.
 */
export async function getTillRegistry(
	signal?: AbortSignal
): Promise<TillRegistryFacts | null | undefined> {
	const view = await httpSessionGet<TillRegistryReadView>(TILL_REGISTRY_PATH, { signal });
	if (view === null) return null;
	return mapTillRegistry(view) ?? undefined;
}

/**
 * 🔴 D-W61-44 · D-W61-4G «Έλεγχος και αποθήκευση», the first time: `POST` (201) — the server tries the pair at the registry
 * before it writes it. The password goes in this one body and nowhere else.
 */
export async function createTillRegistry(
	input: TillRegistryInput
): Promise<TillRegistryFacts | null> {
	return mapTillRegistry(
		await httpSessionPost<TillRegistryView>(TILL_REGISTRY_PATH, {
			body: toTillRegistryCreateBody(input)
		})
	);
}

/** 🔴 D-W61-44: a change — `PATCH` with ONLY what was typed (the server tries it with the stored rest). */
export async function updateTillRegistry(
	change: TillRegistryChange
): Promise<TillRegistryFacts | null> {
	return mapTillRegistry(
		await httpSessionPatch<TillRegistryView>(TILL_REGISTRY_PATH, {
			body: toTillRegistryUpdateBody(change)
		})
	);
}

/** 🔴 D-W61-4I · U-255 «Διαγραφή κωδικών»: `DELETE` with the body `{}` (the server's schema). */
export async function removeTillRegistry(): Promise<void> {
	await httpSessionDelete<TillRegistryView>(TILL_REGISTRY_PATH, { body: {} });
}
