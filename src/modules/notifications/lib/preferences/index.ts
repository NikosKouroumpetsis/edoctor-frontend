import { m } from '$paraglide/messages.js';
import type {
	NotificationPreferenceCategory,
	NotificationPreferenceCategoryFacts,
	NotificationPreferenceCellFacts,
	NotificationPreferenceChange,
	NotificationPreferenceChannel,
	NotificationPreferenceScope,
	NotificationPreferencesFacts
} from '$modules/notifications/api/preferences';
import {
	doctorNotificationCategories,
	notificationGroups
} from '$modules/notifications/config/groups';
import type {
	NotificationGroupId,
	NotificationGroupSeed,
	NotificationSettingsCell,
	NotificationSettingsGroup,
	NotificationSettingsRow
} from '$modules/notifications/types';

type MessageOptions = { locale: 'el' | 'en' };
type Words = (options: MessageOptions) => string;

const groupTitles: Record<NotificationGroupId, Words> = {
	appointments: (options) => m.notifications_settings_group_appointments({}, options),
	messages: (options) => m.notifications_settings_group_messages({}, options),
	account: (options) => m.notifications_settings_group_account({}, options)
};

// The patient's six kinds, in the application's words (U-140); 🔴 U-173 / D-W45-23: `RATINGS` is «Κριτικές». A kind
// with no name here (the doctor's own, one the contract gains later) has no row: no code is ever drawn as a title.
const categoryTitles: Partial<Record<NotificationPreferenceCategory, Words>> = {
	APPOINTMENT_UPDATES: (options) =>
		m.notifications_center_category_appointment_updates({}, options),
	REMINDERS: (options) => m.notifications_center_category_reminders({}, options),
	RATINGS: (options) => m.notifications_center_category_ratings({}, options),
	MESSAGES: (options) => m.notifications_center_category_messages({}, options),
	QUESTIONS: (options) => m.notifications_center_category_questions({}, options),
	ACCOUNT: (options) => m.notifications_center_category_account({}, options)
};

// The one line of a kind's window (record §5.5): only the four kinds that have a switch have one.
const windowLines: Partial<Record<NotificationPreferenceCategory, Words>> = {
	APPOINTMENT_UPDATES: (options) => m.notifications_settings_line_appointment_updates({}, options),
	REMINDERS: (options) => m.notifications_settings_line_reminders({}, options),
	RATINGS: (options) => m.notifications_settings_line_ratings({}, options),
	MESSAGES: (options) => m.notifications_settings_line_messages({}, options)
};

const channelLabels: Record<NotificationPreferenceChannel, Words> = {
	EMAIL: (options) => m.notifications_center_channel_email({}, options),
	PUSH: (options) => m.notifications_center_channel_push({}, options),
	SMS: (options) => m.notifications_center_channel_sms({}, options)
};

// The patient's one partial switch; the doctor's two scopes are the doctor's own side's (below).
const scopeNotes: Partial<Record<NotificationPreferenceScope, Words>> = {
	WHEN_DOCTOR_OFFERS: (options) => m.notifications_center_scope_when_doctor_offers({}, options)
};

function buildCell(
	cell: NotificationPreferenceCellFacts,
	options: MessageOptions,
	words: { labels: Record<NotificationPreferenceChannel, Words>; notes: typeof scopeNotes } = {
		labels: channelLabels,
		notes: scopeNotes
	}
): NotificationSettingsCell {
	const note = cell.scope ? (words.notes[cell.scope]?.(options) ?? null) : null;
	const base = { channel: cell.channel, label: words.labels[cell.channel](options), note };
	if (cell.mode === 'ALWAYS') {
		return {
			...base,
			control: 'always',
			on: cell.enabled === true,
			fixed: m.notifications_center_mode_always({}, options)
		};
	}
	if (cell.mode === 'SET_BY_DOCTOR') {
		// 🔴 Record §5.5: what the doctor decides is never counted as on, whatever the answer says of it.
		return {
			...base,
			control: 'doctor',
			on: false,
			fixed: m.notifications_center_mode_set_by_doctor({}, options)
		};
	}
	return { ...base, control: 'switch', on: cell.enabled === true, fixed: null };
}

/**
 * What a kind's row says under its title (the approved prototype's `not.js:36-40`): the channels that are on, in the
 * server's order — «Πάντα: …» when EVERY channel of the kind is the server's to keep on, «Ενεργό: …» otherwise — or
 * «Ανενεργό» with none on.
 */
function buildSummary(
	cells: readonly NotificationSettingsCell[],
	options: MessageOptions,
	nameOf: (cell: NotificationSettingsCell) => string = (cell) => cell.label
): string {
	const channels = cells.filter((cell) => cell.on).map(nameOf);
	if (channels.length === 0) return m.notifications_settings_summary_off({}, options);
	const joined = { channels: channels.join(', ') };
	return cells.every((cell) => cell.control === 'always')
		? m.notifications_settings_summary_always(joined, options)
		: m.notifications_settings_summary_on(joined, options);
}

