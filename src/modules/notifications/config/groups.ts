import type { NotificationPreferenceCategory } from '$modules/notifications/api/preferences';
import type { NotificationGroupSeed } from '$modules/notifications/types';

/**
 * 🔴 D-W45-22 (wave 4.5, screen 60): the three groups of «Ειδοποιήσεις» and the kinds each lists, in the page's order
 * (record §5.5). The grouping is the site's own, a fixed table; WHICH kinds and channels an account has is the
 * server's answer. Only the patient's kinds are here: the doctor's own are never in the account's settings (U-164.1).
 */
export const notificationGroups: readonly NotificationGroupSeed[] = [
	{ id: 'appointments', categories: ['APPOINTMENT_UPDATES', 'REMINDERS', 'RATINGS'] },
	{ id: 'messages', categories: ['MESSAGES', 'QUESTIONS'] },
	{ id: 'account', categories: ['ACCOUNT'] }
];

/**
 * 🔴 D-W53-104.2 (screen 93 «Ειδοποιήσεις και SMS», `sw.js:828-835` `NTC`): the doctor's own kinds, the closed list of
 * «Οι ειδοποιήσεις σας», in the page's order — drawn ONLY inside the doctor's dashboard (U-164.1), where the screen
 * composes them; a kind of the patient's side is never one of them. 🔴 D-W64-73 (screen 136, `docs.js` `ntcHook`): the
 * till's three right before «Λογαριασμός και άδεια» — which of them an account has is the server's answer (U-324).
 */
export const doctorNotificationCategories: readonly NotificationPreferenceCategory[] = [
	'DOCTOR_NEW_APPOINTMENTS',
	'DOCTOR_PATIENT_CHANGES',
	'DOCTOR_RATINGS',
	'DOCTOR_MESSAGES',
	'DOCTOR_TILL_ACTION',
	'DOCTOR_TILL_EXPORT',
	'DOCTOR_TILL_WEEKLY',
	'DOCTOR_ACCOUNT',
	'DOCTOR_OPERATIONS'
];
