import { m } from '$paraglide/messages.js';
import { formatPostalCode } from '$shared/lib/address-search';
import { matchesSearch, searchWords } from '$shared/lib/text';
import type {
	DoctorInsurerGroup,
	DoctorInsurerOptionFacts,
	DoctorInsurersFailure
} from '$modules/doctor-dashboard/api/insurers';
import type { DoctorOfficeCardFacts } from '$modules/doctor-dashboard/api/offices';
import { doctorOfficeTitle } from '$modules/doctor-dashboard/lib/offices';

type Locale = 'el' | 'en';

/**
 * One insurer of the page's choice (screen 88, D-W53-58): the catalogue's id and the offices it holds at, in the
 * offices' order — `[]` every office of the doctor, one added later included (the server's own meaning, D-W53-54).
 */
export type DoctorInsurerChoice = { id: string; officeIds: string[] };

/**
 * 🔴 D-W53-55 (mirrored before a save): a choice as it can be sent now — only ids the catalogue still holds, each with
 * only the offices the doctor still has; an insurer that held ONLY at offices that are gone goes with them (else it
 * would hold everywhere). In the catalogue's order.
 */
export function keepDoctorInsurers(
	choice: readonly DoctorInsurerChoice[],
	catalogueIds: readonly string[],
	officeIds: readonly string[]
): DoctorInsurerChoice[] {
	return catalogueIds.flatMap((id) => {
		const entry = choice.find((item) => item.id === id);
		if (!entry) return [];
		const kept = entry.officeIds.filter((office) => officeIds.includes(office));
		return entry.officeIds.length > 0 && kept.length === 0 ? [] : [{ id, officeIds: kept }];
	});
}

/** 🔴 D-W53-58: a press on a row — a chosen insurer goes out; another comes in at every office (`[]`, U-234.2). */
export function toggleDoctorInsurer(
	choice: readonly DoctorInsurerChoice[],
	id: string
): DoctorInsurerChoice[] {
	return choice.some((entry) => entry.id === id)
		? choice.filter((entry) => entry.id !== id)
		: [...choice, { id, officeIds: [] }];
}

/**
 * 🔴 D-W53-58 (`sw.js` `fo-wok`): «Εντάξει» of «Σε ποια ιατρεία;» — the insurer holds at the offices picked, in the
 * offices' order; all of them is every office (`[]`, D-W53-54). An insurer that is not chosen is left as it is.
 */
export function setDoctorInsurerOffices(
	choice: readonly DoctorInsurerChoice[],
	id: string,
	picked: readonly string[],
	officeIds: readonly string[]
): DoctorInsurerChoice[] {
	const ordered = officeIds.filter((office) => picked.includes(office));
	const kept = ordered.length === officeIds.length ? [] : ordered;
	return choice.map((entry) => (entry.id === id ? { id, officeIds: kept } : entry));
}

/** The offices «Σε ποια ιατρεία;» opens with: those of the insurer, or every office when it holds at all of them. */
export function doctorInsurerOfficesOf(
	entry: DoctorInsurerChoice,
	officeIds: readonly string[]
): string[] {
	return entry.officeIds.length === 0
		? [...officeIds]
		: officeIds.filter((office) => entry.officeIds.includes(office));
}

/** A press on an office of «Σε ποια ιατρεία;»: out, or in. Nothing is sent. */
export function toggleDoctorInsurerOffice(picked: readonly string[], officeId: string): string[] {
	return picked.includes(officeId)
		? picked.filter((office) => office !== officeId)
		: [...picked, officeId];
}

/** Whether two choices hold the same insurers, each at the same offices, in any order («Αποθήκευση» waits for one). */
export function sameDoctorInsurers(
	one: readonly DoctorInsurerChoice[],
	other: readonly DoctorInsurerChoice[]
): boolean {
	const sameOffices = (a: readonly string[], b: readonly string[]) =>
		a.length === b.length && a.every((office) => b.includes(office));
	return (
		one.length === other.length &&
		one.every((entry) => {
			const match = other.find((item) => item.id === entry.id);
			return match !== undefined && sameOffices(entry.officeIds, match.officeIds);
		})
	);
}

/** One row of the page: the catalogue's line, its long name under it, and whether «Σε ποια ιατρεία» stands under it. */
export type DoctorInsurerRow = { value: string; label: string; detail?: string; followed: boolean };

/** A group of rows under its heading: «Οι φορείς σας», «ΕΟΠΥΥ και ταμεία», «Ιδιωτικές ασφαλιστικές». */
export type DoctorInsurerRowGroup = {
	id: 'yours' | DoctorInsurerGroup;
	title: string;
	rows: DoctorInsurerRow[];
};

/**
 * What the page draws. Without words in the search (`lists`): the groups. With words (`search`): ONE list without a
 * heading, and — when it finds no insurer — the words that say so.
 */
export type DoctorInsurerPick =
	| { kind: 'lists'; groups: DoctorInsurerRowGroup[] }
	| { kind: 'search'; found: DoctorInsurerRow[]; none: string | null };

const GROUPS: readonly DoctorInsurerGroup[] = ['PUBLIC_FUND', 'PRIVATE'];

function groupTitle(group: DoctorInsurerGroup, locale: Locale): string {
	return group === 'PUBLIC_FUND'
		? m.doctor_insurers_group_public({}, { locale })
		: m.doctor_insurers_group_private({}, { locale });
}

