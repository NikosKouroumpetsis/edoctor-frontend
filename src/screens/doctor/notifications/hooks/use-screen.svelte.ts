import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import { useHistorySteps } from '$shared/lib/navigation';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import {
	doctorAccountPagePath,
	doctorAccountPath,
	doctorAppointmentPath,
	doctorArticlePath,
	doctorCalendarSyncPath,
	doctorMenuPath,
	doctorNotificationSettingsPath,
	doctorReviewsPath,
	doctorReviewsSearch,
	doctorTillAttentionPath,
	doctorTillDocumentFixPath,
	doctorTillDocumentPath,
	doctorTillDocumentRefundPath,
	doctorTillExportPath,
	doctorTillExportSearch,
	doctorTillSaleRunPath,
	doctorTillSettingsSectionPath
} from '$modules/doctor-dashboard/lib/paths';
import { isDoctorTillOnlyPage } from '$modules/doctor-dashboard/lib/till-only';
import { doctorNotificationsPath, notificationsSearch } from '$modules/notifications/lib/paths';
import type { NotificationTarget } from '$modules/notifications/types';
import type { NotificationInboxLinks } from '$modules/notifications/ui/inbox';
import { tillExportAddressOfMonth } from '$modules/till/lib/export';
import { useTillAttentionActions } from '$modules/till/ui/attention';
import { useTillExportSendPlace } from '$modules/till/ui/export';
import type { DoctorNotificationsScreenData } from '../types';

/** 🔴 D-W64-74 (screen 136): the lines of the till — what a doctor without a till's licence never opens. */
const TILL_TARGETS = new Set<NotificationTarget['kind']>([
	'till-document',
	'till-card',
	'till-refund',
	'till-attention',
	'till-provider',
	'till-export'
]);

/**
 * The doctor's page a line is about (its path without the language, and the review's search), `null` for none. 🔴 D-W64-74
 * (screen 136): a refused receipt its «Διόρθωση» (134); several refused, or 36 hours, «Θέλουν προσοχή» (135); the provider
 * «Σύνδεση με τον πάροχο» (101); the export 138 (rewritten by D-W64-93 · D-W64-96, card w64-w9: before, 96 until 138 had its
 * page, D-W64-7A) — a month held back on that month, a send as 138 opens until the press reads its period; a card or a
 * refund nobody declared 135,
 * where it stands with its «Δήλωση» — the press itself reads the payment and opens its 114 / 133, its document's 131
 * (D-W64-7C), else 135 (w64-w7b).
 */
function targetPage(target: NotificationTarget): { path: string; search?: string } | null {
	switch (target.kind) {
		case 'appointment':
			return { path: doctorAppointmentPath(target.id) };
		case 'review':
			return { path: doctorReviewsPath, search: doctorReviewsSearch({ reviewId: target.id }) };
		case 'article':
			return { path: doctorArticlePath(target.id) };
		case 'calendar-sync':
			return { path: doctorCalendarSyncPath };
		case 'doctor-account':
			return { path: doctorAccountPath };
		case 'doctor-insurance':
			return { path: doctorAccountPagePath('insurance') };
		case 'till-document':
			return { path: doctorTillDocumentFixPath(target.id) };
		case 'till-attention':
		case 'till-card':
		case 'till-refund':
			return { path: doctorTillAttentionPath };
		case 'till-provider':
			return { path: doctorTillSettingsSectionPath('provider') };
		case 'till-export': {
			const month = target.month ? tillExportAddressOfMonth(target.month) : null;
			return {
				path: doctorTillExportPath,
				search: month ? doctorTillExportSearch(month) : undefined
			};
		}
		default:
			return null;
	}
}

