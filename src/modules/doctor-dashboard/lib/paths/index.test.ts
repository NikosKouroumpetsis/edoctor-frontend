import { describe, expect, it } from 'vitest';
import {
	doctorTillPersonPath,
	isDoctorTillBusinessDocumentsPage,
	isDoctorTillPersonPage,
	readDoctorTillPersonAddress,
	doctorTillAttentionPath,
	isDoctorTillAttentionPage,
	doctorTillExportPath,
	doctorTillExportSearch,
	doctorTillReportsPath,
	doctorTillReportsSearch,
	isDoctorTillExportPage,
	isDoctorTillReportsPage,
	readDoctorTillExportSearch,
	readDoctorTillReportsSearch,
	doctorTillDocumentCreditPath,
	doctorTillDocumentFixPath,
	doctorTillDocumentRefundPath,
	doctorTillDocumentPath,
	doctorTillDocumentsPath,
	isDoctorTillCreditPage,
	isDoctorTillFixPage,
	isDoctorTillRefundPage,
	isDoctorTillDocumentPage,
	readDoctorTillFixAddress,
	readDoctorTillRefundAddress,
	readDoctorTillDocumentAddress,
	doctorTillSaleAddPath,
	doctorTillSaleCartPath,
	doctorTillSaleCustomerPath,
	doctorTillSaleDonePath,
	doctorTillSalePayPath,
	doctorTillSaleLinePath,
	doctorTillSalePath,
	doctorTillSaleRunPath,
	isDoctorTillSalePage,
	isDoctorTillTab,
	readDoctorTillSaleAddress,
	DOCTOR_TILL_PROVIDER_FORMS,
	DOCTOR_TILL_SERIES_TAXES,
	DOCTOR_TILL_SETTINGS_SECTIONS,
	doctorTillFromServicesPath,
	doctorTillItemPagePath,
	doctorTillItemsPath,
	doctorTillNewItemPath,
	doctorTillNewSeriesPath,
	doctorTillPayPath,
	doctorTillDevicePath,
	doctorTillDevicesPath,
	doctorTillLookPath,
	doctorTillDeliveryPath,
	doctorTillSeriesOfficeSearch,
	doctorTillSeriesPagePath,
	doctorTillSeriesPath,
	doctorTillSeriesTaxPath,
	doctorTillTerminalsPath,
	doctorTillNewWebEcrPath,
	doctorTillWebEcrPath,
	doctorTillWebEcrStepPath,
	isDoctorTillDevicePage,
	isDoctorTillWebEcrPage,
	isDoctorTillWebEcrStepPage,
	isDoctorTillItemPage,
	isDoctorTillPayPage,
	isDoctorTillSeriesPage,
	readDoctorTillSeriesOffice,
	doctorTillNewOfficeStepPath,
	doctorTillOfficeAddressPath,
	doctorTillOfficePath,
	doctorTillOfficesPath,
	doctorTillProviderFormPath,
	doctorTillSettingsPath,
	doctorTillSettingsSectionPath,
	isDoctorTillBusinessPage,
	isDoctorTillOfficePage,
	isDoctorTillProviderFormPage,
	isDoctorTillSettingsPage,
	readDoctorTillSettingsAddress,
	DOCTOR_BOOKING_RULES,
	doctorBookingPath,
	doctorBookingReturnSearch,
	doctorBookingRulePath,
	isDoctorBookingRulePage,
	readDoctorBookingReturn,
	DOCTOR_CALENDAR_SYNC_PAGES,
	DOCTOR_CALENDAR_SYNC_PROVIDERS,
	doctorCalendarSyncChoicePath,
	doctorCalendarSyncPath,
	isDoctorCalendarSyncChoicePage,
	readDoctorCalendarSyncReturn,
	doctorNotificationSettingsPath,
	doctorSmsHistoryPath,
	isDoctorSmsHistoryPage,
	doctorCalendarAppointmentPath,
	doctorCalendarAppointmentStepPath,
	doctorCalendarNewPath,
	doctorCalendarPath,
	doctorCalendarReturnSearch,
	doctorCalendarSearch,
	isDoctorCalendarPushedPage,
	isDoctorCalendarTab,
	readDoctorCalendarAddress,
	readDoctorCalendarReturn,
	readDoctorCalendarState,
	doctorInsurersPath,
	isDoctorInsurersPage,
	doctorNewOfficePath,
	doctorNewOfficeStepPath,
	doctorOfficePagePath,
	doctorOfficePath,
	doctorOfficesPath,
	doctorPracticeSettingsPath,
	isDoctorNewOfficePage,
	isDoctorOfficeEditPage,
	readDoctorPracticeSettingsAddress,
	doctorHoursOfficePath,
	doctorHoursPagePath,
	doctorHoursPath,
	isDoctorHoursEditPage,
	doctorArticlePath,
	doctorArticlesPath,
	doctorNewArticlePath,
	isDoctorArticlePage,
	readDoctorArticlesAddress,
	doctorAppointmentPath,
	doctorAppointmentsSearch,
	doctorAppointmentStepPath,
	doctorFramePaths,
	doctorNewAppointmentPath,
	doctorNewAppointmentSearch,
	doctorPatientPath,
	doctorPatientsBusinessesPath,
	doctorPatientsBusinessPath,
	doctorPatientsBusinessStepPath,
	doctorPatientsNewBusinessPath,
	isDoctorBusinessStepPage,
	doctorPatientStepPath,
	doctorProfileAboutPath,
	doctorProfilePath,
	doctorProfilePhotoCropPath,
	doctorProfilePhotosPath,
	doctorProfilePreviewPath,
	doctorProfileCvItemPath,
	doctorProfileCvPath,
	doctorProfileLanguagesPath,
	doctorProfileNetworksPath,
	doctorProfileNewServiceItemPath,
	doctorProfileNewServicePath,
	doctorProfileServicePath,
	doctorProfileServicesPath,
	doctorProfileSpecializationsPath,
	doctorProfileSpecialtyPath,
	doctorProfileSpokenLanguagesPath,
	isDoctorAppointmentStepPage,
	isDoctorLanguagesStepPage,
	isDoctorMenuTab,
	isDoctorMessagesPushedPage,
	isDoctorMessagesTab,
	isDoctorPatientStepPage,
	isDoctorPatientsBusinessesPage,
	isDoctorPhotoCropPage,
	isDoctorProfilePreviewPage,
	isDoctorReasonStep,
	isDoctorCredentialPage,
	isDoctorServicePage,
	isDoctorSpecializationsPickPage,
	isDoctorTodayTab,
	readDoctorAppointmentsAddress,
	readDoctorPatientsAddress,
	readDoctorProfileAddress,
	doctorReviewsPath,
	doctorReviewsSearch,
	doctorReviewStepPath,
	isDoctorReviewStepPage,
	readDoctorReviewsAddress,
	doctorAccountPagePath,
	doctorAccountPath,
	doctorTermsUpcomingSearch,
	doctorTillPath,
	doctorTillSetupPath,
	isDoctorAccountPage,
	isDoctorTillSetupPage
} from '.';

const OFFICE = '0193d000-0000-7000-8000-0000000000f2';
const read = (rest: string | undefined, search = '') =>
	readDoctorAppointmentsAddress(rest, new URLSearchParams(search));

