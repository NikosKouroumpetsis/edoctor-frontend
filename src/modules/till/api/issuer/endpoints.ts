import { httpSessionGet, httpSessionPatch, httpSessionPost } from '$shared/lib/http';
import {
	mapTillIssuer,
	mapTillRegistryLookup,
	toTillIssuerCreateBody,
	toTillIssuerUpdateBody
} from './map';
import type {
	TillIssuerChange,
	TillIssuerFacts,
	TillIssuerInput,
	TillIssuerReadView,
	TillIssuerView,
	TillRegistryLookup,
	TillRegistryLookupView
} from './types';

export const TILL_ISSUER_PATH = '/erp-issuer/issuer';

/**
 * 🔴 D-W61-46 · U-214 «Συμπλήρωση από το μητρώο της ΑΑΔΕ»: the doctor's own tax number looked up with his stored registry
 * codes — the server writes NOTHING (the page fills its form, the doctor presses «Αποθήκευση»). A refused request (`401`,
 * `403`, `422`, `429`, the network) reaches the caller as every session call's; an answer is always one of the closed list.
 */
export async function lookupTillIssuerRegistry(taxNumber: string): Promise<TillRegistryLookup> {
	return mapTillRegistryLookup(
		await httpSessionPost<TillRegistryLookupView>(`${TILL_ISSUER_PATH}/actions/registry-lookup`, {
			body: { taxNumber }
		})
	);
}

/**
 * 🔴 D-W61-2G (the orchestrator's measure, 27/11 19:58): the issuer of the session's own doctor, with the cookies — `null`
 * while he has none (the server's `200` with `data: null`, «ERP issuer not configured»), `undefined` for an answer that
 * is no root. Nothing in the request names a doctor (the backoffice's `tenantUserId` is never sent).
 */
export async function getTillIssuer(
	signal?: AbortSignal
): Promise<TillIssuerFacts | null | undefined> {
	const view = await httpSessionGet<TillIssuerReadView>(TILL_ISSUER_PATH, { signal });
	if (view === null) return null;
	return mapTillIssuer(view) ?? undefined;
}

/** 🔴 D-W61-22: `POST /erp-issuer/issuer`, the first write (201); the root as the server now keeps it. */
export async function createTillIssuer(input: TillIssuerInput): Promise<TillIssuerFacts | null> {
	return mapTillIssuer(
		await httpSessionPost<TillIssuerView>(TILL_ISSUER_PATH, {
			body: toTillIssuerCreateBody(input)
		})
	);
}

/** 🔴 D-W61-22: `PATCH /erp-issuer/issuer` with ONLY what changed; the root as the server now keeps it. */
export async function updateTillIssuer(change: TillIssuerChange): Promise<TillIssuerFacts | null> {
	return mapTillIssuer(
		await httpSessionPatch<TillIssuerView>(TILL_ISSUER_PATH, {
			body: toTillIssuerUpdateBody(change)
		})
	);
}
