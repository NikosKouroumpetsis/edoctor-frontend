import { describe, expect, it } from 'vitest';
import {
	DOCTOR_TILL_ONLY_PAGES,
	doctorHomePath,
	doctorTillOnlyHomePath,
	isDoctorTillOnlyPage
} from './index';

const ACCOUNT = '/doctor/practice-settings/account';
const ID = '0193d000-0000-7000-8000-000000000001';

describe('the doctor mode of the till’s licence alone (wave 6.1, screen 95, U-247.1, D-W61-1A)', () => {
	// Rewrites «his home is «Μενού» until screen 96» by D-W61-02 · D-W61-B5 (card w61-w11, screen 96): the tab «Ταμείο».
	it('🔴 D-W61-1A · D-W61-B5: his home is the tab «Ταμείο» (D-W61-02); every other kind with the doctor mode opens «Σήμερα»', () => {
		expect(doctorTillOnlyHomePath).toBe('/doctor/till');
		expect(doctorHomePath('payments')).toBe('/doctor/till');
		for (const kind of ['doctor', 'pending', 'none'] as const) {
			expect(doctorHomePath(kind), kind).toBe('/doctor');
		}
	});

	// Widened by round 2 of card w61-w1 (the prototype `95-entry/shots/w-only-menu-1440.png`, `m-only-menu.png`, and the
	// application's list): his «Ειδοποιήσεις» (screen 75) too.
	// Widened by D-W61-2H (card w61-w2, screens 98 / 99): «Ρυθμίσεις ταμείου» and «Στοιχεία επιχείρησης».
	// Widened by D-W61-39 / 3E (card w61-w3, screen 100, U-248.3): «Έδρα και ιατρεία» and the three steps of «Νέο ιατρείο»
	// under it (he has no «Ρυθμίσεις ιατρείου»; one office's page and its address are read by the closed list, below).
	// Widened by D-W61-4E (card w61-w4, screen 101): «Σύνδεση με τον πάροχο» (a section) and its two forms.
	// Widened by D-W61-59 (card w61-w5, screen 102): «Σειρές παραστατικών» (a section; its office in the search).
	// Widened by D-W61-69 (card w61-w6, screen 103): its «Νέα σειρά» (its office in the search too).
	// Widened by D-W61-78 (card w61-w7, screen 104): «Είδη και τιμές» (a section).
	// Widened by D-W61-87 (card w61-w8, screen 105): its «Νέο είδος» (one item's page is read by the closed list, below).
	// Widened by D-W61-B5 (card w61-w11, screen 96): the tab «Ταμείο», his home, first.
	// Widened by D-W62-14 (card w62-w1, screen 120): «Τρόποι πληρωμής» (a section; its office in the search).
	// Widened by D-W63-40 (card w63-w4, screen 127): «Εμφάνιση απόδειξης» (a section; its office in the search).
	it('🔴 D-W61-1A: the closed list — «Μενού», his «Ειδοποιήσεις», «Λογαριασμός γιατρού» and its three pages, «Ρυθμίσεις ταμείου» and its sections, the steps of «Νέο ιατρείο» of «Έδρα και ιατρεία», nothing else (the till’s screens add their own lines)', () => {
		// 🔴 D-W61-93 (card w61-w9, negative): «Από τις υπηρεσίες μου» never joins it (nothing of the profile is his).
		expect(DOCTOR_TILL_ONLY_PAGES).not.toContain('/doctor/till-settings/items/from-services');
		expect(DOCTOR_TILL_ONLY_PAGES).toEqual([
			'/doctor/till',
			// Widened by D-W64-6C (card w64-w6, screen 135): «Θέλουν προσοχή», beside his home.
			'/doctor/till-attention',
			// Widened by D-W64-89 (card w64-w8, screen 137): «Αναφορές», beside it.
			'/doctor/till-reports',
			// Widened by D-W64-97 (card w64-w9, screen 138): «Εξαγωγή για τον λογιστή» (Β = Γ), beside it.
			'/doctor/till-export',
			'/doctor/menu',
			'/doctor/notifications',
			// Widened by D-W64-77 (card w64-w7 §3, screen 136): 93's address, the gear of his 75 (his rows alone, no SMS).
			'/doctor/practice-settings/notifications',
			ACCOUNT,
			`${ACCOUNT}/licences`,
			`${ACCOUNT}/email`,
			`${ACCOUNT}/insurance`,
			'/doctor/till-settings',
			'/doctor/till-settings/business',
			'/doctor/till-settings/offices',
			'/doctor/till-settings/provider',
			'/doctor/till-settings/series',
			'/doctor/till-settings/items',
			'/doctor/till-settings/pay',
			// Widened by D-W62-2D (card w62-w2): «Τερματικά καρτών» (screen 121), a section of «Ρυθμίσεις ταμείου».
			'/doctor/till-settings/terminals',
			// Widened by D-W63-11 (card w63-w1): «Συσκευές και εκτυπωτές» (screen 124), a section of «Ρυθμίσεις ταμείου».
			'/doctor/till-settings/devices',
			'/doctor/till-settings/look',
			// Widened by D-W63-58 (card w63-w5): «Αποστολή με email και SMS» (screen 128), a section of «Ρυθμίσεις ταμείου».
			'/doctor/till-settings/delivery',
			'/doctor/till-settings/offices/new',
			'/doctor/till-settings/offices/new/confirm',
			'/doctor/till-settings/offices/new/pin',
			'/doctor/till-settings/provider/connection',
			'/doctor/till-settings/provider/registry',
			'/doctor/till-settings/series/new',
			'/doctor/till-settings/items/new',
			// Widened by D-W62-38 (card w62-w3): «Νέο τερματικό WebECR» (screen 122; one terminal's page and its two steps are
			// read by the closed list, below).
			'/doctor/till-settings/terminals/webecr/new',
			// Widened by D-W61-A6 (card w61-w10): «Οδηγός πρώτης ρύθμισης» — the till's licence alone sets his till up too.
			'/doctor/till-setup',
			// Widened by D-W62-45 (wave 6.2, card w62-w4, screen 118; U-287.1): «Πελατολόγιο» at «Επιχειρήσεις» — his
			// businesses, the ONE address of «Πελατολόγιο» that is his (no patient, ever).
			'/doctor/patients/businesses',
			// Widened by D-W62-58 (card w62-w5, screen 119): «Νέος πελάτης» under it (a card and its pages: by their id).
			'/doctor/patients/businesses/new'
		]);
	});

	// The table: every page of the doctor's frame, his or not — a look-alike, a slash more or a word of another section never
	// passes (the frame's gate reads the path before the language, without its last slash).
	it.each([
		// Widened by D-W61-B5 (card w61-w11): the tab «Ταμείο»; its look-alikes and anything under it never.
		['/doctor/till', true],
		['/doctor/tillx', false],
		['/doctor/till/x', false],
		['/doctor/Till', false],
		['/en/doctor/till', false],
		// D-W62-66 (card w62-w6, screen 107): «Νέα απόδειξη» of one receipt — he sells too; the sale without a receipt, its
		// look-alikes and a page that comes with its screen never.
		[`/doctor/till-sale/${ID}`, true],
		['/doctor/till-sale', false],
		['/doctor/till-sale/x', false],
		// D-W62-75 (card w62-w7, screen 108): «Προσθήκη στην απόδειξη» of the same receipt — he sells there too.
		[`/doctor/till-sale/${ID}/add`, true],
		[`/doctor/till-sale/${ID}/add/x`, false],
		// D-W62-84 (card w62-w8, screen 109): «Η γραμμή» of the same receipt — he sells there too; its look-alikes never.
		[`/doctor/till-sale/${ID}/line/1`, true],
		[`/doctor/till-sale/${ID}/line/0`, false],
		[`/doctor/till-sale/${ID}/line/x`, false],
		[`/doctor/till-sale/${ID}/line/1/y`, false],
		// D-W62-A7 (card w62-w10, screen 111): «Πελάτης» and its new customer — he sells there too; look-alikes never.
		[`/doctor/till-sale/${ID}/customer`, true],
		[`/doctor/till-sale/${ID}/customer/new`, true],
		[`/doctor/till-sale/${ID}/customer/x`, false],
		[`/doctor/till-sale/${ID}/customers`, false],
		// D-W62-B7 (card w62-w11, screen 112): «Πληρωμή» of the same receipt — he sells there too; look-alikes never.
		[`/doctor/till-sale/${ID}/pay`, true],
		[`/doctor/till-sale/${ID}/pay/x`, false],
		[`/doctor/till-sale/${ID}/payment`, false],
		// D-W62-C5 (card w62-w12, screen 113): «Κάρτα σε εξέλιξη», one payment of the same receipt — he sells there too;
		// its look-alikes never.
		[`/doctor/till-sale/${ID}/payments/${ID}`, true],
		[`/doctor/till-sale/${ID}/payments`, false],
		[`/doctor/till-sale/${ID}/payments/x`, false],
		[`/doctor/till-sale/${ID}/payments/${ID}/x`, false],
		// D-W62-E4 (card w62-w14, screen 115): «Εκδόθηκε», the issued receipt — he sells too; its look-alikes never.
		[`/doctor/till-sale/done/${ID}`, true],
		['/doctor/till-sale/done', false],
		['/doctor/till-sale/done/x', false],
		[`/doctor/till-sale/done/${ID}/x`, false],
		[`/doctor/till-salex/${ID}`, false],
		// D-W64-2E (card w64-w2, screen 131): «Το παραστατικό», one document of the till — his; its look-alikes never.
		[`/doctor/till-documents/${ID}`, true],
		['/doctor/till-documents', false],
		['/doctor/till-documents/x', false],
		[`/doctor/till-documents/${ID}/x`, false],
		[`/doctor/till-document/${ID}`, false],
		// D-W64-38 (card w64-w3, screen 132): «Πιστωτικό» of one document — his; its look-alikes never.
		[`/doctor/till-documents/${ID}/credit`, true],
		[`/doctor/till-documents/${ID}/credits`, false],
		[`/doctor/till-documents/${ID}/credit/x`, false],
		['/doctor/till-documents/x/credit', false],
		// 🔴 D-W64-4C (card w64-w4, screen 133): «Επιστροφή σε εξέλιξη» of a document.
		[`/doctor/till-documents/${ID}/refund/${ID}`, true],
		[`/doctor/till-documents/${ID}/refund/x`, false],
		[`/doctor/till-documents/${ID}/refund/${ID}/x`, false],
		// 🔴 D-W64-5A (card w64-w5, screen 134): «Διόρθωση» of a document and its pages; their look-alikes never.
		[`/doctor/till-documents/${ID}/fix`, true],
		[`/doctor/till-documents/${ID}/fix/customer`, true],
		[`/doctor/till-documents/${ID}/fix/customer/new`, true],
		[`/doctor/till-documents/${ID}/fix/x`, false],
		[`/doctor/till-documents/${ID}/fixes`, false],
		// 🔴 D-W64-A9 (card w64-w10, screen 139): the list of ONE business and its documents — his (119 is his); a patient's
		// never (D-W62-45: the till's licence alone reads no patient); their look-alikes never.
		[`/doctor/till-documents/for/business/${ID}`, true],
		[`/doctor/till-documents/for/business/${ID}/${ID}`, true],
		[`/doctor/till-documents/for/account/${ID}`, false],
		[`/doctor/till-documents/for/relative/${ID}/${ID}`, false],
		[`/doctor/till-documents/for/record/${ID}`, false],
		[`/doctor/till-documents/for/business/x`, false],
		[`/doctor/till-documents/for/business/${ID}/x`, false],
		// 🔴 D-W64-6C (card w64-w6, screen 135): «Θέλουν προσοχή» — his; its look-alikes never.
		['/doctor/till-attention', true],
		['/doctor/till-attention/x', false],
		['/doctor/till-attentions', false],
		// 🔴 D-W64-89 (card w64-w8, screen 137): «Αναφορές» — his (without «Από ραντεβού»); its look-alikes never.
		['/doctor/till-reports', true],
		['/doctor/till-reports/x', false],
		['/doctor/till-report', false],
		// 🔴 D-W64-97 (card w64-w9, screen 138): «Εξαγωγή για τον λογιστή» — his (Β = Γ); its look-alikes never.
		['/doctor/till-export', true],
		['/doctor/till-export/x', false],
		['/doctor/till-exports', false],
		['/doctor/menu', true],
		['/doctor/notifications', true],
		[ACCOUNT, true],
		[`${ACCOUNT}/licences`, true],
		[`${ACCOUNT}/email`, true],
		[`${ACCOUNT}/insurance`, true],
		// Widened by D-W61-2H (card w61-w2): «Ρυθμίσεις ταμείου» and its one section; their look-alikes never.
		['/doctor/till-settings', true],
		['/doctor/till-settings/business', true],
		// Widened by D-W61-39 / 3E (card w61-w3): «Έδρα και ιατρεία», one office, the steps of «Νέο ιατρείο» and of an office's
		// address — screen 86's, under the till's address, never under «Ρυθμίσεις ιατρείου».
		['/doctor/till-settings/offices', true],
		[`/doctor/till-settings/offices/${ID}`, true],
		['/doctor/till-settings/offices/new', true],
		['/doctor/till-settings/offices/new/pin', true],
		[`/doctor/till-settings/offices/${ID}/address`, true],
		[`/doctor/till-settings/offices/${ID}/address/search`, true],
		['/doctor/till-settings/offices/x', false],
		['/doctor/till-settings/officesx', false],
		[`/doctor/till-settings/offices/${ID}/photos`, false],
		[`/doctor/till-settings/offices/${ID}/address/x`, false],
		['/doctor/practice-settings/offices/new', false],
		[`/doctor/practice-settings/offices/${ID}/address`, false],
		// Widened by D-W61-4E (card w61-w4): «Σύνδεση με τον πάροχο» and its two forms; their look-alikes never.
		['/doctor/till-settings/provider', true],
		['/doctor/till-settings/provider/connection', true],
		['/doctor/till-settings/provider/registry', true],
		['/doctor/till-settings/providerx', false],
		['/doctor/till-settings/provider/x', false],
		['/doctor/till-settings/provider/connection/x', false],
		// Widened by D-W61-59 (card w61-w5): «Σειρές παραστατικών»; its look-alikes, a word or an id under it never.
		// Widened by D-W61-69 (card w61-w6): «Νέα σειρά», one series and its two taxes (`series/<id>` left the «never»).
		['/doctor/till-settings/series', true],
		['/doctor/till-settings/series/new', true],
		[`/doctor/till-settings/series/${ID}`, true],
		[`/doctor/till-settings/series/${ID}/taxes/withholding`, true],
		[`/doctor/till-settings/series/${ID}/taxes/fee`, true],
		['/doctor/till-settings/seriesx', false],
		['/doctor/till-settings/series/x', false],
		['/doctor/till-settings/series/new/x', false],
		[`/doctor/till-settings/series/${ID}/taxes`, false],
		[`/doctor/till-settings/series/${ID}/taxes/vat`, false],
		[`/doctor/practice-settings/series/${ID}`, false],
		// Widened by D-W61-78 (card w61-w7): «Είδη και τιμές»; its look-alikes, a word or an id under it never.
		// Widened by D-W61-87 (card w61-w8): «Νέο είδος» and one item (`items/new`, `items/<id>` left the «never»).
		['/doctor/till-settings/items', true],
		['/doctor/till-settings/items/new', true],
		[`/doctor/till-settings/items/${ID}`, true],
		['/doctor/till-settings/itemsx', false],
		['/doctor/till-settings/items/x', false],
		['/doctor/till-settings/items/new/x', false],
		// Widened by D-W61-93 (card w61-w9): «Από τις υπηρεσίες μου» is NOT in his closed list (above, unchanged); as a page
		// under «Είδη και τιμές» it passes the frame, and its screen sends him back to the section — its look-alikes never.
		['/doctor/till-settings/items/from-services', true],
		['/doctor/till-settings/items/from-services/x', false],
		['/doctor/till-settings/items/From-services', false],
		['/doctor/practice-settings/items/from-services', false],
		[`/doctor/till-settings/items/${ID}/x`, false],
		[`/doctor/practice-settings/items/${ID}`, false],
		['/doctor/practice-settings/items', false],
		['/doctor/till-settings/business/x', false],
		['/doctor/till-settingsx', false],
		// Widened by D-W62-38 (card w62-w3): 122's WebECR pages — Step 1, one terminal and its two steps; their look-alikes never.
		['/doctor/till-settings/terminals/webecr/new', true],
		[`/doctor/till-settings/terminals/webecr/${ID}`, true],
		[`/doctor/till-settings/terminals/webecr/${ID}/activate`, true],
		[`/doctor/till-settings/terminals/webecr/${ID}/correct`, true],
		['/doctor/till-settings/terminals/webecr', false],
		['/doctor/till-settings/terminals/webecr/x', false],
		[`/doctor/till-settings/terminals/webecr/${ID}/x`, false],
		[`/doctor/till-settings/terminals/${ID}`, false],
		['/doctor/practice-settings/terminals/webecr/new', false],
		// Widened by D-W63-11 (card w63-w1): «Συσκευές και εκτυπωτές» (screen 124); its look-alikes and anything under it never
		// (one device's page joins with screen 125).
		['/doctor/till-settings/devices', true],
		['/doctor/till-settings/devicesx', false],
		['/doctor/till-settings/Devices', false],
		['/doctor/till-settings/devices/x', false],
		// Rewrites «anything under it never» by D-W63-25 (card w63-w2): one device's page (screen 125) is his too; a word or
		// a slash more never.
		[`/doctor/till-settings/devices/${ID}`, true],
		[`/doctor/till-settings/devices/${ID}/printers`, false],
		['/doctor/till-settings/devices/new', false],
		['/doctor/practice-settings/devices', false],
		// Widened by D-W63-40 (card w63-w4): «Εμφάνιση απόδειξης» (screen 127); its look-alikes and anything under it never.
		['/doctor/till-settings/look', true],
		['/doctor/till-settings/lookx', false],
		['/doctor/till-settings/Look', false],
		['/doctor/till-settings/look/', false],
		[`/doctor/till-settings/look/${ID}`, false],
		['/doctor/practice-settings/look', false],
		// Widened by D-W63-58 (card w63-w5): «Αποστολή με email και SMS» (screen 128); its look-alikes and anything under it
		// never — and its «Ειδοποιήσεις και SMS» (93) is still not his (D-W63-57).
		['/doctor/till-settings/delivery', true],
		['/doctor/till-settings/deliveryx', false],
		['/doctor/till-settings/Delivery', false],
		['/doctor/till-settings/delivery/', false],
		[`/doctor/till-settings/delivery/${ID}`, false],
		['/doctor/practice-settings/delivery', false],
		// Rewritten by D-W64-77 (card w64-w7 §3, screen 136): 93's address is his now (his rows alone, no SMS); D-W63-57's
		// row of 128 still leads nowhere — its «Ιστορικό SMS» and look-alikes never.
		['/doctor/practice-settings/notifications', true],
		['/doctor/practice-settings/notificationsx', false],
		['/doctor/practice-settings/notifications/', false],
		// Widened by D-W61-A6 (card w61-w10): «Οδηγός πρώτης ρύθμισης», one address; its look-alikes and anything under it never.
		['/doctor/till-setup', true],
		['/doctor/till-setupx', false],
		['/doctor/till-setup/business', false],
		['/doctor/till-settings/setup', false],
		['/doctor/practice-settings/till-setup', false],
		['/doctor', false],
		['/doctor/calendar', false],
		['/doctor/calendar/new', false],
		['/doctor/messages', false],
		[`/doctor/messages/${ID}`, false],
		['/doctor/appointments', false],
		[`/doctor/appointments/${ID}/reject`, false],
		['/doctor/patients', false],
		// Widened by D-W62-45 (card w62-w4, screen 118): his businesses; the patients, a card and the look-alikes never.
		['/doctor/patients/businesses', true],
		['/doctor/patients/businesses/x', false],
		// Rewritten by D-W62-58 (card w62-w5, screen 119): a business's card, its two pages and «Νέος πελάτης» are his.
		[`/doctor/patients/businesses/${ID}`, true],
		[`/doctor/patients/businesses/${ID}/contact`, true],
		[`/doctor/patients/businesses/${ID}/edit`, true],
		['/doctor/patients/businesses/new', true],
		[`/doctor/patients/businesses/${ID}/merge`, false],
		['/doctor/patients/businesses/new/x', false],
		['/doctor/patients/Businesses', false],
		['/doctor/patients/businessesx', false],
		[`/doctor/patients/account/${ID}`, false],
		[`/doctor/patients/record/${ID}/edit`, false],
		['/en/doctor/patients/businesses', false],
		['/doctor/notifications/x', false],
		['/doctor/notificationsx', false],
		['/doctor/profile', false],
		['/doctor/profile/preview', false],
		['/doctor/reviews', false],
		['/doctor/articles', false],
		['/doctor/practice-settings', false],
		['/doctor/practice-settings/offices', false],
		['/doctor/practice-settings/hours', false],
		['/doctor/practice-settings/booking', false],
		['/doctor/practice-settings/calendar-sync', false],
		['/doctor/practice-settings/insurers', false],
		['/doctor/practice-settings/notifications/history', false],
		['/doctor/practice-settings/notifications/ledger', false],
		[`${ACCOUNT}/licences/x`, false],
		[`${ACCOUNT}/other`, false],
		[`${ACCOUNT}x`, false],
		['/doctor/menux', false],
		['/doctor/menu/x', false],
		['/en/doctor/menu', false],
		['/', false]
	] as const)('🔴 D-W61-1A: %s is his page — %s', (path, his) => {
		expect(isDoctorTillOnlyPage(path)).toBe(his);
	});
});
