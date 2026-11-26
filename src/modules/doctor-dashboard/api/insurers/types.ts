import type { ApiResponseData } from '$shared/lib/api-client';

/** `GET /doctor/profile/insurers/options` as the contract writes it (D-W53-51 / 53); it stays inside `api/`. */
export type DoctorInsurerOptionsView = ApiResponseData<'listDoctorInsurerOptions', 200>;

/** `GET` and `PUT /doctor/profile/insurers` as the contract writes them (D-W53-53 / 54); they stay inside `api/`. */
export type DoctorInsurersView = ApiResponseData<'listDoctorInsurers', 200>;

/** The two groups of the catalogue (D-W53-51): «ΕΟΠΥΥ και ταμεία» and «Ιδιωτικές ασφαλιστικές». */
export type DoctorInsurerGroup = 'PUBLIC_FUND' | 'PRIVATE';

/**
 * FACTS of one line of the catalogue of insurers (screen 88, D-W53-51): its stable id, its name in the page's language
 * as the server wrote it (never a name of the client's), its group, the long name where the catalogue has one (only
 * EOPYY's «Εθνικός Οργανισμός Παροχής Υπηρεσιών Υγείας»), and the name as a search reads it — lower case, without
 * accents (`normalized`).
 */
export type DoctorInsurerOptionFacts = {
	id: string;
	name: string;
	group: DoctorInsurerGroup;
	description: string | null;
	normalized: string;
};

/**
 * FACTS of one insurer of the doctor (D-W53-53): the catalogue's id and the offices it holds at, in the offices' order —
 * `[]` every office of the doctor, one added later included. Its name is the catalogue's (the page's language).
 */
export type DoctorInsurerFacts = {
	id: string;
	officeIds: string[];
};

/**
 * Why the server refused a save of the insurers (`w53-b3` §7.5): the session ended; a set out of shape (`invalid`: the
 * page never sends one — its own state is stale); an id the catalogue no longer holds (`not-in-catalogue`: read it
 * again); an office that is no longer the doctor's or no licence (`forbidden`: the offices are read again); too many
 * writes; else nobody decided.
 */
export type DoctorInsurersFailure =
	| 'session'
	| 'invalid'
	| 'not-in-catalogue'
	| 'forbidden'
	| 'rate-limited'
	| 'unknown';
