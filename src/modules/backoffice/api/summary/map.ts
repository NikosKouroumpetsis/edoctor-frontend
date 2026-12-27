import { mapStaffDoctorRows } from '$modules/backoffice/api/doctors';
import type { StaffSummary, StaffSummaryGroup } from './types';

/** The rows one card shows; more is no answer of the contract's. */
const MAX_ROWS = 3;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** One card, or `null` when the answer names no count: «nothing waits» is only ever said by the server. */
function mapGroup(value: unknown): StaffSummaryGroup | null {
	const group = record(value);
	const count = group?.count;
	if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) return null;
	const items = mapStaffDoctorRows(group?.items).slice(0, MAX_ROWS);
	return { count: Math.max(count, items.length), items };
}

/** 🔴 U-65.6: the answer as facts; `null` when either of the two cannot be read, so the page says that it failed. */
export function mapStaffSummary(value: unknown): StaffSummary | null {
	const summary = record(value);
	const waiting = mapGroup(summary?.waiting);
	const expiring = mapGroup(summary?.expiring);
	return waiting && expiring ? { waiting, expiring } : null;
}