function buildRow(
	entry: NotificationPreferenceCategoryFacts,
	title: string,
	options: MessageOptions
): NotificationSettingsRow {
	const cells = entry.cells.map((cell) => buildCell(cell, options));
	return {
		category: entry.category,
		title,
		summary: buildSummary(cells, options),
		line: windowLines[entry.category]?.(options) ?? null,
		// «Αλλαγή» only where the account has a switch to flip (record §5.5: a kind of «Πάντα» alone has none).
		canChange: cells.some((cell) => cell.control === 'switch'),
		cells
	};
}

/**
 * 🔴 «Ειδοποιήσεις» as its three groups (D-W45-22): the PATIENT's side alone, also on a doctor's account (U-164.1). A
 * kind the server does not send has no row; one outside the groups' table joins the LAST group; one the page cannot
 * name, or with no channel at all, is left out; a group left with no row is not drawn. `groups` is the fixed table.
 */
export function buildNotificationGroups(
	facts: NotificationPreferencesFacts,
	options: MessageOptions,
	groups: readonly NotificationGroupSeed[] = notificationGroups
): NotificationSettingsGroup[] {
	const rows = facts.sections
		.filter((section) => section.side === 'PATIENT')
		.flatMap((section) => section.categories)
		// One row a kind, the first the answer names (a kind named twice would be two rows of one switch).
		.filter(
			(entry, index, all) => all.findIndex((other) => other.category === entry.category) === index
		)
		.flatMap((entry) => {
			const title = categoryTitles[entry.category]?.(options);
			return title && entry.cells.length > 0 ? [buildRow(entry, title, options)] : [];
		});
	const listed = new Set(groups.flatMap((group) => group.categories));
	const last = groups[groups.length - 1]?.id;
	return groups
		.map((group) => ({
			id: group.id,
			title: groupTitles[group.id](options),
			rows: [
				...group.categories.flatMap((category) => rows.filter((row) => row.category === category)),
				...(group.id === last ? rows.filter((row) => !listed.has(row.category)) : [])
			]
		}))
		.filter((group) => group.rows.length > 0);
}

const cellKey = (category: string, channel: string) => `${category}:${channel}`;

/**
 * 🔴 D-W45-24: the centre with the switches the reader just flipped already in their new place, until the server's
 * answer takes over. Only a `TOGGLE` cell moves: a change that names «Πάντα», one the doctor decides or a cell the
 * account has not changes nothing.
 */
export function applyNotificationChanges(
	facts: NotificationPreferencesFacts,
	changes: readonly NotificationPreferenceChange[]
): NotificationPreferencesFacts {
	if (changes.length === 0) return facts;
	const moved = new Map(
		changes.map((change) => [cellKey(change.category, change.channel), change.enabled])
	);
	return {
		sections: facts.sections.map((section) => ({
			...section,
			categories: section.categories.map((entry) => ({
				...entry,
				cells: entry.cells.map((cell) => {
					const enabled = moved.get(cellKey(entry.category, cell.channel));
					return enabled !== undefined && cell.mode === 'TOGGLE' ? { ...cell, enabled } : cell;
				})
			}))
		}))
	};
}

// 🔴 D-W53-104.2 (`sw.js:827-835` `NT_CH`, `NTC`): the doctor's own six kinds, the window's line of the four with a switch,
// the SMS to the doctor himself («SMS σε εσάς» in the window, «SMS» in the row's summary) and its two notes — the
// prototype's words, never the patient's.
const doctorTitles: Partial<Record<NotificationPreferenceCategory, Words>> = {
	DOCTOR_NEW_APPOINTMENTS: (options) =>
		m.notifications_center_category_doctor_new_appointments({}, options),
	DOCTOR_PATIENT_CHANGES: (options) =>
		m.notifications_center_category_doctor_patient_changes({}, options),
	DOCTOR_RATINGS: (options) => m.notifications_center_category_doctor_ratings({}, options),
	DOCTOR_MESSAGES: (options) => m.notifications_center_category_doctor_messages({}, options),
	// 🔴 D-W64-73 (screen 136, `docs.js` `ntcHook`): the till's three kinds, the prototype's words.
	DOCTOR_TILL_ACTION: (options) => m.notifications_center_category_doctor_till_action({}, options),
	DOCTOR_TILL_EXPORT: (options) => m.notifications_center_category_doctor_till_export({}, options),
	DOCTOR_TILL_WEEKLY: (options) => m.notifications_center_category_doctor_till_weekly({}, options),
	DOCTOR_ACCOUNT: (options) => m.notifications_center_category_doctor_account({}, options),
	DOCTOR_OPERATIONS: (options) => m.notifications_center_category_doctor_operations({}, options)
};
const doctorLines: Partial<Record<NotificationPreferenceCategory, Words>> = {
	DOCTOR_NEW_APPOINTMENTS: (options) =>
		m.notifications_settings_line_doctor_new_appointments({}, options),
	DOCTOR_PATIENT_CHANGES: (options) =>
		m.notifications_settings_line_doctor_patient_changes({}, options),
	DOCTOR_RATINGS: (options) => m.notifications_settings_line_doctor_ratings({}, options),
	DOCTOR_MESSAGES: (options) => m.notifications_settings_line_doctor_messages({}, options),
	DOCTOR_TILL_ACTION: (options) => m.notifications_settings_line_doctor_till_action({}, options),
	DOCTOR_TILL_EXPORT: (options) => m.notifications_settings_line_doctor_till_export({}, options),
	DOCTOR_TILL_WEEKLY: (options) => m.notifications_settings_line_doctor_till_weekly({}, options)
};

