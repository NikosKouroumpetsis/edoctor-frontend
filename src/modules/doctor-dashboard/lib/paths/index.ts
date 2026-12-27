import type { ReadonlyURLSearchParams } from '$app/state';
import { isUuid } from '$shared/lib/ids';
import type {
	DoctorCalendarReturnCode,
	DoctorCalendarSyncProvider
} from '$modules/doctor-dashboard/api/calendar-sync';
import type { DoctorCredentialKind } from '$modules/doctor-dashboard/api/credentials';

/**
 * 🔴 D-W51-16 (D-W51-01: the web takes the application's names): the doctor's dashboard — «Σήμερα» at `/doctor`, «Μενού»
 * at `/doctor/menu` (below 744 a tab of its own, from 744 the same page in the middle and its rows in the ☰).
 */
export const doctorTodayPath = '/doctor';
export const doctorMenuPath = '/doctor/menu';

/**
 * 🔴 D-W51-31 (screen 67, the application's `/doctor/appointments`): «Ραντεβού», the doctor's whole book — opened from
 * «Όλα τα ραντεβού» of «Σήμερα», a page under the tab «Σήμερα» (U-81.2: as the application's, inside its tab).
 */
export const doctorAppointmentsPath = '/doctor/appointments';

/**
 * 🔴 D-W51-31: «Σήμερα» of the bar and of the capsule is the current tab on its own page and on every page under
 * «Ραντεβού» (a prefix rule: `/doctor/appointments` and what is under it, never a look-alike word).
 */
export function isDoctorTodayTab(basePath: string): boolean {
	return (
		basePath === doctorTodayPath ||
		basePath === doctorAppointmentsPath ||
		basePath.startsWith(`${doctorAppointmentsPath}/`)
	);
}

/**
 * 🔴 D-W51-36 (screen 68, the application's `/doctor/appointments/<id>`): one appointment of the doctor — from 1128
 * beside the list of 67, below it a page of its own.
 */
export function doctorAppointmentPath(appointmentId: string): string {
	return `${doctorAppointmentsPath}/${encodeURIComponent(appointmentId)}`;
}

/**
 * 🔴 D-W51-46 · D-W51-51 · D-W51-52 · D-W51-62 (screens 69, 70 and 71, the application's
 * `/doctor/appointments/<id>/reject|cancel|time|services|correction`): what one appointment of the doctor opens as a
 * screen of its own (U-102) — the refusal of a request, the cancellation of an appointment, «Αλλαγή ώρας», «Υπηρεσίες
 * και κόστος», «Διόρθωση έκβασης»; the closed list.
 */
export type DoctorAppointmentStep = 'reject' | 'cancel' | 'time' | 'services' | 'correction';

const STEPS: readonly DoctorAppointmentStep[] = [
	'reject',
	'cancel',
	'time',
	'services',
	'correction'
];

/** Screen 69's two steps (D-W51-46): the refusal of a request and the cancellation of an appointment, with a reason. */
export type DoctorReasonStep = Extract<DoctorAppointmentStep, 'reject' | 'cancel'>;

/** Whether a step is one of screen 69's (else screen 70's «Αλλαγή ώρας» or «Υπηρεσίες και κόστος»). */
export function isDoctorReasonStep(step: DoctorAppointmentStep): step is DoctorReasonStep {
	return step === 'reject' || step === 'cancel';
}

/** 🔴 D-W51-46 · D-W51-51 · D-W51-62: `/doctor/appointments/<id>/<step>` — from 1128 beside the list of 67, below it alone. */
export function doctorAppointmentStepPath(
	appointmentId: string,
	step: DoctorAppointmentStep
): string {
	return `${doctorAppointmentPath(appointmentId)}/${step}`;
}

/**
 * 🔴 D-W51-69 (screen 72, the application's `/doctor/appointments/new`): «Νέο ραντεβού» — from «Ραντεβού» beside the
 * list from 1128, from «Σήμερα» a page in the middle (`?from=today`), below 744 over the tabs.
 */
export const doctorNewAppointmentPath = `${doctorAppointmentsPath}/new`;

/** The word of the address that names screen 72 (never an appointment's id: those are the server's uuids). */
const NEW_WORD = 'new';

/**
 * 🔴 D-W51-46 · D-W51-62 · D-W51-69 · U-81.2: whether `basePath` (the path without the language) is a step screen of an
 * appointment (screens 69, 70, 71) or «Νέο ραντεβού» (screen 72) — pushed over the tabs below 744, as the application's
 * (`m-reject.png`, `m-move.png`, `m-fix.png`, `m-search.png`: no capsule, its own bar at the bottom).
 */
export function isDoctorAppointmentStepPage(basePath: string): boolean {
	const prefix = `${doctorAppointmentsPath}/`;
	if (!basePath.startsWith(prefix)) return false;
	if (basePath === doctorNewAppointmentPath) return true;
	const [appointmentId, step, ...deeper] = basePath.slice(prefix.length).split('/');
	return (
		deeper.length === 0 &&
		isUuid(appointmentId ?? '') &&
		STEPS.some((candidate) => candidate === step)
	);
}

/** Screen 67's three pills (D-W51-29): «Αιτήματα» · «Επερχόμενα» · «Ιστορικό». */
export type DoctorAppointmentsTab = 'requests' | 'upcoming' | 'history';

const TABS: readonly DoctorAppointmentsTab[] = ['requests', 'upcoming', 'history'];

/**
 * What `/doctor/appointments/[...path]` shows: the list, or one appointment (`/<id>`, screen 68, D-W51-36) and what it
 * opens (`/<id>/reject|cancel|time|services|correction`, screens 69, 70 and 71: `step`, `null` for the appointment
 * itself) — each with the list's
 * pill (`?tab=`, «Επερχόμενα» by default, as the prototype opens it from «Όλα τα ραντεβού») and office (`?office=<id>`,
 * none for every office), so the list beside the appointment (and its «‹» below 1128) keeps both.
 */
export type DoctorAppointmentsAddress =
	| { view: 'list'; tab: DoctorAppointmentsTab; officeId: string | null }
	| {
			view: 'appointment';
			appointmentId: string;
			step: DoctorAppointmentStep | null;
			tab: DoctorAppointmentsTab;
			officeId: string | null;
	  }
	| {
			view: 'new';
			/** 🔴 D-W51-69: the patient already chosen (`?kind=&id=`, from screen 73's «Νέο ραντεβού»), else none. */
			patient: DoctorNewAppointmentPatientKey | null;
			/** Where it was opened from: «Σήμερα» draws it alone in the middle, «Ραντεβού» beside its list from 1128. */
			from: DoctorNewAppointmentOrigin;
			tab: DoctorAppointmentsTab;
			officeId: string | null;
	  };

/** A patient of the doctor by its key, as `?kind=&id=` names it (the closed words of `searchDoctorPatients`). */
export type DoctorNewAppointmentPatientKey = {
	kind: 'account' | 'relative' | 'record';
	id: string;
};

/**
 * 🔴 D-W51-69 · D-W51-73: where screen 72 opens from — «Ραντεβού» (`list`, by default), «Σήμερα» (`today`, `?from=today`)
 * or a patient's card of screen 73 (`patient`, `?from=patient` with the patient's `?kind=&id=`): from the last two it is
 * a page alone in the middle, and its «‹» leads back where it came from. 🔴 D-W53-84: and «Ημερολόγιο» (`calendar`, its
 * own address `/doctor/calendar/new`), alone in the middle too, with the day chosen.
 */
export type DoctorNewAppointmentOrigin = 'list' | 'today' | 'patient' | 'calendar';

const PATIENT_KINDS: readonly DoctorNewAppointmentPatientKey['kind'][] = [
	'account',
	'relative',
	'record'
];

/** `?kind=&id=` read against the closed words and a server id; anything else is no patient chosen. */
function readNewAppointmentPatient(
	search: ReadonlyURLSearchParams
): DoctorNewAppointmentPatientKey | null {
	const kind = PATIENT_KINDS.find((candidate) => candidate === search.get('kind'));
	const id = search.get('id');
	return kind && id && isUuid(id) ? { kind, id } : null;
}

/**
 * 🔴 D-W51-31 · D-W51-36 · D-W51-46 · D-W51-51 · D-W51-62 · D-W51-69 / U-65.6: the route's rest read against a closed list
 * — `''` is the list, `new` screen 72 (`?kind=&id=` a patient chosen, `?from=today` from «Σήμερα»), `<id>` (a server id)
 * the appointment, `<id>/reject|cancel|time|services|correction` its five step screens; anything else (another word, a
 * slash, one level deeper, an id that is not the server's) is `undefined`, a 404. The pill is one of the three words
 * (any other reads «Επερχόμενα»), the office a server id (anything else reads every office): fixed words and ids,
 * never a person's fact.
 */
export function readDoctorAppointmentsAddress(
	rest: string | undefined,
	search: ReadonlyURLSearchParams
): DoctorAppointmentsAddress | undefined {
	const tab = TABS.find((candidate) => candidate === search.get('tab')) ?? 'upcoming';
	const office = search.get('office');
	const officeId = office && isUuid(office) ? office : null;
	if (!rest) return { view: 'list', tab, officeId };
	if (rest === NEW_WORD) {
		const patient = readNewAppointmentPatient(search);
		const from = search.get('from');
		return {
			view: 'new',
			patient,
			from: from === 'today' ? 'today' : from === 'patient' && patient ? 'patient' : 'list',
			tab,
			officeId
		};
	}
	const [appointmentId = '', step, ...deeper] = rest.split('/');
	if (!isUuid(appointmentId) || deeper.length > 0) return undefined;
	if (step === undefined) return { view: 'appointment', appointmentId, step: null, tab, officeId };
	const known = STEPS.find((candidate) => candidate === step);
	return known ? { view: 'appointment', appointmentId, step: known, tab, officeId } : undefined;
}

/**
 * The list's search (`?tab=…&office=…`) after `/doctor/appointments` in the page's language (the patient's
 * `APPOINTMENTS_HISTORY_SEARCH` way: the path is resolved, the search follows it): the default pill and every office
 * leave the address bare.
 */
export function doctorAppointmentsSearch(
	tab: DoctorAppointmentsTab,
	officeId: string | null
): string {
	const search = new URLSearchParams();
	if (tab !== 'upcoming') search.set('tab', tab);
	if (officeId) search.set('office', officeId);
	const query = search.toString();
	return query ? `?${query}` : '';
}

/**
 * 🔴 D-W51-18 (§1.2: no row leads to a void): what the doctor's frame opens in 5.1 — «Μηνύματα» the doctor's own messages
 * since step 10 (D-W51-85, the end of the transition: `/doctor/messages`), «Ειδοποιήσεις» the doctor's own list since
 * step 11 (D-W51-89, screen 75, the end of the transition: `/doctor/notifications`), «Ρυθμίσεις λογαριασμού» the shared
 * screen 57, the Help Centre, the doctors' terms (the legal page `doctor-marketplace-terms`), the patient's home.
 */
export const doctorFramePaths = {
	messages: '/doctor/messages',
	notifications: '/doctor/notifications',
	accountSettings: '/profile/account-settings',
	help: '/help',
	terms: '/legal/doctor-marketplace-terms',
	home: '/'
} as const;

/**
 * 🔴 D-W51-69: the search after `/doctor/appointments/new` — from «Σήμερα» `?from=today`, from «Ραντεβού» the list's pill
 * and office (its list stays beside it), and a chosen patient (`?kind=&id=`, step 9's «Νέο ραντεβού» of screen 73).
 */
export function doctorNewAppointmentSearch(input: {
	from: DoctorNewAppointmentOrigin;
	tab?: DoctorAppointmentsTab;
	officeId?: string | null;
	patient?: DoctorNewAppointmentPatientKey | null;
}): string {
	const search = new URLSearchParams();
	if (input.from === 'today') search.set('from', 'today');
	else if (input.from === 'patient') search.set('from', 'patient');
	else {
		if (input.tab && input.tab !== 'upcoming') search.set('tab', input.tab);
		if (input.officeId) search.set('office', input.officeId);
	}
	if (input.patient) {
		search.set('kind', input.patient.kind);
		search.set('id', input.patient.id);
	}
	const query = search.toString();
	return query ? `?${query}` : '';
}

/**
 * 🔴 D-W51-73 (screen 73, the application's `/doctor/patients`): «Οι ασθενείς μου» — the list, from the row of the
 * doctor's «Μενού»; a page under the tab «Μενού» (U-81.2: as the application's, inside its tab). 🔴 D-W62-44 (wave 6.2,
 * screen 118, U-287): the page is «Πελατολόγιο», this address its pill «Ασθενείς».
 */
export const doctorPatientsPath = '/doctor/patients';

/**
 * 🔴 D-W62-45 · D-W62-47 (screen 118, U-286 / U-287): «Πελατολόγιο» at its pill «Επιχειρήσεις» — the businesses the doctor
 * invoices, with a licence of the till only (the till's licence alone has this page and not the patients'); also the door
 * of «Ρυθμίσεις ταμείου» (D-W62-46). 🔴 D-W62-58 (screen 119): a business's own pages are under it.
 */
export const doctorPatientsBusinessesPath = `${doctorPatientsPath}/businesses`;

// 🔴 D-W62-58: the word of «Νέος πελάτης» under the businesses (never a server id: an id is a uuid).
const NEW_BUSINESS = 'new';

/** 🔴 D-W62-58 (screen 119): «Νέος πελάτης» — `/doctor/patients/businesses/new`. */
export const doctorPatientsNewBusinessPath = `${doctorPatientsBusinessesPath}/${NEW_BUSINESS}`;

/** 🔴 D-W62-58 (screen 119): a page of change of a business's card (U-102: a page) — «Επικοινωνία», «Στοιχεία τιμολογίου». */
export type DoctorBusinessStep = 'contact' | 'edit';

const BUSINESS_STEPS: readonly DoctorBusinessStep[] = ['contact', 'edit'];

/** 🔴 D-W62-58: `/doctor/patients/businesses/<traderId>` — from 1128 beside the list, below it a page of its own. */
export function doctorPatientsBusinessPath(traderId: string): string {
	return `${doctorPatientsBusinessesPath}/${encodeURIComponent(traderId)}`;
}

/** 🔴 D-W62-58: `/doctor/patients/businesses/<traderId>/contact|edit` — beside the list from 1128, below it alone. */
export function doctorPatientsBusinessStepPath(traderId: string, step: DoctorBusinessStep): string {
	return `${doctorPatientsBusinessPath(traderId)}/${step}`;
}

/** 🔴 D-W51-63: the key of one patient of the doctor — an account, a relative, the doctor's own record — by a server id. */
export type DoctorPatientAddressKey = DoctorNewAppointmentPatientKey;

/** 🔴 D-W51-76 · U-198.2: what a record's card opens as a screen of its own (U-102): «Στοιχεία ασθενή», the join. */
export type DoctorPatientStep = 'edit' | 'merge';

const PATIENT_STEPS: readonly DoctorPatientStep[] = ['edit', 'merge'];

/** 🔴 D-W51-73: `/doctor/patients/<kind>/<id>` — from 1128 beside the list, below it a page of its own. */
export function doctorPatientPath(key: DoctorPatientAddressKey): string {
	return `${doctorPatientsPath}/${key.kind}/${encodeURIComponent(key.id)}`;
}

/** 🔴 D-W51-76 · U-198.2: `/doctor/patients/record/<id>/edit|merge` — beside the list from 1128, below it alone. */
export function doctorPatientStepPath(
	key: DoctorPatientAddressKey,
	step: DoctorPatientStep
): string {
	return `${doctorPatientPath(key)}/${step}`;
}

/**
 * What `/doctor/patients/[...path]` shows: the list, or one patient's card (screen 73) and what a record's card opens; 🔴
 * D-W62-47 (screen 118) or the businesses of «Πελατολόγιο».
 */
export type DoctorPatientsAddress =
	| { view: 'list' }
	| { view: 'card'; key: DoctorPatientAddressKey; step: DoctorPatientStep | null }
	| { view: 'businesses' }
	| { view: 'business'; traderId: string; step: DoctorBusinessStep | null }
	| { view: 'new-business' };

// 🔴 D-W62-47: the one word of the businesses under `/doctor/patients`.
const BUSINESSES = 'businesses';

/**
 * 🔴 D-W62-58 / U-65.6: the rest under `businesses/` read against a closed list — `new`, `<traderId>` (a server id), its
 * `contact` / `edit`; anything else (another word, a slash more, an id that is not the server's) is `undefined`.
 */
function readBusinessAddress(rest: string): DoctorPatientsAddress | undefined {
	const [first = '', step, ...deeper] = rest.split('/');
	if (deeper.length > 0) return undefined;
	if (first === NEW_BUSINESS) return step === undefined ? { view: 'new-business' } : undefined;
	if (!isUuid(first)) return undefined;
	if (step === undefined) return { view: 'business', traderId: first, step: null };
	const known = BUSINESS_STEPS.find((candidate) => candidate === step);
	return known ? { view: 'business', traderId: first, step: known } : undefined;
}

