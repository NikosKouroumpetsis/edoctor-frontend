import {
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost
} from '$shared/lib/http';
import type { TillAttentionProvider } from '$modules/till/api/documents';
import {
	mapTillAccountBlock,
	mapTillAccountBlocked,
	mapTillProvider,
	toTillProviderCreateBody,
	toTillProviderUpdateBody
} from './map';
import type {
	TillProviderChange,
	TillProviderFacts,
	TillProviderInput,
	TillProviderReadView,
	TillProviderView,
	TillSettingsBundleView
} from './types';

export const TILL_PROVIDER_PATH = '/erp-financial-settings/doctor/esp-settings';
export const TILL_SETTINGS_BUNDLE_PATH = '/erp-financial-settings/bundle';

/**
 * 🔴 D-W61-B7 (screen 96, `w61-b11` §4): whether the provider's account of the session's own doctor is blocked, read from
 * the bundle of one office (with the cookies; nothing in the request names a doctor) — that flag alone is kept.
 */
/**
 * 🔴 w64-w6c (D-W64-6H): the block of the session's own doctor's account with its reason and since when, from the bundle —
 * of one office (`null`: the doctor's, no office named; the server answers both alike), with the cookies.
 */
export async function getTillAccountBlock(
	officeId: string | null,
	signal?: AbortSignal
): Promise<TillAttentionProvider | null> {
	return mapTillAccountBlock(
		await httpSessionGet<TillSettingsBundleView>(TILL_SETTINGS_BUNDLE_PATH, {
			params: officeId ? { officeId } : {},
			signal
		})
	);
}

export async function getTillAccountBlocked(
	officeId: string,
	signal?: AbortSignal
): Promise<boolean> {
	return mapTillAccountBlocked(
		await httpSessionGet<TillSettingsBundleView>(TILL_SETTINGS_BUNDLE_PATH, {
			params: { officeId },
			signal
		})
	);
}

/**
 * 🔴 D-W61-42: the provider's account of the session's own doctor, with the cookies — `null` while he has none («Χωρίς
 * πάροχο»), `undefined` for an answer that is no account. Nothing in the request names a doctor.
 */
export async function getTillProvider(
	signal?: AbortSignal
): Promise<TillProviderFacts | null | undefined> {
	const view = await httpSessionGet<TillProviderReadView>(TILL_PROVIDER_PATH, { signal });
	if (view === null) return null;
	return mapTillProvider(view) ?? undefined;
}

/**
 * 🔴 D-W61-4F · D-W61-4G «Έλεγχος και αποθήκευση», the first time: `POST` (201) — the server proves the details live
 * before it writes them. The secrets go in this one body and nowhere else: the caller holds them in its form alone.
 */
export async function createTillProvider(
	input: TillProviderInput
): Promise<TillProviderFacts | null> {
	return mapTillProvider(
		await httpSessionPost<TillProviderView>(TILL_PROVIDER_PATH, {
			body: toTillProviderCreateBody(input)
		})
	);
}

/** 🔴 D-W61-4F: «Έλεγχος και αποθήκευση» of a change — `PATCH` with ONLY what was typed. */
export async function updateTillProvider(
	change: TillProviderChange
): Promise<TillProviderFacts | null> {
	return mapTillProvider(
		await httpSessionPatch<TillProviderView>(TILL_PROVIDER_PATH, {
			body: toTillProviderUpdateBody(change)
		})
	);
}

/** 🔴 D-W61-4H «Έλεγχος σύνδεσης»: `POST …/verify` with the body `{}` (the server's schema) — the stored details tried. */
export async function verifyTillProvider(): Promise<TillProviderFacts | null> {
	return mapTillProvider(
		await httpSessionPost<TillProviderView>(`${TILL_PROVIDER_PATH}/verify`, { body: {} })
	);
}

/** 🔴 D-W61-4I · U-255 «Αποσύνδεση παρόχου»: `DELETE` with the body `{}` (without one the server answers 422). */
export async function removeTillProvider(): Promise<void> {
	await httpSessionDelete<TillProviderView>(TILL_PROVIDER_PATH, { body: {} });
}