/**
 * Wave 5.1 · screen 75 (D-W51-89, D-W51-90): the doctor's notifications — the choice the route names, the page's
 * language, and every address the list leads to, resolved here (a module knows no route, and never another module's).
 * «←» goes to the doctor's «Μενού» (`sw.js` `nt-back`); 🔴 D-W53-104.1 (screen 93, U-239.1) the gear opens his
 * «Ειδοποιήσεις και SMS» (`/doctor/practice-settings/notifications`; in 5.1 there was none, D-W51-02); a line about an
 * appointment opens his 68 ONE step on in the history (`sw.js:989` `ap-back`: its «‹» comes back to the list);
 * 🔴 D-W52-91 a line about a review («Νέα κριτική», «Η απάντησή σας δεν δημοσιεύτηκε») opens «Κριτικές»
 * at that review (`?review=<id>`, screen 84); 🔴 D-W52-102 a line about an article («Το άρθρο σας δημοσιεύτηκε / δεν
 * δημοσιεύτηκε») opens that article (screen 85); 🔴 D-W53-100.8 a line about the calendar's connection («Ο συγχρονισμός
 * σταμάτησε») opens the hub of «Σύνδεση ημερολογίου» (screen 92), which shows how each connection stands; 🔴 D-W53-108.8
 * a line about the licence opens «Λογαριασμός γιατρού» (screen 94), and one about the insurance its «Ασφάλιση αστικής
 * ευθύνης». 🔴 D-W61-1A (screen 95, round 2) gave the till's licence alone no gear — rewritten by D-W64-77 (screen 136): his
 * gear opens the SAME address, with his own rows alone (the till's three and «Λογαριασμός και άδεια», no SMS). 🔴 D-W64-74:
 * a line of the till opens where it is fixed, its page's «‹» back to the list (134 and 135 count their own steps); a card or
 * a refund reads its payment first (114 / 133).
 */
export function useDoctorNotificationsScreen(data: () => DoctorNotificationsScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const steps = useHistorySteps('doctorNotification');
	const fixSteps = useHistorySteps('tillFix');
	const attentionSteps = useHistorySteps('tillAttention');
	const exportSteps = useHistorySteps('tillExport');
	const exportPlace = useTillExportSendPlace();
	const standing = getDoctorStandingOptional();
	const payments = useTillAttentionActions({
		locale: () => locale,
		links: () => ({
			run: (cartId, attemptId) => href(doctorTillSaleRunPath(cartId, attemptId)),
			refund: (documentId, attemptId) => href(doctorTillDocumentRefundPath(documentId, attemptId)),
			// 🔴 D-W64-7C (w64-w7c): a sale's payment with no receipt of its own opens its document's 131.
			document: (documentId) => href(doctorTillDocumentPath(documentId))
		})
	});

	/**
	 * How a press opens a line's page: one step on, counted by the page that goes back (D-W64-74). 🔴 w64-w7b · D-W64-7C: a
	 * card or a refund opens where `lib/attention` `tillPaymentPage` says — 113 / 114, 133, or for a payment with no receipt
	 * of its own its document's 131 — and with nothing to address it by (gone, no answer) the line's own link, 135.
	 */
	function open(to: string, target: NotificationTarget) {
		switch (target.kind) {
			case 'till-card':
			case 'till-refund':
				void payments.openAttempt({ id: target.id, refund: target.kind === 'till-refund' }, () =>
					attentionSteps.open(to, 1)
				);
				return;
			case 'till-document':
				fixSteps.open(to, 1);
				return;
			case 'till-attention':
				attentionSteps.open(to, 1);
				return;
			case 'till-export':
				// 🔴 D-W64-93 (card w64-w9): a send opens 138 on ITS period, read from the history on the press (the line names
				// the send alone); a month held back is in its link already; one step on, so 138's «‹» comes back here.
				if (target.month) {
					exportSteps.open(to, 1);
					return;
				}
				void exportPlace
					.addressOf(target.id)
					.then((address) =>
						exportSteps.open(
							address ? `${href(doctorTillExportPath)}${doctorTillExportSearch(address)}` : to,
							1
						)
					);
				return;
			default:
				steps.open(to, 1);
		}
	}

	const links = $derived<NotificationInboxLinks>({
		back: href(doctorMenuPath),
		settings: href(doctorNotificationSettingsPath),
		filter: (filter) => `${href(doctorNotificationsPath)}${notificationsSearch(filter)}`,
		target: (target) => {
			const to = targetPage(target);
			// 🔴 D-W64-K1 · U-324 (96 §3.2): the till's licence alone is led only to a page of his closed list — a line about an
			// appointment, a review, an article or the calendar stays words (a revoked marketplace keeps its old lines).
			if (!to || (standing?.tillOnly && !isDoctorTillOnlyPage(to.path))) return null;
			// 🔴 D-W64-77 (U-324): a line of the till without a till's licence (Α) stays words — the server sends none.
			if (standing && !standing.hasTill && TILL_TARGETS.has(target.kind)) return null;
			return `${href(to.path)}${to.search ?? ''}`;
		},
		open
	});

	return {
		get locale() {
			return locale;
		},
		get address() {
			return data().address;
		},
		get links() {
			return links;
		},
		/** 🔴 D-W61-4Y · D-W64-77: a till-only doctor's empty list speaks of the till. */
		get tillOnly() {
			return standing?.tillOnly === true;
		}
	};
}