/**
 * 🔴 D-W51-73 / U-65.6: the route's rest read against a closed list — `''` the list, `<kind>/<id>` a card (`kind` one of
 * `account | relative | record`, `id` a server id), `record/<id>/edit|merge` the two screens of a record; 🔴 D-W62-47
 * (screen 118) `businesses` alone, the businesses; 🔴 D-W62-58 (screen 119) `businesses/new`, `businesses/<traderId>` and its
 * `contact` / `edit`; anything else (another word, a step of an account or a relative, a slash more, an id that is not
 * the server's) is `undefined`, a 404.
 */
export function readDoctorPatientsAddress(
	rest: string | undefined
): DoctorPatientsAddress | undefined {
	if (!rest) return { view: 'list' };
	if (rest === BUSINESSES) return { view: 'businesses' };
	if (rest.startsWith(`${BUSINESSES}/`))
		return readBusinessAddress(rest.slice(BUSINESSES.length + 1));
	const [kindWord, id = '', step, ...deeper] = rest.split('/');
	const kind = PATIENT_KINDS.find((candidate) => candidate === kindWord);
	if (!kind || !isUuid(id) || deeper.length > 0) return undefined;
	if (step === undefined) return { view: 'card', key: { kind, id }, step: null };
	const known = PATIENT_STEPS.find((candidate) => candidate === step);
	return known && kind === 'record' ? { view: 'card', key: { kind, id }, step: known } : undefined;
}

/**
 * 🔴 D-W52-22 · D-W52-23 (screen 77, the application's «Το προφίλ μου» inside the tab «Μενού»): the page of the first row
 * of the doctor's «Μενού», and 🔴 D-W52-26 «Δείτε πώς σας βλέπουν», a page of its own (U-102: never a window). A closed
 * list: each section's own page (screens 78–83) adds its address with its card.
 */
export const doctorProfilePath = '/doctor/profile';
export const doctorProfilePreviewPath = '/doctor/profile/preview';

/**
 * 🔴 D-W52-41 (screen 78, the settings' way: `/profile/account-settings/<section>`): «Φωτογραφίες», the first section of
 * «Το προφίλ μου» with a page — from 950 beside the list of 77, below it a page of its own.
 */
export const doctorProfilePhotosPath = `${doctorProfilePath}/photos`;

/**
 * 🔴 D-W52-49 (screen 79, as the photos' page): «Όνομα και περιγραφή», read only — from 950 beside the list of 77, below
 * it a page of its own.
 */
export const doctorProfileAboutPath = `${doctorProfilePath}/about`;

/** The word of the address that names the choice of the specializations (D-W52-59). */
const SPECIALIZATIONS_WORD = 'specializations';

/**
 * 🔴 D-W52-59 (screen 80, as the photos' page): «Ειδικότητα και εξειδικεύσεις» — from 950 beside the list of 77, below
 * it a page of its own; and the choice of the specializations, a page of its own under it (U-102: never a window).
 */
export const doctorProfileSpecialtyPath = `${doctorProfilePath}/specialty`;
export const doctorProfileSpecializationsPath = `${doctorProfileSpecialtyPath}/${SPECIALIZATIONS_WORD}`;

/**
 * 🔴 D-W52-63 (screen 81, as the photos' page): «Βιογραφικό» — from 950 beside the list of 77, below it a page of its
 * own.
 */
export const doctorProfileCvPath = `${doctorProfilePath}/cv`;

/** The words of the address that name the three groups of the biography, and a row that does not exist yet. */
const CV_GROUP_WORDS: Record<DoctorCredentialKind, string> = {
	STUDY: 'studies',
	WORK: 'experience',
	CONFERENCE: 'conferences'
};
const CV_NEW_WORD = 'new';
const cvKindOf = (word: string | undefined): DoctorCredentialKind | undefined =>
	(Object.keys(CV_GROUP_WORDS) as DoctorCredentialKind[]).find(
		(kind) => CV_GROUP_WORDS[kind] === word
	);

/**
 * 🔴 D-W52-63 (U-102: a page, never a window): ONE row of the biography — `/doctor/profile/cv/<group>/<id>` the row the
 * server keeps under `id`, `/doctor/profile/cv/<group>/new` («Προσθήκη», `id` `null`) a row that does not exist yet.
 */
export function doctorProfileCvItemPath(kind: DoctorCredentialKind, id: string | null): string {
	return `${doctorProfileCvPath}/${CV_GROUP_WORDS[kind]}/${id === null ? CV_NEW_WORD : encodeURIComponent(id)}`;
}

/** The words of the address that name the two pages under screen 82 (D-W52-69 / 70). */
const SPOKEN_WORD = 'spoken';
const NETWORKS_WORD = 'networks';

/**
 * 🔴 D-W52-69 / 70 (screen 82, as the photos' page): «Γλώσσες και κοινωνικά δίκτυα» — from 950 beside the list of 77,
 * below it a page of its own; and under it two pages of their own (U-102: never a window): the choice of the languages
 * the doctor speaks, and the four links.
 */
export const doctorProfileLanguagesPath = `${doctorProfilePath}/languages`;
export const doctorProfileSpokenLanguagesPath = `${doctorProfileLanguagesPath}/${SPOKEN_WORD}`;
export const doctorProfileNetworksPath = `${doctorProfileLanguagesPath}/${NETWORKS_WORD}`;

/** The word of the address that names «Νέα υπηρεσία», the catalogue of the specialty (D-W52-81). */
const NEW_SERVICE_WORD = 'new';

/**
 * 🔴 D-W52-81 / 82 (screen 83, as the photos' page): «Υπηρεσίες και τιμές» — from 950 beside the list of 77, below it a
 * page of its own; under it, each a page of its own (U-102: never a window), ONE service of the doctor
 * (`/doctor/profile/services/<id>`), «Νέα υπηρεσία» (`…/services/new`, the catalogue of the specialty) and the page of a
 * new one of the catalogue (`…/services/new/<serviceId>`).
 */
export const doctorProfileServicesPath = `${doctorProfilePath}/services`;
export const doctorProfileNewServicePath = `${doctorProfileServicesPath}/${NEW_SERVICE_WORD}`;

/** 🔴 D-W52-82: the page of ONE service of the doctor — its server id. */
export function doctorProfileServicePath(id: string): string {
	return `${doctorProfileServicesPath}/${encodeURIComponent(id)}`;
}

/** 🔴 D-W52-82: the page of a NEW service — the catalogue's id of the service picked in «Νέα υπηρεσία». */
export function doctorProfileNewServiceItemPath(serviceId: string): string {
	return `${doctorProfileNewServicePath}/${encodeURIComponent(serviceId)}`;
}

/** The word of the address that names «Προσαρμογή» of one photo (D-W52-40). */
const CROP_WORD = 'crop';

/** 🔴 D-W52-40 (U-102: a page, never a window): «Προσαρμογή» of one photo — `/doctor/profile/photos/<id>/crop`. */
export function doctorProfilePhotoCropPath(imageId: string): string {
	return `${doctorProfilePhotosPath}/${encodeURIComponent(imageId)}/${CROP_WORD}`;
}

/**
 * What `/doctor/profile/[...path]` shows: the list of «Το προφίλ μου» (from 950 with its first section beside it), or
 * one section — «Φωτογραφίες», with the photo whose «Προσαρμογή» is open (`cropId`, `null` for the grid), «Όνομα
 * και περιγραφή» (D-W52-49), «Ειδικότητα και εξειδικεύσεις» (D-W52-59; `pick`: the choice of the specializations), or
 * «Βιογραφικό» (D-W52-63; `item`: the one row whose page is open — its group and its id, `null` for a new one), or
 * «Γλώσσες και κοινωνικά δίκτυα» (D-W52-69 / 70; `page`: `spoken` the choice of the languages, `networks` the four
 * links, `null` screen 82 itself), or «Υπηρεσίες και τιμές» (D-W52-81 / 82; `page`: one service, «Νέα υπηρεσία» or a
 * new one, `null` screen 83 itself).
 */
export type DoctorProfileAddress =
	| { section: null }
	| { section: 'photos'; cropId: string | null }
	| { section: 'about' }
	| { section: 'specialty'; pick: boolean }
	| { section: 'cv'; item: { kind: DoctorCredentialKind; id: string | null } | null }
	| { section: 'languages'; page: 'spoken' | 'networks' | null }
	| { section: 'services'; page: DoctorServicesPage | null };

/**
 * 🔴 D-W52-81 / 82: a page under «Υπηρεσίες και τιμές» — ONE service of the doctor (`id`), «Νέα υπηρεσία» (the
 * catalogue), or a new one of the catalogue (`serviceId`).
 */
export type DoctorServicesPage =
	| { view: 'service'; id: string }
	| { view: 'catalogue' }
	| { view: 'new'; serviceId: string };

/**
 * 🔴 D-W52-41 / D-W52-49 / D-W52-59 / D-W52-63 / D-W52-69 / D-W52-70 / D-W52-81 / D-W52-82 / U-65.6: the route's rest read against a closed list — `''` the list,
 * `photos` the photos, `photos/<id>/crop` one photo's «Προσαρμογή» (`id` a server id), `about` «Όνομα και περιγραφή»
 * (nothing under it), `specialty` «Ειδικότητα και εξειδικεύσεις» and `specialty/specializations` the choice (nothing
 * else under it), `cv` «Βιογραφικό» and `cv/<group>/<id>` or `cv/<group>/new` one row of it (`group` one of `studies |
 * experience | conferences`, `id` a server id), `languages` «Γλώσσες και κοινωνικά δίκτυα», `languages/spoken` the
 * choice of the languages and `languages/networks` the four links (nothing else under it), `services` «Υπηρεσίες και
 * τιμές» with `services/<id>` one service, `services/new` «Νέα υπηρεσία» and `services/new/<serviceId>` a new one (each
 * id a server id, nothing else under it); anything else (another
 * section's word before its card, a look-alike, a slash more, an id that is not the server's) is `undefined`, a 404.
 * `preview` is a route of its own.
 */
export function readDoctorProfileAddress(
	rest: string | undefined
): DoctorProfileAddress | undefined {
	if (!rest) return { section: null };
	const [section, imageId, step, ...deeper] = rest.split('/');
	if (section === 'about') return imageId === undefined ? { section: 'about' } : undefined;
	if (section === 'cv') {
		if (imageId === undefined) return { section: 'cv', item: null };
		const kind = cvKindOf(imageId);
		if (!kind || step === undefined || deeper.length > 0) return undefined;
		if (step === CV_NEW_WORD) return { section: 'cv', item: { kind, id: null } };
		return isUuid(step) ? { section: 'cv', item: { kind, id: step } } : undefined;
	}
	if (section === 'services') {
		if (imageId === undefined) return { section: 'services', page: null };
		if (deeper.length > 0) return undefined;
		if (imageId === NEW_SERVICE_WORD) {
			if (step === undefined) return { section: 'services', page: { view: 'catalogue' } };
			return isUuid(step)
				? { section: 'services', page: { view: 'new', serviceId: step } }
				: undefined;
		}
		return step === undefined && isUuid(imageId)
			? { section: 'services', page: { view: 'service', id: imageId } }
			: undefined;
	}
	if (section === 'languages') {
		if (imageId === undefined) return { section: 'languages', page: null };
		if (step !== undefined) return undefined;
		if (imageId === SPOKEN_WORD) return { section: 'languages', page: 'spoken' };
		return imageId === NETWORKS_WORD ? { section: 'languages', page: 'networks' } : undefined;
	}
	if (section === 'specialty') {
		if (imageId === undefined) return { section: 'specialty', pick: false };
		return imageId === SPECIALIZATIONS_WORD && step === undefined
			? { section: 'specialty', pick: true }
			: undefined;
	}
	if (section !== 'photos' || deeper.length > 0) return undefined;
	if (imageId === undefined) return { section: 'photos', cropId: null };
	return step === CROP_WORD && isUuid(imageId) ? { section: 'photos', cropId: imageId } : undefined;
}

/**
 * 🔴 D-W52-91 (screen 84, the application's «Κριτικές» inside the tab «Μενού»): the doctor's reviews — a row of «Μενού»,
 * the target of «Νέα κριτική» and of the row of 68 (`?review=<id>`: the list goes to that review); 🔴 D-W52-92 the
 * reply to one review and its report, each a page of its own (U-102: never a window).
 */
export const doctorReviewsPath = '/doctor/reviews';

/** The words of the address that name the two pages of one review (D-W52-92). */
const REVIEW_STEPS = ['reply', 'report'] as const;
export type DoctorReviewStep = (typeof REVIEW_STEPS)[number];

/** 🔴 D-W52-92: `/doctor/reviews/<id>/reply|report` — the reply to one review and its report. */
export function doctorReviewStepPath(ratingId: string, step: DoctorReviewStep): string {
	return `${doctorReviewsPath}/${encodeURIComponent(ratingId)}/${step}`;
}

/** The two choices of the list (U-218.1), as the address names them: every review, or those without a reply. */
export type DoctorReviewsChoice = 'all' | 'unanswered';
const UNANSWERED_WORD = 'unanswered';

/**
 * What `/doctor/reviews/[...path]` shows: the list with its choice (`?filter=unanswered`, «Όλες» by default) and the
 * review it goes to (`?review=<id>`, a server id, else none), or the page of one review (its reply or its report).
 */
export type DoctorReviewsAddress =
	| { view: 'list'; filter: DoctorReviewsChoice; reviewId: string | null }
	| { view: DoctorReviewStep; reviewId: string };

/**
 * 🔴 D-W52-91 / 92 · U-65.6: the route's rest read against a closed list — `''` the list (`?filter=` one word, any other
 * reads «Όλες»; `?review=` a server id, any other reads none), `<id>/reply` and `<id>/report` the two pages of one review
 * (`id` a server id); anything else (another word, a slash more, an id that is not the server's) is `undefined`, a 404.
 */
export function readDoctorReviewsAddress(
	rest: string | undefined,
	search: ReadonlyURLSearchParams
): DoctorReviewsAddress | undefined {
	if (!rest) {
		const review = search.get('review');
		return {
			view: 'list',
			filter: search.get('filter') === UNANSWERED_WORD ? 'unanswered' : 'all',
			reviewId: review && isUuid(review) ? review : null
		};
	}
	const [reviewId = '', step, ...deeper] = rest.split('/');
	if (!isUuid(reviewId) || deeper.length > 0) return undefined;
	const known = REVIEW_STEPS.find((candidate) => candidate === step);
	return known ? { view: known, reviewId } : undefined;
}

/** The list's search after `/doctor/reviews` (the path resolved, the search after it): «Όλες» and no review leave it bare. */
export function doctorReviewsSearch(input: {
	filter?: DoctorReviewsChoice;
	reviewId?: string | null;
}): string {
	const search = new URLSearchParams();
	if (input.filter === 'unanswered') search.set('filter', UNANSWERED_WORD);
	if (input.reviewId) search.set('review', input.reviewId);
	const query = search.toString();
	return query ? `?${query}` : '';
}

/** The address of the reviews a path under `/doctor/reviews/` names, `undefined` for any other path. */
function reviewsAddressOf(basePath: string): DoctorReviewsAddress | undefined {
	return basePath.startsWith(`${doctorReviewsPath}/`)
		? readDoctorReviewsAddress(basePath.slice(doctorReviewsPath.length + 1), new URLSearchParams())
		: undefined;
}

/**
 * 🔴 D-W52-92 · U-81.2: the reply to a review and its report are pushed over the tabs below 744 (their own «Άκυρο ·
 * Αποστολή» at the bottom); the list of screen 84 keeps the capsule (`84-reviews/shots/m-full.png`).
 */
export function isDoctorReviewStepPage(basePath: string): boolean {
	return reviewsAddressOf(basePath) !== undefined;
}

/**
 * 🔴 D-W52-102 / 103 (screen 85, the application's «Τα άρθρα μου» inside the tab «Μενού»): the doctor's articles — a row
 * of «Μενού» and the target of «Το άρθρο σας δημοσιεύτηκε / δεν δημοσιεύτηκε»; «Νέο άρθρο» and one article, each a
 * page of its own (U-102: never a window).
 */
export const doctorArticlesPath = '/doctor/articles';
const NEW_ARTICLE_WORD = 'new';
export const doctorNewArticlePath = `${doctorArticlesPath}/${NEW_ARTICLE_WORD}`;

/** 🔴 D-W52-103: `/doctor/articles/<id>` — one article of the doctor, its page and its text. */
export function doctorArticlePath(articleId: string): string {
	return `${doctorArticlesPath}/${encodeURIComponent(articleId)}`;
}

/** What `/doctor/articles/[...path]` shows: the list, «Νέο άρθρο», or one article by the server's id. */
export type DoctorArticlesAddress =
	| { view: 'list' }
	| { view: 'new' }
	| { view: 'article'; articleId: string };

/**
 * 🔴 D-W52-102 / 103 · U-65.6: the route's rest read against a closed list — `''` the list, `new` a new article, a
 * server id one article; anything else (another word, a slash more, an id that is not the server's) is `undefined`, a
 * 404.
 */