describe('🔴 D-W51-31 · the doctor’s «Ραντεβού» in the address (screen 67)', () => {
	it('the list: «Επερχόμενα» by default, the three pills by their word, the office by its id', () => {
		expect(read(undefined)).toEqual({ view: 'list', tab: 'upcoming', officeId: null });
		expect(read('', 'tab=requests')).toEqual({ view: 'list', tab: 'requests', officeId: null });
		expect(read('', `tab=history&office=${OFFICE}`)).toEqual({
			view: 'list',
			tab: 'history',
			officeId: OFFICE
		});
	});

	// Rewrites «any rest is no page (68 comes with step 4)» of step 3: D-W51-36 opens `/<id>` with screen 68 (card w51-w4);
	// then «`<id>/reject` is no page» of step 4: D-W51-46 opens `/<id>/reject|cancel` with screen 69 (card w51-w5).
	it('U-65.6 (negative): another word is «Επερχόμενα», an office that is no id is every office; a rest that is no server id is no page', () => {
		expect(read('', 'tab=HISTORY&office=<b>')).toEqual({
			view: 'list',
			tab: 'upcoming',
			officeId: null
		});
		for (const rest of ['requests', '/', `${OFFICE}/`, `${OFFICE}x`, '<script>', '../menu']) {
			expect(read(rest), rest).toBeUndefined();
		}
	});

	// The address of `/<id>` carries `step: null` since D-W51-46 (card w51-w5): the appointment itself, no step screen.
	it('🔴 D-W51-36: `/<id>` (a server id, one level) is the appointment, with the list’s pill and office kept', () => {
		expect(read(OFFICE)).toEqual({
			view: 'appointment',
			appointmentId: OFFICE,
			step: null,
			tab: 'upcoming',
			officeId: null
		});
		expect(read(OFFICE, `tab=history&office=${OFFICE}`)).toEqual({
			view: 'appointment',
			appointmentId: OFFICE,
			step: null,
			tab: 'history',
			officeId: OFFICE
		});
		expect(doctorAppointmentPath(OFFICE)).toBe(`/doctor/appointments/${OFFICE}`);
	});

	it('🔴 D-W51-46: `/<id>/reject` and `/<id>/cancel` are screen 69 over the appointment, with the pill and office kept', () => {
		expect(read(`${OFFICE}/reject`, 'tab=requests')).toEqual({
			view: 'appointment',
			appointmentId: OFFICE,
			step: 'reject',
			tab: 'requests',
			officeId: null
		});
		expect(read(`${OFFICE}/cancel`, `office=${OFFICE}`)).toEqual({
			view: 'appointment',
			appointmentId: OFFICE,
			step: 'cancel',
			tab: 'upcoming',
			officeId: OFFICE
		});
		expect(doctorAppointmentStepPath(OFFICE, 'reject')).toBe(
			`/doctor/appointments/${OFFICE}/reject`
		);
		expect(doctorAppointmentStepPath(OFFICE, 'cancel')).toBe(
			`/doctor/appointments/${OFFICE}/cancel`
		);
	});

	it('🔴 D-W51-51 · D-W51-52: `/<id>/time` and `/<id>/services` are screen 70 over the appointment, with the pill and office kept', () => {
		expect(read(`${OFFICE}/time`, 'tab=requests')).toEqual({
			view: 'appointment',
			appointmentId: OFFICE,
			step: 'time',
			tab: 'requests',
			officeId: null
		});
		expect(read(`${OFFICE}/services`, `tab=history&office=${OFFICE}`)).toEqual({
			view: 'appointment',
			appointmentId: OFFICE,
			step: 'services',
			tab: 'history',
			officeId: OFFICE
		});
		expect(doctorAppointmentStepPath(OFFICE, 'time')).toBe(`/doctor/appointments/${OFFICE}/time`);
		expect(doctorAppointmentStepPath(OFFICE, 'services')).toBe(
			`/doctor/appointments/${OFFICE}/services`
		);
		// Screen 69 keeps its two steps; screens 70 and 71 have their own slices.
		expect(
			['reject', 'cancel', 'time', 'services', 'correction'].map((step) =>
				isDoctorReasonStep(step as never)
			)
		).toEqual([true, true, false, false, false]);
	});

	it('🔴 D-W51-62 · U-102: διόρθωση = οθόνη — `/<id>/correction` is screen 71 over the appointment, with the pill and office kept', () => {
		expect(read(`${OFFICE}/correction`, `tab=history&office=${OFFICE}`)).toEqual({
			view: 'appointment',
			appointmentId: OFFICE,
			step: 'correction',
			tab: 'history',
			officeId: OFFICE
		});
		expect(doctorAppointmentStepPath(OFFICE, 'correction')).toBe(
			`/doctor/appointments/${OFFICE}/correction`
		);
	});

	// Rewrites «D-W51-46 / U-65.6 (negative): depth 2 with ONLY those two words»: D-W51-51 (step 6) adds `time` and
	// `services` to the closed list, card w51-w6 §2; any other word stays a 404.
	// Rewrites «… ONLY the four words `reject | cancel | time | services`»: D-W51-62 (step 7) adds `correction`, card w51-w7
	// §2; any other word stays a 404.
	it('🔴 D-W51-46 · D-W51-51 · D-W51-62 / U-65.6 (negative): depth 2 with ONLY the five words `reject | cancel | time | services | correction` — another word, a capital, deeper, an id that is not the server’s is no page', () => {
		for (const rest of [
			`${OFFICE}/Correction`,
			`${OFFICE}/correct`,
			`${OFFICE}/fix`,
			`${OFFICE}/outcome`,
			`${OFFICE}/correction/`,
			`${OFFICE}/correction/x`,
			`${OFFICE}/Reject`,
			`${OFFICE}/move`,
			`${OFFICE}/Time`,
			`${OFFICE}/service`,
			`${OFFICE}/charges`,
			`${OFFICE}/time/`,
			`${OFFICE}/services/x`,
			`${OFFICE}/reject/`,
			`${OFFICE}/reject/x`,
			`${OFFICE}/cancel/reject`,
			`${OFFICE}x/reject`,
			'reject',
			'/reject',
			'<script>/reject',
			`${OFFICE}/%3Cscript%3E`
		]) {
			expect(read(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W51-69: `new` is screen 72 — from «Ραντεβού» (its pill and office), `?from=today` from «Σήμερα», `?kind=&id=` a patient chosen', () => {
		expect(read('new')).toEqual({
			view: 'new',
			patient: null,
			from: 'list',
			tab: 'upcoming',
			officeId: null
		});
		expect(read('new', `tab=history&office=${OFFICE}&kind=relative&id=${OFFICE}`)).toEqual({
			view: 'new',
			patient: { kind: 'relative', id: OFFICE },
			from: 'list',
			tab: 'history',
			officeId: OFFICE
		});
		expect(read('new', 'from=today')).toMatchObject({ view: 'new', from: 'today' });
		// (negative, U-65.6) a patient of another word or no server id is none; another origin is the list; deeper is no page.
		for (const search of [
			`kind=Record&id=${OFFICE}`,
			'kind=record&id=x',
			`kind=doctor&id=${OFFICE}`
		]) {
			expect(read('new', search), search).toMatchObject({ patient: null });
		}
		expect(read('new', 'from=TODAY')).toMatchObject({ from: 'list' });
		for (const rest of ['new/x', 'New', 'new/', `new/${OFFICE}`])
			expect(read(rest), rest).toBeUndefined();
	});

	it('D-W51-69: the search after `/doctor/appointments/new` — `?from=today` alone from «Σήμερα», the list’s pill and office from «Ραντεβού», the patient last', () => {
		expect(doctorNewAppointmentPath).toBe('/doctor/appointments/new');
		expect(doctorNewAppointmentSearch({ from: 'today', tab: 'history', officeId: OFFICE })).toBe(
			'?from=today'
		);
		expect(doctorNewAppointmentSearch({ from: 'list', tab: 'upcoming', officeId: null })).toBe('');
		expect(doctorNewAppointmentSearch({ from: 'list', tab: 'requests', officeId: OFFICE })).toBe(
			`?tab=requests&office=${OFFICE}`
		);
		expect(
			doctorNewAppointmentSearch({ from: 'today', patient: { kind: 'record', id: OFFICE } })
		).toBe(`?from=today&kind=record&id=${OFFICE}`);
	});

	// Rewrites «only screen 69 is pushed over the tabs»: D-W51-51 / 52 push screen 70 the same way (`m-move.png`).
	// Rewrites «only screens 69 and 70 …»: D-W51-62 (step 7) pushes screen 71 the same way (`m-fix.png`), card w51-w7 §2.
	// Rewrites «only screens 69, 70 and 71 …»: D-W51-69 (step 8) pushes screen 72 the same way (`m-search.png`), card w51-w8.
	it('🔴 D-W51-46 · D-W51-51 · D-W51-62 · D-W51-69 · U-81.2: only screens 69, 70, 71 and 72 are pushed over the tabs — never the list, the 68 or a look-alike', () => {
		expect(isDoctorAppointmentStepPage('/doctor/appointments/new')).toBe(true);
		expect(isDoctorAppointmentStepPage(`/doctor/appointments/${OFFICE}/correction`)).toBe(true);
		expect(isDoctorAppointmentStepPage(`/doctor/appointments/${OFFICE}/reject`)).toBe(true);
		expect(isDoctorAppointmentStepPage(`/doctor/appointments/${OFFICE}/cancel`)).toBe(true);
		expect(isDoctorAppointmentStepPage(`/doctor/appointments/${OFFICE}/time`)).toBe(true);
		expect(isDoctorAppointmentStepPage(`/doctor/appointments/${OFFICE}/services`)).toBe(true);
		for (const path of [
			'/doctor/appointments',
			`/doctor/appointments/${OFFICE}`,
			`/doctor/appointments/${OFFICE}/move`,
			`/doctor/appointments/${OFFICE}/outcome`,
			`/doctor/appointments/${OFFICE}/correction/x`,
			`/doctor/appointments/${OFFICE}/reject/x`,
			'/doctor/appointments/new/x',
			'/doctor/appointments/New',
			'/doctor/appointments/x/reject',
			`/appointments/${OFFICE}/cancel`,
			'/doctor'
		]) {
			expect(isDoctorAppointmentStepPage(path), path).toBe(false);
		}
	});

	it('the search after the path: the default pill and every office leave it bare', () => {
		expect(doctorAppointmentsSearch('upcoming', null)).toBe('');
		expect(doctorAppointmentsSearch('requests', null)).toBe('?tab=requests');
		expect(doctorAppointmentsSearch('history', OFFICE)).toBe(`?tab=history&office=${OFFICE}`);
		expect(doctorAppointmentsSearch('upcoming', OFFICE)).toBe(`?office=${OFFICE}`);
	});

	it('🔴 D-W51-31: «Σήμερα» is the current tab on `/doctor` and on `/doctor/appointments…` — never on a look-alike word', () => {
		for (const path of [
			'/doctor',
			'/doctor/appointments',
			`/doctor/appointments/${OFFICE}`,
			`/doctor/appointments/${OFFICE}/reject`
		]) {
			expect(isDoctorTodayTab(path), path).toBe(true);
		}
		for (const path of [
			'/doctor/menu',
			'/doctor/appointmentsx',
			'/doctor/appointment',
			'/appointments',
			'/doctor/onboarding'
		]) {
			expect(isDoctorTodayTab(path), path).toBe(false);
		}
	});
});

describe('🔴 D-W51-73 · screen 73 «Οι ασθενείς μου» in the address', () => {
	const ID = '0193d000-0000-7000-8000-0000000000b3';

	it('`/doctor/patients` is the list; `<kind>/<id>` one card (account · relative · record); a record’s `/edit` and `/merge`', () => {
		expect(readDoctorPatientsAddress(undefined)).toEqual({ view: 'list' });
		expect(readDoctorPatientsAddress('')).toEqual({ view: 'list' });
		for (const kind of ['account', 'relative', 'record'] as const) {
			expect(readDoctorPatientsAddress(`${kind}/${ID}`), kind).toEqual({
				view: 'card',
				key: { kind, id: ID },
				step: null
			});
		}
		expect(readDoctorPatientsAddress(`record/${ID}/edit`)).toEqual({
			view: 'card',
			key: { kind: 'record', id: ID },
			step: 'edit'
		});
		expect(readDoctorPatientsAddress(`record/${ID}/merge`)).toMatchObject({ step: 'merge' });
		expect(doctorPatientPath({ kind: 'relative', id: ID })).toBe(`/doctor/patients/relative/${ID}`);
		expect(doctorPatientStepPath({ kind: 'record', id: ID }, 'edit')).toBe(
			`/doctor/patients/record/${ID}/edit`
		);
	});

	// Widened by D-W62-47 (wave 6.2, card w62-w4, screen 118): `businesses` alone, the businesses of «Πελατολόγιο».
	it('🔴 D-W62-47: `/doctor/patients/businesses` is «Πελατολόγιο» at «Επιχειρήσεις» — that word alone; its page is the one address', () => {
		expect(doctorPatientsBusinessesPath).toBe('/doctor/patients/businesses');
		expect(readDoctorPatientsAddress('businesses')).toEqual({ view: 'businesses' });
		expect(isDoctorPatientsBusinessesPage('/doctor/patients/businesses')).toBe(true);
		for (const path of [
			'/doctor/patients',
			'/doctor/patients/Businesses',
			'/doctor/patients/business',
			'/doctor/patientsbusinesses',
			'/patients/businesses',
			`/doctor/patients/account/${ID}`,
			// Rewritten by D-W62-58 (card w62-w5): a business's own pages are its pages now; a look-alike under it still not.
			'/doctor/patients/businesses/x/y',
			'/doctor/patients/businesses/new/x'
		]) {
			expect(isDoctorPatientsBusinessesPage(path), path).toBe(false);
		}
	});

	// Rewritten by D-W62-58 (wave 6.2, card w62-w5, screen 119): under `businesses` a business's card, its two pages of
	// change and «Νέος πελάτης» — the closed list, every look-alike still a 404.
	it('🔴 D-W62-58: `businesses/new`, `businesses/<id>` and its `contact` / `edit` — the closed list of screen 119', () => {
		expect(doctorPatientsNewBusinessPath).toBe('/doctor/patients/businesses/new');
		expect(doctorPatientsBusinessPath(ID)).toBe(`/doctor/patients/businesses/${ID}`);
		expect(doctorPatientsBusinessStepPath(ID, 'contact')).toBe(
			`/doctor/patients/businesses/${ID}/contact`
		);
		expect(doctorPatientsBusinessStepPath(ID, 'edit')).toBe(
			`/doctor/patients/businesses/${ID}/edit`
		);
		expect(readDoctorPatientsAddress('businesses/new')).toEqual({ view: 'new-business' });
		expect(readDoctorPatientsAddress(`businesses/${ID}`)).toEqual({
			view: 'business',
			traderId: ID,
			step: null
		});
		expect(readDoctorPatientsAddress(`businesses/${ID}/contact`)).toEqual({
			view: 'business',
			traderId: ID,
			step: 'contact'
		});
		expect(readDoctorPatientsAddress(`businesses/${ID}/edit`)).toEqual({
			view: 'business',
			traderId: ID,
			step: 'edit'
		});
		// An id escaped into ONE segment, whatever it holds.
		expect(doctorPatientsBusinessPath('a/b')).toBe('/doctor/patients/businesses/a%2Fb');
	});

	it('🔴 D-W62-58 / U-65.6 (negative): under `businesses` a word, an id that is not the server’s, a step of `new`, a slash more, a capital or a look-alike is no page (a 404)', () => {
		for (const rest of [
			'businesses/',
			'businesses/x',
			'businesses/x/y',
			'businesses/New',
			'businesses/new/',
			'businesses/new/contact',
			'businesses/new/edit',
			`businesses/${ID}/`,
			`businesses/${ID}/Contact`,
			`businesses/${ID}/delete`,
			`businesses/${ID}/merge`,
			`businesses/${ID}/contact/`,
			`businesses/${ID}/contact/x`,
			`businesses/${ID}x`,
			`businesses/${ID.toUpperCase()}x`,
			'businesses/<script>',
			'businesses/%2e%2e',
			'Businesses',
			'BUSINESSES',
			'business',
			'businessesx',
			' businesses',
			'businesses%20',
			'../businesses',
			`business/${ID}`
		]) {
			expect(readDoctorPatientsAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W62-58: every page of a business is a page of the till’s businesses; «Νέος πελάτης» and the two pages of change are pushed below 744, the card is not', () => {
		for (const path of [
			'/doctor/patients/businesses',
			'/doctor/patients/businesses/new',
			`/doctor/patients/businesses/${ID}`,
			`/doctor/patients/businesses/${ID}/contact`,
			`/doctor/patients/businesses/${ID}/edit`
		]) {
			expect(isDoctorPatientsBusinessesPage(path), path).toBe(true);
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorPatientStepPage(path), path).toBe(false);
		}
		expect(isDoctorBusinessStepPage('/doctor/patients/businesses/new')).toBe(true);
		expect(isDoctorBusinessStepPage(`/doctor/patients/businesses/${ID}/contact`)).toBe(true);
		expect(isDoctorBusinessStepPage(`/doctor/patients/businesses/${ID}/edit`)).toBe(true);
		for (const path of [
			'/doctor/patients/businesses',
			`/doctor/patients/businesses/${ID}`,
			`/doctor/patients/businesses/${ID}/x`,
			`/doctor/patients/record/${ID}/edit`,
			'/doctor/patients/businesses/new/x'
		]) {
			expect(isDoctorBusinessStepPage(path), path).toBe(false);
		}
	});

	it('D-W51-73 / U-65.6 (negative): another kind, a capital, an id that is not the server’s, deeper, or a step of an account or a relative is no page (a 404)', () => {
		for (const rest of [
			`doctor/${ID}`,
			`Account/${ID}`,
			`patient/${ID}`,
			'account/x',
			'account/<script>',
			`account/${ID}x`,
			'account',
			`account/${ID}/`,
			`account/${ID}/edit`,
			`relative/${ID}/merge`,
			`record/${ID}/delete`,
			`record/${ID}/Edit`,
			`record/${ID}/edit/x`,
			`record/../${ID}`
		]) {
			expect(readDoctorPatientsAddress(rest), rest).toBeUndefined();
		}
	});

	// Widened by D-W53-02 · D-W53-21 (wave 5.3, card w53-w1, card §3): «Ρυθμίσεις ιατρείου» and its pages open inside the
	// tab «Μενού» too (the closed list of `readDoctorPracticeSettingsAddress`); never a look-alike.
	it('🔴 D-W51-73 · D-W53-02 · D-W53-21 · U-81.2: «Μενού» is the current tab on `/doctor/menu`, on `/doctor/patients…` and on «Ρυθμίσεις ιατρείου»; only a record’s two screens are pushed over the tabs', () => {
		for (const path of [
			'/doctor/menu',
			'/doctor/patients',
			`/doctor/patients/account/${ID}`,
			// Widened by D-W62-47 (card w62-w4, screen 118): «Πελατολόγιο» at «Επιχειρήσεις» opens inside the tab too.
			'/doctor/patients/businesses',
			'/doctor/practice-settings',
			'/doctor/practice-settings/offices',
			'/doctor/practice-settings/offices/new',
			'/doctor/practice-settings/offices/new/pin'
		]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
		}
		for (const path of [
			'/doctor',
			'/doctor/patientsx',
			'/doctor/patient',
			'/patients',
			'/doctor/practice-settingsx',
			'/doctor/practice-settings/x',
			'/doctor/practice-settings/offices/new/x'
		]) {
			expect(isDoctorMenuTab(path), path).toBe(false);
		}
		expect(isDoctorPatientStepPage(`/doctor/patients/record/${ID}/edit`)).toBe(true);
		expect(isDoctorPatientStepPage(`/doctor/patients/record/${ID}/merge`)).toBe(true);
		for (const path of [
			'/doctor/patients',
			'/doctor/patients/businesses',
			`/doctor/patients/record/${ID}`,
			`/doctor/patients/account/${ID}/edit`,
			`/doctor/patients/record/x/edit`,
			`/patients/record/${ID}/edit`
		]) {
			expect(isDoctorPatientStepPage(path), path).toBe(false);
		}
	});

	it('🔴 D-W52-22 · D-W52-26 · U-81.2: «Μενού» is the current tab on «Το προφίλ μου» and its preview — the two addresses, never a look-alike; only the preview is pushed over the tabs', () => {
		expect(doctorProfilePath).toBe('/doctor/profile');
		expect(doctorProfilePreviewPath).toBe('/doctor/profile/preview');
		for (const path of ['/doctor/profile', '/doctor/profile/preview']) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTodayTab(path), path).toBe(false);
			expect(isDoctorMessagesTab(path), path).toBe(false);
		}
		for (const path of [
			'/doctor/profiles',
			'/doctor/profilex',
			'/doctor/profile/previews',
			'/doctor/profile/preview/x',
			// Widened by D-W52-41 (screen 78): `/doctor/profile/photos` is a page now (the next case); a section whose
			// screen is not built yet, and every look-alike of the photos' address, stay no page.
			// Widened by D-W52-49 (screen 79): `/doctor/profile/about` is a page now (its own case below); its look-alikes not.
			// Widened by D-W52-81 (screen 83): `/doctor/profile/services` is a page now (its own case below); its look-alikes not.
			'/doctor/profile/abouts',
			'/doctor/profile/about/x',
			'/doctor/profile/servicesx',
			'/doctor/profile/services/x',
			'/doctor/profile/photosx',
			'/doctor/profile/photo',
			'/profile',
			'/profile/preview'
		]) {
			expect(isDoctorMenuTab(path), path).toBe(false);
			expect(isDoctorProfilePreviewPage(path), path).toBe(false);
		}
		expect(isDoctorProfilePreviewPage('/doctor/profile/preview')).toBe(true);
		expect(isDoctorProfilePreviewPage('/doctor/profile')).toBe(false);
	});

	it('🔴 D-W52-41 · D-W52-40 · U-65.6: «Φωτογραφίες» is `/doctor/profile/photos` and one photo’s «Προσαρμογή» `/doctor/profile/photos/<id>/crop` — a closed list inside the tab «Μενού»; only «Προσαρμογή» is pushed over the tabs', () => {
		expect(doctorProfilePhotosPath).toBe('/doctor/profile/photos');
		expect(doctorProfilePhotoCropPath(ID)).toBe(`/doctor/profile/photos/${ID}/crop`);
		expect(readDoctorProfileAddress(undefined)).toEqual({ section: null });
		expect(readDoctorProfileAddress('')).toEqual({ section: null });
		expect(readDoctorProfileAddress('photos')).toEqual({ section: 'photos', cropId: null });
		expect(readDoctorProfileAddress(`photos/${ID}/crop`)).toEqual({
			section: 'photos',
			cropId: ID
		});
		for (const path of ['/doctor/profile/photos', `/doctor/profile/photos/${ID}/crop`]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTodayTab(path), path).toBe(false);
			expect(isDoctorMessagesTab(path), path).toBe(false);
			expect(isDoctorProfilePreviewPage(path), path).toBe(false);
		}
		expect(isDoctorPhotoCropPage(`/doctor/profile/photos/${ID}/crop`)).toBe(true);
		for (const path of ['/doctor/profile', '/doctor/profile/photos', '/doctor/profile/preview']) {
			expect(isDoctorPhotoCropPage(path), path).toBe(false);
		}
	});

	it('🔴 D-W52-49 · U-65.6: «Όνομα και περιγραφή» is `/doctor/profile/about` — one address with nothing under it, inside the tab «Μενού», never pushed over the tabs', () => {
		expect(doctorProfileAboutPath).toBe('/doctor/profile/about');
		expect(readDoctorProfileAddress('about')).toEqual({ section: 'about' });
		expect(isDoctorMenuTab('/doctor/profile/about')).toBe(true);
		expect(isDoctorTodayTab('/doctor/profile/about')).toBe(false);
		expect(isDoctorMessagesTab('/doctor/profile/about')).toBe(false);
		// The page keeps the capsule below 744 (`79-about/shots/m-full.png`): it is no pushed page.
		expect(isDoctorProfilePreviewPage('/doctor/profile/about')).toBe(false);
		expect(isDoctorPhotoCropPage('/doctor/profile/about')).toBe(false);
		for (const rest of [
			'about/',
			'about/edit',
			`about/${ID}`,
			'About',
			'abouts',
			'about/../photos'
		]) {
			expect(readDoctorProfileAddress(rest), rest).toBeUndefined();
			expect(isDoctorMenuTab(`/doctor/profile/${rest}`), rest).toBe(false);
		}
	});

	it('🔴 D-W52-59 · U-65.6: «Ειδικότητα και εξειδικεύσεις» is `/doctor/profile/specialty` and the choice `/doctor/profile/specialty/specializations` — a closed list, inside the tab «Μενού»; only the choice is pushed over the tabs (its own bar at the bottom)', () => {
		expect(doctorProfileSpecialtyPath).toBe('/doctor/profile/specialty');
		expect(doctorProfileSpecializationsPath).toBe('/doctor/profile/specialty/specializations');
		expect(readDoctorProfileAddress('specialty')).toEqual({ section: 'specialty', pick: false });
		expect(readDoctorProfileAddress('specialty/specializations')).toEqual({
			section: 'specialty',
			pick: true
		});
		for (const path of [doctorProfileSpecialtyPath, doctorProfileSpecializationsPath]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTodayTab(path), path).toBe(false);
			expect(isDoctorMessagesTab(path), path).toBe(false);
			expect(isDoctorProfilePreviewPage(path), path).toBe(false);
			expect(isDoctorPhotoCropPage(path), path).toBe(false);
		}
		// Screen 80 keeps the capsule below 744 (`80-spec/shots/m-full.png`); the choice has none (`m-pick.png`).
		expect(isDoctorSpecializationsPickPage(doctorProfileSpecialtyPath)).toBe(false);
		expect(isDoctorSpecializationsPickPage(doctorProfileSpecializationsPath)).toBe(true);
		for (const path of ['/doctor/profile', '/doctor/profile/photos', '/doctor/profile/about']) {
			expect(isDoctorSpecializationsPickPage(path), path).toBe(false);
		}
		expect(isDoctorSpecializationsPickPage('/profile/specialty/specializations')).toBe(false);
		for (const rest of [
			'specialty/',
			'specialty/edit',
			'specialty/specialization',
			'specialty/specializationsx',
			'specialty/Specializations',
			'specialty/specializations/',
			'specialty/specializations/PR011-01',
			'specialty/specializations/../photos',
			'specialty//specializations',
			'Specialty',
			'specialties',
			'specialty%2Fspecializations',
			'specialty/<script>'
		]) {
			expect(readDoctorProfileAddress(rest), rest).toBeUndefined();
			expect(isDoctorMenuTab(`/doctor/profile/${rest}`), rest).toBe(false);
			expect(isDoctorSpecializationsPickPage(`/doctor/profile/${rest}`), rest).toBe(false);
		}
	});

	it('🔴 U-210 · D-W52-63 · U-65.6: «Βιογραφικό» is `/doctor/profile/cv` and ONE row of it `/doctor/profile/cv/<group>/<id>` or `…/<group>/new` — a closed list, inside the tab «Μενού»; only the page of a row is pushed over the tabs (its own bar at the bottom)', () => {
		expect(doctorProfileCvPath).toBe('/doctor/profile/cv');
		expect(doctorProfileCvItemPath('STUDY', null)).toBe('/doctor/profile/cv/studies/new');
		expect(doctorProfileCvItemPath('WORK', ID)).toBe(`/doctor/profile/cv/experience/${ID}`);
		expect(doctorProfileCvItemPath('CONFERENCE', ID)).toBe(`/doctor/profile/cv/conferences/${ID}`);
		expect(readDoctorProfileAddress('cv')).toEqual({ section: 'cv', item: null });
		expect(readDoctorProfileAddress('cv/studies/new')).toEqual({
			section: 'cv',
			item: { kind: 'STUDY', id: null }
		});
		expect(readDoctorProfileAddress(`cv/experience/${ID}`)).toEqual({
			section: 'cv',
			item: { kind: 'WORK', id: ID }
		});
		expect(readDoctorProfileAddress(`cv/conferences/${ID}`)).toEqual({
			section: 'cv',
			item: { kind: 'CONFERENCE', id: ID }
		});
		const pages = [
			doctorProfileCvPath,
			doctorProfileCvItemPath('STUDY', null),
			doctorProfileCvItemPath('WORK', ID),
			doctorProfileCvItemPath('CONFERENCE', ID)
		];
		for (const path of pages) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTodayTab(path), path).toBe(false);
			expect(isDoctorMessagesTab(path), path).toBe(false);
			expect(isDoctorProfilePreviewPage(path), path).toBe(false);
			expect(isDoctorPhotoCropPage(path), path).toBe(false);
			expect(isDoctorSpecializationsPickPage(path), path).toBe(false);
			// Screen 81 keeps the capsule below 744 (`81-cv/shots/m-full.png`); the page of a row has none (`m-edit.png`).
			expect(isDoctorCredentialPage(path), path).toBe(path !== doctorProfileCvPath);
		}
		for (const path of ['/doctor/profile', '/doctor/profile/photos', '/doctor/profile/specialty']) {
			expect(isDoctorCredentialPage(path), path).toBe(false);
		}
		expect(isDoctorCredentialPage(`/profile/cv/experience/${ID}`)).toBe(false);
		for (const rest of [
			'cv/',
			'cv/new',
			'cv/studies',
			'cv/studies/',
			'cv/study/new',
			'cv/STUDY/new',
			'cv/Studies/new',
			'cv/work/new',
			'cv/experience/New',
			'cv/experience/1',
			'cv/experience/new/',
			'cv/experience/new/x',
			`cv/experience/${ID}/`,
			`cv/experience/${ID}/edit`,
			`cv/${ID}`,
			`cv/experiencex/${ID}`,
			`cv/experience/${ID}x`,
			'cv/experience/../photos',
			'cv//new',
			`cv/experience%2F${ID}`,
			'cv/experience/<script>',
			'CV',
			'cvs'
		]) {
			expect(readDoctorProfileAddress(rest), rest).toBeUndefined();
			expect(isDoctorMenuTab(`/doctor/profile/${rest}`), rest).toBe(false);
			expect(isDoctorCredentialPage(`/doctor/profile/${rest}`), rest).toBe(false);
		}
	});

	it('🔴 U-211 · D-W52-69 / 70 · U-65.6: «Γλώσσες και κοινωνικά δίκτυα» is `/doctor/profile/languages`, the choice of the languages `…/languages/spoken` and the four links `…/languages/networks` — a closed list, inside the tab «Μενού»; only the two pages under 82 are pushed over the tabs (their own bar at the bottom)', () => {
		expect(doctorProfileLanguagesPath).toBe('/doctor/profile/languages');
		expect(doctorProfileSpokenLanguagesPath).toBe('/doctor/profile/languages/spoken');
		expect(doctorProfileNetworksPath).toBe('/doctor/profile/languages/networks');
		expect(readDoctorProfileAddress('languages')).toEqual({ section: 'languages', page: null });
		expect(readDoctorProfileAddress('languages/spoken')).toEqual({
			section: 'languages',
			page: 'spoken'
		});
		expect(readDoctorProfileAddress('languages/networks')).toEqual({
			section: 'languages',
			page: 'networks'
		});
		for (const path of [
			doctorProfileLanguagesPath,
			doctorProfileSpokenLanguagesPath,
			doctorProfileNetworksPath
		]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTodayTab(path), path).toBe(false);
			expect(isDoctorMessagesTab(path), path).toBe(false);
			expect(isDoctorProfilePreviewPage(path), path).toBe(false);
			expect(isDoctorPhotoCropPage(path), path).toBe(false);
			expect(isDoctorSpecializationsPickPage(path), path).toBe(false);
			expect(isDoctorCredentialPage(path), path).toBe(false);
			// Screen 82 keeps the capsule below 744 (`82-langs/shots/m-full.png`); its two pages have none (`m-pick.png`, `m-soc.png`).
			expect(isDoctorLanguagesStepPage(path), path).toBe(path !== doctorProfileLanguagesPath);
		}
		for (const path of [
			'/doctor/profile',
			'/doctor/profile/photos',
			'/doctor/profile/specialty/specializations',
			'/doctor/profile/cv/studies/new'
		]) {
			expect(isDoctorLanguagesStepPage(path), path).toBe(false);
		}
		expect(isDoctorLanguagesStepPage('/profile/languages/spoken')).toBe(false);
		for (const rest of [
			'languages/',
			'languagesx',
			'Languages',
			'language',
			'language/spoken',
			'languages/Spoken',
			'languages/spokenx',
			'languages/spoken/',
			'languages/spoken/SL001',
			'languages/networks/',
			'languages/networks/facebook',
			'languages/network',
			'languages/social',
			'languages/links',
			'languages/edit',
			'languages/../photos',
			'languages//spoken',
			'languages%2Fspoken',
			'languages/<script>',
			'networks',
			'spoken'
		]) {
			expect(readDoctorProfileAddress(rest), rest).toBeUndefined();
			expect(isDoctorMenuTab(`/doctor/profile/${rest}`), rest).toBe(false);
			expect(isDoctorLanguagesStepPage(`/doctor/profile/${rest}`), rest).toBe(false);
		}
	});

	// Widened by D-W52-49 (screen 79): `about` left the list (it is a page now, the case above); its look-alikes joined.
	// Widened by D-W52-59 (screen 80): `specialty` left the list (a page now, the case below); its look-alikes joined.
	// Widened by D-W52-63 (screen 81): `cv` left the list (a page now, the case above); its look-alikes joined.
	// Widened by D-W52-69 / 70 (screen 82): `languages` left the list (a page now, the case above); its look-alikes joined.
	// Widened by D-W52-81 / 82 (screen 83): `services` left the list (a page now, the case below); its look-alikes joined.
	it('🔴 D-W52-41 · U-65.6 (negative): anything else under «Το προφίλ μου» is no page — another section’s word, a look-alike, an id that is not the server’s, a slash more, a step that is not «Προσαρμογή»', () => {
		for (const rest of [
			'aboutx',
			'about/x',
			'specialtyx',
			'specialty/x',
			'specializations',
			'cvx',
			'cv/x',
			'credentials',
			'languagesx',
			'languages/x',
			'speak-languages',
			'servicesx',
			'services/x',
			'service',
			'preview',
			'photosx',
			'Photos',
			'photos/',
			`photos/${ID}`,
			`photos/${ID}/`,
			`photos/${ID}/crop/`,
			`photos/${ID}/crop/x`,
			`photos/${ID}/cropx`,
			`photos/${ID}/delete`,
			'photos/x/crop',
			'photos/../crop',
			'photos//crop',
			`photos/${ID}%2Fcrop`,
			'photos/<script>/crop'
		]) {
			expect(readDoctorProfileAddress(rest), rest).toBeUndefined();
			expect(isDoctorMenuTab(`/doctor/profile/${rest}`), rest).toBe(rest === 'preview');
			expect(isDoctorPhotoCropPage(`/doctor/profile/${rest}`), rest).toBe(false);
		}
		expect(isDoctorPhotoCropPage(`/profile/photos/${ID}/crop`)).toBe(false);
		expect(isDoctorMenuTab(`/profile/photos`)).toBe(false);
	});

	it('🔴 D-W52-81 / 82 · U-65.6: «Υπηρεσίες και τιμές» is `/doctor/profile/services`, one service `…/services/<id>`, «Νέα υπηρεσία» `…/services/new` and a new one `…/services/new/<id>` — a closed list inside the tab «Μενού»; only the three pages under it are pushed over the tabs', () => {
		expect(doctorProfileServicesPath).toBe('/doctor/profile/services');
		expect(doctorProfileServicePath(ID)).toBe(`/doctor/profile/services/${ID}`);
		expect(doctorProfileNewServicePath).toBe('/doctor/profile/services/new');
		expect(doctorProfileNewServiceItemPath(ID)).toBe(`/doctor/profile/services/new/${ID}`);
		expect(readDoctorProfileAddress('services')).toEqual({ section: 'services', page: null });
		expect(readDoctorProfileAddress(`services/${ID}`)).toEqual({
			section: 'services',
			page: { view: 'service', id: ID }
		});
		expect(readDoctorProfileAddress('services/new')).toEqual({
			section: 'services',
			page: { view: 'catalogue' }
		});
		expect(readDoctorProfileAddress(`services/new/${ID}`)).toEqual({
			section: 'services',
			page: { view: 'new', serviceId: ID }
		});
		for (const path of [
			'/doctor/profile/services',
			`/doctor/profile/services/${ID}`,
			'/doctor/profile/services/new',
			`/doctor/profile/services/new/${ID}`
		]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorServicePage(path), path).toBe(path !== '/doctor/profile/services');
		}
		// U-65.6 (negative): a look-alike, an id that is not the server's, a slash more, a word under a service.
		for (const rest of [
			'services/',
			'Services',
			'services/x',
			'services/new/x',
			`services/new/${ID}/`,
			`services/new/${ID}/x`,
			`services/${ID}/`,
			`services/${ID}/edit`,
			`services/${ID}/delete`,
			'services/../new',
			`services/${ID}%2Fedit`,
			'services/<script>',
			'services/news'
		]) {
			expect(readDoctorProfileAddress(rest), rest).toBeUndefined();
			expect(isDoctorServicePage(`/doctor/profile/${rest}`), rest).toBe(false);
			expect(isDoctorMenuTab(`/doctor/profile/${rest}`), rest).toBe(false);
		}
		expect(isDoctorServicePage(`/profile/services/${ID}`)).toBe(false);
	});

	it('🔴 D-W51-73: «Νέο ραντεβού» of a card is screen 72 alone, `?from=patient` with the patient chosen — never without one', () => {
		expect(
			doctorNewAppointmentSearch({ from: 'patient', patient: { kind: 'account', id: ID } })
		).toBe(`?from=patient&kind=account&id=${ID}`);
		expect(read('new', `from=patient&kind=account&id=${ID}`)).toEqual({
			view: 'new',
			patient: { kind: 'account', id: ID },
			from: 'patient',
			tab: 'upcoming',
			officeId: null
		});
		// (negative) `from=patient` without a patient of the server's is the list's.
		expect(read('new', 'from=patient')).toMatchObject({ from: 'list', patient: null });
		expect(read('new', 'from=patient&kind=account&id=x')).toMatchObject({ from: 'list' });
	});
});

