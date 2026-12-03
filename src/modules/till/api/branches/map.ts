import { isUuid } from '$shared/lib/ids';
import type {
	TillBranchAdded,
	TillBranchChange,
	TillBranchCreateBody,
	TillBranchCreatedView,
	TillBranchFacts,
	TillBranchInput,
	TillBranchListView,
	TillBranchUpdateBody,
	TillBranchView,
	TillHeadquartersFacts,
	TillHeadquartersView
} from './types';

// The server's bounds (`erp-issuer` schema and policy, `w61-b3` §2, §4): a number 0–9999, a tax office of 255, a phone of
// 32; the doctor's offices are ten at most, so a longer list is a broken answer, cut here.
const MAX_NUMBER = 9999;
const MAX_TAX_OFFICE = 255;
const MAX_PHONE = 32;
const MAX_ROWS = 50;
const MAX_SERIES = 100;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A trimmed word within its bound, else none. */
function text(value: unknown, max: number): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= max ? read : null;
}

/**
 * 🔴 U-65.6 · D-W61-38: one branch field by field — without an office of the server's ids and a whole number 0–9999 it is
 * no branch (`null`); a tax office past its bound reads as none (`''`, «Λείπει η Δ.Ο.Υ.»), a phone past its bound as none.
 */
export function mapTillBranch(
	view: TillBranchView | TillBranchListView[number] | null | undefined
): TillBranchFacts | null {
	const row = record(view);
	if (!row) return null;
	const officeId = text(row.officeId, 64);
	const number = row.branch;
	if (!officeId || !isUuid(officeId)) return null;
	if (
		typeof number !== 'number' ||
		!Number.isInteger(number) ||
		number < 0 ||
		number > MAX_NUMBER
	) {
		return null;
	}
	return {
		officeId,
		number,
		taxOffice: text(row.taxOffice, MAX_TAX_OFFICE) ?? '',
		seat: row.isHq === true,
		phone: text(row.telephoneNumber, MAX_PHONE),
		officeOpen: row.officeOpen !== false
	};
}

/** 🔴 D-W61-38: the doctor's branches in the server's order (the seat first) — each office once, a broken row none. */
export function mapTillBranches(view: TillBranchListView | null | undefined): TillBranchFacts[] {
	const rows = Array.isArray(view) ? view.slice(0, MAX_ROWS) : [];
	const branches: TillBranchFacts[] = [];
	for (const row of rows) {
		const branch = mapTillBranch(row);
		if (branch && !branches.some((known) => known.officeId === branch.officeId)) {
			branches.push(branch);
		}
	}
	return branches;
}

/** 🔴 D-W61-32: what «Προσθήκη ταμείου» made — the branch and how many series it gave the office (0: it kept its own). */
export function mapTillBranchAdded(
	view: TillBranchCreatedView | null | undefined
): TillBranchAdded {
	const count = record(view)?.createdSeries;
	return {
		branch: mapTillBranch(view),
		createdSeries:
			typeof count === 'number' && Number.isInteger(count) && count >= 0 && count <= MAX_SERIES
				? count
				: 0
	};
}

/**
 * 🔴 D-W61-3D: the seat and what waits for it — `waiting` only with a seat; its candidates are offices of the server's
 * ids, each once (never one the answer names twice or wrongly).
 */
export function mapTillHeadquarters(
	view: TillHeadquartersView | null | undefined
): TillHeadquartersFacts {
	const root = record(view);
	const seat = mapTillBranch(record(root?.headquarters) as TillBranchView | null);
	const waiting = seat !== null && root?.waiting === true;
	const rows = waiting && Array.isArray(root?.candidates) ? root.candidates.slice(0, MAX_ROWS) : [];
	const candidates: string[] = [];
	for (const row of rows) {
		const officeId = text(record(row)?.officeId, 64);
		if (officeId && isUuid(officeId) && !candidates.includes(officeId)) candidates.push(officeId);
	}
	return { seat: seat && waiting ? { ...seat, officeOpen: false } : seat, waiting, candidates };
}

/** 🔴 D-W61-32: «Προσθήκη ταμείου» in the contract's words — the tax office trimmed, an empty phone none. */
export function toTillBranchCreateBody(input: TillBranchInput): TillBranchCreateBody {
	return {
		officeId: input.officeId,
		branch: input.number,
		taxOffice: input.taxOffice.trim(),
		telephoneNumber: input.phone?.trim() || null
	};
}

/** A later write — only the fields the change names (`phone: null` empties it on the server). */
export function toTillBranchUpdateBody(change: TillBranchChange): TillBranchUpdateBody {
	return {
		...(change.number !== undefined ? { branch: change.number } : {}),
		...(change.taxOffice !== undefined ? { taxOffice: change.taxOffice.trim() } : {}),
		...(change.phone !== undefined ? { telephoneNumber: change.phone?.trim() || null } : {})
	};
}