export function readDoctorArticlesAddress(
	rest: string | undefined
): DoctorArticlesAddress | undefined {
	if (!rest) return { view: 'list' };
	const [first = '', ...deeper] = rest.split('/');
	if (deeper.length > 0) return undefined;
	if (first === NEW_ARTICLE_WORD) return { view: 'new' };
	return isUuid(first) ? { view: 'article', articleId: first } : undefined;
}

/** The address of the articles a path under `/doctor/articles/` names, `undefined` for any other path. */
function articlesAddressOf(basePath: string): DoctorArticlesAddress | undefined {
	return basePath.startsWith(`${doctorArticlesPath}/`)
		? readDoctorArticlesAddress(basePath.slice(doctorArticlesPath.length + 1))
		: undefined;
}

/**
 * 🔴 D-W52-103 · U-81.2: «Νέο άρθρο» and one article are pushed over the tabs below 744 (their own «Άκυρο · Αποστολή
 * για έλεγχο» at the bottom); the list of screen 85 keeps the capsule (`85-articles/shots/m-full.png`).
 */
export function isDoctorArticlePage(basePath: string): boolean {
	return articlesAddressOf(basePath) !== undefined;
}

/**
 * 🔴 D-W53-02 · D-W53-21 (wave 5.3, the application's «Ρυθμίσεις ιατρείου» inside the tab «Μενού»): the page of the
 * practice's settings — a row of the doctor's «Μενού» and of the ☰, and the target of the footnotes of 77 and 78. Its
 * sections join it one screen at a time (D-W45-02): since screen 86 «Ιατρεία» (`/doctor/practice-settings/offices`)
 * and the three steps of «Νέο ιατρείο» (`…/offices/new`, `…/offices/new/confirm`, `…/offices/new/pin`), each a page of
 * its own (U-102: never a window); since screen 88 «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» (`…/insurers`).
 */
export const doctorPracticeSettingsPath = '/doctor/practice-settings';
const OFFICES_WORD = 'offices';
const NEW_OFFICE_WORD = 'new';
export const doctorOfficesPath = `${doctorPracticeSettingsPath}/${OFFICES_WORD}`;
export const doctorNewOfficePath = `${doctorOfficesPath}/${NEW_OFFICE_WORD}`;

/** 🔴 D-W53-22: the three steps of «Νέο ιατρείο» — the address, its confirmation, the pin (the registration's, U-109). */
export type DoctorNewOfficeStep = 'find' | 'confirm' | 'pin';
const NEW_OFFICE_STEP_WORDS: Record<Exclude<DoctorNewOfficeStep, 'find'>, string> = {
	confirm: 'confirm',
	pin: 'pin'
};

/** `/doctor/practice-settings/offices/new[/confirm|/pin]`: one step of «Νέο ιατρείο». */
export function doctorNewOfficeStepPath(step: DoctorNewOfficeStep): string {
	return step === 'find'
		? doctorNewOfficePath
		: `${doctorNewOfficePath}/${NEW_OFFICE_STEP_WORDS[step]}`;
}

/**
 * 🔴 D-W53-39 · D-W53-40 (screen 87, «Το ιατρείο»): the pages under ONE office, each a page of its own (U-102) —
 * «Φωτογραφίες» (`photos`, with the photo whose «Προσαρμογή» is open: `cropId`), the three steps of «Διεύθυνση» (`address`:
 * the confirmation first, `search` «Αναζήτηση άλλης διεύθυνσης», `pin`), «Πώς θα σας βρουν» (`reach`), «Παροχές»
 * (`amenities`) and «Πληρωμές» (`payments`).
 */
export type DoctorOfficePage =
	| { view: 'photos'; cropId: string | null }
	| { view: 'address'; step: DoctorOfficeAddressStep }
	| { view: 'reach' }
	| { view: 'amenities' }
	| { view: 'payments' };

/** The three steps of the address of an office: the confirmation (where it opens), the search, the pin. */
export type DoctorOfficeAddressStep = 'confirm' | 'find' | 'pin';

const OFFICE_PAGE_WORDS = {
	photos: 'photos',
	address: 'address',
	reach: 'reach',
	amenities: 'amenities',
	payments: 'payments'
} as const;
const OFFICE_ADDRESS_STEP_WORDS: Record<Exclude<DoctorOfficeAddressStep, 'confirm'>, string> = {
	find: 'search',
	pin: 'pin'
};

/** 🔴 D-W53-40: `/doctor/practice-settings/offices/<id>` — one office of the doctor's, its server id. */
export function doctorOfficePath(officeId: string): string {
	return `${doctorOfficesPath}/${encodeURIComponent(officeId)}`;
}

/** 🔴 D-W53-39: a page under one office — `…/offices/<id>/photos|address|reach|amenities|payments` and their own. */
export function doctorOfficePagePath(officeId: string, page: DoctorOfficePage): string {
	const office = doctorOfficePath(officeId);
	const word = OFFICE_PAGE_WORDS[page.view];
	if (page.view === 'photos' && page.cropId !== null) {
		return `${office}/${word}/${encodeURIComponent(page.cropId)}/${CROP_WORD}`;
	}
	if (page.view === 'address' && page.step !== 'confirm') {
		return `${office}/${word}/${OFFICE_ADDRESS_STEP_WORDS[page.step]}`;
	}
	return `${office}/${word}`;
}

/**
 * 🔴 D-W53-57 / 58 (screen 88, U-234): «Ασφαλιστικοί φορείς και ΕΟΠΥΥ», the section's own page — nothing under it:
 * 🔴 D-W53-59 «Σε ποια ιατρεία;» is the prototype's sheet / window over it, never an address.
 */
const INSURERS_WORD = 'insurers';
export const doctorInsurersPath = `${doctorPracticeSettingsPath}/${INSURERS_WORD}`;

/**
 * 🔴 D-W53-67 / 68 (screen 89, U-235): «Ώρες διαθεσιμότητας», the FIRST section — `…/hours` (the main office's hours) and
 * `…/hours/<officeId>` (one office's: the prototype's «Ιατρείο» box changes it), and under an office the pages with «Άκυρο ·
 * Αποθήκευση» (U-102: each a page of its own): a day of the week (`day/<monday…sunday>`), «Μία ημέρα» (`date`, and one
 * date that has a change, `date/<YYYY-MM-DD>`), «Διακοπές» (`vacation`, and one vacation, `vacation/<id>`), «Κάθε πότε
 * ξεκινά ένα ραντεβού» (`step`) and «Περίοδος» (`period`). The office, the appointments left out are windows over them.
 */
const HOURS_WORD = 'hours';
export const doctorHoursPath = `${doctorPracticeSettingsPath}/${HOURS_WORD}`;
const HOURS_WEEKDAYS = [
	'monday',
	'tuesday',
	'wednesday',
	'thursday',
	'friday',
	'saturday',
	'sunday'
] as const;
export type DoctorHoursWeekday = (typeof HOURS_WEEKDAYS)[number];
export type DoctorHoursPage =
	| { view: 'day'; weekday: DoctorHoursWeekday }
	| { view: 'date'; date: string | null }
	| { view: 'vacation'; vacationId: string | null }
	| { view: 'step' }
	| { view: 'period' };
const HOURS_PAGE_WORDS = {
	day: 'day',
	date: 'date',
	vacation: 'vacation',
	step: 'step',
	period: 'period'
} as const;
const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})$/u;

/** A real day of the calendar `YYYY-MM-DD` (`2026-02-31` is none). */
function isCalendarDay(word: string): boolean {
	const match = CALENDAR_DAY.exec(word);
	if (!match) return false;
	const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
	return date.toISOString().slice(0, 10) === word;
}

/** 🔴 D-W53-68: `/doctor/practice-settings/hours/<officeId>` — one office's hours. */
export function doctorHoursOfficePath(officeId: string): string {
	return `${doctorHoursPath}/${encodeURIComponent(officeId)}`;
}

/** 🔴 D-W53-68: a page under one office's hours. */
export function doctorHoursPagePath(officeId: string, page: DoctorHoursPage): string {
	const office = doctorHoursOfficePath(officeId);
	const word = HOURS_PAGE_WORDS[page.view];
	switch (page.view) {
		case 'day':
			return `${office}/${word}/${page.weekday}`;
		case 'date':
			return page.date ? `${office}/${word}/${page.date}` : `${office}/${word}`;
		case 'vacation':
			return page.vacationId
				? `${office}/${word}/${encodeURIComponent(page.vacationId)}`
				: `${office}/${word}`;
		default:
			return `${office}/${word}`;
	}
}

/**
 * 🔴 D-W53-90 (screen 91, U-237): «Ρυθμίσεις κρατήσεων», the THIRD section (`sw.js` `DSET`) — `…/booking` (the hub: the
 * switch, what is missing, the four rules, the mobile) and under it the page of each rule with «Άκυρο · Αποθήκευση»
 * (U-102): «Πώς κλείνονται τα ραντεβού» (`mode`), «Ακύρωση ή αλλαγή από τον ασθενή» (`cancellation`), «Πόσο νωρίτερα
 * κλείνουν» (`notice`), «Πόσο μπροστά κλείνουν» (`horizon`).
 */
const BOOKING_WORD = 'booking';
export const doctorBookingPath = `${doctorPracticeSettingsPath}/${BOOKING_WORD}`;
export const DOCTOR_BOOKING_RULES = ['mode', 'cancellation', 'notice', 'horizon'] as const;
export type DoctorBookingRule = (typeof DOCTOR_BOOKING_RULES)[number];

/** 🔴 D-W53-90: `/doctor/practice-settings/booking/<rule>` — the page of one rule. */
export function doctorBookingRulePath(rule: DoctorBookingRule): string {
	return `${doctorBookingPath}/${rule}`;
}

/**
 * 🔴 D-W53-90 (`sw.js` `bk-hours`): «Ώρες διαθεσιμότητας» opened from «Ρυθμίσεις κρατήσεων» (its «λείπει» of the hours) —
 * `?from=booking`: the hours' «‹» below 950 leads back to it, and every page of the hours' hub keeps the way (the lesson of
 * D-W53-85.9). U-65.6: any other `from` is none.
 */
const BOOKING_RETURN = 'booking';
export function readDoctorBookingReturn(search: ReadonlyURLSearchParams): boolean {
	return search.get('from') === BOOKING_RETURN;
}
export const doctorBookingReturnSearch = `?from=${BOOKING_RETURN}`;

/**
 * 🔴 D-W53-100.1 (screen 92, U-238): «Σύνδεση ημερολογίου», the FOURTH section (`sw.js` `DSET`) — `…/calendar-sync` (the
 * hub: a card for Google Calendar and one for Microsoft Outlook) and under it the two pages of a connection with «Άκυρο ·
 * Αποθήκευση» (U-102): «Ποια ημερολόγια ελέγχουμε» (`<provider>/read`) and «Πού γράφουμε τα ραντεβού» (`<provider>/write`).
 */
const CALENDAR_SYNC_WORD = 'calendar-sync';
export const doctorCalendarSyncPath = `${doctorPracticeSettingsPath}/${CALENDAR_SYNC_WORD}`;
export const DOCTOR_CALENDAR_SYNC_PROVIDERS: readonly DoctorCalendarSyncProvider[] = [
	'google',
	'microsoft'
];
export const DOCTOR_CALENDAR_SYNC_PAGES = ['read', 'write'] as const;
export type DoctorCalendarSyncPage = (typeof DOCTOR_CALENDAR_SYNC_PAGES)[number];
/** 🔴 D-W53-100.6: a page of the choice — whose connection, and which of its two pages. */
export type DoctorCalendarSyncChoice = {
	provider: DoctorCalendarSyncProvider;
	page: DoctorCalendarSyncPage;
};

/** 🔴 D-W53-100.1: `/doctor/practice-settings/calendar-sync/<google|microsoft>/<read|write>` — one page of the choice. */
export function doctorCalendarSyncChoicePath(choice: DoctorCalendarSyncChoice): string {
	return `${doctorCalendarSyncPath}/${choice.provider}/${choice.page}`;
}

/** 🔴 D-W53-100.3: a return from the provider's consent page — what it says, and whose. */
export type DoctorCalendarSyncOutcome = {
	code: DoctorCalendarReturnCode;
	provider: DoctorCalendarSyncProvider;
};
const CALENDAR_SYNC_RETURN_CODES: readonly DoctorCalendarReturnCode[] = [
	'CONNECTED',
	'CONSENT_DENIED',
	'CALENDAR_PROVIDER_NOT_CONFIGURED',
	'EXCHANGE_FAILED'
];
const CALENDAR_SYNC_RETURN_PROVIDERS: Record<string, DoctorCalendarSyncProvider> = {
	GOOGLE: 'google',
	MICROSOFT: 'microsoft'
};

/**
 * 🔴 D-W53-100.3 · U-65.6 (D-W53-97.3: the server's `302` to the hub with `?code=<outcome>&provider=GOOGLE|MICROSOFT`):
 * `null` when the address carries neither word; else what it says — ONLY one `code` of the closed list and one `provider`
 * of the two, anything else (another word, another case, a word twice) an `outcome` of `null`, which shows nothing. The
 * page then takes the words out of the address.
 */
export function readDoctorCalendarSyncReturn(
	search: ReadonlyURLSearchParams
): { outcome: DoctorCalendarSyncOutcome | null } | null {
	const codes = search.getAll('code');
	const providers = search.getAll('provider');
	if (codes.length === 0 && providers.length === 0) return null;
	const code =
		codes.length === 1 ? CALENDAR_SYNC_RETURN_CODES.find((word) => word === codes[0]) : undefined;
	const provider =
		providers.length === 1 && Object.hasOwn(CALENDAR_SYNC_RETURN_PROVIDERS, providers[0])
			? CALENDAR_SYNC_RETURN_PROVIDERS[providers[0]]
			: undefined;
	return { outcome: code && provider ? { code, provider } : null };
}

/**
 * 🔴 D-W53-104.1 (screen 93, U-239): «Ειδοποιήσεις και SMS», the SIXTH section (`sw.js` `DSET`) — `…/notifications` (the
 * page: the doctor's own notifications and the SMS to the patients) and under it «Ιστορικό SMS» (`…/notifications/history`,
 * U-102: a page of its own).
 */
const NOTIFICATIONS_WORD = 'notifications';
const SMS_HISTORY_WORD = 'history';
export const doctorNotificationSettingsPath = `${doctorPracticeSettingsPath}/${NOTIFICATIONS_WORD}`;
export const doctorSmsHistoryPath = `${doctorNotificationSettingsPath}/${SMS_HISTORY_WORD}`;
/** 🔴 D-W53-104.1: the page of «Ειδοποιήσεις και SMS» its address names — the history, or `null` the page itself. */
export type DoctorNotificationSettingsPage = 'history' | null;
/**
 * 🔴 D-W53-104.3: «γράψτε μας» of the packages leads to the Help Centre's contact — its section `#help-contact`
 * (`modules/help/ui/center/page/index.svelte`: «Δεν βρήκατε απάντηση; · Γράψτε μας…»), after `doctorFramePaths.help`.
 */
export const doctorHelpContactHash = '#help-contact';

/**
 * 🔴 D-W53-108.1 (screen 94, U-240): «Λογαριασμός γιατρού», the SEVENTH and last section (`sw.js` `DSET`) — `…/account` (the
 * hub: the licence, «Υπηρεσίες eDoctor», «Στοιχεία») and under it its three pages (U-102: each a page of its own): «Οι
 * άδειές σας» (`licences`), «Email επικοινωνίας» with its step «Επιβεβαίωση email» (`email`), «Ασφάλιση αστικής ευθύνης»
 * (`insurance`).
 */
const ACCOUNT_WORD = 'account';
export const doctorAccountPath = `${doctorPracticeSettingsPath}/${ACCOUNT_WORD}`;
export const DOCTOR_ACCOUNT_PAGES = ['licences', 'email', 'insurance'] as const;
export type DoctorAccountPage = (typeof DOCTOR_ACCOUNT_PAGES)[number];

/** 🔴 D-W53-108.1: `/doctor/practice-settings/account/<licences|email|insurance>` — one page of the account. */
export function doctorAccountPagePath(page: DoctorAccountPage): string {
	return `${doctorAccountPath}/${page}`;
}

/**
 * 🔴 D-W53-108.7: the announced edition of the doctors' terms (`doctorFramePaths.terms` + this search, the legal page's own
 * `?edition=upcoming`) — the text of a new version before the day it is in force, with no «Αποδέχομαι».
 */
export const doctorTermsUpcomingSearch = '?edition=upcoming';