// 🔴 D-W64-73 · U-324: the kinds that say which licences the doctor's side is of — the till's three, and the marketplace's.
const TILL_KINDS = new Set<NotificationPreferenceCategory>([
	'DOCTOR_TILL_ACTION',
	'DOCTOR_TILL_EXPORT',
	'DOCTOR_TILL_WEEKLY'
]);
const MARKETPLACE_KINDS = new Set<NotificationPreferenceCategory>([
	'DOCTOR_NEW_APPOINTMENTS',
	'DOCTOR_PATIENT_CHANGES',
	'DOCTOR_RATINGS',
	'DOCTOR_MESSAGES',
	'DOCTOR_OPERATIONS'
]);

/**
 * 🔴 D-W64-73 (`docs.js` `ntcHook`): the line of «Λογαριασμός και άδεια» once the till is in it, by the kinds the server
 * listed — both licences (Γ) «Η άδειά σας και η άδεια ταμείου…», the till alone (Β, Δ) «Η άδεια ταμείου και αλλαγές…»;
 * the marketplace alone (Α) as it was, none.
 */
function doctorAccountLine(
	kinds: readonly NotificationPreferenceCategory[],
	options: MessageOptions
): string | null {
	if (!kinds.some((kind) => TILL_KINDS.has(kind))) return null;
	return kinds.some((kind) => MARKETPLACE_KINDS.has(kind))
		? m.notifications_settings_line_doctor_account_till({}, options)
		: m.notifications_settings_line_doctor_account_till_only({}, options);
}
const doctorChannelLabels: Record<NotificationPreferenceChannel, Words> = {
	...channelLabels,
	SMS: (options) => m.notifications_doctor_channel_sms({}, options)
};
const doctorScopeNotes: Partial<Record<NotificationPreferenceScope, Words>> = {
	NEW_REQUESTS_ONLY: (options) => m.notifications_doctor_sms_note_new_requests({}, options),
	LATE_CANCELLATIONS_ONLY: (options) => m.notifications_doctor_sms_note_cancellations({}, options)
};

/**
 * 🔴 D-W53-104.2 (screen 93 «Οι ειδοποιήσεις σας», `sw.js:841` `ntStatus`, `:855` the rows): the doctor's OWN side as the 59's
 * rows — ONLY the `DOCTOR` section and ONLY its six kinds (the closed list, in its order; a kind of the patient's side, one
 * the page cannot name, or with no channel, is no row; each kind once). Each row: the title, «Ενεργό: …» / «Πάντα: …» /
 * «Ανενεργό» with the SMS called «SMS», the window's line, and «Αλλαγή» only with a switch. A cell the doctor's side
 * cannot have (one «the doctor decides») is left out: the doctor IS the doctor. 🔴 D-W64-73 (screen 136): the till's three
 * kinds before «Λογαριασμός και άδεια» when the server lists them (Β, Γ, Δ), and that row's line says the till's licence.
 */
export function buildDoctorNotificationRows(
	facts: NotificationPreferencesFacts,
	options: MessageOptions,
	categories: readonly NotificationPreferenceCategory[] = doctorNotificationCategories
): NotificationSettingsRow[] {
	const entries = facts.sections
		.filter((section) => section.side === 'DOCTOR')
		.flatMap((section) => section.categories);
	const words = { labels: doctorChannelLabels, notes: doctorScopeNotes };
	const accountLine = doctorAccountLine(
		entries.filter((entry) => entry.cells.length > 0).map((entry) => entry.category),
		options
	);
	return categories.flatMap((category) => {
		const entry = entries.find((candidate) => candidate.category === category);
		const title = doctorTitles[category]?.(options);
		if (!entry || !title) return [];
		const cells = entry.cells
			.filter((cell) => cell.mode !== 'SET_BY_DOCTOR')
			.map((cell) => buildCell(cell, options, words));
		if (cells.length === 0) return [];
		return [
			{
				category,
				title,
				summary: buildSummary(cells, options, (cell) => channelLabels[cell.channel](options)),
				line:
					category === 'DOCTOR_ACCOUNT' ? accountLine : (doctorLines[category]?.(options) ?? null),
				canChange: cells.some((cell) => cell.control === 'switch'),
				cells
			}
		];
	});
}