/**
 * 🔴 D-W53-58 · U-234.1 · U-112 (`sw.js` `foBody`, `88-insurers/shots/m-full.png`, `m-find.png`): the catalogue as rows
 * with ticks, in its order.
 * - No words: «Οι φορείς σας» — the insurers of `top`, the doctor's own as the page opened — which KEEP their place while
 *   the page is open, ticked or not; under them «ΕΟΠΥΥ και ταμεία» and «Ιδιωτικές ασφαλιστικές» with every other one. A
 *   group without a row is not drawn.
 * - Words: ONE list — every insurer whose name or long name holds every word, whatever the accents and the case («allianz»
 *   and «πιστη» both find «Allianz Ευρωπαϊκή Πίστη»), the chosen ones with their tick among them; `none` «Κανένας φορέας
 *   με «…».» when they find none.
 * - With two offices or more (`many`), a chosen row is `followed` by «Σε όλα τα ιατρεία» / «Μόνο: …» (U-234.2).
 */
export function buildDoctorInsurerPick(input: {
	catalogue: readonly DoctorInsurerOptionFacts[];
	top: readonly string[];
	chosen: readonly string[];
	query: string;
	many: boolean;
	locale: Locale;
}): DoctorInsurerPick {
	const { catalogue, top, chosen, query, many, locale } = input;
	const row = (line: DoctorInsurerOptionFacts): DoctorInsurerRow => ({
		value: line.id,
		label: line.name,
		...(line.description ? { detail: line.description } : {}),
		followed: many && chosen.includes(line.id)
	});
	const words = searchWords(query);
	if (words.length > 0) {
		const found = catalogue.filter((line) =>
			matchesSearch(`${line.normalized} ${line.name} ${line.description ?? ''}`, words)
		);
		return {
			kind: 'search',
			found: found.map(row),
			none:
				found.length === 0 ? m.doctor_insurers_no_match({ query: query.trim() }, { locale }) : null
		};
	}
	const yours: DoctorInsurerRowGroup = {
		id: 'yours',
		title: m.doctor_insurers_yours({}, { locale }),
		rows: catalogue.filter((line) => top.includes(line.id)).map(row)
	};
	const rest = GROUPS.map(
		(group): DoctorInsurerRowGroup => ({
			id: group,
			title: groupTitle(group, locale),
			rows: catalogue.filter((line) => line.group === group && !top.includes(line.id)).map(row)
		})
	);
	return { kind: 'lists', groups: [yours, ...rest].filter((group) => group.rows.length > 0) };
}

/**
 * 🔴 D-W53-58 (`sw.js` `foWhereLine`): under a chosen insurer with two offices or more — «Σε όλα τα ιατρεία» when it
 * holds at every office (or at all of them by name), else «Μόνο: Λεωφ. Κηφισίας 120, Πατησίων 45» (the offices' titles,
 * in their order).
 */
export function doctorInsurerWhereText(
	entry: DoctorInsurerChoice,
	offices: readonly DoctorOfficeCardFacts[],
	locale: Locale
): string {
	const named = offices.filter((office) => entry.officeIds.includes(office.id));
	return entry.officeIds.length === 0 || named.length === offices.length
		? m.doctor_insurers_all_offices({}, { locale })
		: m.doctor_insurers_only_offices(
				{ offices: named.map((office) => doctorOfficeTitle(office)).join(', ') },
				{ locale }
			);
}

/** One office of «Σε ποια ιατρεία;»: its id, its title, the postal code and the town under it («115 26 Αθήνα»). */
export type DoctorInsurerOfficeRow = { value: string; label: string; detail?: string };

/** 🔴 D-W53-58 (`sw.js` `foSheet`): the offices of «Σε ποια ιατρεία;» as rows with ticks, in their order (U-112). */
export function buildDoctorInsurerOfficeRows(
	offices: readonly DoctorOfficeCardFacts[]
): DoctorInsurerOfficeRow[] {
	return offices.map((office) => {
		const town = [formatPostalCode(office.postalCode), office.city].filter(Boolean).join(' ');
		return {
			value: office.id,
			label: doctorOfficeTitle(office),
			...(town ? { detail: town } : {})
		};
	});
}

/**
 * 🔴 U-140 (`88-insurers.html` «Νέα κείμενα»): the page's line — with two offices or more it says that each insurer
 * may hold at some of them (U-234.2); with one, only the first sentence (`88-insurers/shots/m-one.png`).
 */
export function doctorInsurersLead(officeCount: number, locale: Locale): string {
	return officeCount > 1
		? m.doctor_insurers_lead_offices({}, { locale })
		: m.doctor_insurers_lead({}, { locale });
}

/** 🔴 U-140: «Διαλέξατε 1 φορέα.» / «Διαλέξατε 3 φορείς.» / «Κανένας φορέας: οι ασθενείς σας κλείνουν μόνο ιδιωτικό ραντεβού.» */
export function doctorInsurersCountText(count: number, locale: Locale): string {
	if (count === 0) return m.doctor_insurers_count_none({}, { locale });
	return count === 1
		? m.doctor_insurers_count_one({}, { locale })
		: m.doctor_insurers_count_other({ count }, { locale });
}

/**
 * 🔴 D-W53-54: the page's words for a save the server refused — a catalogue that no longer holds an id says so (the page
 * reads it again); too many writes; anything else — a set out of shape, an office no longer the doctor's (both read
 * again), the connection — that the change was not saved (the sentences of screen 80). `session` has no words: the
 * session's own page takes over.
 */
export function doctorInsurersFailureText(
	failure: Exclude<DoctorInsurersFailure, 'session'>,
	locale: Locale
): string {
	const options = { locale };
	switch (failure) {
		case 'not-in-catalogue':
			return m.doctor_my_specializations_error_changed({}, options);
		case 'rate-limited':
			return m.doctor_reason_rate_limited({}, options);
		case 'invalid':
		case 'forbidden':
		case 'unknown':
			return m.doctor_my_specializations_error_failed({}, options);
	}
}