/**
 * 🔴 Wave 6.1 · screens 98 / 99 (D-W61-2H, U-252, U-254): «Ρυθμίσεις ταμείου», the row of the doctor's «Μενού» with the
 * till's licence — the list at `/doctor/till-settings` and each section at an address of its own under it. The paths live
 * here with the doctor's other paths, so the frame and the menu never import the till's module (D-W61-03); the till's
 * sections join one screen at a time (D-W61-08): since screen 99 «Στοιχεία επιχείρησης» (`business`); 🔴 since screen 100
 * (D-W61-39) «Έδρα και ιατρεία» (`offices`); 🔴 since screen 101 (D-W61-4D) «Σύνδεση με τον πάροχο» (`provider`); 🔴 since
 * screen 102 (D-W61-59) «Σειρές παραστατικών» (`series`), 🔴 since screen 103 (D-W61-69) with the pages under it; 🔴 since
 * screen 104 (D-W61-78) «Είδη και τιμές» (`items`), 🔴 since screen 105 (D-W61-87) with the pages under it; 🔴 since screen
 * 120 (D-W62-14, wave 6.2) «Τρόποι πληρωμής» (`pay`); 🔴 since screen 121 (D-W62-2D) «Τερματικά καρτών» (`terminals`); 🔴
 * since screen 124 (D-W63-11, wave 6.3) «Συσκευές και εκτυπωτές» (`devices`); 🔴 since screen 127 (D-W63-40) «Εμφάνιση
 * απόδειξης» (`look`); 🔴 since screen 128 (D-W63-58) «Αποστολή με email και SMS» (`delivery`).
 */
export const doctorTillSettingsPath = '/doctor/till-settings';
export const DOCTOR_TILL_SETTINGS_SECTIONS = [
	'business',
	'offices',
	'provider',
	'series',
	'items',
	'pay',
	'terminals',
	'devices',
	'look',
	'delivery'
] as const;
export type DoctorTillSettingsSection = (typeof DOCTOR_TILL_SETTINGS_SECTIONS)[number];

/** 🔴 D-W61-2H: `/doctor/till-settings/<section>` — one section of «Ρυθμίσεις ταμείου». */
export function doctorTillSettingsSectionPath(section: DoctorTillSettingsSection): string {
	return `${doctorTillSettingsPath}/${section}`;
}

/**
 * 🔴 D-W61-39 · D-W61-3E (screen 100): under «Έδρα και ιατρεία» (`/doctor/till-settings/offices`) the page of one office
 * (`…/offices/<id>`, its server id), and — for the till's licence alone (U-248.3) — the three steps of screen 86's address
 * as «Νέο ιατρείο» (`…/offices/new`, `…/offices/new/confirm|pin`) and as «Αλλαγή διεύθυνσης» of one office
 * (`…/offices/<id>/address`, `…/address/search|pin`): the words of «Ρυθμίσεις ιατρείου», under the till's own address.
 */
export const doctorTillOfficesPath = doctorTillSettingsSectionPath('offices');

/** 🔴 D-W61-39: `/doctor/till-settings/offices/<id>` — one office of «Έδρα και ιατρεία». */
export function doctorTillOfficePath(officeId: string): string {
	return `${doctorTillOfficesPath}/${encodeURIComponent(officeId)}`;
}

/** 🔴 D-W61-3E: `/doctor/till-settings/offices/new[/confirm|/pin]` — one step of «Νέο ιατρείο» of the till. */
export function doctorTillNewOfficeStepPath(step: DoctorNewOfficeStep): string {
	const first = `${doctorTillOfficesPath}/${NEW_OFFICE_WORD}`;
	return step === 'find' ? first : `${first}/${NEW_OFFICE_STEP_WORDS[step]}`;
}

/** 🔴 D-W61-3E: `/doctor/till-settings/offices/<id>/address[/search|/pin]` — one step of an office's «Αλλαγή διεύθυνσης». */
export function doctorTillOfficeAddressPath(
	officeId: string,
	step: DoctorOfficeAddressStep
): string {
	const first = `${doctorTillOfficePath(officeId)}/${OFFICE_PAGE_WORDS.address}`;
	return step === 'confirm' ? first : `${first}/${OFFICE_ADDRESS_STEP_WORDS[step]}`;
}

/**
 * 🔴 D-W61-4E (screen 101): the two forms of «Σύνδεση με τον πάροχο», each at an address of its own under the section —
 * «Στοιχεία σύνδεσης» (`…/provider/connection`) and «Κωδικοί μητρώου ΑΑΔΕ» (`…/provider/registry`).
 */
export const DOCTOR_TILL_PROVIDER_FORMS = ['connection', 'registry'] as const;
export type DoctorTillProviderForm = (typeof DOCTOR_TILL_PROVIDER_FORMS)[number];

/** 🔴 D-W61-4E: `/doctor/till-settings/provider/<form>` — one form of «Σύνδεση με τον πάροχο». */
export function doctorTillProviderFormPath(form: DoctorTillProviderForm): string {
	return `${doctorTillSettingsSectionPath('provider')}/${form}`;
}

/**
 * 🔴 D-W61-59 (screen 102): the office whose series «Σειρές παραστατικών» shows rides in the section's address as its
 * search (`/doctor/till-settings/series?office=<id>`), so it stays through a reload and «πίσω». The office's server id only
 * (the `doctorTermsUpcomingSearch` way: a search built with the paths, never by a page). 🔴 D-W62-14 (screen 120): the same
 * search names the office of «Τρόποι πληρωμής» (`/doctor/till-settings/pay?office=<id>`), «όπως η 102»; 🔴 D-W62-2D (screen
 * 121) and of «Τερματικά καρτών» (`/doctor/till-settings/terminals?office=<id>`); 🔴 D-W63-11 (screen 124) and of «Συσκευές και
 * εκτυπωτές» (`/doctor/till-settings/devices?office=<id>`); 🔴 D-W63-40 (screen 127) and of «Εμφάνιση απόδειξης»
 * (`/doctor/till-settings/look?office=<id>`).
 */
export const DOCTOR_TILL_SERIES_OFFICE_PARAM = 'office';

/** 🔴 D-W61-59: `?office=<id>` — the search of «Σειρές παραστατικών» that names one office (its server id, escaped). */
export function doctorTillSeriesOfficeSearch(officeId: string): string {
	return `?${DOCTOR_TILL_SERIES_OFFICE_PARAM}=${encodeURIComponent(officeId)}`;
}

/**
 * 🔴 D-W61-59 · U-65.6: the office an address of «Σειρές παραστατικών» names — a server id only (one value, a uuid); none,
 * two, or anything else is `null` (the page then shows its first office).
 */
export function readDoctorTillSeriesOffice(search: ReadonlyURLSearchParams): string | null {
	const values = search.getAll(DOCTOR_TILL_SERIES_OFFICE_PARAM);
	return values.length === 1 && isUuid(values[0]) ? values[0] : null;
}

/**
 * 🔴 D-W61-69 (screen 103): under «Σειρές παραστατικών» the page of a new series (`…/series/new`, its office in the search
 * as the list's), the page of one series (`…/series/<id>`, its server id) and the page of each of its invoice's two taxes
 * (`…/series/<id>/taxes/withholding|fee`).
 */
export const doctorTillSeriesPath = doctorTillSettingsSectionPath('series');
const NEW_SERIES_WORD = 'new';
const SERIES_TAXES_WORD = 'taxes';
export const DOCTOR_TILL_SERIES_TAXES = ['withholding', 'fee'] as const;
export type DoctorTillSeriesTax = (typeof DOCTOR_TILL_SERIES_TAXES)[number];

/** 🔴 D-W61-69: `/doctor/till-settings/series/new` — «Νέα σειρά» (the office: `doctorTillSeriesOfficeSearch`). */
export const doctorTillNewSeriesPath = `${doctorTillSeriesPath}/${NEW_SERIES_WORD}`;

/** 🔴 D-W61-69: `/doctor/till-settings/series/<id>` — one series of «Σειρές παραστατικών». */
export function doctorTillSeriesPagePath(seriesId: string): string {
	return `${doctorTillSeriesPath}/${encodeURIComponent(seriesId)}`;
}

/** 🔴 D-W61-69: `/doctor/till-settings/series/<id>/taxes/<withholding|fee>` — one tax of a series' invoice. */
export function doctorTillSeriesTaxPath(seriesId: string, tax: DoctorTillSeriesTax): string {
	return `${doctorTillSeriesPagePath(seriesId)}/${SERIES_TAXES_WORD}/${tax}`;
}

/**
 * 🔴 D-W62-14 (wave 6.2, screen 120): «Τρόποι πληρωμής» — one page, its office in the search (`doctorTillSeriesOfficeSearch`),
 * nothing under it.
 */
export const doctorTillPayPath = doctorTillSettingsSectionPath('pay');

/**
 * 🔴 D-W62-2D (wave 6.2, screen 121): «Τερματικά καρτών» — one page, its office in the search (`doctorTillSeriesOfficeSearch`).
 * 🔴 D-W62-38 (screen 122): under it the WebECR pages — «Νέο τερματικό WebECR» (`…/terminals/webecr/new`, Step 1), one
 * terminal's page (`…/terminals/webecr/<id>`, its server id) and its «Ενεργοποίηση» (`…/<id>/activate`, Step 2) and
 * «Διόρθωση στοιχείων» (`…/<id>/correct`); the office of 121 rides in their search too.
 */
export const doctorTillTerminalsPath = doctorTillSettingsSectionPath('terminals');
const WEBECR_WORD = 'webecr';
const NEW_WEBECR_WORD = 'new';
export const DOCTOR_TILL_WEBECR_STEPS = ['activate', 'correct'] as const;
export type DoctorTillWebEcrStep = (typeof DOCTOR_TILL_WEBECR_STEPS)[number];

/** 🔴 D-W62-38: `/doctor/till-settings/terminals/webecr/new` — «Νέο τερματικό WebECR» (the office: its search). */
export const doctorTillNewWebEcrPath = `${doctorTillTerminalsPath}/${WEBECR_WORD}/${NEW_WEBECR_WORD}`;

/** 🔴 D-W62-38: `/doctor/till-settings/terminals/webecr/<id>` — one WebECR terminal's page. */
export function doctorTillWebEcrPath(terminalId: string): string {
	return `${doctorTillTerminalsPath}/${WEBECR_WORD}/${encodeURIComponent(terminalId)}`;
}

/** 🔴 D-W62-38: `/doctor/till-settings/terminals/webecr/<id>/<activate|correct>` — a terminal's Step 2 or correction. */
export function doctorTillWebEcrStepPath(terminalId: string, step: DoctorTillWebEcrStep): string {
	return `${doctorTillWebEcrPath(terminalId)}/${step}`;
}

/**
 * 🔴 D-W63-11 (wave 6.3, screen 124): «Συσκευές και εκτυπωτές» — one page, its office in 102's search
 * (`doctorTillSeriesOfficeSearch`); 🔴 D-W63-25 (screen 125) under it one device's page (`…/devices/<id>`, its station's
 * server id), its office in the same search.
 */
export const doctorTillDevicesPath = doctorTillSettingsSectionPath('devices');

/** 🔴 D-W63-25: `/doctor/till-settings/devices/<id>` — one device of «Συσκευές και εκτυπωτές» («Η συσκευή»). */
export function doctorTillDevicePath(stationId: string): string {
	return `${doctorTillDevicesPath}/${encodeURIComponent(stationId)}`;
}

/**
 * 🔴 D-W63-40 (wave 6.3, screen 127): «Εμφάνιση απόδειξης» — one page, its office in 102's search
 * (`doctorTillSeriesOfficeSearch`), nothing under it.
 */
export const doctorTillLookPath = doctorTillSettingsSectionPath('look');

/**
 * 🔴 D-W63-58 (wave 6.3, screen 128): «Αποστολή με email και SMS» — one page of the doctor's (for every office), nothing in
 * its search, nothing under it; 112 leads to it from «Αυτή η συσκευή δεν τυπώνει…» (D-W63-52).
 */
export const doctorTillDeliveryPath = doctorTillSettingsSectionPath('delivery');

/** 🔴 D-W62-38: a page under «Τερματικά καρτών» — a new WebECR terminal, or one terminal and (`step`) a step of it. */
export type DoctorTillWebEcrPage =
	| { kind: 'new' }
	| { kind: 'terminal'; terminalId: string; step: DoctorTillWebEcrStep | null };

/**
 * 🔴 D-W61-87 (screen 105): under «Είδη και τιμές» the page of a new item (`…/items/new`) and the page of one item
 * (`…/items/<id>`, its server id) — the doctor's, never an office's: nothing in their search. 🔴 D-W61-93 (screen 106):
 * «Από τις υπηρεσίες μου» (`…/items/from-services`), one item for each service of the profile without one.
 */
export const doctorTillItemsPath = doctorTillSettingsSectionPath('items');
const NEW_ITEM_WORD = 'new';
const FROM_SERVICES_WORD = 'from-services';

/** 🔴 D-W61-87: `/doctor/till-settings/items/new` — «Νέο είδος». */
export const doctorTillNewItemPath = `${doctorTillItemsPath}/${NEW_ITEM_WORD}`;

/** 🔴 D-W61-93: `/doctor/till-settings/items/from-services` — «Από τις υπηρεσίες μου». */
export const doctorTillFromServicesPath = `${doctorTillItemsPath}/${FROM_SERVICES_WORD}`;

/** 🔴 D-W61-87: `/doctor/till-settings/items/<id>` — one item of «Είδη και τιμές». */
export function doctorTillItemPagePath(itemId: string): string {
	return `${doctorTillItemsPath}/${encodeURIComponent(itemId)}`;
}

/** 🔴 D-W61-87 · D-W61-93: a page under «Είδη και τιμές» — a new item, one item, or «Από τις υπηρεσίες μου». */
export type DoctorTillItemPage =
	| { kind: 'new' }
	| { kind: 'item'; itemId: string }
	| { kind: 'from-services' };

/** 🔴 D-W61-69: a page under «Σειρές παραστατικών» — a new series, or one series and (`tax`) one of its two taxes. */
export type DoctorTillSeriesPage =
	| { kind: 'new' }
	| { kind: 'series'; seriesId: string; tax: DoctorTillSeriesTax | null };

/**
 * What `/doctor/till-settings/[...path]` shows: the list of its sections (`null`; from 950 the first beside it) or one.
 * 🔴 D-W61-39 / 3E: «Έδρα και ιατρεία» itself (`officeId: null`, `step: null`), one office (`officeId`), or a step of an
 * address (`step`): of «Νέο ιατρείο» without an office, of «Αλλαγή διεύθυνσης» with one. 🔴 D-W61-4E: «Σύνδεση με τον
 * πάροχο» itself (`form: null`, the page of the provider's state) or one of its two forms. 🔴 D-W61-59: «Σειρές
 * παραστατικών» (`page: null`; its office in the search, never in the path); 🔴 D-W61-69: a page under it. 🔴 D-W61-78:
 * «Είδη και τιμές» (`page: null`; the doctor's, not an office's: nothing in its search); 🔴 D-W61-87: a page under it. 🔴
 * D-W62-14: «Τρόποι πληρωμής» (its office in the search, never in the path). 🔴 D-W62-2D: «Τερματικά καρτών» (the same;
 * `page: null`); 🔴 D-W62-38: a WebECR page under it. 🔴 D-W63-11: «Συσκευές και εκτυπωτές» (its office in the search;
 * `stationId: null`); 🔴 D-W63-25: one device under it. 🔴 D-W63-40: «Εμφάνιση απόδειξης» (its office in the search). 🔴
 * D-W63-58: «Αποστολή με email και SMS» (the doctor's, nothing in its search).
 */
export type DoctorTillSettingsAddress =
	| { section: null }
	| { section: 'business' }
	| { section: 'pay' }
	| { section: 'look' }
	| { section: 'delivery' }
	| { section: 'devices'; stationId: string | null }
	| { section: 'terminals'; page: DoctorTillWebEcrPage | null }
	| { section: 'items'; page: DoctorTillItemPage | null }
	| { section: 'offices'; officeId: string | null; step: DoctorNewOfficeStep | null }
	| { section: 'provider'; form: DoctorTillProviderForm | null }
	| { section: 'series'; page: DoctorTillSeriesPage | null };

/** 🔴 D-W61-69: what the words under `series` name — the section, a new series, a series, one of its taxes; else `undefined`. */
function readTillSeriesWords(
	words: readonly string[]
): Extract<DoctorTillSettingsAddress, { section: 'series' }> | undefined {
	const [first, second, third, ...deeper] = words;
	if (deeper.length > 0) return undefined;
	if (first === undefined) return { section: 'series', page: null };
	if (first === NEW_SERIES_WORD) {
		return second === undefined ? { section: 'series', page: { kind: 'new' } } : undefined;
	}
	if (!isUuid(first)) return undefined;
	if (second === undefined) {
		return { section: 'series', page: { kind: 'series', seriesId: first, tax: null } };
	}
	const tax = DOCTOR_TILL_SERIES_TAXES.find((word) => word === third);
	return second === SERIES_TAXES_WORD && tax
		? { section: 'series', page: { kind: 'series', seriesId: first, tax } }
		: undefined;
}

/**
 * 🔴 D-W61-87 · D-W61-93: what the words under `items` name — the section, a new item, «Από τις υπηρεσίες μου», one item
 * (a server id); else `undefined`.
 */
