import {
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost
} from '$shared/lib/http';
import {
	mapTillBranch,
	mapTillBranchAdded,
	mapTillBranches,
	mapTillHeadquarters,
	toTillBranchCreateBody,
	toTillBranchUpdateBody
} from './map';
import type {
	TillBranchAdded,
	TillBranchChange,
	TillBranchCreatedView,
	TillBranchFacts,
	TillBranchInput,
	TillBranchListView,
	TillBranchView,
	TillHeadquartersFacts,
	TillHeadquartersView
} from './types';

export const TILL_BRANCHES_PATH = '/erp-issuer/branches';
export const TILL_HEADQUARTERS_PATH = '/erp-issuer/headquarters';

/** One office's till, its own address (the office's server id, escaped). */
const branchPath = (officeId: string) => `${TILL_BRANCHES_PATH}/${encodeURIComponent(officeId)}`;

/**
 * 🔴 D-W61-38: the tills of the session's own doctor, with the cookies — one per office that has one (an office without a
 * till has no row). Nothing in the request names a doctor (the backoffice's `tenantUserId` is never sent).
 */
export async function getTillBranches(signal?: AbortSignal): Promise<TillBranchFacts[]> {
	return mapTillBranches(await httpSessionGet<TillBranchListView>(TILL_BRANCHES_PATH, { signal }));
}

/** 🔴 D-W61-3D: the seat and, while its office is gone, the offices that can take it. */
export async function getTillHeadquarters(signal?: AbortSignal): Promise<TillHeadquartersFacts> {
	return mapTillHeadquarters(
		await httpSessionGet<TillHeadquartersView>(TILL_HEADQUARTERS_PATH, { signal })
	);
}

/**
 * 🔴 D-W61-32: «Προσθήκη ταμείου» — `POST /erp-issuer/branches` (201): the office's till and its series in one write; a
 * seat that waits is taken by it (the server's rule).
 */
export async function createTillBranch(input: TillBranchInput): Promise<TillBranchAdded> {
	return mapTillBranchAdded(
		await httpSessionPost<TillBranchCreatedView>(TILL_BRANCHES_PATH, {
			body: toTillBranchCreateBody(input)
		})
	);
}

/** «Αποθήκευση» of an office's till: `PATCH` with ONLY what changed. */
export async function updateTillBranch(
	officeId: string,
	change: TillBranchChange
): Promise<TillBranchFacts | null> {
	return mapTillBranch(
		await httpSessionPatch<TillBranchView>(branchPath(officeId), {
			body: toTillBranchUpdateBody(change)
		})
	);
}

/** 🔴 D-W61-3C «Ορισμός ως έδρα»: `PATCH { isHq: true }` — the seat moves here, every number stays as it is. */
export async function makeTillSeat(officeId: string): Promise<TillBranchFacts | null> {
	return mapTillBranch(
		await httpSessionPatch<TillBranchView>(branchPath(officeId), { body: { isHq: true } })
	);
}

/**
 * 🔴 D-W61-34 · U-255 «Αφαίρεση ταμείου»: `DELETE` with an empty body — the till and the office's carts go; its series,
 * documents and print stations stay.
 */
export async function removeTillBranch(officeId: string): Promise<TillBranchFacts | null> {
	return mapTillBranch(await httpSessionDelete<TillBranchView>(branchPath(officeId), { body: {} }));
}

/** 🔴 D-W61-3D «Ορισμός έδρας»: the waiting seat placed on an office — its number and tax office kept, its series made. */
export async function relocateTillHeadquarters(officeId: string): Promise<TillBranchFacts | null> {
	return mapTillBranch(
		await httpSessionPost<TillBranchView>(`${TILL_HEADQUARTERS_PATH}/actions/relocate`, {
			body: { officeId }
		})
	);
}
