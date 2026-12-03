import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-issuer/issuer` as the contract writes it: the root, or `null` while the doctor has none; it stays in `api/`. */
export type TillIssuerReadView = ApiResponseData<'getErpIssuer', 200>;

/** `POST` / `PATCH /erp-issuer/issuer` as the contract answers them; they stay inside `api/`. */
export type TillIssuerView = ApiResponseData<'createErpIssuer', 201>;

/** The bodies of the two writes, the contract's own (never `others`, never a `tenantUserId`). */
export type TillIssuerCreateBody = ApiRequestBody<'createErpIssuer'>;
export type TillIssuerUpdateBody = ApiRequestBody<'updateErpIssuer'>;

/**
 * «Ειδικό καθεστώς ΦΠΑ» (U-253.1): «Κανένα» (`standard`), «Μειωμένοι συντελεστές» (`reduced`), «Απαλλαγή από ΦΠΑ σε όλα»
 * (`zero`) — the issuer's `vatCategory`, the contract's own enum.
 */
export type TillVatRegime = TillIssuerView['vatCategory'];

/**
 * FACTS of the issuer's root (D-W61-2G, screen 99): what every receipt carries as its issuer — the business name, the tax
 * number (its digits), the activity, the special VAT regime and the business's phone (`null` none). Nothing else of the
 * answer is kept (no id, no `others`, no dates; U-65.6).
 */
export type TillIssuerFacts = {
	businessName: string;
	taxNumber: string;
	activity: string;
	regime: TillVatRegime;
	phone: string | null;
	/**
	 * 🔴 D-W61-47 (screen 101, M6): «Δ.Ο.Υ.» as the AADE registry gave it with the last «Συμπλήρωση από το μητρώο» that was
	 * saved — there only when the server keeps one; «Έδρα και ιατρεία» starts the first till from it (D-W61-4L).
	 */
	registryTaxOffice?: string;
};

/** 🔴 D-W61-22: the first write of the root — every field (D-W61-4K: the registry's tax office when it came). */
export type TillIssuerInput = TillIssuerFacts;

/** 🔴 D-W61-22: a later write — ONLY the fields that changed (`phone: null` empties it). */
export type TillIssuerChange = Partial<TillIssuerFacts>;

/** `POST /erp-issuer/issuer/actions/registry-lookup` as the contract answers it; it stays inside `api/`. */
export type TillRegistryLookupView = ApiResponseData<'lookupErpIssuerRegistry', 200>;

/**
 * 🔴 D-W61-46 · D-W61-4K: what the AADE registry said of the doctor's own tax number, a CLOSED list (the server's codes,
 * never its words) — `found` with the business's name, activity and tax office as declared (each `null` when the registry
 * gave none); `missing` no registry codes stored («Προσθήκη κωδικών»); `refused` the stored codes are no longer accepted;
 * `not-found` no active business with it; `unavailable` anything else (a limit, a block, the network, an answer of no use).
 */
export type TillRegistryLookup =
	| {
			kind: 'found';
			businessName: string | null;
			activity: string | null;
			taxOffice: string | null;
	  }
	| { kind: 'missing' }
	| { kind: 'refused' }
	| { kind: 'not-found' }
	| { kind: 'unavailable' };