function readTillItemsWords(
	words: readonly string[]
): Extract<DoctorTillSettingsAddress, { section: 'items' }> | undefined {
	const [first, ...deeper] = words;
	if (deeper.length > 0) return undefined;
	if (first === undefined) return { section: 'items', page: null };
	if (first === NEW_ITEM_WORD) return { section: 'items', page: { kind: 'new' } };
	if (first === FROM_SERVICES_WORD) return { section: 'items', page: { kind: 'from-services' } };
	return isUuid(first) ? { section: 'items', page: { kind: 'item', itemId: first } } : undefined;
}

/**
 * 🔴 D-W62-38: what the words under `terminals` name — the section, `webecr/new`, `webecr/<id>` (a server id) and
 * `webecr/<id>/activate|correct`; else `undefined`.
 */
function readTillTerminalsWords(
	words: readonly string[]
): Extract<DoctorTillSettingsAddress, { section: 'terminals' }> | undefined {
	const [first, second, third, ...deeper] = words;
	if (first === undefined) return { section: 'terminals', page: null };
	if (first !== WEBECR_WORD || second === undefined || deeper.length > 0) return undefined;
	if (second === NEW_WEBECR_WORD) {
		return third === undefined ? { section: 'terminals', page: { kind: 'new' } } : undefined;
	}
	if (!isUuid(second)) return undefined;
	if (third === undefined) {
		return { section: 'terminals', page: { kind: 'terminal', terminalId: second, step: null } };
	}
	const step = DOCTOR_TILL_WEBECR_STEPS.find((word) => word === third);
	return step
		? { section: 'terminals', page: { kind: 'terminal', terminalId: second, step } }
		: undefined;
}

/** 🔴 D-W61-4E: what the words under `provider` name — the section, or one of its two forms; else `undefined`. */
function readTillProviderWords(
	words: readonly string[]
): Extract<DoctorTillSettingsAddress, { section: 'provider' }> | undefined {
	const [first, ...deeper] = words;
	if (deeper.length > 0) return undefined;
	if (first === undefined) return { section: 'provider', form: null };
	const form = DOCTOR_TILL_PROVIDER_FORMS.find((word) => word === first);
	return form ? { section: 'provider', form } : undefined;
}

/** 🔴 D-W61-39 / 3E: what the words under `offices` name — the section, an office, a step of an address; else `undefined`. */
function readTillOfficesWords(
	words: readonly string[]
): Extract<DoctorTillSettingsAddress, { section: 'offices' }> | undefined {
	const [first, second, third, ...deeper] = words;
	if (deeper.length > 0) return undefined;
	if (first === undefined) return { section: 'offices', officeId: null, step: null };
	if (first === NEW_OFFICE_WORD) {
		if (third !== undefined) return undefined;
		if (second === undefined) return { section: 'offices', officeId: null, step: 'find' };
		if (second === NEW_OFFICE_STEP_WORDS.confirm) {
			return { section: 'offices', officeId: null, step: 'confirm' };
		}
		return second === NEW_OFFICE_STEP_WORDS.pin
			? { section: 'offices', officeId: null, step: 'pin' }
			: undefined;
	}
	if (!isUuid(first)) return undefined;
	if (second === undefined) return { section: 'offices', officeId: first, step: null };
	if (second !== OFFICE_PAGE_WORDS.address) return undefined;
	if (third === undefined) return { section: 'offices', officeId: first, step: 'confirm' };
	if (third === OFFICE_ADDRESS_STEP_WORDS.find) {
		return { section: 'offices', officeId: first, step: 'find' };
	}
	return third === OFFICE_ADDRESS_STEP_WORDS.pin
		? { section: 'offices', officeId: first, step: 'pin' }
		: undefined;
}

/**
 * 🔴 D-W61-2H · U-65.6: the route's rest read against a closed list (the `practice-settings` way) — `''` the list,
 * `business` «Στοιχεία επιχείρησης», 🔴 (screen 100, D-W61-39 / 3E) `offices` «Έδρα και ιατρεία», `offices/<id>` one office
 * (a server id) and `offices/<id>/address[/search|/pin]`, `offices/new[/confirm|/pin]`; 🔴 (screen 101, D-W61-4E)
 * `provider`, `provider/connection`, `provider/registry`; 🔴 (screen 102, D-W61-59) `series`; 🔴 (screen 103, D-W61-69)
 * `series/new`, `series/<id>` (a server id) and `series/<id>/taxes/withholding|fee`; 🔴 (screen 104, D-W61-78) `items`;
 * 🔴 (screen 105, D-W61-87) `items/new` and `items/<id>` (a server id); 🔴 (screen 106, D-W61-93) `items/from-services`;
 * 🔴 (screen 120, D-W62-14) `pay`, nothing under it; 🔴 (screen 121, D-W62-2D) `terminals`; 🔴 (screen 122, D-W62-38)
 * `terminals/webecr/new`, `terminals/webecr/<id>` (a server id) and `terminals/webecr/<id>/activate|correct`; 🔴 (screen 124,
 * D-W63-11) `devices`, 🔴 (screen 125, D-W63-25) `devices/<id>` (a server id), 🔴 (screen 127, D-W63-40) `look`, nothing
 * under it; 🔴 (screen 128, D-W63-58) `delivery`, nothing under it; anything else (a section without its screen yet, a
 * look-alike, another case, a word in an id's place, a slash more) is `undefined`, a 404.
 */
export function readDoctorTillSettingsAddress(
	rest: string | undefined
): DoctorTillSettingsAddress | undefined {
	if (!rest) return { section: null };
	if (rest === 'business') return { section: 'business' };
	if (rest === 'pay') return { section: 'pay' };
	if (rest === 'look') return { section: 'look' };
	if (rest === 'delivery') return { section: 'delivery' };
	if (rest === 'devices') return { section: 'devices', stationId: null };
	const [section, ...words] = rest.split('/');
	if (section === 'devices') {
		const [stationId, ...deeper] = words;
		return stationId && isUuid(stationId) && deeper.length === 0
			? { section: 'devices', stationId }
			: undefined;
	}
	if (section === 'terminals') return readTillTerminalsWords(words);
	if (section === 'offices') return readTillOfficesWords(words);
	if (section === 'series') return readTillSeriesWords(words);
	if (section === 'items') return readTillItemsWords(words);
	return section === 'provider' ? readTillProviderWords(words) : undefined;
}

/** The address of «Ρυθμίσεις ταμείου» a path names (the list or a section), `undefined` for any other. */
function tillSettingsAddressOf(basePath: string): DoctorTillSettingsAddress | undefined {
	if (basePath === doctorTillSettingsPath) return { section: null };
	return basePath.startsWith(`${doctorTillSettingsPath}/`)
		? readDoctorTillSettingsAddress(basePath.slice(doctorTillSettingsPath.length + 1))
		: undefined;
}

/**
 * 🔴 Wave 6.1 · screen 97 (D-W61-A6, U-248): «Οδηγός πρώτης ρύθμισης» — ONE address, its six steps in the page's memory
 * (no step in the address); the steps' own frame (the sign-up's), under the doctor's gate. 96's «Συνέχεια ρύθμισης» opens
 * it (with 96); an ended licence goes to «Ρυθμίσεις ταμείου» (its screen).
 */
export const doctorTillSetupPath = '/doctor/till-setup';

/** 🔴 D-W61-A6: the first set-up of the till (the one address, never a look-alike or a page under it). */
export function isDoctorTillSetupPage(basePath: string): boolean {
	return basePath === doctorTillSetupPath;
}

/**
 * 🔴 D-W61-AD (screen 97's end «Στο ταμείο», and its «Αποθήκευση και έξοδος»): the till's own tab (screen 96, D-W61-02) —
 * its page joins the frame's lists with 96; the first set-up already leads there.
 */
export const doctorTillPath = '/doctor/till';

/**
 * 🔴 Wave 6.1 · screen 96 (D-W61-B5, D-W61-02): «Ταμείο» of the bar and of the capsule is the current tab on its own page
 * alone — «Ρυθμίσεις ταμείου» is a row of «Μενού» (D-W61-2H) and the first set-up has no tabs (D-W61-A6); never a
 * look-alike, never a page under it.
 */
export function isDoctorTillTab(basePath: string): boolean {
	return basePath === doctorTillPath;
}

export const doctorTillSalePath = '/doctor/till-sale';

/**
 * 🔴 D-W62-66: `/doctor/till-sale/<cartId>` — screen 107 «Νέα απόδειξη» of one open receipt (its server id, escaped), a
 * sister of «Ρυθμίσεις ταμείου», never under the tab; 🔴 D-W62-09: nothing of 96 leads here until 115.
 */
export function doctorTillSaleCartPath(cartId: string): string {
	return `${doctorTillSalePath}/${encodeURIComponent(cartId)}`;
}

/** 🔴 D-W62-75: `/doctor/till-sale/<cartId>/add` — screen 108 «Προσθήκη στην απόδειξη» of the same receipt. */
export function doctorTillSaleAddPath(cartId: string): string {
	return `${doctorTillSaleCartPath(cartId)}/add`;
}

/** 🔴 D-W62-84: `/doctor/till-sale/<cartId>/line/<n>` — screen 109 «Η γραμμή», one line of the same receipt by its number. */
export function doctorTillSaleLinePath(cartId: string, lineNumber: number): string {
	return `${doctorTillSaleCartPath(cartId)}/line/${Math.trunc(lineNumber)}`;
}

/**
 * 🔴 D-W62-A7: `/doctor/till-sale/<cartId>/customer` — screen 111 «Πελάτης» of the same receipt («Επιχείρηση» with
 * `?tab=business`); `…/customer/new` its new customer by tax number. The tax number never travels in an address.
 */
export function doctorTillSaleCustomerPath(cartId: string, step: 'list' | 'new' = 'list'): string {
	const list = `${doctorTillSaleCartPath(cartId)}/customer`;
	return step === 'new' ? `${list}/new` : list;
}

/** 🔴 D-W62-B7: `/doctor/till-sale/<cartId>/pay` — screen 112 «Πληρωμή» of the same receipt. */
export function doctorTillSalePayPath(cartId: string): string {
	return `${doctorTillSaleCartPath(cartId)}/pay`;
}

/**
 * 🔴 D-W62-C5 (card w62-w12): `/doctor/till-sale/<cartId>/payments/<attemptId>` — screen 113 «Κάρτα σε εξέλιξη», one payment
 * of the same receipt by its server id (escaped); 114 will live at the same address. The id is the only fact of the
 * payment the address (or anything kept by the browser) ever holds (D-W62-CB).
 */
export function doctorTillSaleRunPath(cartId: string, attemptId: string): string {
	return `${doctorTillSaleCartPath(cartId)}/payments/${encodeURIComponent(attemptId)}`;
}

/**
 * 🔴 D-W62-E4 (card w62-w14, screen 115 «Εκδόθηκε»): `/doctor/till-sale/done/<documentId>` — the issued receipt by its
 * document's server id (escaped), never a receipt that is still open: the end of a sale has no `<cartId>`.
 */
export function doctorTillSaleDonePath(documentId: string): string {
	return `${doctorTillSalePath}/done/${encodeURIComponent(documentId)}`;
}

export type DoctorTillSaleAddress =
	| { page: 'cart' | 'add' | 'customer' | 'customer-new' | 'pay'; cartId: string }
	| { page: 'line'; cartId: string; lineNumber: number }
	| { page: 'run'; cartId: string; attemptId: string }
	| { page: 'done'; documentId: string };

const SALE_LINE_NUMBER = /^[1-9]\d{0,5}$/u;

/**
 * 🔴 D-W62-66 · D-W62-75 · D-W62-84 · D-W62-A7 · D-W62-B7 · D-W62-C5 · D-W62-E4 · U-65.6: the route's rest against a closed
 * list — `<cartId>`, `…/add`, `…/line/<n>` (a whole number from 1, no leading zero, six digits at most), `…/customer`,
 * `…/customer/new`, `…/pay`, `…/payments/<attemptId>` (a server id) and `done/<documentId>` (115, a server id); anything
 * else (a look-alike, a word, 0, a decimal, a slash more) is a 404.
 */
export function readDoctorTillSaleAddress(
	rest: string | undefined
): DoctorTillSaleAddress | undefined {
	if (!rest) return undefined;
	const [cartId, page, number, ...more] = rest.split('/');
	if (cartId === 'done') {
		return page !== undefined && isUuid(page) && number === undefined
			? { page: 'done', documentId: page }
			: undefined;
	}
	if (!isUuid(cartId) || more.length > 0) return undefined;
	if (page === 'payments') {
		return number !== undefined && isUuid(number)
			? { page: 'run', cartId, attemptId: number }
			: undefined;
	}
	if (page === 'line') {
		return number !== undefined && SALE_LINE_NUMBER.test(number)
			? { page: 'line', cartId, lineNumber: Number(number) }
			: undefined;
	}
	if (page === 'customer') {
		if (number === undefined) return { page: 'customer', cartId };
		return number === 'new' ? { page: 'customer-new', cartId } : undefined;
	}
	if (number !== undefined) return undefined;
	if (page === undefined) return { page: 'cart', cartId };
	if (page === 'pay') return { page: 'pay', cartId };
	return page === 'add' ? { page: 'add', cartId } : undefined;
}

/**
 * 🔴 D-W62-66 · U-81.2 (`sale.js:1766` `noTabs`): a page of the sale, never a look-alike — the till's licence only (the
 * frame's gate), «Ταμείο» the current tab from 744, no capsule below it; 🔴 D-W62-E4: 115 «Εκδόθηκε» too.
 */
export function isDoctorTillSalePage(basePath: string): boolean {
	return (
		basePath.startsWith(`${doctorTillSalePath}/`) &&
		readDoctorTillSaleAddress(basePath.slice(doctorTillSalePath.length + 1)) !== undefined
	);
}

/**
 * 🔴 D-W64-6A (wave 6.4, screen 135 «Θέλουν προσοχή»): `/doctor/till-attention` — everything that waits for the doctor from
 * every office, ONE page in 96's middle column (nothing under it); opened by 96's «Όλα τα «Θέλουν προσοχή»» (and 136's
 * notifications later). A sister of 96, never under the tab (D-W61-B5).
 */
export const doctorTillAttentionPath = '/doctor/till-attention';

/**
 * 🔴 D-W64-6A: 135 itself, never a look-alike (nothing under it) — open only with a licence of the till (the frame's gate),
 * «Ταμείο» the current tab, the capsule kept below 744 (`135-attention/shots/m-*.png`).
 */
export function isDoctorTillAttentionPage(basePath: string): boolean {
	return basePath === doctorTillAttentionPath;
}

/**
 * 🔴 D-W64-86 (wave 6.4, screen 137 «Αναφορές»): `/doctor/till-reports` — the till's reports, ONE page in the doctor's frame
 * (U-215, nothing under it); opened by 96's «Αναφορές», by the «Αναφορές» of 130's period and by the weekly summary's email
 * (D-W64-8A). A sister of 96, never under the tab (D-W61-B5).
 */
export const doctorTillReportsPath = '/doctor/till-reports';

/** 🔴 D-W64-86: 137 itself, never a look-alike — open only with a licence of the till (the frame's gate). */
export function isDoctorTillReportsPage(basePath: string): boolean {
	return basePath === doctorTillReportsPath;
}

/**
 * 🔴 D-W64-86 · U-65.6: what the search of 137 may name — a period's word, its two days (`YYYY-MM-DD`) and one office (its
 * server id); never a personal word (the weekly summary's `?period=week&from=…&to=…`, D-W64-8A).
 */
export type DoctorTillReportsSearch = {
	period: string | null;
	from: string | null;
	to: string | null;
	officeId: string | null;
};

const REPORTS_PERIOD = /^[a-z]{1,12}$/u;
const REPORTS_DAY = /^\d{4}-\d{2}-\d{2}$/u;

/** 🔴 D-W64-86: `?period=week&from=2026-11-09&to=2026-11-15[&officeId=<id>]` — only what is named, escaped. */
export function doctorTillReportsSearch(search: Partial<DoctorTillReportsSearch>): string {
	const params = new URLSearchParams();
	for (const key of ['period', 'from', 'to', 'officeId'] as const) {
		const value = search[key];
		if (value) params.set(key, value);
	}
	const text = params.toString();
	return text ? `?${text}` : '';
}

/**
 * 🔴 D-W64-86 · U-65.6: the search of 137 as the page may read it — each name once, a word of small letters, a day's shape, a
 * uuid; anything else (two values, a longer word, a name of another shape) is `null` (the page's own choice).
 */
export function readDoctorTillReportsSearch(
	search: ReadonlyURLSearchParams
): DoctorTillReportsSearch {
	const one = (key: string, shape: (value: string) => boolean) => {
		const values = search.getAll(key);
		return values.length === 1 && shape(values[0]) ? values[0] : null;
	};
	return {
		period: one('period', (value) => REPORTS_PERIOD.test(value)),
		from: one('from', (value) => REPORTS_DAY.test(value)),
		to: one('to', (value) => REPORTS_DAY.test(value)),
		officeId: one('officeId', isUuid)
	};
}

