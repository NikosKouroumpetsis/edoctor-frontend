import { isTillOnly, type DoctorStandingKind } from '$shared/state/doctor-standing';
import {
	DOCTOR_ACCOUNT_PAGES,
	DOCTOR_TILL_PROVIDER_FORMS,
	DOCTOR_TILL_SETTINGS_SECTIONS,
	doctorAccountPagePath,
	doctorAccountPath,
	doctorFramePaths,
	doctorMenuPath,
	doctorNotificationSettingsPath,
	doctorPatientsBusinessesPath,
	doctorPatientsNewBusinessPath,
	doctorTillNewItemPath,
	doctorTillNewOfficeStepPath,
	doctorTillNewSeriesPath,
	doctorTillNewWebEcrPath,
	doctorTillAttentionPath,
	doctorTillExportPath,
	doctorTillPath,
	doctorTillReportsPath,
	doctorTillProviderFormPath,
	doctorTillSettingsPath,
	doctorTillSettingsSectionPath,
	doctorTillSetupPath,
	doctorTodayPath,
	isDoctorPatientsBusinessesPage,
	isDoctorTillDevicePage,
	isDoctorTillCreditPage,
	isDoctorTillFixPage,
	isDoctorTillDocumentPage,
	isDoctorTillRefundPage,
	isDoctorTillBusinessDocumentsPage,
	isDoctorTillItemPage,
	isDoctorTillOfficePage,
	isDoctorTillSalePage,
	isDoctorTillSeriesPage,
	isDoctorTillWebEcrPage
} from '$modules/doctor-dashboard/lib/paths';

/**
 * 🔴 D-W61-1A (screen 95, U-247.1): the home of the doctor mode with the till's licence alone — the mark, the switch from
 * the patient's side, the device's memory. Rewrites «— «Μενού» until screen 96 brings the tab «Ταμείο»» by D-W61-02 ·
 * D-W61-B5 (card w61-w11, screen 96): his home is the tab «Ταμείο» now.
 */
export const doctorTillOnlyHomePath = doctorTillPath;

/**
 * 🔴 D-W61-1A: the doctor's pages of the till's licence alone, a CLOSED list — «Μενού», his «Ειδοποιήσεις» (screen 75,
 * round 2: the ☰'s first row and the page's bell, as the application's) and «Λογαριασμός γιατρού» (94) with its three
 * pages. Every other page of the doctor (`/doctor`, the calendar, the messages, the appointments, the patients, «Το προφίλ
 * μου», every other section of «Ρυθμίσεις ιατρείου», «Ιστορικό SMS» among them) leads to his home, a direct
 * address too — a line of his notifications that opens one of them too. The till's own screens join here (96, 98–106):
 * 🔴 D-W61-2H (screens 98 / 99) «Ρυθμίσεις ταμείου» and each of its sections; 🔴 D-W61-3E (screen 100, U-248.3) the three
 * steps of «Νέο ιατρείο» under «Έδρα και ιατρεία» — he has no «Ρυθμίσεις ιατρείου», so a new office and an address are
 * his from there; 🔴 D-W61-4E (screen 101) «Σύνδεση με τον πάροχο» (a section, above) and its two forms; 🔴 D-W61-59
 * (screen 102) «Σειρές παραστατικών» (a section, above; its office rides in the search, not in the path); 🔴 D-W61-69
 * (screen 103) its «Νέα σειρά» (the one or the other office in the search, too); 🔴 D-W61-78 (screen 104) «Είδη και τιμές»
 * (a section, above); 🔴 D-W61-87 (screen 105) its «Νέο είδος»; 🔴 D-W61-A6 (screen 97) «Οδηγός πρώτης ρύθμισης»; 🔴
 * D-W61-B5 (screen 96) the tab «Ταμείο», his home; 🔴 D-W62-14 (wave 6.2, screen 120) «Τρόποι πληρωμής» (a section, above;
 * its office in the search); 🔴 D-W62-2D (screen 121) «Τερματικά καρτών» (a section, above; its office in the search); 🔴
 * D-W62-38 (screen 122) its «Νέο τερματικό WebECR» (the office in the search, too); 🔴 D-W62-45 (screen 118, U-287.1)
 * «Πελατολόγιο» at «Επιχειρήσεις» — ONLY that address: his «Πελατολόγιο» has no patients, nothing of `/doctor/patients`
 * else is his; 🔴 D-W62-58 (screen 119) and «Νέος πελάτης» under it (a business's card and its pages: below); 🔴 D-W63-11
 * (wave 6.3, screen 124) «Συσκευές και εκτυπωτές» (a section, above; its office in the search); 🔴 D-W63-40 (screen
 * 127) «Εμφάνιση απόδειξης» (a section, above; its office in the search); 🔴 D-W63-58 (screen 128) «Αποστολή με email
 * και SMS» (a section, above) — its «Ειδοποιήσεις και SMS» (93) is NOT his (D-W63-57: the row without «›»); 🔴 D-W64-6C
 * (wave 6.4, screen 135) «Θέλουν προσοχή»; 🔴 D-W64-77 (screen 136) the address of 93 itself — the gear of his 75 opens it
 * with his own rows alone (the till's three and «Λογαριασμός και άδεια», no SMS to patients); «Ιστορικό SMS» under it never;
 * 🔴 D-W64-89 (screen 137) «Αναφορές» (without «Από ραντεβού»: the server answers no appointments, D-W64-K1); 🔴 D-W64-97
 * (screen 138) «Εξαγωγή για τον λογιστή» (Β = Γ: the PDF names no appointment and no patient).
 */
