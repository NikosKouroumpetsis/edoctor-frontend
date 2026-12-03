import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-issuer/branches` as the contract writes it: one row per office with a till; it stays in `api/`. */
export type TillBranchListView = ApiResponseData<'listErpIssuerBranches', 200>;

/** One branch as `PATCH` / `DELETE` / `relocate` answer it; it stays in `api/`. */
export type TillBranchView = ApiResponseData<'updateErpIssuerBranch', 200>;

/** «Προσθήκη ταμείου» as the `POST` answers it (the branch and how many series it made); it stays in `api/`. */
export type TillBranchCreatedView = ApiResponseData<'createErpIssuerBranch', 201>;

/** `GET /erp-issuer/headquarters`: the seat, whether it waits for an office, the offices that can take it. */
export type TillHeadquartersView = ApiResponseData<'getErpIssuerHeadquarters', 200>;

/** The bodies of the writes, the contract's own (never `others`, never a `tenantUserId`). */
export type TillBranchCreateBody = ApiRequestBody<'createErpIssuerBranch'>;
export type TillBranchUpdateBody = ApiRequestBody<'updateErpIssuerBranch'>;

/**
 * FACTS of one office's till (D-W61-38, screen 100): the office it is of, «Αριθμός εγκατάστασης» (0–9999), «Δ.Ο.Υ.» (`''`
 * for an old row without one: «Λείπει η Δ.Ο.Υ.»), whether it is the seat at AADE, the phone on its receipts (`null` none:
 * the business's), and whether its office is still the doctor's (`false` only for a seat that waits for an office).
 * Nothing else of the answer is kept (no id, no `others`, no dates; U-65.6).
 */
export type TillBranchFacts = {
	officeId: string;
	number: number;
	taxOffice: string;
	seat: boolean;
	phone: string | null;
	officeOpen: boolean;
};

/**
 * 🔴 D-W61-3D: the seat and what waits for it — its branch (`null`: no till anywhere yet), whether its office was deleted
 * (`waiting`: no receipts until another office takes it) and, while it waits, the offices that can take it (their ids).
 */
export type TillHeadquartersFacts = {
	seat: TillBranchFacts | null;
	waiting: boolean;
	candidates: string[];
};

/** 🔴 D-W61-32: «Προσθήκη ταμείου» — the office, its number, its tax office, its phone (`null`: the business's). */
export type TillBranchInput = {
	officeId: string;
	number: number;
	taxOffice: string;
	phone: string | null;
};

/** A later write of one office's till — ONLY what changed (`phone: null` empties it). */
export type TillBranchChange = Partial<{ number: number; taxOffice: string; phone: string | null }>;

/** 🔴 D-W61-32: what «Προσθήκη ταμείου» made — the branch as kept (`null` for an answer that is none) and its new series. */
export type TillBranchAdded = { branch: TillBranchFacts | null; createdSeries: number };