/**
 * 🔴 D-W64-96 (wave 6.4, screen 138 «Εξαγωγή για τον λογιστή»): `/doctor/till-export` — the PDF of a period for the
 * accountant, ONE page in the doctor's frame (U-215, nothing under it); opened by 137's «Εξαγωγή για τον λογιστή» and by
 * the lines and emails of the export (136, D-W64-93: `?period=month|quarter|year|range&from=…&to=…`). A sister of 96, never
 * under the tab (D-W61-B5).
 */
export const doctorTillExportPath = '/doctor/till-export';

/** 🔴 D-W64-96: 138 itself, never a look-alike — open only with a licence of the till (the frame's gate). */
export function isDoctorTillExportPage(basePath: string): boolean {
	return basePath === doctorTillExportPath;
}

/**
 * 🔴 D-W64-93 · D-W64-96 · U-65.6: the search of 138 names the same four words as 137's — a period's word, its two days and
 * one office — written and read by the same rule (the server's link `doctor/till-export?period=…&from=…&to=…`).
 */
export type DoctorTillExportSearch = DoctorTillReportsSearch;
export const doctorTillExportSearch = doctorTillReportsSearch;
export const readDoctorTillExportSearch = readDoctorTillReportsSearch;

/**
 * 🔴 D-W64-2E (wave 6.4, screen 131 «Το παραστατικό»): `/doctor/till-documents/<documentId>` — one document of the till by
 * its server id (escaped): from 1128 beside the list of 130, below it a page of its own with «‹». A sister of the sale's
 * pages, never under the tab (D-W61-B5); the list itself stays the second pill of 96 (D-W64-1D).
 */
export const doctorTillDocumentsPath = '/doctor/till-documents';

/** 🔴 D-W64-2E: the address of ONE document's page (screen 131). */
export function doctorTillDocumentPath(documentId: string): string {
	return `${doctorTillDocumentsPath}/${encodeURIComponent(documentId)}`;
}

/**
 * 🔴 D-W64-2E · U-65.6: the route's parameter against its closed rule — a server id (a uuid), nothing under it; anything
 * else (a word, a look-alike, a slash more) is a 404.
 */
export function readDoctorTillDocumentAddress(
	rest: string | undefined
): { documentId: string } | undefined {
	return rest && isUuid(rest) ? { documentId: rest } : undefined;
}

/**
 * 🔴 D-W64-2E: a page of one document of the till (never a look-alike) — open only with a licence of the till (the frame's
 * gate), «Ταμείο» the current tab, the capsule kept (`131-doc/shots/w-mweb.png`).
 */
export function isDoctorTillDocumentPage(basePath: string): boolean {
	return (
		basePath.startsWith(`${doctorTillDocumentsPath}/`) &&
		readDoctorTillDocumentAddress(basePath.slice(doctorTillDocumentsPath.length + 1)) !== undefined
	);
}

const CREDIT_PAGE = '/credit';

/**
 * 🔴 D-W64-38 (wave 6.4, screen 132 «Πιστωτικό»): the credit note of ONE document — `/doctor/till-documents/<documentId>/
 * credit`, opened by 131's «Έκδοση πιστωτικού»: from 1128 beside the list of 130, below it a page of its own with «‹».
 */
export function doctorTillDocumentCreditPath(documentId: string): string {
	return `${doctorTillDocumentPath(documentId)}${CREDIT_PAGE}`;
}

/**
 * 🔴 D-W64-38: 132 of one document (never a look-alike: the document's closed rule, `credit` alone under it) — open only
 * with a licence of the till (the frame's gate), «Ταμείο» the current tab, over the capsule below 744 as 112 (its bar).
 */
export function isDoctorTillCreditPage(basePath: string): boolean {
	const prefix = `${doctorTillDocumentsPath}/`;
	return (
		basePath.startsWith(prefix) &&
		basePath.endsWith(CREDIT_PAGE) &&
		readDoctorTillDocumentAddress(basePath.slice(prefix.length, -CREDIT_PAGE.length)) !== undefined
	);
}

const REFUND_PAGE = '/refund/';

/**
 * 🔴 D-W64-4C (wave 6.4, screen 133 «Επιστροφή σε εξέλιξη»): ONE card refund of a document — `/doctor/till-documents/
 * <documentId>/refund/<attemptId>`, the original and the payment by their server ids (escaped): from 1128 beside the list of
 * 130, below it a page of its own (the capsule kept). Opened by 132's «Επιστροφή … στην κάρτα» and «Δείτε την επιστροφή».
 */
export function doctorTillDocumentRefundPath(documentId: string, attemptId: string): string {
	return `${doctorTillDocumentPath(documentId)}${REFUND_PAGE}${encodeURIComponent(attemptId)}`;
}

/**
 * 🔴 D-W64-4C · U-65.6: the route's two parameters against their closed rule — two server ids (uuids), nothing else;
 * anything else (a word, a look-alike, a slash more) is a 404.
 */
export function readDoctorTillRefundAddress(
	documentId: string | undefined,
	attemptId: string | undefined
): { documentId: string; attemptId: string } | undefined {
	return documentId && attemptId && isUuid(documentId) && isUuid(attemptId)
		? { documentId, attemptId }
		: undefined;
}

/**
 * 🔴 D-W64-4C: 133 of one document (never a look-alike: the two closed rules, `refund/<id>` alone under it) — open only with
 * a licence of the till (the frame's gate), «Ταμείο» the current tab, the capsule kept below 744 (`w-mweb.png`).
 */
export function isDoctorTillRefundPage(basePath: string): boolean {
	const prefix = `${doctorTillDocumentsPath}/`;
	if (!basePath.startsWith(prefix)) return false;
	const [documentId, refund, attemptId, ...more] = basePath.slice(prefix.length).split('/');
	return (
		refund === REFUND_PAGE.slice(1, -1) &&
		more.length === 0 &&
		readDoctorTillRefundAddress(documentId, attemptId) !== undefined
	);
}

const FIX_PAGE = '/fix';
const FIX_STEPS = { '': 'fix', customer: 'customer', 'customer/new': 'new' } as const;

/** 🔴 D-W64-5A: which page of «Διόρθωση» — 134 itself, «Άλλος πελάτης», or «Νέος πελάτης με ΑΦΜ» under it. */
export type DoctorTillFixStep = (typeof FIX_STEPS)[keyof typeof FIX_STEPS];

/**
 * 🔴 D-W64-5A (wave 6.4, screen 134 «Διόρθωση απορριφθέντος»): the correction of ONE refused document —
 * `/doctor/till-documents/<documentId>/fix`, opened by 131's «Διόρθωση»: from 1128 beside the list of 130, below it a page of
 * its own with «‹»; «Άλλος πελάτης» (`…/fix/customer`, U-102: a page) and its «Νέος πελάτης με ΑΦΜ» (`…/customer/new`).
 */
export function doctorTillDocumentFixPath(
	documentId: string,
	step: DoctorTillFixStep = 'fix'
): string {
	const rest = step === 'customer' ? '/customer' : step === 'new' ? '/customer/new' : '';
	return `${doctorTillDocumentPath(documentId)}${FIX_PAGE}${rest}`;
}

/**
 * 🔴 D-W64-5A · U-65.6: the route's parameters against their closed rule — the document's server id (a uuid) and one of the
 * three pages under `fix`; anything else (a word, a look-alike, a slash more) is a 404.
 */
export function readDoctorTillFixAddress(
	documentId: string | undefined,
	rest: string | undefined
): { documentId: string; step: DoctorTillFixStep } | undefined {
	if (!documentId || !isUuid(documentId) || rest === undefined) return undefined;
	return Object.hasOwn(FIX_STEPS, rest)
		? { documentId, step: FIX_STEPS[rest as keyof typeof FIX_STEPS] }
		: undefined;
}

/**
 * 🔴 D-W64-5A: 134 of one document and its pages (never a look-alike) — open only with a licence of the till (the frame's
 * gate), «Ταμείο» the current tab, the capsule kept below 744 as 131 (`134-fix/shots/m-*.png`).
 */
export function isDoctorTillFixPage(basePath: string): boolean {
	const prefix = `${doctorTillDocumentsPath}/`;
	if (!basePath.startsWith(prefix)) return false;
	const [documentId, fix, ...rest] = basePath.slice(prefix.length).split('/');
	return (
		fix === FIX_PAGE.slice(1) &&
		!basePath.endsWith('/') &&
		readDoctorTillFixAddress(documentId, rest.join('/')) !== undefined
	);
}

/** 🔴 D-W64-A8: the word of the address under which the documents of ONE person live. */
const PERSON_PAGE = 'for';
const PERSON_KINDS = ['account', 'relative', 'record', 'business'] as const;

/**
 * 🔴 D-W64-A8 (screen 139): whom a list of documents is for — a patient by the key of 73's card (`account`, `relative`,
 * `record`) or a business by its card's id (`business`, 119). Only a kind and a server id: never a name.
 */
export type DoctorTillPersonKey = { kind: (typeof PERSON_KINDS)[number]; id: string };

/**
 * 🔴 D-W64-A8 (wave 6.4, screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση»): the list of 130 for ONE person —
 * `/doctor/till-documents/for/<kind>/<id>` — and one of its documents open (`…/<id>/<documentId>`): from 1128 the list at
 * the left and the document at the right, below it the document alone with «‹». The address holds ids and a kind alone
 * (the name comes from the card's read, never from here); the tab «Ταμείο», as 131.
 */
export function doctorTillPersonPath(
	person: DoctorTillPersonKey,
	documentId: string | null = null
): string {
	const base = `${doctorTillDocumentsPath}/${PERSON_PAGE}/${person.kind}/${encodeURIComponent(person.id)}`;
	return documentId ? `${base}/${encodeURIComponent(documentId)}` : base;
}

/**
 * 🔴 D-W64-A8 · U-65.6: the route's rest against its closed rule — one of the four kinds, a server id (a uuid) and at most a
 * document's server id under it; anything else (a word, a name, a look-alike, a slash more) is a 404.
 */
export function readDoctorTillPersonAddress(
	rest: string | undefined
): { person: DoctorTillPersonKey; documentId: string | null } | undefined {
	if (!rest) return undefined;
	const [kindWord, id = '', documentId, ...deeper] = rest.split('/');
	const kind = PERSON_KINDS.find((candidate) => candidate === kindWord);
	if (!kind || !isUuid(id) || deeper.length > 0) return undefined;
	if (documentId !== undefined && !isUuid(documentId)) return undefined;
	return { person: { kind, id }, documentId: documentId ?? null };
}

/** 🔴 D-W64-A8: the address's person as `/doctor/till-documents/for/…` names it (`undefined` any other page). */
function tillPersonAddressOf(basePath: string) {
	const prefix = `${doctorTillDocumentsPath}/${PERSON_PAGE}/`;
	return basePath.startsWith(prefix)
		? readDoctorTillPersonAddress(basePath.slice(prefix.length))
		: undefined;
}

/**
 * 🔴 D-W64-A8: the list for one person and its documents (never a look-alike) — open only with a licence of the till (the
 * frame's gate), «Ταμείο» the current tab, the capsule kept.
 */
export function isDoctorTillPersonPage(basePath: string): boolean {
	return tillPersonAddressOf(basePath) !== undefined;
}

/**
 * 🔴 D-W64-A9 (U-324, D-W62-45): the list for one BUSINESS — the till's licence alone opens it (119 is his); a patient's
 * list is the doctor's with the marketplace too, never in the till's closed list.
 */
export function isDoctorTillBusinessDocumentsPage(basePath: string): boolean {
	return tillPersonAddressOf(basePath)?.person.kind === 'business';
}

/**
 * 🔴 D-W61-01 · D-W61-2H: a page of «Ρυθμίσεις ταμείου» (the list or one of its sections, never a look-alike) — the till's
 * pages, open only with a licence of the till (the frame's gate).
 */
export function isDoctorTillSettingsPage(basePath: string): boolean {
	return tillSettingsAddressOf(basePath) !== undefined;
}

/**
 * 🔴 D-W61-2J · U-81.2 (`99-business.html` «Τι αποφάσισα»: «Στο κινητό η σελίδα κρύβει τις καρτέλες όσο είναι ανοιχτή, όπως
 * κάθε φόρμα με «Αποθήκευση»»): «Στοιχεία επιχείρησης» is pushed over the tabs below 744, its own «Άκυρο · Αποθήκευση» at the
 * bottom; the list keeps the capsule (`98-settings/shots/m-list.png`). With an ended licence it has no bar and keeps the
 * tabs: the frame reads that part.
 */
export function isDoctorTillBusinessPage(basePath: string): boolean {
	return tillSettingsAddressOf(basePath)?.section === 'business';
}

/**
 * 🔴 D-W62-14 · U-81.2 (`120-pay-methods/shots/m-pay.png`: no capsule; `till.js` `noTabs` «K.sec === 'pay'»): «Τρόποι
 * πληρωμής» is pushed over the tabs below 744, its own «Άκυρο · Αποθήκευση» at the bottom (99's way). With an ended
 * licence there is no bar and it keeps the tabs (`m-expired.png`): the frame reads that part.
 */
export function isDoctorTillPayPage(basePath: string): boolean {
	return tillSettingsAddressOf(basePath)?.section === 'pay';
}

/**
 * 🔴 D-W61-39 · D-W61-3E · U-81.2 (`100-offices/shots/m-office.png`, `m-add.png`, `m-one.png`: no capsule; `till.js`
 * `noTabs`): the page of one office of «Έδρα και ιατρεία» (its «Άκυρο · Αποθήκευση» or «Άκυρο · Προσθήκη ταμείου» at the
 * bottom) and the steps of an address (their own bar) are pushed over the tabs below 744; «Έδρα και ιατρεία» itself keeps
 * the capsule (`m-list.png`). With an ended licence there is no bar: the frame reads that part. And the pages the till's
 * licence alone opens under the section (`lib/till-only`).
 */
export function isDoctorTillOfficePage(basePath: string): boolean {
	const address = tillSettingsAddressOf(basePath);
	return address?.section === 'offices' && (address.officeId !== null || address.step !== null);
}

/**
 * 🔴 D-W61-4E · U-81.2 (`101-provider/shots/m-form.png`, `m-gsis.png`: no capsule; `till.js` `noTabs`): the two forms of
 * «Σύνδεση με τον πάροχο» (their own «Άκυρο · Έλεγχος και αποθήκευση» at the bottom) are pushed over the tabs below 744;
 * the page of the provider's state keeps the capsule (`m-ok.png`, D-W61-3H's lesson). With an ended licence there is no
 * bar: the frame reads that part.
 */
export function isDoctorTillProviderFormPage(basePath: string): boolean {
	const address = tillSettingsAddressOf(basePath);
	return address?.section === 'provider' && address.form !== null;
}

/**
 * 🔴 D-W61-69 · U-81.2 (`103-serie/shots/m-open.png`, `m-new.png`, `m-tax.png`: no capsule; `m-expired.png`: the capsule):
 * a page under «Σειρές παραστατικών» — a new series, one series, one of its taxes, each with its «Άκυρο · …» at the bottom —
 * is pushed over the tabs below 744; «Σειρές παραστατικών» itself keeps the capsule. With an ended licence there is no bar:
 * the frame reads that part. And these pages are the till's licence alone's too (`lib/till-only`).
 */
export function isDoctorTillSeriesPage(basePath: string): boolean {
	const address = tillSettingsAddressOf(basePath);
	return address?.section === 'series' && address.page !== null;
}

/**
 * 🔴 D-W61-87 · U-81.2 (`105-item/shots/m-open.png`, `m-new.png`: no capsule; `m-expired.png`: the capsule): a page under
 * «Είδη και τιμές» — a new item, one item, 🔴 (D-W61-93) «Από τις υπηρεσίες μου», each with its «Άκυρο · …» at the bottom
 * — is pushed over the tabs below 744; «Είδη και τιμές» itself keeps the capsule. With an ended licence there is no bar:
 * the frame reads that part. And these pages pass the frame for the till's licence alone too (`lib/till-only`): «Από τις
 * υπηρεσίες μου» is not his, and its screen sends him (and an ended licence) back to the section.
 */
export function isDoctorTillItemPage(basePath: string): boolean {
	const address = tillSettingsAddressOf(basePath);
	return address?.section === 'items' && address.page !== null;
}

/**
 * 🔴 D-W62-38: a WebECR page under «Τερματικά καρτών» (a new terminal, a terminal, one of its steps) — the till's licence
 * alone's too (`lib/till-only`). Never a look-alike.
 */
export function isDoctorTillWebEcrPage(basePath: string): boolean {
	const address = tillSettingsAddressOf(basePath);
	return address?.section === 'terminals' && address.page !== null;
}

/**
 * 🔴 D-W63-25: one device's page under «Συσκευές και εκτυπωτές» («Η συσκευή», screen 125) — the till's licence alone's too
 * (`lib/till-only`). Never a look-alike.
 */