export const DOCTOR_TILL_ONLY_PAGES: readonly string[] = [
	doctorTillPath,
	doctorTillAttentionPath,
	doctorTillReportsPath,
	doctorTillExportPath,
	doctorMenuPath,
	doctorFramePaths.notifications,
	doctorNotificationSettingsPath,
	doctorAccountPath,
	...DOCTOR_ACCOUNT_PAGES.map(doctorAccountPagePath),
	doctorTillSettingsPath,
	...DOCTOR_TILL_SETTINGS_SECTIONS.map(doctorTillSettingsSectionPath),
	...(['find', 'confirm', 'pin'] as const).map(doctorTillNewOfficeStepPath),
	...DOCTOR_TILL_PROVIDER_FORMS.map(doctorTillProviderFormPath),
	doctorTillNewSeriesPath,
	doctorTillNewItemPath,
	doctorTillNewWebEcrPath,
	doctorTillSetupPath,
	doctorPatientsBusinessesPath,
	doctorPatientsNewBusinessPath
];

/**
 * 🔴 D-W61-1A: a path of the site (before the language, no slash at its end) is a page of the till's licence alone — one
 * of the closed list, or 🔴 (D-W61-39 / 3E) one office of «Έδρα και ιατρεία» and the steps of its address, 🔴 (D-W61-69)
 * one series of «Σειρές παραστατικών» and its two taxes, 🔴 (D-W61-87) one item of «Είδη και τιμές», 🔴 (D-W62-38) one WebECR
 * terminal and its two steps, 🔴 (D-W63-25) one device of «Συσκευές και εκτυπωτές» (an id in the path: the closed list of
 * `readDoctorTillSettingsAddress`, never a look-alike);
 * 🔴 (D-W62-58) one business's card and its two pages of change (the closed list of `readDoctorPatientsAddress`);
 * 🔴 (D-W64-2E, screen 131) one document of the till (`readDoctorTillDocumentAddress`: a server id, never a look-alike);
 * 🔴 (D-W64-38, screen 132) and its «Πιστωτικό» (`…/<documentId>/credit`, the same rule);
 * 🔴 (D-W64-4C, screen 133) and its «Επιστροφή σε εξέλιξη» (`…/<documentId>/refund/<attemptId>`, two server ids);
 * 🔴 (D-W64-A9, screen 139) the list of ONE business and its documents (`…/for/business/<id>[/<documentId>]`) — never a
 * patient's (D-W62-45: the till's licence alone reads no patient).
 * 🔴 D-W61-93: «Από τις υπηρεσίες μου» is NOT in his closed list (nothing of the profile is his); as a page under «Είδη και
 * τιμές» it passes the frame, and its screen sends him back to the section (screen 104), not to his home.
 */
export function isDoctorTillOnlyPage(basePath: string): boolean {
	return (
		DOCTOR_TILL_ONLY_PAGES.includes(basePath) ||
		isDoctorTillOfficePage(basePath) ||
		isDoctorTillSeriesPage(basePath) ||
		isDoctorTillItemPage(basePath) ||
		isDoctorTillWebEcrPage(basePath) ||
		isDoctorTillDevicePage(basePath) ||
		isDoctorTillSalePage(basePath) ||
		isDoctorTillDocumentPage(basePath) ||
		isDoctorTillCreditPage(basePath) ||
		isDoctorTillRefundPage(basePath) ||
		isDoctorTillFixPage(basePath) ||
		isDoctorTillBusinessDocumentsPage(basePath) ||
		isDoctorPatientsBusinessesPage(basePath)
	);
}

/** 🔴 D-W61-1A: where the doctor mode opens — «Σήμερα», or for the till's licence alone its own home. */
export function doctorHomePath(kind: DoctorStandingKind): string {
	return isTillOnly(kind) ? doctorTillOnlyHomePath : doctorTodayPath;
}