describe('🔴 D-W51-89 · the doctor’s «Ειδοποιήσεις» in the frame (screen 75)', () => {
	it('D-W51-89: «Ειδοποιήσεις» of the ☰ and the bell open the doctor’s own list — the end of the transition D-W51-18 (never the patient’s `/notifications`)', () => {
		expect(doctorFramePaths.notifications).toBe('/doctor/notifications');
		expect(doctorFramePaths.notifications).not.toBe('/notifications');
	});

	it('D-W51-89 · U-81.2: inside the tab «Μενού» (it opens from its bell), never pushed over the tabs; no look-alike word', () => {
		expect(isDoctorMenuTab('/doctor/notifications')).toBe(true);
		expect(isDoctorTodayTab('/doctor/notifications')).toBe(false);
		expect(isDoctorMessagesTab('/doctor/notifications')).toBe(false);
		expect(isDoctorMessagesPushedPage('/doctor/notifications')).toBe(false);
		expect(isDoctorPatientStepPage('/doctor/notifications')).toBe(false);
		expect(isDoctorAppointmentStepPage('/doctor/notifications')).toBe(false);
		for (const path of ['/notifications', '/doctor/notificationsx', '/doctor/notification']) {
			expect(isDoctorMenuTab(path), path).toBe(false);
		}
	});
});

describe('🔴 D-W51-85 · the doctor’s «Μηνύματα» in the frame (screen 74)', () => {
	const ID = '0193d000-0000-7000-8000-0000000000c1';

	it('«Μηνύματα» of the frame opens the doctor’s own messages (the end of the transition D-W51-18)', () => {
		expect(doctorFramePaths.messages).toBe('/doctor/messages');
	});

	it('the current tab on the list and under it; pushed over the tabs below 744 only under it (U-81.2)', () => {
		for (const path of ['/doctor/messages', `/doctor/messages/${ID}`, '/doctor/messages/archive']) {
			expect(isDoctorMessagesTab(path), path).toBe(true);
		}
		expect(isDoctorMessagesPushedPage('/doctor/messages')).toBe(false);
		for (const path of [
			`/doctor/messages/${ID}`,
			'/doctor/messages/archive',
			'/doctor/messages/new'
		]) {
			expect(isDoctorMessagesPushedPage(path), path).toBe(true);
		}
	});

	it('(negative) a look-alike word is neither', () => {
		for (const path of ['/doctor/messagesx', '/messages', '/doctor', '/doctor/menu']) {
			expect(isDoctorMessagesTab(path), path).toBe(false);
			expect(isDoctorMessagesPushedPage(path), path).toBe(false);
		}
	});
});

describe('🔴 D-W52-91 / 92 · screen 84 «Κριτικές» in the address', () => {
	const ID = '0193d000-0000-7000-8000-0000000000c4';
	const reviews = (rest: string | undefined, search = '') =>
		readDoctorReviewsAddress(rest, new URLSearchParams(search));

	it('D-W52-91 / 92: `/doctor/reviews` the list (`?filter=unanswered`, `?review=<id>`), `/<id>/reply` and `/<id>/report` the two pages of one review', () => {
		expect(doctorReviewsPath).toBe('/doctor/reviews');
		expect(doctorReviewStepPath(ID, 'reply')).toBe(`/doctor/reviews/${ID}/reply`);
		expect(doctorReviewStepPath(ID, 'report')).toBe(`/doctor/reviews/${ID}/report`);
		expect(reviews('')).toEqual({ view: 'list', filter: 'all', reviewId: null });
		expect(reviews(undefined, `filter=unanswered&review=${ID}`)).toEqual({
			view: 'list',
			filter: 'unanswered',
			reviewId: ID
		});
		expect(reviews(`${ID}/reply`)).toEqual({ view: 'reply', reviewId: ID });
		expect(reviews(`${ID}/report`)).toEqual({ view: 'report', reviewId: ID });
		expect(doctorReviewsSearch({})).toBe('');
		expect(doctorReviewsSearch({ filter: 'all', reviewId: null })).toBe('');
		expect(doctorReviewsSearch({ filter: 'unanswered' })).toBe('?filter=unanswered');
		expect(doctorReviewsSearch({ reviewId: ID })).toBe(`?review=${ID}`);
	});

	it('🔴 D-W52-91 / U-65.6 (negative): another word, a capital, a slash more, an id that is not the server’s is no page; a choice or a review out of the closed words reads none', () => {
		for (const rest of [
			ID,
			`${ID}/Reply`,
			`${ID}/reply/x`,
			`${ID}/delete`,
			`x/reply`,
			`${ID}//reply`
		]) {
			expect(reviews(rest), rest).toBeUndefined();
		}
		expect(reviews('', 'filter=UNANSWERED&review=x')).toEqual({
			view: 'list',
			filter: 'all',
			reviewId: null
		});
	});

	it('🔴 D-W52-91 · D-W52-92 · U-81.2: inside the tab «Μενού» (a row of it); only the reply and the report are pushed over the tabs — never the list or a look-alike', () => {
		for (const path of [
			'/doctor/reviews',
			`/doctor/reviews/${ID}/reply`,
			`/doctor/reviews/${ID}/report`
		]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTodayTab(path), path).toBe(false);
		}
		expect(isDoctorReviewStepPage('/doctor/reviews')).toBe(false);
		expect(isDoctorReviewStepPage(`/doctor/reviews/${ID}/reply`)).toBe(true);
		expect(isDoctorReviewStepPage(`/doctor/reviews/${ID}/report`)).toBe(true);
		for (const path of [
			'/doctor/reviewsx',
			'/doctor/review',
			'/reviews',
			`/doctor/reviews/${ID}`,
			`/doctor/reviews/${ID}/reply/x`,
			'/doctor/reviews/x/reply'
		]) {
			expect(isDoctorMenuTab(path), path).toBe(false);
			expect(isDoctorReviewStepPage(path), path).toBe(false);
		}
	});
});