export function isDoctorTillDevicePage(basePath: string): boolean {
	const address = tillSettingsAddressOf(basePath);
	return address?.section === 'devices' && address.stationId !== null;
}

/**
 * 🔴 D-W62-38 · U-81.2 (`122-webecr/shots/m-new.png`, `m-code.png`, `m-edit.png`: no capsule; `m-view.png`: the capsule;
 * `sale.js:1766` `noTabs`): «Νέο τερματικό WebECR», «Ενεργοποίηση» and «Διόρθωση στοιχείων» — each with its «Άκυρο ·
 * Συνέχεια» / «Αργότερα · Ενεργοποίηση» / «Άκυρο · Αποθήκευση» at the bottom — are pushed over the tabs below 744; the
 * terminal's page keeps them, as 121. With an ended licence there is none of them: the frame reads that part.
 */
export function isDoctorTillWebEcrStepPage(basePath: string): boolean {
	const address = tillSettingsAddressOf(basePath);
	if (address?.section !== 'terminals' || address.page === null) return false;
	return address.page.kind === 'new' || address.page.step !== null;
}

/** The page under an office's hours its words name, `null` the hours themselves, `undefined` for any other. */
function readHoursPage(words: readonly string[]): DoctorHoursPage | null | undefined {
	const [page, second, ...deeper] = words;
	if (page === undefined) return null;
	if (deeper.length > 0) return undefined;
	if (page === HOURS_PAGE_WORDS.day) {
		const weekday = HOURS_WEEKDAYS.find((name) => name === second);
		return weekday ? { view: 'day', weekday } : undefined;
	}
	if (page === HOURS_PAGE_WORDS.date) {
		if (second === undefined) return { view: 'date', date: null };
		return isCalendarDay(second) ? { view: 'date', date: second } : undefined;
	}
	if (page === HOURS_PAGE_WORDS.vacation) {
		if (second === undefined) return { view: 'vacation', vacationId: null };
		return isUuid(second) ? { view: 'vacation', vacationId: second } : undefined;
	}
	if (second !== undefined) return undefined;
	if (page === HOURS_PAGE_WORDS.step) return { view: 'step' };
	return page === HOURS_PAGE_WORDS.period ? { view: 'period' } : undefined;
}

/**
 * What `/doctor/practice-settings/[...path]` shows: the list of its sections (from 950 with its first section beside
 * it), or «Ιατρεία» (`step: null`) or one step of «Νέο ιατρείο», or 🔴 (screen 87) one office (`officeId`) with the page
 * under it that is open (`page`, `null` the office itself), or 🔴 (screen 88) «Ασφαλιστικοί φορείς και ΕΟΠΥΥ», or 🔴
 * (screen 89) «Ώρες διαθεσιμότητας» of the main office (`officeId: null`) or of one office, with the page under it, or 🔴
 * (screen 91) «Ρυθμίσεις κρατήσεων» (`rule: null`) or the page of one rule, or 🔴 (screen 92) «Σύνδεση ημερολογίου»
 * (`choice: null`) or a page of the choice of one connection, or 🔴 (screen 93) «Ειδοποιήσεις και SMS» (`page: null`) or
 * its «Ιστορικό SMS», or 🔴 (screen 94) «Λογαριασμός γιατρού» (`page: null`) or one of its three pages.
 */
export type DoctorPracticeSettingsAddress =
	| { section: null }
	| { section: 'offices'; step: DoctorNewOfficeStep | null }
	| { section: 'offices'; step: null; officeId: string; page: DoctorOfficePage | null }
	| { section: 'insurers' }
	| { section: 'hours'; officeId: null; page: null }
	| { section: 'hours'; officeId: string; page: DoctorHoursPage | null }
	| { section: 'booking'; rule: DoctorBookingRule | null }
	| { section: 'calendar-sync'; choice: DoctorCalendarSyncChoice | null }
	| { section: 'notifications'; page: DoctorNotificationSettingsPage }
	| { section: 'account'; page: DoctorAccountPage | null };

/** The page under an office its words name (`photos`, `photos/<id>/crop`, `address/search` …), `undefined` for any other. */
function readOfficePage(words: readonly string[]): DoctorOfficePage | null | undefined {
	const [page, second, third, ...deeper] = words;
	if (page === undefined) return null;
	if (deeper.length > 0) return undefined;
	if (page === OFFICE_PAGE_WORDS.photos) {
		if (second === undefined) return { view: 'photos', cropId: null };
		return third === CROP_WORD && isUuid(second) ? { view: 'photos', cropId: second } : undefined;
	}
	if (page === OFFICE_PAGE_WORDS.address) {
		if (third !== undefined) return undefined;
		if (second === undefined) return { view: 'address', step: 'confirm' };
		if (second === OFFICE_ADDRESS_STEP_WORDS.find) return { view: 'address', step: 'find' };
		return second === OFFICE_ADDRESS_STEP_WORDS.pin ? { view: 'address', step: 'pin' } : undefined;
	}
	if (second !== undefined) return undefined;
	if (page === OFFICE_PAGE_WORDS.reach) return { view: 'reach' };
	if (page === OFFICE_PAGE_WORDS.amenities) return { view: 'amenities' };
	return page === OFFICE_PAGE_WORDS.payments ? { view: 'payments' } : undefined;
}

/**
 * 🔴 D-W53-21 · D-W53-39 · U-65.6: the route's rest read against a closed list — `''` the list, `offices` «Ιατρεία»,
 * `offices/new` and `offices/new/confirm|pin` the steps of «Νέο ιατρείο», 🔴 (screen 87) `offices/<id>` one office (a
 * server id) and its pages (`photos`, `photos/<imageId>/crop`, `address`, `address/search`, `address/pin`, `reach`,
 * `amenities`, `payments`), 🔴 (screen 88, D-W53-58 / 59) `insurers` alone, 🔴 (screen 89, D-W53-68) `hours`,
 * `hours/<officeId>` and its pages (`day/<weekday>`, `date`, `date/<YYYY-MM-DD>`, `vacation`, `vacation/<id>`, `step`,
 * `period`), 🔴 (screen 91, D-W53-90) `booking` and `booking/mode|cancellation|notice|horizon`, 🔴 (screen 92,
 * D-W53-100.1) `calendar-sync` and `calendar-sync/google|microsoft/read|write`, 🔴 (screen 93, D-W53-104.1)
 * `notifications` and `notifications/history`, 🔴 (screen 94, D-W53-108.1) `account` and `account/licences|email|insurance`;
 * anything else (a section without its screen yet, a look-alike, a slash more, an id that is not the server's, a day the
 * calendar lacks, a provider alone) is `undefined`, a 404.
 */
export function readDoctorPracticeSettingsAddress(
	rest: string | undefined
): DoctorPracticeSettingsAddress | undefined {
	if (!rest) return { section: null };
	const [section, page, step, ...deeper] = rest.split('/');
	if (section === INSURERS_WORD) return page === undefined ? { section: 'insurers' } : undefined;
	if (section === ACCOUNT_WORD) {
		if (page === undefined) return { section: 'account', page: null };
		const view = DOCTOR_ACCOUNT_PAGES.find((word) => word === page);
		return view && step === undefined ? { section: 'account', page: view } : undefined;
	}
	if (section === NOTIFICATIONS_WORD) {
		if (page === undefined) return { section: 'notifications', page: null };
		return page === SMS_HISTORY_WORD && step === undefined
			? { section: 'notifications', page: 'history' }
			: undefined;
	}
	if (section === CALENDAR_SYNC_WORD) {
		if (page === undefined) return { section: 'calendar-sync', choice: null };
		const provider = DOCTOR_CALENDAR_SYNC_PROVIDERS.find((word) => word === page);
		const view = DOCTOR_CALENDAR_SYNC_PAGES.find((word) => word === step);
		return provider && view && deeper.length === 0
			? { section: 'calendar-sync', choice: { provider, page: view } }
			: undefined;
	}
	if (section === BOOKING_WORD) {
		if (page === undefined) return { section: 'booking', rule: null };
		const rule = DOCTOR_BOOKING_RULES.find((word) => word === page);
		return rule && step === undefined ? { section: 'booking', rule } : undefined;
	}
	if (section === HOURS_WORD) {
		if (page === undefined) return { section: 'hours', officeId: null, page: null };
		if (!isUuid(page)) return undefined;
		const hoursPage = readHoursPage(rest.split('/').slice(2));
		return hoursPage === undefined
			? undefined
			: { section: 'hours', officeId: page, page: hoursPage };
	}
	if (section !== OFFICES_WORD) return undefined;
	if (page === undefined) return { section: 'offices', step: null };
	if (isUuid(page)) {
		const officePage = readOfficePage(rest.split('/').slice(2));
		return officePage === undefined
			? undefined
			: { section: 'offices', step: null, officeId: page, page: officePage };
	}
	if (page !== NEW_OFFICE_WORD || deeper.length > 0) return undefined;
	if (step === undefined) return { section: 'offices', step: 'find' };
	if (step === NEW_OFFICE_STEP_WORDS.confirm) return { section: 'offices', step: 'confirm' };
	return step === NEW_OFFICE_STEP_WORDS.pin ? { section: 'offices', step: 'pin' } : undefined;
}

/** The address of «Ρυθμίσεις ιατρείου» a path under `/doctor/practice-settings/` names, `undefined` for any other. */
function practiceSettingsAddressOf(basePath: string): DoctorPracticeSettingsAddress | undefined {
	return basePath.startsWith(`${doctorPracticeSettingsPath}/`)
		? readDoctorPracticeSettingsAddress(basePath.slice(doctorPracticeSettingsPath.length + 1))
		: undefined;
}

/**
 * 🔴 D-W53-22 · U-81.2: the three steps of «Νέο ιατρείο» are pushed over the tabs below 744 (`86-offices/shots/m-find.png`,
 * `m-confirm.png`, `m-pin.png`: no capsule, their own «Άκυρο / Πίσω · Συνέχεια» at the bottom); «Ιατρεία» and the list of
 * the settings keep the capsule (`m-full.png`, `m-dset.png`).
 */
export function isDoctorNewOfficePage(basePath: string): boolean {
	const address = practiceSettingsAddressOf(basePath);
	return address?.section === 'offices' && address.step !== null;
}

/**
 * 🔴 D-W53-39 · U-81.2 (`87-office/shots/m-reach.png`, `m-amen.png`, `m-addr.png`): the pages of one office with their
 * own «Άκυρο · Αποθήκευση» at the bottom — the three steps of its address, «Πώς θα σας βρουν», «Παροχές», «Πληρωμές» and
 * a photo's «Προσαρμογή» — are pushed over the tabs below 744; the office itself and its photos keep the capsule
 * (`m-hub.png`, `m-photos.png`, as screen 78's grid).
 */
export function isDoctorOfficeEditPage(basePath: string): boolean {
	const address = practiceSettingsAddressOf(basePath);
	if (!address || !('officeId' in address) || address.page === null) return false;
	return address.page.view !== 'photos' || address.page.cropId !== null;
}

/**
 * 🔴 D-W53-58 · U-81.2 (`88-insurers/shots/m-full.png`: no capsule): «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» is pushed over the
 * tabs below 744 — its own «Άκυρο · Αποθήκευση» at the bottom; the list of the settings keeps the capsule.
 */
export function isDoctorInsurersPage(basePath: string): boolean {
	return practiceSettingsAddressOf(basePath)?.section === 'insurers';
}

/**
 * 🔴 D-W53-68 · U-81.2 (`89-hours/shots/m-day.png`, `m-ex.png`, `m-vac.png`, `m-step.png`, `m-period.png`: no capsule): the
 * pages under an office's hours — a day, «Μία ημέρα», «Διακοπές», the step, the period — are pushed over the tabs below
 * 744, their own «Άκυρο · Αποθήκευση» at the bottom; «Ώρες διαθεσιμότητας» itself keeps the capsule (`m-hub.png`).
 */
export function isDoctorHoursEditPage(basePath: string): boolean {
	const address = practiceSettingsAddressOf(basePath);
	return address?.section === 'hours' && address.page !== null;
}

/**
 * 🔴 D-W53-90 · U-81.2 (`91-booking/shots/m-mode.png`, `m-cancel.png`, `m-horizon.png`: no capsule): the page of a rule of
 * «Ρυθμίσεις κρατήσεων» is pushed over the tabs below 744, its own «Άκυρο · Αποθήκευση» at the bottom; the hub keeps the
 * capsule (`m-hub.png`).
 */
export function isDoctorBookingRulePage(basePath: string): boolean {
	const address = practiceSettingsAddressOf(basePath);
	return address?.section === 'booking' && address.rule !== null;
}

/**
 * 🔴 D-W53-100.1 · U-81.2 (`92-calsync/shots/m-write.png`: no capsule): a page of the choice of «Σύνδεση ημερολογίου» is
 * pushed over the tabs below 744, its own «Άκυρο · Αποθήκευση» at the bottom; the hub keeps the capsule (`m-none.png`).
 */
export function isDoctorCalendarSyncChoicePage(basePath: string): boolean {
	const address = practiceSettingsAddressOf(basePath);
	return address?.section === 'calendar-sync' && address.choice !== null;
}

/**
 * 🔴 D-W53-104.1 · U-81.2 (`93-sms/shots/m-ledger.png`: no capsule; `sw.js` `S.ds === 'sms' && ntLedger`): «Ιστορικό SMS» is
 * pushed over the tabs below 744; «Ειδοποιήσεις και SMS» itself keeps the capsule (`m-hub.png`).
 */
export function isDoctorSmsHistoryPage(basePath: string): boolean {
	const address = practiceSettingsAddressOf(basePath);
	return address?.section === 'notifications' && address.page !== null;
}

/**
 * 🔴 D-W53-108.1 · U-81.2 (`94-account/shots/m-lic.png`, `m-email.png`, `m-code.png`, `m-ins.png`: no capsule): the three pages
 * of «Λογαριασμός γιατρού» are pushed over the tabs below 744 — the email and the insurance with their own «Άκυρο · …» at
 * the bottom; «Λογαριασμός γιατρού» itself keeps the capsule (`m-hub.png`).
 */
export function isDoctorAccountPage(basePath: string): boolean {
	const address = practiceSettingsAddressOf(basePath);
	return address?.section === 'account' && address.page !== null;
}

/** The address of «Το προφίλ μου» a path under `/doctor/profile/` names, `undefined` for any other path. */
function profileAddressOf(basePath: string): DoctorProfileAddress | undefined {
	return basePath.startsWith(`${doctorProfilePath}/`)
		? readDoctorProfileAddress(basePath.slice(doctorProfilePath.length + 1))
		: undefined;
}

/**
 * 🔴 D-W51-73 · U-81.2: «Μενού» of the capsule is the current tab on its own page and on every page of «Οι ασθενείς μου»
 * (a prefix rule: `/doctor/patients` and what is under it, never a look-alike word). 🔴 D-W51-89: and on the doctor's
 * notifications (screen 75 opens from the bell of «Μενού», inside the tab, `sw.js` `nt-back`). 🔴 D-W52-22: and on «Το
 * προφίλ μου» and its preview; 🔴 D-W52-41: and on the pages of its sections (the closed list of
 * `readDoctorProfileAddress`, never a look-alike). 🔴 D-W52-91: and on «Κριτικές» and its two pages (the closed list of
 * `readDoctorReviewsAddress`). 🔴 D-W52-102: and on «Τα άρθρα μου» and its pages (the closed list of
 * `readDoctorArticlesAddress`). 🔴 D-W53-02 · D-W53-21: and on «Ρυθμίσεις ιατρείου» and its pages (the closed list of
 * `readDoctorPracticeSettingsAddress`, never a look-alike). 🔴 D-W61-2H: and on «Ρυθμίσεις ταμείου» and its sections (the
 * closed list of `readDoctorTillSettingsAddress`).
 */
export function isDoctorMenuTab(basePath: string): boolean {
	return (
		basePath === doctorMenuPath ||
		basePath === doctorFramePaths.notifications ||
		basePath === doctorProfilePath ||
		basePath === doctorProfilePreviewPath ||
		profileAddressOf(basePath) !== undefined ||
		basePath === doctorReviewsPath ||
		reviewsAddressOf(basePath) !== undefined ||
		basePath === doctorArticlesPath ||
		articlesAddressOf(basePath) !== undefined ||
		basePath === doctorPracticeSettingsPath ||
		practiceSettingsAddressOf(basePath) !== undefined ||
		isDoctorTillSettingsPage(basePath) ||
		basePath === doctorPatientsPath ||
		basePath.startsWith(`${doctorPatientsPath}/`)
	);
}

/**
 * 🔴 D-W52-26 · U-81.2: «Δείτε πώς σας βλέπουν» is pushed over the tabs below 744, as the application's pushed page and as
 * the public profile it draws (its own booking bar at the bottom, no capsule).
 */
export function isDoctorProfilePreviewPage(basePath: string): boolean {
	return basePath === doctorProfilePreviewPath;
}

