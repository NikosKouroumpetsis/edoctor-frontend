import { isUuid } from '$shared/lib/ids';
import {
	DOCTOR_INSURER_ID_PATTERN,
	DOCTOR_INSURER_LIMIT,
	DOCTOR_OFFICE_LIMIT
} from '$modules/doctor-dashboard/config';
import type { DoctorInsurerFacts, DoctorInsurerGroup, DoctorInsurerOptionFacts } from './types';

// Long enough for any name or long name of the catalogue, short enough that a broken answer cannot grow a page.
const MAX_TEXT = 120;
// The catalogue holds 17 insurers; a far longer answer is a broken one, cut here.
const MAX_OPTIONS = 100;
const GROUPS: readonly DoctorInsurerGroup[] = ['PUBLIC_FUND', 'PRIVATE'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string | null =>
	typeof value === 'string' && value.trim() && value.trim().length <= MAX_TEXT
		? value.trim()
		: null;
const idOf = (value: unknown): string | null =>
	typeof value === 'string' && DOCTOR_INSURER_ID_PATTERN.test(value) ? value : null;
const groupOf = (value: unknown): DoctorInsurerGroup | null =>
	GROUPS.find((group) => group === value) ?? null;

/** One line of the catalogue read field by field, or `null`: an id of the server's shape, a name, a known group. */
function option(view: unknown): DoctorInsurerOptionFacts | null {
	if (!isRecord(view)) return null;
	const id = idOf(view.id);
	const name = text(view.name);
	const group = groupOf(view.group);
	const normalized = text(view.normalized);
	if (!id || !name || !group || !normalized) return null;
	const description = view.description === null ? null : text(view.description);
	if (view.description !== null && description === null) return null;
	return { id, name, group, description, normalized };
}

/**
 * 🔴 D-W53-51 / 58 · U-65.6: the catalogue of insurers in the server's order (the 6 public funds, then the 11 private
 * insurers), each line read field by field — its id, its name, its group, its long name, and the name as a search
 * reads it. An answer that is no list is `null`, a failed read; a line that is no line of the catalogue, or an id met
 * twice, is left out — it cannot be picked; the list is cut at its bound.
 */
export function mapDoctorInsurerOptions(view: unknown): DoctorInsurerOptionFacts[] | null {
	if (!Array.isArray(view)) return null;
	const options: DoctorInsurerOptionFacts[] = [];
	for (const entry of view.slice(0, MAX_OPTIONS)) {
		const line = option(entry);
		if (!line || options.some((known) => known.id === line.id)) continue;
		options.push(line);
	}
	return options;
}

/** The offices of one insurer: server ids, each once, at most as many as a doctor holds; `null` for anything else. */
function officesOf(value: unknown): string[] | null {
	if (value === undefined) return [];
	if (!Array.isArray(value) || value.length > DOCTOR_OFFICE_LIMIT) return null;
	const ids: string[] = [];
	for (const entry of value) {
		if (typeof entry !== 'string' || !isUuid(entry)) return null;
		if (ids.some((id) => id.toLowerCase() === entry.toLowerCase())) return null;
		ids.push(entry);
	}
	return ids;
}

/**
 * 🔴 D-W53-53 / 58 · U-65.6: the insurers of the doctor in the catalogue's order, each read field by field — its id and
 * its offices (`[]` every office). A save sends the WHOLE set, so an insurer is never dropped in silence: an answer that
 * is no list, holds a line that is no insurer, one twice, an office out of shape or more than the catalogue holds is
 * `null`, a failed read. Nothing else of a row leaves `api/` (its name is the catalogue's, in the page's language).
 */
export function mapDoctorInsurers(view: unknown): DoctorInsurerFacts[] | null {
	if (!Array.isArray(view) || view.length > DOCTOR_INSURER_LIMIT) return null;
	const insurers: DoctorInsurerFacts[] = [];
	for (const entry of view) {
		if (!isRecord(entry)) return null;
		const id = idOf(entry.id);
		const officeIds = officesOf(entry.officeIds);
		if (!id || !officeIds || insurers.some((known) => known.id === id)) return null;
		insurers.push({ id, officeIds });
	}
	return insurers;
}