describe('🔴 D-W52-102 / 103 · screen 85 «Τα άρθρα μου» in the address', () => {
	const ID = '0193d000-0000-7000-8000-0000000000b5';

	it('D-W52-102 / 103: `/doctor/articles` the list, `/new` a new article, `/<id>` one article', () => {
		expect(doctorArticlesPath).toBe('/doctor/articles');
		expect(doctorNewArticlePath).toBe('/doctor/articles/new');
		expect(doctorArticlePath(ID)).toBe(`/doctor/articles/${ID}`);
		expect(readDoctorArticlesAddress('')).toEqual({ view: 'list' });
		expect(readDoctorArticlesAddress(undefined)).toEqual({ view: 'list' });
		expect(readDoctorArticlesAddress('new')).toEqual({ view: 'new' });
		expect(readDoctorArticlesAddress(ID)).toEqual({ view: 'article', articleId: ID });
	});

	it('🔴 D-W52-102 / U-65.6 (negative): another word, a capital, a slash more, an id that is not the server’s is no page', () => {
		for (const rest of ['New', 'x', `${ID}/x`, `${ID}/`, 'new/x', '%3Cscript%3E', '1']) {
			expect(readDoctorArticlesAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W52-102 / 103 · U-81.2: inside the tab «Μενού» (a row of it); only «Νέο άρθρο» and one article are pushed over the tabs — never the list or a look-alike', () => {
		for (const path of ['/doctor/articles', '/doctor/articles/new', `/doctor/articles/${ID}`]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTodayTab(path), path).toBe(false);
		}
		expect(isDoctorArticlePage('/doctor/articles')).toBe(false);
		expect(isDoctorArticlePage('/doctor/articles/new')).toBe(true);
		expect(isDoctorArticlePage(`/doctor/articles/${ID}`)).toBe(true);
		for (const path of [
			'/doctor/articlesx',
			'/doctor/article',
			'/articles',
			'/doctor/articles/x',
			`/doctor/articles/${ID}/x`
		]) {
			expect(isDoctorMenuTab(path), path).toBe(false);
			expect(isDoctorArticlePage(path), path).toBe(false);
		}
	});
});

describe('«Ρυθμίσεις ιατρείου» (wave 5.3 · D-W53-02, D-W53-21)', () => {
	it('🔴 D-W53-21: the addresses — the settings, «Ιατρεία», and the three steps of «Νέο ιατρείο»', () => {
		expect(doctorPracticeSettingsPath).toBe('/doctor/practice-settings');
		expect(doctorOfficesPath).toBe('/doctor/practice-settings/offices');
		expect(doctorNewOfficePath).toBe('/doctor/practice-settings/offices/new');
		expect(doctorNewOfficeStepPath('find')).toBe('/doctor/practice-settings/offices/new');
		expect(doctorNewOfficeStepPath('confirm')).toBe(
			'/doctor/practice-settings/offices/new/confirm'
		);
		expect(doctorNewOfficeStepPath('pin')).toBe('/doctor/practice-settings/offices/new/pin');
	});

	it('🔴 D-W53-21 · U-65.6: the route reads a closed list — the list, «Ιατρεία», a step; anything else is a 404', () => {
		expect(readDoctorPracticeSettingsAddress(undefined)).toEqual({ section: null });
		expect(readDoctorPracticeSettingsAddress('')).toEqual({ section: null });
		expect(readDoctorPracticeSettingsAddress('offices')).toEqual({
			section: 'offices',
			step: null
		});
		expect(readDoctorPracticeSettingsAddress('offices/new')).toEqual({
			section: 'offices',
			step: 'find'
		});
		expect(readDoctorPracticeSettingsAddress('offices/new/confirm')).toEqual({
			section: 'offices',
			step: 'confirm'
		});
		expect(readDoctorPracticeSettingsAddress('offices/new/pin')).toEqual({
			section: 'offices',
			step: 'pin'
		});
		// Card w53-w4 (D-W53-68): `hours` is screen 89 now — its addresses are read below.
		// Rewrites `'booking'` (a section without its screen yet) by D-W53-90: card w53-w6, `booking` is screen 91 now — its
		// addresses are read below; a section still without its screen stays a 404.
		for (const rest of [
			'calendar',
			'officesx',
			'Offices',
			'offices/',
			'offices/x',
			'offices/new/',
			'offices/new/find',
			'offices/new/Pin',
			'offices/new/pin/x',
			// Card w53-w2 (D-W53-40, card §2): an office's id is screen 87's page now — its look-alikes stay 404s.
			'offices/0193d000-0000-7000-8000-00000000008',
			'offices/%3Cscript%3E',
			'../offices'
		]) {
			expect(readDoctorPracticeSettingsAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W53-22 · U-81.2: only the three steps of «Νέο ιατρείο» are pushed over the tabs; the settings and «Ιατρεία» keep the capsule', () => {
		for (const path of [
			'/doctor/practice-settings/offices/new',
			'/doctor/practice-settings/offices/new/confirm',
			'/doctor/practice-settings/offices/new/pin'
		]) {
			expect(isDoctorNewOfficePage(path), path).toBe(true);
		}
		for (const path of [
			'/doctor/practice-settings',
			'/doctor/practice-settings/offices',
			'/doctor/practice-settings/offices/new/x',
			'/doctor/practice-settingsx/offices/new',
			'/practice-settings/offices/new'
		]) {
			expect(isDoctorNewOfficePage(path), path).toBe(false);
		}
	});

	const OFFICE = '0193d000-0000-7000-8000-000000000087';
	const IMAGE = '0193d000-0000-7000-8000-000000000870';

	it('🔴 D-W53-39 · D-W53-40: the addresses of one office and of each of its pages', () => {
		const office = `/doctor/practice-settings/offices/${OFFICE}`;
		expect(doctorOfficePath(OFFICE)).toBe(office);
		expect(doctorOfficePagePath(OFFICE, { view: 'photos', cropId: null })).toBe(`${office}/photos`);
		expect(doctorOfficePagePath(OFFICE, { view: 'photos', cropId: IMAGE })).toBe(
			`${office}/photos/${IMAGE}/crop`
		);
		expect(doctorOfficePagePath(OFFICE, { view: 'address', step: 'confirm' })).toBe(
			`${office}/address`
		);
		expect(doctorOfficePagePath(OFFICE, { view: 'address', step: 'find' })).toBe(
			`${office}/address/search`
		);
		expect(doctorOfficePagePath(OFFICE, { view: 'address', step: 'pin' })).toBe(
			`${office}/address/pin`
		);
		expect(doctorOfficePagePath(OFFICE, { view: 'reach' })).toBe(`${office}/reach`);
		expect(doctorOfficePagePath(OFFICE, { view: 'amenities' })).toBe(`${office}/amenities`);
		expect(doctorOfficePagePath(OFFICE, { view: 'payments' })).toBe(`${office}/payments`);
	});

	it('🔴 D-W53-40 · U-65.6: an office (a server id) and its pages are a closed list — a look-alike, another id, a slash more is a 404', () => {
		const office = { section: 'offices', step: null, officeId: OFFICE };
		expect(readDoctorPracticeSettingsAddress(`offices/${OFFICE}`)).toEqual({
			...office,
			page: null
		});
		expect(readDoctorPracticeSettingsAddress(`offices/${OFFICE}/photos`)).toEqual({
			...office,
			page: { view: 'photos', cropId: null }
		});
		expect(readDoctorPracticeSettingsAddress(`offices/${OFFICE}/photos/${IMAGE}/crop`)).toEqual({
			...office,
			page: { view: 'photos', cropId: IMAGE }
		});
		for (const [rest, step] of [
			['address', 'confirm'],
			['address/search', 'find'],
			['address/pin', 'pin']
		] as const) {
			expect(readDoctorPracticeSettingsAddress(`offices/${OFFICE}/${rest}`), rest).toEqual({
				...office,
				page: { view: 'address', step }
			});
		}
		for (const view of ['reach', 'amenities', 'payments'] as const) {
			expect(readDoctorPracticeSettingsAddress(`offices/${OFFICE}/${view}`), view).toEqual({
				...office,
				page: { view }
			});
		}
		for (const rest of [
			`offices/${OFFICE}/`,
			`offices/${OFFICE}/hours`,
			`offices/${OFFICE}/Photos`,
			`offices/${OFFICE}/photos/x/crop`,
			`offices/${OFFICE}/photos/${IMAGE}`,
			`offices/${OFFICE}/photos/${IMAGE}/crop/x`,
			`offices/${OFFICE}/address/confirm`,
			`offices/${OFFICE}/address/find`,
			`offices/${OFFICE}/address/pin/x`,
			`offices/${OFFICE}/reach/x`,
			`offices/${OFFICE}/payments/new`,
			`offices/${OFFICE}x`,
			`offices/${OFFICE}/%3Cscript%3E`,
			`offices/${OFFICE}/../reach`
		]) {
			expect(readDoctorPracticeSettingsAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W53-39 · U-81.2: an office and its photos keep the capsule; its address, «Πώς θα σας βρουν», «Παροχές», «Πληρωμές» and a photo’s «Προσαρμογή» are pushed over the tabs', () => {
		const office = `/doctor/practice-settings/offices/${OFFICE}`;
		for (const path of [
			`${office}/address`,
			`${office}/address/search`,
			`${office}/address/pin`,
			`${office}/reach`,
			`${office}/amenities`,
			`${office}/payments`,
			`${office}/photos/${IMAGE}/crop`
		]) {
			expect(isDoctorOfficeEditPage(path), path).toBe(true);
			expect(isDoctorMenuTab(path), path).toBe(true);
		}
		for (const path of [office, `${office}/photos`]) {
			expect(isDoctorOfficeEditPage(path), path).toBe(false);
			expect(isDoctorMenuTab(path), path).toBe(true);
		}
		for (const path of [
			'/doctor/practice-settings/offices',
			'/doctor/practice-settings/offices/new/pin',
			`${office}/hours`,
			`/doctor/practice-settingsx/offices/${OFFICE}/reach`
		]) {
			expect(isDoctorOfficeEditPage(path), path).toBe(false);
		}
	});

	it('🔴 D-W53-58: the address of «Ασφαλιστικοί φορείς και ΕΟΠΥΥ»', () => {
		expect(doctorInsurersPath).toBe('/doctor/practice-settings/insurers');
	});

	it('🔴 D-W53-58 · D-W53-59 · U-65.6: the section alone is an address — «Σε ποια ιατρεία;» is a window over it, never an address; `insurers/<id>/offices`, a look-alike, another word, a slash more is a 404', () => {
		expect(readDoctorPracticeSettingsAddress('insurers')).toEqual({ section: 'insurers' });
		for (const rest of [
			'insurers/EOPYY/offices',
			'insurers/ALLIANZ_EUROPEAN_RELIANCE/offices',
			'insurersx',
			'Insurers',
			'insurers/',
			'insurers/EOPYY',
			'insurers/EOPYY/',
			'insurers/EOPYY/offices/x',
			'insurers/eopyy/offices',
			'insurers/%3Cscript%3E/offices',
			'insurers/../offices',
			'insurers//offices',
			'insurers/offices'
		]) {
			expect(readDoctorPracticeSettingsAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W53-58 · D-W53-59 · U-81.2: «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» opens inside the tab «Μενού» and is pushed over the tabs; the settings’ list, «Ιατρεία» and any address under it are not', () => {
		expect(isDoctorInsurersPage('/doctor/practice-settings/insurers')).toBe(true);
		expect(isDoctorMenuTab('/doctor/practice-settings/insurers')).toBe(true);
		for (const path of [
			'/doctor/practice-settings',
			'/doctor/practice-settings/offices',
			'/doctor/practice-settings/insurersx',
			'/doctor/practice-settings/insurers/EOPYY/offices',
			'/doctor/practice-settingsx/insurers',
			'/practice-settings/insurers'
		]) {
			expect(isDoctorInsurersPage(path), path).toBe(false);
		}
		expect(isDoctorMenuTab('/doctor/practice-settings/insurers/EOPYY/offices')).toBe(false);
	});

	// ── Screen 89 · «Ώρες διαθεσιμότητας» (card w53-w4, D-W53-68) ──
	const HOURS_OFFICE = '0193d000-0000-7000-8000-000000000089';
	const VACATION = '0199b053-0000-7000-8000-000000000089';

	it('🔴 D-W53-68: the addresses — the hours, one office’s, and each page under them', () => {
		expect(doctorHoursPath).toBe('/doctor/practice-settings/hours');
		expect(doctorHoursOfficePath(HOURS_OFFICE)).toBe(
			`/doctor/practice-settings/hours/${HOURS_OFFICE}`
		);
		const pages = [
			[{ view: 'day', weekday: 'wednesday' }, 'day/wednesday'],
			[{ view: 'date', date: null }, 'date'],
			[{ view: 'date', date: '2026-12-31' }, 'date/2026-12-31'],
			[{ view: 'vacation', vacationId: null }, 'vacation'],
			[{ view: 'vacation', vacationId: VACATION }, `vacation/${VACATION}`],
			[{ view: 'step' }, 'step'],
			[{ view: 'period' }, 'period']
		] as const;
		for (const [page, words] of pages) {
			expect(doctorHoursPagePath(HOURS_OFFICE, page)).toBe(
				`/doctor/practice-settings/hours/${HOURS_OFFICE}/${words}`
			);
			expect(readDoctorPracticeSettingsAddress(`hours/${HOURS_OFFICE}/${words}`)).toEqual({
				section: 'hours',
				officeId: HOURS_OFFICE,
				page
			});
		}
		expect(readDoctorPracticeSettingsAddress('hours')).toEqual({
			section: 'hours',
			officeId: null,
			page: null
		});
		expect(readDoctorPracticeSettingsAddress(`hours/${HOURS_OFFICE}`)).toEqual({
			section: 'hours',
			officeId: HOURS_OFFICE,
			page: null
		});
	});

	it('🔴 D-W53-68 · U-65.6: the hours are a closed list — a look-alike, a word in an id’s place, a day the week lacks, a day the calendar lacks, a page it does not have, a slash more is a 404', () => {
		for (const rest of [
			'hoursx',
			'hours/',
			'hours/x',
			'hours/day/monday',
			`hours/${HOURS_OFFICE}/`,
			`hours/${HOURS_OFFICE}/day`,
			`hours/${HOURS_OFFICE}/day/mon`,
			`hours/${HOURS_OFFICE}/day/Monday`,
			`hours/${HOURS_OFFICE}/day/monday/x`,
			`hours/${HOURS_OFFICE}/date/2026-02-31`,
			`hours/${HOURS_OFFICE}/date/31-12-2026`,
			`hours/${HOURS_OFFICE}/date/2026-12-31/x`,
			`hours/${HOURS_OFFICE}/date/%3Cscript%3E`,
			`hours/${HOURS_OFFICE}/vacation/x`,
			`hours/${HOURS_OFFICE}/vacation/${VACATION}/x`,
			`hours/${HOURS_OFFICE}/step/x`,
			`hours/${HOURS_OFFICE}/period/x`,
			`hours/${HOURS_OFFICE}/week`,
			`hours/${HOURS_OFFICE}/../offices`
		]) {
			expect(readDoctorPracticeSettingsAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W53-68 · U-81.2: the hours open inside the tab «Μενού»; their pages are pushed over the tabs, the hours themselves keep the capsule', () => {
		for (const path of [
			'/doctor/practice-settings/hours',
			`/doctor/practice-settings/hours/${HOURS_OFFICE}`
		]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorHoursEditPage(path), path).toBe(false);
		}
		for (const words of ['day/sunday', 'date', 'date/2026-12-31', 'vacation', 'step', 'period']) {
			const path = `/doctor/practice-settings/hours/${HOURS_OFFICE}/${words}`;
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorHoursEditPage(path), path).toBe(true);
		}
		for (const path of [
			'/doctor/practice-settings/hoursx',
			`/doctor/practice-settings/hours/${HOURS_OFFICE}/week`,
			'/doctor/practice-settings/offices',
			'/practice-settings/hours/x/step'
		]) {
			expect(isDoctorHoursEditPage(path), path).toBe(false);
		}
	});
});

describe('screen 90 «Ημερολόγιο» (D-W53-82 / 84, card w53-w5)', () => {
	const ID = '0193d000-0000-7000-8000-000000000090';
	const OFFICE = '0193d000-0000-7000-8000-0000000000f1';
	const search = (text = '') => new URLSearchParams(text);

	it('🔴 D-W53-82: `/doctor/calendar` is the calendar — the month, today and every office by default; `?view=`, `?date=`, `?office=` its state', () => {
		expect(readDoctorCalendarAddress('', search())).toEqual({
			view: 'calendar',
			state: { view: 'month', date: null, officeId: null }
		});
		expect(
			readDoctorCalendarAddress(undefined, search(`?view=week&date=2026-11-16&office=${OFFICE}`))
		).toEqual({
			view: 'calendar',
			state: { view: 'week', date: '2026-11-16', officeId: OFFICE }
		});
		expect(readDoctorCalendarAddress('', search('?view=day'))?.state.view).toBe('day');
	});

	it('🔴 D-W53-82 / 84: inside the tab — `new` is 72, `<id>` is 68, `<id>/reject|cancel|time|services|correction` its steps, each with the calendar’s state', () => {
		const state = { view: 'week', date: '2026-11-16', officeId: null };
		expect(readDoctorCalendarAddress('new', search('?view=week&date=2026-11-16'))).toEqual({
			view: 'new',
			state
		});
		expect(readDoctorCalendarAddress(ID, search('?view=week&date=2026-11-16'))).toEqual({
			view: 'appointment',
			appointmentId: ID,
			step: null,
			state
		});
		for (const step of ['reject', 'cancel', 'time', 'services', 'correction']) {
			expect(readDoctorCalendarAddress(`${ID}/${step}`, search()), step).toMatchObject({
				view: 'appointment',
				appointmentId: ID,
				step
			});
		}
	});

	it('D-W53-82 / U-65.6 (negative): anything else is a 404 — a word, a slash, deeper, an id that is not the server’s; a view, a day or an office out of the lists reads the default', () => {
		for (const rest of [
			'x',
			'NEW',
			'new/x',
			'new/',
			`${ID}/move`,
			`${ID}/REJECT`,
			`${ID}/reject/x`,
			`${ID}/`,
			'0193d000-0000-7000-8000-00000000009z',
			'../menu',
			'<script>',
			'a'.repeat(4096)
		]) {
			expect(readDoctorCalendarAddress(rest, search()), rest.slice(0, 40)).toBeUndefined();
		}
		for (const text of [
			'?view=Month',
			'?view=year',
			'?view=%3Cscript%3E',
			'?date=2026-02-31',
			'?date=16-11-2026',
			'?date=2026-11-16T00:00',
			'?office=1',
			`?office=${OFFICE}x`,
			'?office=all'
		]) {
			expect(readDoctorCalendarState(search(text)), text).toEqual({
				view: 'month',
				date: null,
				officeId: null
			});
		}
	});

	it('D-W53-82: the search leaves the defaults out; the addresses of 68, its steps and 72', () => {
		expect(doctorCalendarSearch({ view: 'month', date: null, officeId: null })).toBe('');
		expect(doctorCalendarSearch({ view: 'day', date: '2026-11-16', officeId: OFFICE })).toBe(
			`?view=day&date=2026-11-16&office=${OFFICE}`
		);
		expect(doctorCalendarPath).toBe('/doctor/calendar');
		expect(doctorCalendarNewPath).toBe('/doctor/calendar/new');
		expect(doctorCalendarAppointmentPath(ID)).toBe(`/doctor/calendar/${ID}`);
		expect(doctorCalendarAppointmentStepPath(ID, 'time')).toBe(`/doctor/calendar/${ID}/time`);
	});

	it('🔴 D-W53-82 · U-81.2: «Ημερολόγιο» is the current tab on the calendar and inside it; the steps and 72 are pushed over the tabs, the calendar and 68 are not; never a look-alike', () => {
		for (const path of ['/doctor/calendar', `/doctor/calendar/${ID}`]) {
			expect(isDoctorCalendarTab(path), path).toBe(true);
			expect(isDoctorCalendarPushedPage(path), path).toBe(false);
		}
		for (const path of ['/doctor/calendar/new', `/doctor/calendar/${ID}/cancel`]) {
			expect(isDoctorCalendarTab(path), path).toBe(true);
			expect(isDoctorCalendarPushedPage(path), path).toBe(true);
		}
		for (const path of [
			'/doctor/calendars',
			'/doctor/calendar/x',
			`/doctor/calendar/${ID}/move`,
			`/doctor/appointments/${ID}`,
			'/calendar'
		]) {
			expect(isDoctorCalendarTab(path), path).toBe(false);
			expect(isDoctorCalendarPushedPage(path), path).toBe(false);
		}
		expect(isDoctorTodayTab(`/doctor/calendar/${ID}`)).toBe(false);
		expect(isDoctorMenuTab('/doctor/calendar')).toBe(false);
	});

	it('🔴 D-W53-84: 89 opened from the calendar carries `?from=calendar` and the calendar’s state, read back as that state; without it none', () => {
		const state = { view: 'week' as const, date: '2026-11-16', officeId: OFFICE };
		const text = doctorCalendarReturnSearch(state);
		expect(text).toBe(`?from=calendar&view=week&date=2026-11-16&office=${OFFICE}`);
		expect(readDoctorCalendarReturn(search(text))).toEqual(state);
		expect(doctorCalendarReturnSearch({ view: 'month', date: null, officeId: null })).toBe(
			'?from=calendar'
		);
		for (const other of ['', '?from=today', '?from=Calendar', '?view=week&date=2026-11-16']) {
			expect(readDoctorCalendarReturn(search(other)), other).toBeNull();
		}
	});

	it('🔴 D-W53-85.9: a page of the hours’ hub keeps the calendar with `&back=hours`, read back as `hub`; U-65.6: any other `back`, or one without `from=calendar`, is none', () => {
		const state = { view: 'week' as const, date: '2026-11-16', officeId: null };
		const text = doctorCalendarReturnSearch(state, true);
		expect(text).toBe('?from=calendar&view=week&date=2026-11-16&back=hours');
		expect(readDoctorCalendarReturn(search(text))).toEqual({ ...state, hub: true });
		expect(doctorCalendarReturnSearch({ ...state, hub: true } as typeof state)).toBe(
			'?from=calendar&view=week&date=2026-11-16'
		);
		for (const other of ['&back=Hours', '&back=calendar', '&back=hours%20', '&back=']) {
			const read = readDoctorCalendarReturn(search(`?from=calendar&date=2026-11-16${other}`));
			expect(read, other).toEqual({ view: 'month', date: '2026-11-16', officeId: null });
			expect(read, other).not.toHaveProperty('hub');
		}
		expect(readDoctorCalendarReturn(search('?back=hours&date=2026-11-16'))).toBeNull();
	});

	it('🔴 D-W53-90 (screen 91): «Ρυθμίσεις κρατήσεων» and the page of each of its four rules — a closed list; anything else is a 404', () => {
		expect(doctorBookingPath).toBe('/doctor/practice-settings/booking');
		expect(DOCTOR_BOOKING_RULES).toEqual(['mode', 'cancellation', 'notice', 'horizon']);
		expect(readDoctorPracticeSettingsAddress('booking')).toEqual({
			section: 'booking',
			rule: null
		});
		for (const rule of DOCTOR_BOOKING_RULES) {
			expect(doctorBookingRulePath(rule)).toBe(`/doctor/practice-settings/booking/${rule}`);
			expect(readDoctorPracticeSettingsAddress(`booking/${rule}`)).toEqual({
				section: 'booking',
				rule
			});
		}
		for (const rest of [
			'bookingx',
			'Booking',
			'booking/',
			'booking/x',
			'booking/Mode',
			'booking/phone',
			'booking/mode/',
			'booking/mode/x',
			'booking/%3Cscript%3E',
			'../booking'
		]) {
			expect(readDoctorPracticeSettingsAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W53-90 · U-81.2: the page of a rule is pushed over the tabs below 744; the hub keeps the capsule; «Μενού» is the current tab on both, never on a look-alike', () => {
		for (const rule of DOCTOR_BOOKING_RULES) {
			expect(isDoctorBookingRulePage(doctorBookingRulePath(rule))).toBe(true);
			expect(isDoctorMenuTab(doctorBookingRulePath(rule))).toBe(true);
		}
		expect(isDoctorMenuTab(doctorBookingPath)).toBe(true);
		for (const path of [
			doctorBookingPath,
			'/doctor/practice-settings/booking/x',
			'/doctor/practice-settings/bookingx/mode',
			'/doctor/booking/mode',
			'/practice-settings/booking/mode'
		]) {
			expect(isDoctorBookingRulePage(path), path).toBe(false);
		}
		expect(isDoctorMenuTab('/doctor/practice-settings/booking/x')).toBe(false);
	});

	it('🔴 D-W53-90: `?from=booking` is the way back of the hours its «λείπει» opened; (negative, U-65.6) any other `from` is none', () => {
		expect(doctorBookingReturnSearch).toBe('?from=booking');
		expect(readDoctorBookingReturn(new URLSearchParams('from=booking'))).toBe(true);
		for (const search of ['', 'from=Booking', 'from=calendar', 'back=booking', 'from=booking2']) {
			expect(readDoctorBookingReturn(new URLSearchParams(search)), search).toBe(false);
		}
	});

	it('🔴 D-W53-100.1 (screen 92): «Σύνδεση ημερολογίου» and the two pages of each connection — a closed list; anything else is a 404', () => {
		expect(doctorCalendarSyncPath).toBe('/doctor/practice-settings/calendar-sync');
		expect(DOCTOR_CALENDAR_SYNC_PROVIDERS).toEqual(['google', 'microsoft']);
		expect(DOCTOR_CALENDAR_SYNC_PAGES).toEqual(['read', 'write']);
		expect(readDoctorPracticeSettingsAddress('calendar-sync')).toEqual({
			section: 'calendar-sync',
			choice: null
		});
		for (const provider of DOCTOR_CALENDAR_SYNC_PROVIDERS) {
			for (const page of DOCTOR_CALENDAR_SYNC_PAGES) {
				expect(doctorCalendarSyncChoicePath({ provider, page })).toBe(
					`/doctor/practice-settings/calendar-sync/${provider}/${page}`
				);
				expect(readDoctorPracticeSettingsAddress(`calendar-sync/${provider}/${page}`)).toEqual({
					section: 'calendar-sync',
					choice: { provider, page }
				});
			}
		}
		for (const rest of [
			'calendar',
			'calendar-syncx',
			'Calendar-sync',
			'calendar-sync/',
			'calendar-sync/google',
			'calendar-sync/google/',
			'calendar-sync/apple/read',
			'calendar-sync/Google/read',
			'calendar-sync/GOOGLE/read',
			'calendar-sync/outlook/read',
			'calendar-sync/google/Read',
			'calendar-sync/google/both',
			'calendar-sync/google/read/',
			'calendar-sync/google/read/x',
			'calendar-sync/read/google',
			'calendar-sync/%3Cscript%3E/read',
			'../calendar-sync'
		]) {
			expect(readDoctorPracticeSettingsAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W53-100.1 · U-81.2: a page of the choice is pushed over the tabs below 744; the hub keeps the capsule; «Μενού» is the current tab on both, never on a look-alike', () => {
		for (const provider of DOCTOR_CALENDAR_SYNC_PROVIDERS) {
			for (const page of DOCTOR_CALENDAR_SYNC_PAGES) {
				const path = doctorCalendarSyncChoicePath({ provider, page });
				expect(isDoctorCalendarSyncChoicePage(path), path).toBe(true);
				expect(isDoctorMenuTab(path), path).toBe(true);
			}
		}
		expect(isDoctorMenuTab(doctorCalendarSyncPath)).toBe(true);
		for (const path of [
			doctorCalendarSyncPath,
			'/doctor/practice-settings/calendar-sync/google',
			'/doctor/practice-settings/calendar-syncx/google/read',
			'/doctor/calendar-sync/google/read',
			'/practice-settings/calendar-sync/google/read'
		]) {
			expect(isDoctorCalendarSyncChoicePage(path), path).toBe(false);
		}
		expect(isDoctorMenuTab('/doctor/practice-settings/calendar-sync/google')).toBe(false);
	});

	it('🔴 D-W53-100.3 · U-65.6: the return from the provider — ONLY one `code` of the closed list and one `provider` of the two; another word, another case, a word twice say nothing; no word at all is no return', () => {
		const read = (search: string) => readDoctorCalendarSyncReturn(new URLSearchParams(search));
		expect(read('code=CONNECTED&provider=GOOGLE')).toEqual({
			outcome: { code: 'CONNECTED', provider: 'google' }
		});
		for (const code of ['CONSENT_DENIED', 'CALENDAR_PROVIDER_NOT_CONFIGURED', 'EXCHANGE_FAILED']) {
			expect(read(`code=${code}&provider=MICROSOFT`), code).toEqual({
				outcome: { code, provider: 'microsoft' }
			});
		}
		expect(read('')).toBeNull();
		expect(read('from=booking')).toBeNull();
		for (const search of [
			'code=STATE_NOT_FOUND&provider=GOOGLE',
			'code=UPDATED&provider=GOOGLE',
			'code=connected&provider=GOOGLE',
			'code=CONNECTED&provider=google',
			'code=CONNECTED&provider=APPLE',
			'code=CONNECTED&provider=constructor',
			'code=CONNECTED&provider=__proto__',
			'code=CONNECTED',
			'provider=GOOGLE',
			'code=CONNECTED&code=CONSENT_DENIED&provider=GOOGLE',
			'code=CONNECTED&provider=GOOGLE&provider=MICROSOFT',
			'code=%3Cscript%3E&provider=GOOGLE'
		]) {
			expect(read(search), search).toEqual({ outcome: null });
		}
	});

	it('🔴 D-W53-104.1 (screen 93): «Ειδοποιήσεις και SMS» and its «Ιστορικό SMS» — a closed list; anything else is a 404', () => {
		expect(doctorNotificationSettingsPath).toBe('/doctor/practice-settings/notifications');
		expect(doctorSmsHistoryPath).toBe('/doctor/practice-settings/notifications/history');
		expect(readDoctorPracticeSettingsAddress('notifications')).toEqual({
			section: 'notifications',
			page: null
		});
		expect(readDoctorPracticeSettingsAddress('notifications/history')).toEqual({
			section: 'notifications',
			page: 'history'
		});
		for (const rest of [
			'notification',
			'notificationsx',
			'Notifications',
			'notifications/',
			'notifications/History',
			'notifications/history/',
			'notifications/history/2026-11',
			'notifications/ledger',
			'notifications/sms',
			'notifications/%3Cscript%3E',
			'sms',
			'sms/history',
			'history',
			'../notifications'
		]) {
			expect(readDoctorPracticeSettingsAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W53-104.1 · U-81.2: «Ιστορικό SMS» is pushed over the tabs below 744; the page keeps the capsule; «Μενού» is the current tab on both, never on a look-alike', () => {
		expect(isDoctorSmsHistoryPage(doctorSmsHistoryPath)).toBe(true);
		expect(isDoctorMenuTab(doctorSmsHistoryPath)).toBe(true);
		expect(isDoctorMenuTab(doctorNotificationSettingsPath)).toBe(true);
		for (const path of [
			doctorNotificationSettingsPath,
			'/doctor/practice-settings/notifications/historyx',
			'/doctor/practice-settings/notificationsx/history',
			'/doctor/notifications/history',
			'/practice-settings/notifications/history'
		]) {
			expect(isDoctorSmsHistoryPage(path), path).toBe(false);
		}
		expect(isDoctorMenuTab('/doctor/practice-settings/notifications/ledger')).toBe(false);
		// The doctor's list of notifications (screen 75) is another page: still «Μενού», never the history.
		expect(isDoctorMenuTab(doctorFramePaths.notifications)).toBe(true);
		expect(isDoctorSmsHistoryPage(doctorFramePaths.notifications)).toBe(false);
	});

	it('🔴 D-W53-108.1 (screen 94): «Λογαριασμός γιατρού» and its three pages — a closed list; anything else is a 404', () => {
		expect(doctorAccountPath).toBe('/doctor/practice-settings/account');
		expect(doctorAccountPagePath('licences')).toBe('/doctor/practice-settings/account/licences');
		expect(doctorAccountPagePath('email')).toBe('/doctor/practice-settings/account/email');
		expect(doctorAccountPagePath('insurance')).toBe('/doctor/practice-settings/account/insurance');
		expect(doctorTermsUpcomingSearch).toBe('?edition=upcoming');
		expect(readDoctorPracticeSettingsAddress('account')).toEqual({
			section: 'account',
			page: null
		});
		for (const page of ['licences', 'email', 'insurance'] as const) {
			expect(readDoctorPracticeSettingsAddress(`account/${page}`)).toEqual({
				section: 'account',
				page
			});
		}
		for (const rest of [
			'accounts',
			'Account',
			'account/',
			'account/Email',
			'account/licence',
			'account/licenses',
			'account/email/code',
			'account/insurance/contract',
			'account/terms',
			'account/%3Cscript%3E',
			'account/../email',
			'licences',
			'email',
			'insurance',
			'../account'
		]) {
			expect(readDoctorPracticeSettingsAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W53-108.1 · U-81.2: the three pages of the account are pushed over the tabs below 744; the hub keeps the capsule; «Μενού» is the current tab on all, never on a look-alike', () => {
		for (const page of ['licences', 'email', 'insurance'] as const) {
			expect(isDoctorAccountPage(doctorAccountPagePath(page)), page).toBe(true);
			expect(isDoctorMenuTab(doctorAccountPagePath(page)), page).toBe(true);
		}
		expect(isDoctorMenuTab(doctorAccountPath)).toBe(true);
		for (const path of [
			doctorAccountPath,
			'/doctor/practice-settings/account/emailx',
			'/doctor/practice-settings/accounts/email',
			'/doctor/account/email',
			'/practice-settings/account/email'
		]) {
			expect(isDoctorAccountPage(path), path).toBe(false);
		}
		expect(isDoctorMenuTab('/doctor/practice-settings/account/terms')).toBe(false);
	});
});

describe('🔴 wave 6.1 · screens 98 / 99 «Ρυθμίσεις ταμείου» in the address (D-W61-2H)', () => {
	// Widened by D-W61-39 (card w61-w3, screen 100): «Έδρα και ιατρεία» (`offices`) joins the closed list.
	// Widened by D-W61-4D / 4E (card w61-w4, screen 101): «Σύνδεση με τον πάροχο» (`provider`) joins it, third.
	// Widened by D-W61-59 (card w61-w5, screen 102): «Σειρές παραστατικών» (`series`) joins it, fourth.
	// Widened by D-W61-78 (card w61-w7, screen 104): «Είδη και τιμές» (`items`) joins it, fifth.
	// Widened by D-W62-14 (card w62-w1, screen 120): «Τρόποι πληρωμής» (`pay`) joins it, sixth.
	// Widened by D-W62-2D (card w62-w2, screen 121): «Τερματικά καρτών» (`terminals`) joins it, seventh.
	// Widened by D-W63-11 (card w63-w1, screen 124): «Συσκευές και εκτυπωτές» (`devices`) joins it, eighth.
	// Widened by D-W63-40 (card w63-w4, screen 127): «Εμφάνιση απόδειξης» (`look`) joins it, ninth.
	// Widened by D-W63-58 (card w63-w5, screen 128): «Αποστολή με email και SMS» (`delivery`) joins it, tenth.
	it('🔴 D-W61-2H · D-W61-39: `/doctor/till-settings` the list, `/doctor/till-settings/business` «Στοιχεία επιχείρησης», `/doctor/till-settings/offices` «Έδρα και ιατρεία» (D-W61-08)', () => {
		expect(doctorTillSettingsPath).toBe('/doctor/till-settings');
		expect(DOCTOR_TILL_SETTINGS_SECTIONS).toEqual([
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
		]);
		expect(doctorTillDeliveryPath).toBe('/doctor/till-settings/delivery');
		expect(readDoctorTillSettingsAddress('delivery')).toEqual({ section: 'delivery' });
		expect(doctorTillSettingsSectionPath('look')).toBe('/doctor/till-settings/look');
		expect(doctorTillLookPath).toBe('/doctor/till-settings/look');
		expect(readDoctorTillSettingsAddress('look')).toEqual({ section: 'look' });
		expect(doctorTillSettingsSectionPath('offices')).toBe('/doctor/till-settings/offices');
		expect(doctorTillSettingsSectionPath('business')).toBe('/doctor/till-settings/business');
		expect(readDoctorTillSettingsAddress(undefined)).toEqual({ section: null });
		expect(readDoctorTillSettingsAddress('')).toEqual({ section: null });
		expect(readDoctorTillSettingsAddress('business')).toEqual({ section: 'business' });
	});

	// Widened by D-W61-39 (card w61-w3): `offices` left this list (its screen is here); its look-alikes stay in it.
	// Widened by D-W61-4E (card w61-w4): `provider` left it too (screen 101); its look-alikes and a third word stay in it.
	// Widened by D-W61-59 (card w61-w5): `series` left it too (screen 102); its look-alikes, an id or a word under it stay.
	// Widened by D-W61-69 (card w61-w6): a series' id under it left it (screen 103); a word, a page it has not, another
	// case and a level more stay.
	// Widened by D-W61-78 (card w61-w7): `items` left it too (screen 104); its look-alikes, a word or an id under it stay.
	// Widened by D-W61-87 (card w61-w8): `items/new` and an item's id left it (screen 105); another word, another case, a
	// slash or a level more stay.
	// Widened by D-W61-93 (card w61-w9): `items/from-services` has its page (screen 106, it was never in this list); its
	// look-alikes, another case, a slash or a level more join it.
	// Widened by D-W62-14 (card w62-w1): `pay` left it (screen 120, the study's «ενότητα χωρίς οθόνη ακόμη»); its
	// look-alikes, another case, a slash or a word under it join it.
	// Widened by D-W62-2D (card w62-w2): `terminals` has its screen (121); its look-alikes, another case, a slash, a word or
	// an id under it (122's pages join with their screen) join it.
	it('🔴 D-W61-2H · U-65.6 (negative): a section without its screen yet, a look-alike, another case, a slash more — none', () => {
		for (const rest of [
			'seriesx',
			'Series',
			'series/',
			'series/x',
			'series/New',
			'series/new/',
			'series/new/x',
			'series/0199c000-0000-7000-8000-000000000101/',
			'series/0199c000-0000-7000-8000-000000000101/x',
			'series/0199c000-0000-7000-8000-000000000101/taxes',
			'series/0199c000-0000-7000-8000-000000000101/taxes/x',
			'series/0199c000-0000-7000-8000-000000000101/taxes/Fee',
			'series/0199c000-0000-7000-8000-000000000101/tax/fee',
			'series/0199c000-0000-7000-8000-000000000101/taxes/fee/x',
			'series/new/taxes/fee',
			'series?office=x',
			'officesx',
			'Offices',
			'providerx',
			'Provider',
			'provider/',
			'provider/x',
			'provider/Connection',
			'provider/connection/',
			'provider/registry/x',
			'provider/gsis',
			'itemsx',
			'Items',
			'item',
			'items/',
			'items/x',
			'items/New',
			'items/new/',
			'items/new/x',
			'items/0199c000-0000-7000-8000-000000000101/',
			'items/0199c000-0000-7000-8000-000000000101/x',
			'items/0199c000-0000-7000-8000-00000000010',
			'items?search=x',
			'items/From-services',
			'items/from-services/',
			'items/from-services/x',
			'items/fromservices',
			'items/from_services',
			'items/from-service',
			'items/new/from-services',
			'payx',
			'Pay',
			'pay/',
			'pay/x',
			'pay/0199c000-0000-7000-8000-000000000101',
			'pay?office=x',
			'payments',
			'terminalsx',
			'Terminals',
			'terminal',
			'terminals/',
			'terminals/x',
			'terminals/webecr',
			// Widened by D-W62-38 (card w62-w3): `terminals/webecr/new`, a terminal's id and its two steps left it (screen 122);
			// a word alone, another case, an id's look-alike, a step it lacks, a slash or a level more join it.
			'terminals/webecr/',
			'terminals/WebECR/new',
			'terminals/webecr/New',
			'terminals/webecr/new/',
			'terminals/webecr/new/x',
			'terminals/webecr/new/activate',
			'terminals/webecr/x',
			'terminals/webecr/0199c000-0000-7000-8000-00000000010',
			'terminals/webecr/0199c000-0000-7000-8000-000000000101/',
			'terminals/webecr/0199c000-0000-7000-8000-000000000101/x',
			'terminals/webecr/0199c000-0000-7000-8000-000000000101/Activate',
			'terminals/webecr/0199c000-0000-7000-8000-000000000101/activate/',
			'terminals/webecr/0199c000-0000-7000-8000-000000000101/activate/x',
			'terminals/webecr/0199c000-0000-7000-8000-000000000101/provision',
			'terminals/0199c000-0000-7000-8000-000000000101',
			'terminals/0199c000-0000-7000-8000-000000000101/activate',
			'terminals?office=x',
			// Widened by D-W63-11 (card w63-w1): `devices` has its screen (124); its look-alikes, another case, a slash, a word
			// under it stay. Rewrites «an id under it» by D-W63-25 (card w63-w2): `devices/<id>` left it (screen 125); a slash
			// or a level more under the id, an id's look-alike join it.
			'devicesx',
			'Devices',
			'device',
			'devices/',
			'devices/x',
			'devices/0199c000-0000-7000-8000-00000000010',
			'devices/0199c000-0000-7000-8000-000000000101/',
			'devices/0199c000-0000-7000-8000-000000000101/printers',
			'devices?office=x',
			// Widened by D-W63-40 (card w63-w4): `look` has its screen (127), nothing under it; its look-alikes, another case,
			// a slash, a word or an id under it join it.
			'lookx',
			'Look',
			'looks',
			'look/',
			'look/x',
			'look/0199c000-0000-7000-8000-000000000101',
			'look?office=x',
			// Widened by D-W63-58 (card w63-w5): `delivery` has its screen (128), nothing under it; its look-alikes, another
			// case, a slash, a word or an id under it join it.
			'deliveryx',
			'Delivery',
			'deliveries',
			'delivery/',
			'delivery/x',
			'delivery/0199c000-0000-7000-8000-000000000101',
			'delivery?office=x',
			'businessx',
			'Business',
			'business/',
			'business/x',
			'/business',
			'%3Cscript%3E'
		]) {
			expect(readDoctorTillSettingsAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W61-2H · U-81.2: «Μενού» is the current tab on «Ρυθμίσεις ταμείου» and its section; «Στοιχεία επιχείρησης» alone is pushed over the tabs below 744 (its own bar); never a look-alike', () => {
		for (const path of ['/doctor/till-settings', '/doctor/till-settings/business']) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTillSettingsPage(path), path).toBe(true);
		}
		expect(isDoctorTillBusinessPage('/doctor/till-settings/business')).toBe(true);
		expect(isDoctorTillBusinessPage('/doctor/till-settings')).toBe(false);
		for (const path of [
			'/doctor/till-settingsx',
			'/doctor/till-setting',
			'/doctor/till-settings/x',
			'/doctor/till-settings/business/x',
			'/doctor/till',
			'/till-settings',
			'/doctor/practice-settings/till-settings'
		]) {
			expect(isDoctorMenuTab(path), path).toBe(false);
			expect(isDoctorTillSettingsPage(path), path).toBe(false);
			expect(isDoctorTillBusinessPage(path), path).toBe(false);
		}
	});
});

describe('🔴 wave 6.1 · screen 102 «Σειρές παραστατικών» in the address (D-W61-59)', () => {
	it('🔴 D-W61-59: the section at `/doctor/till-settings/series`, its office in the search (`?office=<id>`, escaped) — «Μενού» the current tab, never pushed over the tabs (it keeps them, `m-multi.png`)', () => {
		expect(doctorTillSettingsSectionPath('series')).toBe('/doctor/till-settings/series');
		// Widened by D-W61-69 (card w61-w6): the section's address names no page under it (`page: null`).
		expect(readDoctorTillSettingsAddress('series')).toEqual({ section: 'series', page: null });
		const office = '0199c000-0000-7000-8000-000000000101';
		expect(doctorTillSeriesOfficeSearch(office)).toBe(`?office=${office}`);
		expect(doctorTillSeriesOfficeSearch('a&b=c')).toBe('?office=a%26b%3Dc');
		const path = '/doctor/till-settings/series';
		expect(isDoctorMenuTab(path)).toBe(true);
		expect(isDoctorTillSettingsPage(path)).toBe(true);
		expect(isDoctorTillBusinessPage(path)).toBe(false);
		expect(isDoctorTillOfficePage(path)).toBe(false);
		expect(isDoctorTillProviderFormPage(path)).toBe(false);
	});

	it('🔴 D-W61-59 · U-65.6: the office the search names — one server id, read back as written', () => {
		const office = '0199c000-0000-7000-8000-000000000101';
		expect(
			readDoctorTillSeriesOffice(new URLSearchParams(doctorTillSeriesOfficeSearch(office)))
		).toBe(office);
		expect(readDoctorTillSeriesOffice(new URLSearchParams(`office=${office}&x=1`))).toBe(office);
	});

	it('(negative) U-65.6: none, a word, two offices, markup, another name — no office (the page shows its first)', () => {
		const office = '0199c000-0000-7000-8000-000000000101';
		for (const search of [
			'',
			'office=',
			'office=x',
			'office=%3Cscript%3E',
			`office=${office}&office=${office}`,
			`Office=${office}`,
			`offices=${office}`,
			`office=${office}x`
		]) {
			expect(readDoctorTillSeriesOffice(new URLSearchParams(search)), search).toBeNull();
		}
	});
});

describe('🔴 wave 6.2 · screen 120 «Τρόποι πληρωμής» in the address (D-W62-14)', () => {
	it('🔴 D-W62-14: the section at `/doctor/till-settings/pay`, its office in 102’s search (`?office=<id>`) — «Μενού» the current tab; pushed over the tabs below 744 (its own «Άκυρο · Αποθήκευση», `m-pay.png`)', () => {
		expect(doctorTillPayPath).toBe('/doctor/till-settings/pay');
		expect(doctorTillSettingsSectionPath('pay')).toBe(doctorTillPayPath);
		expect(readDoctorTillSettingsAddress('pay')).toEqual({ section: 'pay' });
		const office = '0199c000-0000-7000-8000-000000000101';
		expect(`${doctorTillPayPath}${doctorTillSeriesOfficeSearch(office)}`).toBe(
			`/doctor/till-settings/pay?office=${office}`
		);
		expect(isDoctorMenuTab(doctorTillPayPath)).toBe(true);
		expect(isDoctorTillSettingsPage(doctorTillPayPath)).toBe(true);
		expect(isDoctorTillPayPage(doctorTillPayPath)).toBe(true);
		expect(isDoctorTillBusinessPage(doctorTillPayPath)).toBe(false);
		expect(isDoctorTillSeriesPage(doctorTillPayPath)).toBe(false);
		expect(isDoctorTillItemPage(doctorTillPayPath)).toBe(false);
	});

	it('(negative) U-65.6: a look-alike, another case, a word under it, another section — never «Τρόποι πληρωμής»', () => {
		for (const path of [
			'/doctor/till-settings/payx',
			'/doctor/till-settings/Pay',
			'/doctor/till-settings/pay/x',
			'/doctor/till-settings',
			'/doctor/till-settings/items',
			'/doctor/practice-settings/pay',
			'/till-settings/pay'
		]) {
			expect(isDoctorTillPayPage(path), path).toBe(false);
		}
	});
});

describe('🔴 wave 6.2 · screen 121 «Τερματικά καρτών» in the address (D-W62-2D)', () => {
	it('🔴 D-W62-2D: the section at `/doctor/till-settings/terminals`, its office in 102’s search (`?office=<id>`) — «Μενού» the current tab; never pushed over the tabs (no bar: every window saves by itself, `m-tm.png`)', () => {
		expect(doctorTillTerminalsPath).toBe('/doctor/till-settings/terminals');
		expect(doctorTillSettingsSectionPath('terminals')).toBe(doctorTillTerminalsPath);
		// Widened by D-W62-38 (card w62-w3): the section names no WebECR page under it (`page: null`).
		expect(readDoctorTillSettingsAddress('terminals')).toEqual({
			section: 'terminals',
			page: null
		});
		const office = '0199c000-0000-7000-8000-000000000101';
		expect(`${doctorTillTerminalsPath}${doctorTillSeriesOfficeSearch(office)}`).toBe(
			`/doctor/till-settings/terminals?office=${office}`
		);
		expect(isDoctorMenuTab(doctorTillTerminalsPath)).toBe(true);
		expect(isDoctorTillSettingsPage(doctorTillTerminalsPath)).toBe(true);
		expect(isDoctorTillPayPage(doctorTillTerminalsPath)).toBe(false);
		expect(isDoctorTillBusinessPage(doctorTillTerminalsPath)).toBe(false);
		expect(isDoctorTillOfficePage(doctorTillTerminalsPath)).toBe(false);
		expect(isDoctorTillSeriesPage(doctorTillTerminalsPath)).toBe(false);
		expect(isDoctorTillItemPage(doctorTillTerminalsPath)).toBe(false);
	});

	it('(negative) U-65.6: a look-alike, another case, a word under it — never «Τερματικά καρτών»', () => {
		for (const path of [
			'/doctor/till-settings/terminalsx',
			'/doctor/till-settings/Terminals',
			'/doctor/till-settings/terminals/x',
			'/doctor/practice-settings/terminals',
			'/till-settings/terminals'
		]) {
			expect(isDoctorTillSettingsPage(path), path).toBe(false);
		}
	});
});

describe('🔴 wave 6.2 · screen 122 «Τερματικό WebECR» in the address (D-W62-38)', () => {
	const terminal = '0199c000-0000-7000-8000-0000000000e1';

	it('🔴 D-W62-38: under «Τερματικά καρτών» — «Νέο τερματικό WebECR» (`…/terminals/webecr/new`), one terminal (`…/webecr/<id>`, escaped) and its «Ενεργοποίηση» / «Διόρθωση στοιχείων» (`…/<id>/activate|correct`); «Μενού» the current tab', () => {
		expect(doctorTillNewWebEcrPath).toBe('/doctor/till-settings/terminals/webecr/new');
		expect(doctorTillWebEcrPath(terminal)).toBe(
			`/doctor/till-settings/terminals/webecr/${terminal}`
		);
		expect(doctorTillWebEcrPath('../x')).toBe('/doctor/till-settings/terminals/webecr/..%2Fx');
		expect(doctorTillWebEcrStepPath(terminal, 'activate')).toBe(
			`/doctor/till-settings/terminals/webecr/${terminal}/activate`
		);
		expect(doctorTillWebEcrStepPath(terminal, 'correct')).toBe(
			`/doctor/till-settings/terminals/webecr/${terminal}/correct`
		);
		expect(readDoctorTillSettingsAddress('terminals/webecr/new')).toEqual({
			section: 'terminals',
			page: { kind: 'new' }
		});
		expect(readDoctorTillSettingsAddress(`terminals/webecr/${terminal}`)).toEqual({
			section: 'terminals',
			page: { kind: 'terminal', terminalId: terminal, step: null }
		});
		for (const step of ['activate', 'correct'] as const) {
			expect(readDoctorTillSettingsAddress(`terminals/webecr/${terminal}/${step}`)).toEqual({
				section: 'terminals',
				page: { kind: 'terminal', terminalId: terminal, step }
			});
		}
		for (const path of [
			doctorTillNewWebEcrPath,
			doctorTillWebEcrPath(terminal),
			doctorTillWebEcrStepPath(terminal, 'activate'),
			doctorTillWebEcrStepPath(terminal, 'correct')
		]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTillSettingsPage(path), path).toBe(true);
			expect(isDoctorTillWebEcrPage(path), path).toBe(true);
		}
		expect(isDoctorTillWebEcrPage(doctorTillTerminalsPath)).toBe(false);
	});

	it('🔴 D-W62-38 · U-81.2 (`m-new.png`, `m-code.png`, `m-edit.png` no capsule; `m-view.png` the capsule): Step 1 and the two steps are pushed over the tabs below 744; the terminal’s page and 121 keep them', () => {
		for (const path of [
			doctorTillNewWebEcrPath,
			doctorTillWebEcrStepPath(terminal, 'activate'),
			doctorTillWebEcrStepPath(terminal, 'correct')
		]) {
			expect(isDoctorTillWebEcrStepPage(path), path).toBe(true);
		}
		for (const path of [doctorTillWebEcrPath(terminal), doctorTillTerminalsPath]) {
			expect(isDoctorTillWebEcrStepPage(path), path).toBe(false);
		}
	});

	it('(negative) U-65.6: a look-alike, another case, a word in an id’s place, a step it lacks, another section — never a WebECR page', () => {
		for (const path of [
			'/doctor/till-settings/terminals/webecr',
			'/doctor/till-settings/terminals/webecr/New',
			'/doctor/till-settings/terminals/webecr/x',
			`/doctor/till-settings/terminals/webecr/${terminal}/x`,
			`/doctor/till-settings/terminals/webecr/${terminal}/provision`,
			`/doctor/till-settings/terminals/${terminal}`,
			`/doctor/till-settings/items/${terminal}`,
			'/doctor/practice-settings/terminals/webecr/new',
			'/till-settings/terminals/webecr/new'
		]) {
			expect(isDoctorTillWebEcrPage(path), path).toBe(false);
			expect(isDoctorTillWebEcrStepPage(path), path).toBe(false);
		}
	});
});

describe('🔴 wave 6.2 · screen 107 «Νέα απόδειξη» in the address (D-W62-66, card w62-w6)', () => {
	const cart = '0199a0d0-0000-7000-8000-0000000000d1';

	it('D-W62-66: «Νέα απόδειξη» at `/doctor/till-sale/<cartId>` (escaped), a sister of «Ρυθμίσεις ταμείου» — never under the tab «Ταμείο», never a page of «Μενού»', () => {
		expect(doctorTillSalePath).toBe('/doctor/till-sale');
		expect(doctorTillSaleCartPath(cart)).toBe(`/doctor/till-sale/${cart}`);
		expect(doctorTillSaleCartPath('../x')).toBe('/doctor/till-sale/..%2Fx');
		expect(readDoctorTillSaleAddress(cart)).toEqual({ page: 'cart', cartId: cart });
		const path = doctorTillSaleCartPath(cart);
		expect(isDoctorTillSalePage(path)).toBe(true);
		expect(isDoctorTillTab(path)).toBe(false);
		expect(isDoctorMenuTab(path)).toBe(false);
		expect(isDoctorTillSettingsPage(path)).toBe(false);
	});

	it('D-W62-75 (card w62-w7, screen 108): «Προσθήκη στην απόδειξη» at `/doctor/till-sale/<cartId>/add` — a page of the sale, of the same receipt', () => {
		expect(doctorTillSaleAddPath(cart)).toBe(`/doctor/till-sale/${cart}/add`);
		expect(doctorTillSaleAddPath('../x')).toBe('/doctor/till-sale/..%2Fx/add');
		expect(readDoctorTillSaleAddress(`${cart}/add`)).toEqual({ page: 'add', cartId: cart });
		const path = doctorTillSaleAddPath(cart);
		expect(isDoctorTillSalePage(path)).toBe(true);
		expect(isDoctorTillTab(path)).toBe(false);
		expect(isDoctorTillSettingsPage(path)).toBe(false);
	});

	it('🔴 D-W62-84 (card w62-w8, screen 109): «Η γραμμή» at `/doctor/till-sale/<cartId>/line/<n>` — a page of the sale, of the same receipt, by the line’s number', () => {
		expect(doctorTillSaleLinePath(cart, 2)).toBe(`/doctor/till-sale/${cart}/line/2`);
		expect(doctorTillSaleLinePath('../x', 1)).toBe('/doctor/till-sale/..%2Fx/line/1');
		expect(readDoctorTillSaleAddress(`${cart}/line/2`)).toEqual({
			page: 'line',
			cartId: cart,
			lineNumber: 2
		});
		expect(readDoctorTillSaleAddress(`${cart}/line/999999`)).toEqual({
			page: 'line',
			cartId: cart,
			lineNumber: 999999
		});
		const path = doctorTillSaleLinePath(cart, 1);
		expect(isDoctorTillSalePage(path)).toBe(true);
		expect(isDoctorTillTab(path)).toBe(false);
		expect(isDoctorTillSettingsPage(path)).toBe(false);
	});

	it('🔴 D-W62-84 · U-65.6 (negative): a look-alike of 109 — no number, 0, a leading zero, a sign, a decimal, a word, a slash more, seven digits, another case — no page of the sale', () => {
		for (const rest of [
			`${cart}/line`,
			`${cart}/line/`,
			`${cart}/line/0`,
			`${cart}/line/01`,
			`${cart}/line/-1`,
			`${cart}/line/+1`,
			`${cart}/line/1.5`,
			`${cart}/line/1e2`,
			`${cart}/line/x`,
			`${cart}/line/1/y`,
			`${cart}/line/1/`,
			`${cart}/line/1234567`,
			`${cart}/Line/1`,
			`${cart}/add/1`,
			'line/1'
		]) {
			expect(readDoctorTillSaleAddress(rest), rest).toBeUndefined();
		}
		expect(isDoctorTillSalePage(`/doctor/till-sale/${cart}/line/0`)).toBe(false);
		expect(isDoctorTillSalePage(`/doctor/till-sale/${cart}/lines/1`)).toBe(false);
	});

	it('🔴 D-W62-A7 (card w62-w10, screen 111): «Πελάτης» at `…/<cartId>/customer` and its new customer at `…/customer/new` — pages of the sale, of the same receipt; the tax number never in the address', () => {
		expect(doctorTillSaleCustomerPath(cart)).toBe(`/doctor/till-sale/${cart}/customer`);
		expect(doctorTillSaleCustomerPath(cart, 'new')).toBe(`/doctor/till-sale/${cart}/customer/new`);
		expect(doctorTillSaleCustomerPath('../x')).toBe('/doctor/till-sale/..%2Fx/customer');
		expect(readDoctorTillSaleAddress(`${cart}/customer`)).toEqual({
			page: 'customer',
			cartId: cart
		});
		expect(readDoctorTillSaleAddress(`${cart}/customer/new`)).toEqual({
			page: 'customer-new',
			cartId: cart
		});
		for (const path of [
			doctorTillSaleCustomerPath(cart),
			doctorTillSaleCustomerPath(cart, 'new')
		]) {
			expect(isDoctorTillSalePage(path), path).toBe(true);
			expect(isDoctorTillTab(path), path).toBe(false);
			expect(isDoctorTillSettingsPage(path), path).toBe(false);
		}
		// D-W62-A7 (negative): look-alikes, a tax number where the step stands, a slash more — a 404.
		for (const rest of [
			`${cart}/customer/`,
			`${cart}/customer/094014201`,
			`${cart}/customer/new/`,
			`${cart}/customer/new/094014201`,
			`${cart}/customer/business`,
			`${cart}/customers`,
			`${cart}/Customer`,
			`${cart}/customer/New`,
			`customer/${cart}`
		]) {
			expect(readDoctorTillSaleAddress(rest), rest).toBeUndefined();
		}
	});

	// Rewrites «its look-alikes and 113 / 114 never» by D-W62-C5 (card w62-w12): `…/payments/<id>` is 113 now (below).
	it('🔴 D-W62-B7 (card w62-w11, screen 112): «Πληρωμή» at `…/<cartId>/pay` — a page of the sale, of the same receipt; its look-alikes never', () => {
		const cart = '0199a0d0-0000-7000-8000-0000000000d1';
		expect(doctorTillSalePayPath(cart)).toBe(`/doctor/till-sale/${cart}/pay`);
		expect(doctorTillSalePayPath('../x')).toBe('/doctor/till-sale/..%2Fx/pay');
		expect(readDoctorTillSaleAddress(`${cart}/pay`)).toEqual({ page: 'pay', cartId: cart });
		expect(isDoctorTillSalePage(`/doctor/till-sale/${cart}/pay`)).toBe(true);
		expect(isDoctorTillTab(`/doctor/till-sale/${cart}/pay`)).toBe(false);
		for (const rest of [
			`${cart}/pay/`,
			`${cart}/pay/now`,
			`${cart}/Pay`,
			`${cart}/pays`,
			`${cart}/payment`,
			`pay/${cart}`
		]) {
			expect(readDoctorTillSaleAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W62-C5 (card w62-w12, screen 113): «Κάρτα σε εξέλιξη» at `…/<cartId>/payments/<attemptId>` — a page of the sale, one payment of the same receipt by its server id; its look-alikes never', () => {
		const cart = '0199a0d0-0000-7000-8000-0000000000d1';
		const attempt = '0199a0d0-0000-7000-8000-0000000000a1';
		expect(doctorTillSaleRunPath(cart, attempt)).toBe(
			`/doctor/till-sale/${cart}/payments/${attempt}`
		);
		expect(doctorTillSaleRunPath('../x', '../y')).toBe('/doctor/till-sale/..%2Fx/payments/..%2Fy');
		expect(readDoctorTillSaleAddress(`${cart}/payments/${attempt}`)).toEqual({
			page: 'run',
			cartId: cart,
			attemptId: attempt
		});
		expect(isDoctorTillSalePage(doctorTillSaleRunPath(cart, attempt))).toBe(true);
		expect(isDoctorTillTab(doctorTillSaleRunPath(cart, attempt))).toBe(false);
		for (const rest of [
			`${cart}/payments`,
			`${cart}/payments/`,
			`${cart}/payments/x`,
			`${cart}/payments/${attempt}/`,
			`${cart}/payments/${attempt}/x`,
			`${cart}/payments/${attempt}x`,
			`${cart}/payment/${attempt}`,
			`${cart}/Payments/${attempt}`,
			`payments/${attempt}`,
			`${attempt}/payments`
		]) {
			expect(readDoctorTillSaleAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W62-E4 (card w62-w14, screen 115): «Εκδόθηκε» at `/doctor/till-sale/done/<documentId>` — a page of the sale, the issued receipt by its document’s server id, no receipt in it; its look-alikes never', () => {
		const document = '0199a0d0-0000-7000-8000-0000000000dd';
		expect(doctorTillSaleDonePath(document)).toBe(`/doctor/till-sale/done/${document}`);
		expect(doctorTillSaleDonePath('../x')).toBe('/doctor/till-sale/done/..%2Fx');
		expect(readDoctorTillSaleAddress(`done/${document}`)).toEqual({
			page: 'done',
			documentId: document
		});
		expect(isDoctorTillSalePage(doctorTillSaleDonePath(document))).toBe(true);
		expect(isDoctorTillTab(doctorTillSaleDonePath(document))).toBe(false);
		for (const rest of [
			'done',
			'done/',
			'done/x',
			`done/${document}/`,
			`done/${document}/x`,
			`done/${document}x`,
			`Done/${document}`,
			`dones/${document}`,
			`${document}/done`,
			`${document}/done/${document}`
		]) {
			expect(readDoctorTillSaleAddress(rest), rest).toBeUndefined();
		}
		expect(isDoctorTillSalePage(`/doctor/till-sale/done/${document}/x`)).toBe(false);
		expect(isDoctorTillSalePage('/doctor/till-sale/done')).toBe(false);
	});

	it('🔴 D-W64-2E (card w64-w2, screen 131): «Το παραστατικό» at `/doctor/till-documents/<documentId>` — a sister of the sale’s pages, never under the tab; its look-alikes never', () => {
		const document = '0199a0d0-0000-7000-8000-0000000000dd';
		expect(doctorTillDocumentsPath).toBe('/doctor/till-documents');
		expect(doctorTillDocumentPath(document)).toBe(`/doctor/till-documents/${document}`);
		expect(doctorTillDocumentPath('../x')).toBe('/doctor/till-documents/..%2Fx');
		expect(readDoctorTillDocumentAddress(document)).toEqual({ documentId: document });
		expect(isDoctorTillDocumentPage(doctorTillDocumentPath(document))).toBe(true);
		expect(isDoctorTillTab(doctorTillDocumentPath(document))).toBe(false);
		expect(isDoctorTillSalePage(doctorTillDocumentPath(document))).toBe(false);
		for (const rest of [undefined, '', 'x', `${document}/`, `${document}x`, '%3Cscript%3E']) {
			expect(readDoctorTillDocumentAddress(rest), String(rest)).toBeUndefined();
		}
		for (const path of [
			'/doctor/till-documents',
			'/doctor/till-documents/x',
			`/doctor/till-documents/${document}/x`,
			`/doctor/till-document/${document}`,
			`/doctor/till/${document}`
		]) {
			expect(isDoctorTillDocumentPage(path), path).toBe(false);
		}
	});

	it('🔴 D-W64-38 (card w64-w3, screen 132): «Πιστωτικό» at `/doctor/till-documents/<documentId>/credit` — under its document, by the same closed rule; its look-alikes never', () => {
		const document = '0199a0d0-0000-7000-8000-0000000000dd';
		expect(doctorTillDocumentCreditPath(document)).toBe(
			`/doctor/till-documents/${document}/credit`
		);
		expect(doctorTillDocumentCreditPath('../x')).toBe('/doctor/till-documents/..%2Fx/credit');
		expect(isDoctorTillCreditPage(doctorTillDocumentCreditPath(document))).toBe(true);
		// 132 is no 131, no tab, no page of a sale.
		expect(isDoctorTillDocumentPage(doctorTillDocumentCreditPath(document))).toBe(false);
		expect(isDoctorTillTab(doctorTillDocumentCreditPath(document))).toBe(false);
		expect(isDoctorTillSalePage(doctorTillDocumentCreditPath(document))).toBe(false);
		expect(isDoctorTillCreditPage(doctorTillDocumentPath(document))).toBe(false);
		for (const path of [
			'/doctor/till-documents/credit',
			'/doctor/till-documents/x/credit',
			`/doctor/till-documents/${document}x/credit`,
			`/doctor/till-documents/${document}/credits`,
			`/doctor/till-documents/${document}/credit/x`,
			`/doctor/till-documents/${document}/x/credit`,
			`/doctor/till-documents/${document}/credit/`,
			`/doctor/till-document/${document}/credit`
		]) {
			expect(isDoctorTillCreditPage(path), path).toBe(false);
		}
	});

	it('🔴 D-W64-4C (card w64-w4, screen 133): «Επιστροφή σε εξέλιξη» at `/doctor/till-documents/<documentId>/refund/<attemptId>` — two server ids by their closed rule; its look-alikes never', () => {
		const document = '0199a0d0-0000-7000-8000-0000000000dd';
		const attempt = '0199a0d0-0000-7000-8000-0000000000a4';
		expect(doctorTillDocumentRefundPath(document, attempt)).toBe(
			`/doctor/till-documents/${document}/refund/${attempt}`
		);
		expect(doctorTillDocumentRefundPath(document, '../x')).toBe(
			`/doctor/till-documents/${document}/refund/..%2Fx`
		);
		expect(isDoctorTillRefundPage(doctorTillDocumentRefundPath(document, attempt))).toBe(true);
		expect(readDoctorTillRefundAddress(document, attempt)).toEqual({
			documentId: document,
			attemptId: attempt
		});
		// 133 is no 131, no 132, no tab, no page of a sale.
		const refund = doctorTillDocumentRefundPath(document, attempt);
		expect(isDoctorTillDocumentPage(refund)).toBe(false);
		expect(isDoctorTillCreditPage(refund)).toBe(false);
		expect(isDoctorTillTab(refund)).toBe(false);
		expect(isDoctorTillSalePage(refund)).toBe(false);
		expect(isDoctorTillRefundPage(doctorTillDocumentCreditPath(document))).toBe(false);
		for (const path of [
			`/doctor/till-documents/${document}/refund`,
			`/doctor/till-documents/${document}/refund/`,
			`/doctor/till-documents/${document}/refund/x`,
			`/doctor/till-documents/x/refund/${attempt}`,
			`/doctor/till-documents/${document}/refunds/${attempt}`,
			`/doctor/till-documents/${document}/refund/${attempt}/`,
			`/doctor/till-documents/${document}/refund/${attempt}/x`,
			`/doctor/till-documents/${document}/credit/refund/${attempt}`,
			`/doctor/till-document/${document}/refund/${attempt}`
		]) {
			expect(isDoctorTillRefundPage(path), path).toBe(false);
		}
		for (const [documentId, attemptId] of [
			[undefined, attempt],
			[document, undefined],
			['x', attempt],
			[document, '<script>'],
			[`${document}x`, attempt]
		]) {
			expect(readDoctorTillRefundAddress(documentId, attemptId)).toBeUndefined();
		}
	});

	it('🔴 D-W64-5A (card w64-w5, screen 134): «Διόρθωση» at `/doctor/till-documents/<documentId>/fix`, «Άλλος πελάτης» `…/fix/customer`, «Νέος πελάτης» `…/customer/new` — by their closed rule; their look-alikes never', () => {
		const document = '0199a0d0-0000-7000-8000-0000000000dd';
		const base = `/doctor/till-documents/${document}/fix`;
		expect(doctorTillDocumentFixPath(document)).toBe(base);
		expect(doctorTillDocumentFixPath(document, 'customer')).toBe(`${base}/customer`);
		expect(doctorTillDocumentFixPath(document, 'new')).toBe(`${base}/customer/new`);
		expect(doctorTillDocumentFixPath('../x')).toBe('/doctor/till-documents/..%2Fx/fix');
		for (const path of [base, `${base}/customer`, `${base}/customer/new`]) {
			expect(isDoctorTillFixPage(path), path).toBe(true);
			// 134 is no 131, no 132, no 133, no tab.
			expect(isDoctorTillDocumentPage(path), path).toBe(false);
			expect(isDoctorTillCreditPage(path), path).toBe(false);
			expect(isDoctorTillRefundPage(path), path).toBe(false);
			expect(isDoctorTillTab(path), path).toBe(false);
		}
		expect(readDoctorTillFixAddress(document, '')).toEqual({ documentId: document, step: 'fix' });
		expect(readDoctorTillFixAddress(document, 'customer/new')).toEqual({
			documentId: document,
			step: 'new'
		});
		for (const path of [
			`${base}/`,
			`${base}es`,
			`${base}/date`,
			`${base}/customer/`,
			`${base}/customer/new/x`,
			`${base}/new`,
			'/doctor/till-documents/x/fix',
			`/doctor/till-documents/${document}/credit/fix`,
			`/doctor/till-document/${document}/fix`
		]) {
			expect(isDoctorTillFixPage(path), path).toBe(false);
		}
		for (const [documentId, rest] of [
			[undefined, ''],
			[document, undefined],
			['x', ''],
			[document, 'constructor'],
			[document, '__proto__'],
			[document, '<script>']
		]) {
			expect(readDoctorTillFixAddress(documentId, rest)).toBeUndefined();
		}
	});

	it('🔴 D-W64-6A (card w64-w6, screen 135): «Θέλουν προσοχή» at `/doctor/till-attention`, nothing under it — no tab, no document; its look-alikes never', () => {
		expect(doctorTillAttentionPath).toBe('/doctor/till-attention');
		expect(isDoctorTillAttentionPage('/doctor/till-attention')).toBe(true);
		expect(isDoctorTillTab('/doctor/till-attention')).toBe(false);
		expect(isDoctorTillDocumentPage('/doctor/till-attention')).toBe(false);
		for (const path of [
			'/doctor/till-attention/',
			'/doctor/till-attention/x',
			'/doctor/till-attentions',
			'/doctor/till/attention',
			'/doctor/Till-attention',
			'/doctor/till-documents/attention'
		]) {
			expect(isDoctorTillAttentionPage(path), path).toBe(false);
		}
	});

	it('🔴 D-W64-86 (card w64-w8, screen 137): «Αναφορές» at `/doctor/till-reports`, nothing under it — no tab, no page of 135; its look-alikes never', () => {
		expect(doctorTillReportsPath).toBe('/doctor/till-reports');
		expect(isDoctorTillReportsPage('/doctor/till-reports')).toBe(true);
		expect(isDoctorTillTab('/doctor/till-reports')).toBe(false);
		expect(isDoctorTillAttentionPage('/doctor/till-reports')).toBe(false);
		for (const path of [
			'/doctor/till-reports/',
			'/doctor/till-reports/week',
			'/doctor/till-report',
			'/doctor/till/reports',
			'/doctor/Till-reports'
		]) {
			expect(isDoctorTillReportsPage(path), path).toBe(false);
		}
	});

	it('🔴 D-W64-96 (card w64-w9, screen 138): «Εξαγωγή για τον λογιστή» at `/doctor/till-export`, nothing under it — no tab, no 137; its look-alikes never', () => {
		expect(doctorTillExportPath).toBe('/doctor/till-export');
		expect(isDoctorTillExportPage('/doctor/till-export')).toBe(true);
		expect(isDoctorTillTab('/doctor/till-export')).toBe(false);
		expect(isDoctorTillReportsPage('/doctor/till-export')).toBe(false);
		for (const path of [
			'/doctor/till-export/',
			'/doctor/till-export/month',
			'/doctor/till-exports',
			'/doctor/till/export',
			'/doctor/till-reports/export',
			'/doctor/Till-export'
		]) {
			expect(isDoctorTillExportPage(path), path).toBe(false);
		}
	});

	it('🔴 D-W64-93 · D-W64-96 · U-65.6 (card w64-w9): the search of 138 is 137’s — the server’s link of an export (`?period=quarter&from&to`) reads back as it was written; anything of another shape names nothing', () => {
		const office = '0199a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
		expect(
			doctorTillExportSearch({ period: 'quarter', from: '2026-07-01', to: '2026-09-30' })
		).toBe('?period=quarter&from=2026-07-01&to=2026-09-30');
		expect(
			readDoctorTillExportSearch(
				new URLSearchParams(`period=range&from=2026-07-01&to=2026-09-30&officeId=${office}`)
			)
		).toEqual({ period: 'range', from: '2026-07-01', to: '2026-09-30', officeId: office });
		expect(
			readDoctorTillExportSearch(
				new URLSearchParams('period=month&period=year&from=<x>&to=2026-09-30T00:00&officeId=1')
			)
		).toEqual({ period: null, from: null, to: null, officeId: null });
	});

	it('🔴 D-W64-86 · D-W64-8A (card w64-w8): the search of 137 names a period, its two days and one office — the weekly summary’s link reads back as it was written', () => {
		const office = '0199a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
		expect(doctorTillReportsSearch({ period: 'week', from: '2026-11-09', to: '2026-11-15' })).toBe(
			'?period=week&from=2026-11-09&to=2026-11-15'
		);
		expect(doctorTillReportsSearch({ period: 'month', officeId: office })).toBe(
			`?period=month&officeId=${office}`
		);
		expect(doctorTillReportsSearch({})).toBe('');
		expect(
			readDoctorTillReportsSearch(
				new URLSearchParams(`period=week&from=2026-11-09&to=2026-11-15&officeId=${office}`)
			)
		).toEqual({ period: 'week', from: '2026-11-09', to: '2026-11-15', officeId: office });
	});

	it('🔴 D-W64-86 · U-65.6 (negative): a search of another shape names nothing — two values, a long or capital word, a day of another shape, an office that is no uuid, a script', () => {
		expect(
			readDoctorTillReportsSearch(
				new URLSearchParams(
					'period=week&period=month&from=9/11/2026&to=2026-11-15T00:00&officeId=1%27%20OR%201'
				)
			)
		).toEqual({ period: null, from: null, to: null, officeId: null });
		expect(
			readDoctorTillReportsSearch(new URLSearchParams('period=WEEK&from=<script>&to='))
		).toEqual({ period: null, from: null, to: null, officeId: null });
		expect(readDoctorTillReportsSearch(new URLSearchParams('period=abcdefghijklmnop'))).toEqual({
			period: null,
			from: null,
			to: null,
			officeId: null
		});
	});

	// D-W62-84 (card w62-w8): 109 is in the list now (above) — `…/lines/1` stays out.
	it('D-W62-66 · D-W62-75 · U-65.6 (negative): the sale without a receipt, a look-alike, a word, a slash or a page that comes with its screen (110 … 115) — no page of the sale', () => {
		for (const rest of [
			undefined,
			'',
			'x',
			'new',
			`${cart}/`,
			// D-W62-75 (card w62-w7): 108 is in the list now — its look-alikes are not.
			`${cart}/add/`,
			`${cart}/add/x`,
			`${cart}/Add`,
			`add/${cart}`,
			`${cart}/lines/1`,
			// D-W62-B7 (card w62-w11): 112 is in the list now (above). Rewrites «`…/payments/<id>` (113 / 114) stays out» by
			// D-W62-C5 (card w62-w12): 113 is in the list now (above) — a word in the payment's id place stays out.
			`${cart}/payments/x`,
			// Rewritten by D-W62-E4 (card w62-w14): 115 joined the list (`done/<documentId>`, above) —
			// its look-alikes did not.
			'done',
			'done/',
			'done/x',
			`done/${cart}/`,
			`done/${cart}/x`,
			`Done/${cart}`,
			`${cart}/done/${cart}`,
			'0199a0d0-0000-7000-8000-0000000000d',
			'%3Cscript%3E'
		]) {
			expect(readDoctorTillSaleAddress(rest), String(rest)).toBeUndefined();
		}
		for (const path of [
			doctorTillSalePath,
			'/doctor/till-salex',
			`/doctor/till-salex/${cart}`,
			`/doctor/till-sale/${cart}/adds`,
			`/doctor/till/${cart}`,
			`/doctor/till-settings/${cart}`,
			`/till-sale/${cart}`
		]) {
			expect(isDoctorTillSalePage(path), path).toBe(false);
		}
	});
});

describe('🔴 wave 6.1 · screen 104 «Είδη και τιμές» in the address (D-W61-78)', () => {
	// Widened by D-W61-87 (card w61-w8): the section names no page under it (`page: null`); its pages are screen 105's.
	it('🔴 D-W61-78: the section at `/doctor/till-settings/items` — the doctor’s, not an office’s (nothing in its search); «Μενού» the current tab, never pushed over the tabs (it keeps them, `m-list.png`)', () => {
		expect(doctorTillSettingsSectionPath('items')).toBe('/doctor/till-settings/items');
		expect(readDoctorTillSettingsAddress('items')).toEqual({ section: 'items', page: null });
		const path = '/doctor/till-settings/items';
		expect(isDoctorMenuTab(path)).toBe(true);
		expect(isDoctorTillSettingsPage(path)).toBe(true);
		expect(isDoctorTillBusinessPage(path)).toBe(false);
		expect(isDoctorTillOfficePage(path)).toBe(false);
		expect(isDoctorTillProviderFormPage(path)).toBe(false);
		expect(isDoctorTillSeriesPage(path)).toBe(false);
		expect(isDoctorTillItemPage(path)).toBe(false);
		for (const other of [
			'/doctor/till-settings/itemsx',
			'/doctor/till-settings/items/x',
			'/doctor/till-settings/Items',
			'/doctor/practice-settings/items',
			'/till-settings/items'
		]) {
			expect(isDoctorTillSettingsPage(other), other).toBe(false);
		}
	});
});

describe('🔴 wave 6.1 · screen 105 «Το είδος» in the address (D-W61-87)', () => {
	const ID = '0199c000-0000-7000-8000-000000000301';

	it('🔴 D-W61-87: «Νέο είδος» and one item — each its own address under «Είδη και τιμές», nothing in their search', () => {
		expect(doctorTillItemsPath).toBe('/doctor/till-settings/items');
		expect(doctorTillNewItemPath).toBe('/doctor/till-settings/items/new');
		expect(doctorTillItemPagePath(ID)).toBe(`/doctor/till-settings/items/${ID}`);
		expect(readDoctorTillSettingsAddress('items/new')).toEqual({
			section: 'items',
			page: { kind: 'new' }
		});
		expect(readDoctorTillSettingsAddress(`items/${ID}`)).toEqual({
			section: 'items',
			page: { kind: 'item', itemId: ID }
		});
		// U-65.6: an id with a path in it is one segment.
		expect(doctorTillItemPagePath('a/b')).toBe('/doctor/till-settings/items/a%2Fb');
	});

	it('🔴 D-W61-87 · U-81.2 (`105-item/shots/m-open.png`, `m-new.png`: no capsule): «Μενού» the current tab on both; the pages UNDER the section are pushed over the tabs below 744, the section keeps them; never a look-alike', () => {
		for (const path of [doctorTillNewItemPath, doctorTillItemPagePath(ID)]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTillSettingsPage(path), path).toBe(true);
			expect(isDoctorTillItemPage(path), path).toBe(true);
			expect(isDoctorTillSeriesPage(path), path).toBe(false);
			expect(isDoctorTillOfficePage(path), path).toBe(false);
		}
		expect(isDoctorTillItemPage(doctorTillItemsPath)).toBe(false);
		for (const other of [
			'/doctor/till-settings/items/x',
			'/doctor/till-settings/items/New',
			`/doctor/till-settings/items/${ID}/x`,
			`/doctor/till-settings/series/${ID}`,
			`/doctor/practice-settings/items/${ID}`,
			'/till-settings/items/new'
		]) {
			expect(isDoctorTillItemPage(other), other).toBe(false);
		}
	});
});

describe('🔴 wave 6.1 · screen 106 «Από τις υπηρεσίες μου» in the address (D-W61-93)', () => {
	it('🔴 D-W61-93: its own address under «Είδη και τιμές», nothing in its search', () => {
		expect(doctorTillFromServicesPath).toBe('/doctor/till-settings/items/from-services');
		expect(readDoctorTillSettingsAddress('items/from-services')).toEqual({
			section: 'items',
			page: { kind: 'from-services' }
		});
	});

	it('🔴 D-W61-93 · U-81.2 (`106-from-services/shots/m-open.png`: no capsule): «Μενού» the current tab; a page UNDER the section, pushed over the tabs below 744; never a look-alike', () => {
		const path = doctorTillFromServicesPath;
		expect(isDoctorMenuTab(path)).toBe(true);
		expect(isDoctorTillSettingsPage(path)).toBe(true);
		expect(isDoctorTillItemPage(path)).toBe(true);
		expect(isDoctorTillSeriesPage(path)).toBe(false);
		expect(isDoctorTillOfficePage(path)).toBe(false);
		for (const other of [
			'/doctor/till-settings/items/from-services/x',
			'/doctor/till-settings/items/From-services',
			'/doctor/till-settings/series/from-services',
			'/doctor/practice-settings/items/from-services',
			'/till-settings/items/from-services'
		]) {
			expect(isDoctorTillItemPage(other), other).toBe(false);
			expect(isDoctorTillSettingsPage(other), other).toBe(false);
		}
	});
});

describe('🔴 wave 6.1 · screen 97 «Οδηγός πρώτης ρύθμισης» in the address (D-W61-A6, card w61-w10)', () => {
	it('🔴 D-W61-A6: ONE address, its steps in the page’s memory; never a page of «Ρυθμίσεις ταμείου» or of the «Μενού» tab', () => {
		expect(doctorTillSetupPath).toBe('/doctor/till-setup');
		expect(isDoctorTillSetupPage('/doctor/till-setup')).toBe(true);
		expect(isDoctorTillSettingsPage('/doctor/till-setup')).toBe(false);
		expect(isDoctorMenuTab('/doctor/till-setup')).toBe(false);
		expect(doctorTillPath).toBe('/doctor/till');
	});

	it('🔴 D-W61-A6 (negative): a look-alike, a word under it, another case or another section’s word is not the wizard', () => {
		for (const other of [
			'/doctor/till-setupx',
			'/doctor/till-setup/business',
			'/doctor/Till-setup',
			'/doctor/till-settings/setup',
			'/doctor/practice-settings/till-setup',
			'/till-setup'
		]) {
			expect(isDoctorTillSetupPage(other), other).toBe(false);
		}
	});
});

describe('🔴 wave 6.1 · screen 103 «Η σειρά» in the address (D-W61-69)', () => {
	const ID = '0199c000-0000-7000-8000-000000000201';

	it('🔴 D-W61-69: «Νέα σειρά» (its office in the search, as the list’s), one series and each of its two taxes — each its own address under the section', () => {
		expect(doctorTillSeriesPath).toBe('/doctor/till-settings/series');
		expect(doctorTillNewSeriesPath).toBe('/doctor/till-settings/series/new');
		expect(doctorTillSeriesPagePath(ID)).toBe(`/doctor/till-settings/series/${ID}`);
		expect(DOCTOR_TILL_SERIES_TAXES).toEqual(['withholding', 'fee']);
		expect(doctorTillSeriesTaxPath(ID, 'withholding')).toBe(
			`/doctor/till-settings/series/${ID}/taxes/withholding`
		);
		expect(doctorTillSeriesTaxPath(ID, 'fee')).toBe(`/doctor/till-settings/series/${ID}/taxes/fee`);
		expect(readDoctorTillSettingsAddress('series/new')).toEqual({
			section: 'series',
			page: { kind: 'new' }
		});
		expect(readDoctorTillSettingsAddress(`series/${ID}`)).toEqual({
			section: 'series',
			page: { kind: 'series', seriesId: ID, tax: null }
		});
		expect(readDoctorTillSettingsAddress(`series/${ID}/taxes/withholding`)).toEqual({
			section: 'series',
			page: { kind: 'series', seriesId: ID, tax: 'withholding' }
		});
		expect(readDoctorTillSettingsAddress(`series/${ID}/taxes/fee`)).toEqual({
			section: 'series',
			page: { kind: 'series', seriesId: ID, tax: 'fee' }
		});
		// U-65.6: an id with a path in it is one segment.
		expect(doctorTillSeriesPagePath('a/b')).toBe('/doctor/till-settings/series/a%2Fb');
	});

	it('🔴 D-W61-69 · U-81.2 (`m-open.png`, `m-new.png`, `m-tax.png`: no capsule): «Μενού» the current tab on all; the pages UNDER the section are pushed over the tabs below 744, the section keeps them; never a look-alike', () => {
		for (const path of [
			doctorTillNewSeriesPath,
			doctorTillSeriesPagePath(ID),
			doctorTillSeriesTaxPath(ID, 'withholding'),
			doctorTillSeriesTaxPath(ID, 'fee')
		]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTillSettingsPage(path), path).toBe(true);
			expect(isDoctorTillSeriesPage(path), path).toBe(true);
			expect(isDoctorTillOfficePage(path), path).toBe(false);
			expect(isDoctorTillProviderFormPage(path), path).toBe(false);
		}
		for (const path of [
			doctorTillSeriesPath,
			'/doctor/till-settings/series/x',
			'/doctor/till-settings/series/new/x',
			`/doctor/till-settings/series/${ID}/taxes`,
			`/doctor/till-settings/series/${ID}/taxes/vat`,
			`/doctor/till-settings/offices/${ID}`,
			`/doctor/practice-settings/series/${ID}`,
			`/till-settings/series/${ID}`
		]) {
			expect(isDoctorTillSeriesPage(path), path).toBe(false);
		}
	});
});

describe('🔴 wave 6.1 · screen 101 «Σύνδεση με τον πάροχο» in the address (D-W61-4D, D-W61-4E)', () => {
	it('🔴 D-W61-4E: the section, and its two forms at addresses of their own — «Στοιχεία σύνδεσης», «Κωδικοί μητρώου ΑΑΔΕ»', () => {
		expect(doctorTillSettingsSectionPath('provider')).toBe('/doctor/till-settings/provider');
		expect(DOCTOR_TILL_PROVIDER_FORMS).toEqual(['connection', 'registry']);
		expect(doctorTillProviderFormPath('connection')).toBe(
			'/doctor/till-settings/provider/connection'
		);
		expect(doctorTillProviderFormPath('registry')).toBe('/doctor/till-settings/provider/registry');
		expect(readDoctorTillSettingsAddress('provider')).toEqual({ section: 'provider', form: null });
		expect(readDoctorTillSettingsAddress('provider/connection')).toEqual({
			section: 'provider',
			form: 'connection'
		});
		expect(readDoctorTillSettingsAddress('provider/registry')).toEqual({
			section: 'provider',
			form: 'registry'
		});
	});

	it('🔴 D-W61-4E · U-81.2 (D-W61-3H’s lesson): «Μενού» the current tab on all three; only the two FORMS are pushed over the tabs below 744 — the page of the state keeps them; never a look-alike', () => {
		for (const path of [
			'/doctor/till-settings/provider',
			'/doctor/till-settings/provider/connection',
			'/doctor/till-settings/provider/registry'
		]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTillSettingsPage(path), path).toBe(true);
			expect(isDoctorTillBusinessPage(path), path).toBe(false);
			expect(isDoctorTillOfficePage(path), path).toBe(false);
		}
		expect(isDoctorTillProviderFormPage('/doctor/till-settings/provider')).toBe(false);
		expect(isDoctorTillProviderFormPage('/doctor/till-settings/provider/connection')).toBe(true);
		expect(isDoctorTillProviderFormPage('/doctor/till-settings/provider/registry')).toBe(true);
		for (const path of [
			'/doctor/till-settings/providerx',
			'/doctor/till-settings/provider/x',
			'/doctor/till-settings/provider/connection/x',
			'/doctor/till-settings/business',
			'/doctor/till-settings/offices',
			'/doctor/practice-settings/provider/connection',
			'/till-settings/provider/registry'
		]) {
			expect(isDoctorTillProviderFormPage(path), path).toBe(false);
		}
	});
});

describe('🔴 wave 6.1 · screen 100 «Έδρα και ιατρεία» in the address (D-W61-39, D-W61-3E)', () => {
	const ID = '0193d000-0000-7000-8000-000000000100';

	it('🔴 D-W61-39 / 3E: the section, one office, and screen 86’s three steps — of «Νέο ιατρείο» and of an office’s address — under the till’s own address', () => {
		expect(doctorTillOfficesPath).toBe('/doctor/till-settings/offices');
		expect(doctorTillOfficePath(ID)).toBe(`/doctor/till-settings/offices/${ID}`);
		expect(doctorTillNewOfficeStepPath('find')).toBe('/doctor/till-settings/offices/new');
		expect(doctorTillNewOfficeStepPath('confirm')).toBe(
			'/doctor/till-settings/offices/new/confirm'
		);
		expect(doctorTillNewOfficeStepPath('pin')).toBe('/doctor/till-settings/offices/new/pin');
		expect(doctorTillOfficeAddressPath(ID, 'confirm')).toBe(
			`/doctor/till-settings/offices/${ID}/address`
		);
		expect(doctorTillOfficeAddressPath(ID, 'find')).toBe(
			`/doctor/till-settings/offices/${ID}/address/search`
		);
		expect(doctorTillOfficeAddressPath(ID, 'pin')).toBe(
			`/doctor/till-settings/offices/${ID}/address/pin`
		);
		expect(readDoctorTillSettingsAddress('offices')).toEqual({
			section: 'offices',
			officeId: null,
			step: null
		});
		expect(readDoctorTillSettingsAddress(`offices/${ID}`)).toEqual({
			section: 'offices',
			officeId: ID,
			step: null
		});
		expect(readDoctorTillSettingsAddress('offices/new')).toEqual({
			section: 'offices',
			officeId: null,
			step: 'find'
		});
		expect(readDoctorTillSettingsAddress('offices/new/confirm')?.section).toBe('offices');
		expect(readDoctorTillSettingsAddress('offices/new/pin')).toEqual({
			section: 'offices',
			officeId: null,
			step: 'pin'
		});
		expect(readDoctorTillSettingsAddress(`offices/${ID}/address`)).toEqual({
			section: 'offices',
			officeId: ID,
			step: 'confirm'
		});
		expect(readDoctorTillSettingsAddress(`offices/${ID}/address/search`)).toEqual({
			section: 'offices',
			officeId: ID,
			step: 'find'
		});
		expect(readDoctorTillSettingsAddress(`offices/${ID}/address/pin`)).toEqual({
			section: 'offices',
			officeId: ID,
			step: 'pin'
		});
	});

	it('🔴 D-W61-39 · U-65.6 (negative): a word in an id’s place, a page an office of the till does not have, a step out of the list, another case, a slash more — none (a 404)', () => {
		for (const rest of [
			'offices/',
			'offices/x',
			'offices/new/x',
			'offices/new/find',
			'offices/new/confirm/x',
			'offices/New',
			`offices/${ID}/`,
			`offices/${ID}/photos`,
			`offices/${ID}/hours`,
			`offices/${ID}/address/confirm`,
			`offices/${ID}/address/search/x`,
			`offices/${ID}/Address`,
			`offices/${ID}/x/y/z`,
			'offices/%3Cscript%3E',
			'offices/../business'
		]) {
			expect(readDoctorTillSettingsAddress(rest), rest).toBeUndefined();
		}
	});

	it('🔴 D-W61-39 · U-81.2: «Μενού» stays the current tab on every page of the section; one office and the steps of an address are pushed over the tabs below 744, the section itself keeps the capsule; never a look-alike', () => {
		for (const path of [
			doctorTillOfficesPath,
			doctorTillOfficePath(ID),
			doctorTillNewOfficeStepPath('find'),
			doctorTillOfficeAddressPath(ID, 'pin')
		]) {
			expect(isDoctorMenuTab(path), path).toBe(true);
			expect(isDoctorTillSettingsPage(path), path).toBe(true);
			expect(isDoctorTillBusinessPage(path), path).toBe(false);
		}
		expect(isDoctorTillOfficePage(doctorTillOfficesPath)).toBe(false);
		for (const path of [
			doctorTillOfficePath(ID),
			doctorTillNewOfficeStepPath('confirm'),
			doctorTillOfficeAddressPath(ID, 'confirm')
		]) {
			expect(isDoctorTillOfficePage(path), path).toBe(true);
		}
		for (const path of [
			'/doctor/till-settings/officesx',
			'/doctor/till-settings/offices/x',
			`/doctor/practice-settings/offices/${ID}`,
			'/doctor/practice-settings/offices/new',
			'/doctor/till-settings/business'
		]) {
			expect(isDoctorTillOfficePage(path), path).toBe(false);
		}
	});
});

describe('🔴 wave 6.3 · screen 124 «Συσκευές και εκτυπωτές» in the address (D-W63-11, card w63-w1)', () => {
	it('🔴 D-W63-11: the section at `/doctor/till-settings/devices`, its office in 102’s search (`?office=<id>`) — «Μενού» the current tab; never pushed over the tabs (no bar: the page changes nothing), the till’s licence alone’s too', () => {
		expect(doctorTillDevicesPath).toBe('/doctor/till-settings/devices');
		expect(doctorTillSettingsSectionPath('devices')).toBe(doctorTillDevicesPath);
		// Widened by D-W63-25 (card w63-w2): the section names no device (`stationId: null`).
		expect(readDoctorTillSettingsAddress('devices')).toEqual({
			section: 'devices',
			stationId: null
		});
		const office = '0199c000-0000-7000-8000-000000000101';
		expect(`${doctorTillDevicesPath}${doctorTillSeriesOfficeSearch(office)}`).toBe(
			`/doctor/till-settings/devices?office=${office}`
		);
		expect(isDoctorMenuTab(doctorTillDevicesPath)).toBe(true);
		expect(isDoctorTillSettingsPage(doctorTillDevicesPath)).toBe(true);
		expect(isDoctorTillPayPage(doctorTillDevicesPath)).toBe(false);
		expect(isDoctorTillBusinessPage(doctorTillDevicesPath)).toBe(false);
		expect(isDoctorTillOfficePage(doctorTillDevicesPath)).toBe(false);
		expect(isDoctorTillWebEcrPage(doctorTillDevicesPath)).toBe(false);
	});

	// Rewrites «… or an id under it» by D-W63-25 (card w63-w2): an id under it is one device's page (screen 125).
	it('(negative) U-65.6: a look-alike, another case, a word under it — never «Συσκευές και εκτυπωτές»', () => {
		for (const path of [
			'/doctor/till-settings/devicesx',
			'/doctor/till-settings/Devices',
			'/doctor/till-settings/devices/x',
			'/doctor/practice-settings/devices',
			'/till-settings/devices'
		]) {
			expect(isDoctorTillSettingsPage(path), path).toBe(false);
		}
	});
});

describe('🔴 wave 6.3 · screen 125 «Η συσκευή» in the address (D-W63-25, card w63-w2)', () => {
	const STATION = '0199c000-0000-7000-8000-0000000000a2';

	it('🔴 D-W63-25: one device at `/doctor/till-settings/devices/<id>` (its station’s server id, escaped), 124’s office in its search; «Μενού» the current tab; the till’s licence alone’s too', () => {
		expect(doctorTillDevicePath(STATION)).toBe(`/doctor/till-settings/devices/${STATION}`);
		expect(readDoctorTillSettingsAddress(`devices/${STATION}`)).toEqual({
			section: 'devices',
			stationId: STATION
		});
		expect(isDoctorTillDevicePage(doctorTillDevicePath(STATION))).toBe(true);
		expect(isDoctorTillDevicePage(doctorTillDevicesPath)).toBe(false);
		expect(isDoctorTillSettingsPage(doctorTillDevicePath(STATION))).toBe(true);
		expect(isDoctorMenuTab(doctorTillDevicePath(STATION))).toBe(true);
		expect(isDoctorTillWebEcrPage(doctorTillDevicePath(STATION))).toBe(false);
	});

	it('(negative) U-65.6: a word in the id’s place, an id with more under it, another case, a path of something else — never a device', () => {
		for (const rest of [
			'devices/x',
			'devices/new',
			`devices/${STATION}/printers`,
			`devices/${STATION}/`,
			`devices/${STATION.toUpperCase()}x`,
			`Devices/${STATION}`,
			`devices//${STATION}`
		]) {
			expect(readDoctorTillSettingsAddress(rest), rest).toBeUndefined();
		}
		expect(isDoctorTillDevicePage(`/doctor/practice-settings/devices/${STATION}`)).toBe(false);
		expect(isDoctorTillDevicePage(`/doctor/till-settings/terminals/webecr/${STATION}`)).toBe(false);
	});
});

describe('🔴 wave 6.4 · screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση» in the address (D-W64-A8, card w64-w10)', () => {
	const PERSON = '0199a0d0-0000-7000-8000-0000000000aa';
	const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000dd';

	it('🔴 D-W64-A8: the list for one at `/doctor/till-documents/for/<kind>/<id>` and its document under it — ids and a kind ALONE, never a name', () => {
		expect(doctorTillPersonPath({ kind: 'account', id: PERSON })).toBe(
			`/doctor/till-documents/for/account/${PERSON}`
		);
		expect(doctorTillPersonPath({ kind: 'business', id: PERSON }, DOCUMENT)).toBe(
			`/doctor/till-documents/for/business/${PERSON}/${DOCUMENT}`
		);
		expect(doctorTillPersonPath({ kind: 'record', id: '../x' })).toBe(
			'/doctor/till-documents/for/record/..%2Fx'
		);
		for (const kind of ['account', 'relative', 'record', 'business'] as const) {
			for (const documentId of [null, DOCUMENT]) {
				const path = doctorTillPersonPath({ kind, id: PERSON }, documentId);
				// Only the closed words and server ids: no letter of a name could ride in it.
				expect(path, path).toMatch(
					/^\/doctor\/till-documents\/for\/(?:account|relative|record|business)\/[\da-f-]{36}(?:\/[\da-f-]{36})?$/u
				);
				expect(isDoctorTillPersonPage(path), path).toBe(true);
				// No other page of the till reads it as its own.
				expect(isDoctorTillDocumentPage(path), path).toBe(false);
				expect(isDoctorTillTab(path), path).toBe(false);
				// 🔴 D-W64-A9: the till's licence alone opens a business's list, never a patient's.
				expect(isDoctorTillBusinessDocumentsPage(path), path).toBe(kind === 'business');
			}
		}
	});

	it('🔴 D-W64-A8 · U-65.6 (negative): the reader’s closed rule — no kind, a name, a word, a look-alike, a slash more', () => {
		expect(readDoctorTillPersonAddress(`relative/${PERSON}/${DOCUMENT}`)).toEqual({
			person: { kind: 'relative', id: PERSON },
			documentId: DOCUMENT
		});
		for (const rest of [
			undefined,
			'',
			PERSON,
			`patient/${PERSON}`,
			`trader/${PERSON}`,
			`account/${PERSON}/`,
			`account/${PERSON}/x`,
			`account/${PERSON}/${DOCUMENT}/credit`,
			'account/Ιωάννα Καρρά',
			'business/Φαρμακευτική Αττικής Α.Ε.',
			'constructor/x',
			`__proto__/${PERSON}`
		]) {
			expect(readDoctorTillPersonAddress(rest), String(rest)).toBeUndefined();
		}
		for (const path of [
			'/doctor/till-documents/for',
			`/doctor/till-documents/for/${PERSON}`,
			`/doctor/till-documents/fors/account/${PERSON}`,
			`/doctor/till-document/for/account/${PERSON}`,
			`/doctor/till-documents/${PERSON}`
		]) {
			expect(isDoctorTillPersonPage(path), path).toBe(false);
			expect(isDoctorTillBusinessDocumentsPage(path), path).toBe(false);
		}
	});
});