/**
 * 🔴 D-W52-40 · U-81.2: «Προσαρμογή» of a photo is pushed over the tabs below 744 too (the application's page without a
 * bar: its own «Άκυρο · Αποθήκευση» stands at the bottom); the photos' grid keeps the capsule
 * (`78-photos/shots/m-full.png`).
 */
export function isDoctorPhotoCropPage(basePath: string): boolean {
	const address = profileAddressOf(basePath);
	return address?.section === 'photos' && address.cropId !== null;
}

/**
 * 🔴 D-W52-59 · U-81.2: the choice of the specializations is pushed over the tabs below 744 too (`80-spec/shots/m-pick.png`:
 * no capsule, its own «Άκυρο · Αποθήκευση» at the bottom); screen 80 itself keeps the capsule (`m-full.png`).
 */
export function isDoctorSpecializationsPickPage(basePath: string): boolean {
	const address = profileAddressOf(basePath);
	return address?.section === 'specialty' && address.pick;
}

/**
 * 🔴 D-W52-63 · U-81.2: the page of ONE row of the biography is pushed over the tabs below 744 too (`81-cv/shots/m-edit.png`,
 * `m-new.png`: no capsule, its own «Άκυρο · Αποθήκευση» at the bottom); screen 81 itself keeps the capsule
 * (`m-full.png`).
 */
export function isDoctorCredentialPage(basePath: string): boolean {
	const address = profileAddressOf(basePath);
	return address?.section === 'cv' && address.item !== null;
}

/**
 * 🔴 D-W52-69 / 70 · U-81.2: the choice of the languages and the page of the four links are pushed over the tabs below
 * 744 too (`82-langs/shots/m-pick.png`, `m-soc.png`: no capsule, their own «Άκυρο · Αποθήκευση» at the bottom); screen
 * 82 itself keeps the capsule (`m-full.png`).
 */
export function isDoctorLanguagesStepPage(basePath: string): boolean {
	const address = profileAddressOf(basePath);
	return address?.section === 'languages' && address.page !== null;
}

/**
 * 🔴 D-W52-81 / 82 · U-81.2: ONE service, «Νέα υπηρεσία» and a new one are pushed over the tabs below 744 too
 * (`83-services/shots/m-edit.png`, `m-pick.png`, `m-new.png`: no capsule, their own bar at the bottom); screen 83 itself
 * keeps the capsule (`m-full.png`).
 */
export function isDoctorServicePage(basePath: string): boolean {
	const address = profileAddressOf(basePath);
	return address?.section === 'services' && address.page !== null;
}

/** The address of «Πελατολόγιο» a path under `/doctor/patients/` names, `undefined` for any other path. */
function patientsAddressOf(basePath: string): DoctorPatientsAddress | undefined {
	return basePath.startsWith(`${doctorPatientsPath}/`)
		? readDoctorPatientsAddress(basePath.slice(doctorPatientsPath.length + 1))
		: undefined;
}

/**
 * 🔴 D-W62-45 · D-W62-47 (screen 118): whether `basePath` is «Πελατολόγιο» at «Επιχειρήσεις» — a page of the till's licence
 * (none without one: the doctor's home instead), the pages of «Πελατολόγιο» of the till's licence alone. 🔴 D-W62-58
 * (screen 119): and every page of a business under it — its card, its two pages of change, «Νέος πελάτης» (the closed list
 * of `readDoctorPatientsAddress`, never a look-alike).
 */
export function isDoctorPatientsBusinessesPage(basePath: string): boolean {
	const view = patientsAddressOf(basePath)?.view;
	return view === 'businesses' || view === 'business' || view === 'new-business';
}

/**
 * 🔴 D-W62-58 · U-81.2: whether `basePath` is a page of change of a business («Επικοινωνία», «Στοιχεία τιμολογίου») or
 * «Νέος πελάτης» — pushed over the tabs below 744, as a record's «Στοιχεία ασθενή» (its own bar at the bottom).
 */
export function isDoctorBusinessStepPage(basePath: string): boolean {
	const address = patientsAddressOf(basePath);
	return (
		address?.view === 'new-business' || (address?.view === 'business' && address.step !== null)
	);
}

/**
 * 🔴 D-W51-76 · U-198.2 · U-81.2: whether `basePath` is «Στοιχεία ασθενή» or the join of a record — pushed over the tabs
 * below 744, as the application's (no capsule, its own bar at the bottom).
 */
export function isDoctorPatientStepPage(basePath: string): boolean {
	const address = basePath.startsWith(`${doctorPatientsPath}/`)
		? readDoctorPatientsAddress(basePath.slice(doctorPatientsPath.length + 1))
		: undefined;
	return address?.view === 'card' && address.step !== null;
}

/**
 * 🔴 D-W51-85 · U-81.2: «Μηνύματα» of the bar and of the capsule is the current tab on the doctor's messages and on every
 * page under them (a prefix rule: `/doctor/messages` and what is under it, never a look-alike word).
 */
export function isDoctorMessagesTab(basePath: string): boolean {
	return (
		basePath === doctorFramePaths.messages || basePath.startsWith(`${doctorFramePaths.messages}/`)
	);
}

/**
 * 🔴 D-W51-85 · U-81.2 (`m-thread.png`, `m-new.png`: no capsule): a conversation, one the doctor starts and «Προηγούμενες
 * συνομιλίες» are pushed over the tabs below 744, as the patient's (the list alone keeps the capsule).
 */
export function isDoctorMessagesPushedPage(basePath: string): boolean {
	return basePath.startsWith(`${doctorFramePaths.messages}/`);
}

/**
 * 🔴 D-W53-82 (screen 90, U-186.2 · U-236.1): «Ημερολόγιο», the doctor's second tab — `/doctor/calendar` with its view
 * (`?view=week|day`, the month by default), the day chosen (`?date=YYYY-MM-DD`, the server's today without one) and the
 * office (`?office=<id>`, every office without one); and inside the tab what the calendar opens (D-W53-84): one
 * appointment (`/<id>`, screen 68) and its step screens (`/<id>/reject|cancel|time|services|correction`, 69 / 70 / 71),
 * and «Νέο ραντεβού» (`/new`, screen 72) for the day chosen.
 */
export const doctorCalendarPath = '/doctor/calendar';
const CALENDAR_NEW_WORD = 'new';
export const doctorCalendarNewPath = `${doctorCalendarPath}/${CALENDAR_NEW_WORD}`;

/** The calendar's three views (`sw.js` `calPage`): «Μήνας» first, «Εβδομάδα», «Ημέρα». */
export type DoctorCalendarView = 'month' | 'week' | 'day';
export const DOCTOR_CALENDAR_VIEWS: readonly DoctorCalendarView[] = ['month', 'week', 'day'];

/** What the calendar shows: its view, the day chosen (`null` the server's today) and the office (`null` every one). */
export type DoctorCalendarState = {
	view: DoctorCalendarView;
	date: string | null;
	officeId: string | null;
};

/** What `/doctor/calendar/[...path]` shows: the calendar, one appointment it opened (and a step of it), or 72. */
export type DoctorCalendarAddress =
	| { view: 'calendar'; state: DoctorCalendarState }
	| {
			view: 'appointment';
			appointmentId: string;
			step: DoctorAppointmentStep | null;
			state: DoctorCalendarState;
	  }
	| { view: 'new'; state: DoctorCalendarState };

/**
 * 🔴 U-65.6: the calendar's search read against closed lists — a view of the three (any other reads the month), a day the
 * calendar has (anything else reads today), an office that is a server id (anything else every office).
 */
export function readDoctorCalendarState(search: ReadonlyURLSearchParams): DoctorCalendarState {
	const view = DOCTOR_CALENDAR_VIEWS.find((candidate) => candidate === search.get('view'));
	const date = search.get('date');
	const office = search.get('office');
	return {
		view: view ?? 'month',
		date: date && isCalendarDay(date) ? date : null,
		officeId: office && isUuid(office) ? office : null
	};
}

/**
 * 🔴 D-W53-82 / 84 · U-65.6: the route's rest read against a closed list — `''` the calendar, `new` screen 72, `<id>` (a
 * server id) one appointment and `<id>/reject|cancel|time|services|correction` its step screens; anything else (another
 * word, a slash, one level deeper, an id that is not the server's) is `undefined`, a 404.
 */
export function readDoctorCalendarAddress(
	rest: string | undefined,
	search: ReadonlyURLSearchParams
): DoctorCalendarAddress | undefined {
	const state = readDoctorCalendarState(search);
	if (!rest) return { view: 'calendar', state };
	if (rest === CALENDAR_NEW_WORD) return { view: 'new', state };
	const [appointmentId = '', step, ...deeper] = rest.split('/');
	if (!isUuid(appointmentId) || deeper.length > 0) return undefined;
	if (step === undefined) return { view: 'appointment', appointmentId, step: null, state };
	const known = STEPS.find((candidate) => candidate === step);
	return known ? { view: 'appointment', appointmentId, step: known, state } : undefined;
}

/** The calendar's search (`?view=…&date=…&office=…`): the month, today and every office leave the address bare. */
export function doctorCalendarSearch(state: DoctorCalendarState): string {
	const search = new URLSearchParams();
	if (state.view !== 'month') search.set('view', state.view);
	if (state.date) search.set('date', state.date);
	if (state.officeId) search.set('office', state.officeId);
	const query = search.toString();
	return query ? `?${query}` : '';
}

/** 🔴 D-W53-82: `/doctor/calendar/<id>` — screen 68 inside the tab «Ημερολόγιο». */
export function doctorCalendarAppointmentPath(appointmentId: string): string {
	return `${doctorCalendarPath}/${encodeURIComponent(appointmentId)}`;
}

/** 🔴 D-W53-82: `/doctor/calendar/<id>/<step>` — screens 69, 70, 71 of an appointment the calendar opened. */
export function doctorCalendarAppointmentStepPath(
	appointmentId: string,
	step: DoctorAppointmentStep
): string {
	return `${doctorCalendarAppointmentPath(appointmentId)}/${step}`;
}

/** The address of the calendar a path under `/doctor/calendar/` names, `undefined` for any other. */
function calendarAddressOf(basePath: string): DoctorCalendarAddress | undefined {
	if (basePath === doctorCalendarPath) return readDoctorCalendarAddress('', new URLSearchParams());
	return basePath.startsWith(`${doctorCalendarPath}/`)
		? readDoctorCalendarAddress(
				basePath.slice(doctorCalendarPath.length + 1),
				new URLSearchParams()
			)
		: undefined;
}

/**
 * 🔴 D-W53-82 · U-81.2: «Ημερολόγιο» of the bar and of the capsule is the current tab on the calendar and on what it opens
 * (the closed list of `readDoctorCalendarAddress`, never a look-alike).
 */
export function isDoctorCalendarTab(basePath: string): boolean {
	return calendarAddressOf(basePath) !== undefined;
}

/**
 * 🔴 D-W53-82 · U-81.2: the step screens of an appointment and «Νέο ραντεβού» opened from the calendar are pushed over the
 * tabs below 744 (their own bar at the bottom), as under «Ραντεβού»; the calendar and the appointment keep the capsule.
 */
export function isDoctorCalendarPushedPage(basePath: string): boolean {
	const address = calendarAddressOf(basePath);
	return address?.view === 'new' || (address?.view === 'appointment' && address.step !== null);
}

const CALENDAR_HUB_WORD = 'hours';

/**
 * The calendar an address of 89 was opened from: its state, and 🔴 D-W53-85.9 `hub` for a page opened from the hours'
 * hub the calendar opened (`&back=hours`) — back to that hub, the calendar kept —, none for the day «Αλλαγή» opened.
 */
export type DoctorCalendarReturn = DoctorCalendarState & { hub?: true };

/**
 * 🔴 D-W53-84: «Ώρες» and «Αλλαγή» of the calendar open screen 89 with the way back to it — `?from=calendar` and the
 * calendar's own search (its view, its day, its office): the hours' «‹» below 950, and «Αποθήκευση» / «Άκυρο» of the day
 * «Αλλαγή» opened, lead to the calendar on that same day. 🔴 D-W53-85.9: a page of the hub keeps it with `&back=hours`
 * (its «Αποθήκευση» / «Άκυρο» / «‹» lead to the hub, whose «‹» leads to the calendar); U-65.6: any other `back` is none.
 * `null` without `from=calendar` (the hours' own way).
 */
export function readDoctorCalendarReturn(
	search: ReadonlyURLSearchParams
): DoctorCalendarReturn | null {
	if (search.get('from') !== 'calendar') return null;
	const state = readDoctorCalendarState(search);
	return search.get('back') === CALENDAR_HUB_WORD ? { ...state, hub: true } : state;
}

/**
 * The search of an address of 89 opened from the calendar: `?from=calendar` and the calendar's state; 🔴 D-W53-85.9
 * `hub` for a page of the hours' hub (`&back=hours`).
 */
export function doctorCalendarReturnSearch(state: DoctorCalendarState, hub = false): string {
	const search = new URLSearchParams({ from: 'calendar' });
	if (state.view !== 'month') search.set('view', state.view);
	if (state.date) search.set('date', state.date);
	if (state.officeId) search.set('office', state.officeId);
	if (hub) search.set('back', CALENDAR_HUB_WORD);
	return `?${search.toString()}`;
}

/** Where the doctor's own pages of screen 151 stand under the address the team gives them. */
const SETUP_AREAS = [
	{ area: 'profile', path: doctorProfilePath },
	{ area: 'practice-settings', path: doctorPracticeSettingsPath }
] as const;

/** What of the profile only the eDoctor team corrects (U-207, U-209.2), each a page of its own under its section (U-102). */
const PROFILE_CORRECTIONS = {
	name: { section: 'about', word: 'name' },
	description: { section: 'about', word: 'description' },
	profession: { section: 'specialty', word: 'profession' },
	licence: { section: 'specialty', word: 'licence' }
} as const;
export type DoctorProfileCorrection = keyof typeof PROFILE_CORRECTIONS;

/**
 * Screen 151: the page of one correction, written as the doctor's own address and read only by the setup: under
 * `/doctor/profile` itself it is a 404.
 */
export function doctorProfileCorrectionPath(correction: DoctorProfileCorrection): string {
	const { section, word } = PROFILE_CORRECTIONS[correction];
	return `${doctorProfilePath}/${section}/${word}`;
}

function profileCorrectionOf(rest: string | undefined): DoctorProfileCorrection | undefined {
	const kinds = Object.keys(PROFILE_CORRECTIONS) as DoctorProfileCorrection[];
	return kinds.find(
		(kind) => `${PROFILE_CORRECTIONS[kind].section}/${PROFILE_CORRECTIONS[kind].word}` === rest
	);
}

/**
 * What `…/setup/[...path]` shows (wave 7.2, screen 151): a page of «Το προφίλ μου», with the correction open in its
 * section's place, or a page of «Ρυθμίσεις ιατρείου».
 */
export type DoctorSetupAddress =
	| { area: 'profile'; address: DoctorProfileAddress; correction?: DoctorProfileCorrection }
	| { area: 'practice-settings'; address: DoctorPracticeSettingsAddress };

/**
 * Wave 7.2 · screen 151: the eDoctor team opens the doctor's pages under an address of its own (`base`). An address of the
 * doctor's pages becomes the same page there; one the setup does not have (`home`: «Μενού», the appointments, the preview)
 * leads to the doctor's card; anything outside `/doctor` stays as it is. 🔴 No link of the setup opens a page of `/doctor`.
 */
export function doctorSetupPath(path: string, to: { base: string; home: string }): string {
	const [page] = path.split(/[?#]/u, 1);
	const suffix = path.slice(page.length);
	if (page !== doctorTodayPath && !page.startsWith(`${doctorTodayPath}/`)) return path;
	const found = SETUP_AREAS.find((area) => page === area.path || page.startsWith(`${area.path}/`));
	if (!found || !readDoctorSetupAddress(`${found.area}${page.slice(found.path.length)}`)) {
		return to.home;
	}
	return `${to.base}/${found.area}${page.slice(found.path.length)}${suffix}`;
}

/**
 * `…/setup/[...path]` against its closed list (screen 151): the bare address is the profile; `null`, a 404, for what no page
 * has and for what only the doctor may do — the calendar's connection, the notifications, the licences' own page.
 */
export function readDoctorSetupAddress(rest: string | undefined): DoctorSetupAddress | null {
	const [area, ...words] = (rest || 'profile').split('/');
	const under = words.length > 0 ? words.join('/') : undefined;
	if (area === 'profile') {
		const correction = profileCorrectionOf(under);
		const address = readDoctorProfileAddress(correction ? words[0] : under);
		if (!address) return null;
		return correction ? { area, address, correction } : { area, address };
	}
	if (area !== 'practice-settings') return null;
	const address = readDoctorPracticeSettingsAddress(under);
	if (!address || address.section === 'calendar-sync' || address.section === 'notifications') {
		return null;
	}
	if (address.section === 'account' && address.page === 'licences') return null;
	return { area, address };
}
