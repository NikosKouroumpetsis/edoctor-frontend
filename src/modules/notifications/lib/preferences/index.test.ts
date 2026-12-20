import { describe, expect, it } from 'vitest';
import {
	mapNotificationPreferences,
	type NotificationPreferencesFacts
} from '$modules/notifications/api/preferences';
import {
	sampleDoctorCentreView,
	sampleDoctorTillCentreView,
	samplePreferencesView
} from '$modules/notifications/api/preferences/preferences.sample';
import {
	doctorNotificationCategories,
	notificationGroups
} from '$modules/notifications/config/groups';
import { applyNotificationChanges, buildDoctorNotificationRows, buildNotificationGroups } from '.';

const el = { locale: 'el' } as const;
const en = { locale: 'en' } as const;

const facts = (options?: Parameters<typeof samplePreferencesView>[0]) =>
	mapNotificationPreferences(samplePreferencesView(options));
const rowsOf = (given: NotificationPreferencesFacts, options: typeof el | typeof en = el) =>
	buildNotificationGroups(given, options).flatMap((group) => group.rows);
const rowOf = (given: NotificationPreferencesFacts, category: string) =>
	rowsOf(given).find((row) => row.category === category);

/** One kind of the patient's side with the cells a test names: `[channel, mode, enabled, scope?]`. */
const kind = (
	category: string,
	cells: [string, string, boolean | null, (string | null)?][]
): NotificationPreferencesFacts =>
	mapNotificationPreferences({
		sections: [
			{
				side: 'PATIENT',
				categories: [
					{
						category,
						cells: cells.map(([channel, mode, enabled, scope = null]) => ({
							channel,
							mode,
							enabled,
							scope
						}))
					}
				]
			}
		]
	});
const summaryOf = (cells: [string, string, boolean | null, (string | null)?][]) =>
	rowsOf(kind('REMINDERS', cells))[0]?.summary;

describe('modules/notifications/lib/preferences · «Ειδοποιήσεις» as its groups (wave 4.5, screen 60)', () => {
	it('record §5.5: three groups with their titles, the six kinds in the PAGE’s order (the table’s, not the server’s)', () => {
		const groups = buildNotificationGroups(facts(), el);
		expect(groups.map((group) => [group.id, group.title])).toEqual([
			['appointments', 'Ραντεβού'],
			['messages', 'Μηνύματα και ερωτήσεις'],
			['account', 'Λογαριασμός']
		]);
		expect(groups.map((group) => group.rows.map((row) => row.category))).toEqual([
			['APPOINTMENT_UPDATES', 'REMINDERS', 'RATINGS'],
			// The server names «Ερωτήσεις» first; the page's table says «Μηνύματα» first.
			['MESSAGES', 'QUESTIONS'],
			['ACCOUNT']
		]);
	});

	it('U-140: the six kinds, the three channels and the fixed words as the application writes them, and in English', () => {
		expect(rowsOf(facts()).map((row) => row.title)).toEqual([
			'Αλλαγές στα ραντεβού σας',
			'Υπενθυμίσεις ραντεβού',
			'Κριτικές',
			'Μηνύματα από γιατρούς',
			'Ερωτήσεις σε γιατρούς',
			'Λογαριασμός και όροι'
		]);
		expect(rowsOf(facts(), en).map((row) => row.title)).toEqual([
			'Changes to your appointments',
			'Appointment reminders',
			'Reviews',
			'Messages from doctors',
			'Questions to doctors',
			'Account and terms'
		]);
		expect(rowOf(facts(), 'APPOINTMENT_UPDATES')?.cells).toEqual([
			{ channel: 'EMAIL', label: 'Email', note: null, control: 'always', on: true, fixed: 'Πάντα' },
			{
				channel: 'PUSH',
				label: 'Ειδοποιήσεις εφαρμογής',
				note: null,
				control: 'switch',
				on: true,
				fixed: null
			},
			{
				channel: 'SMS',
				label: 'SMS',
				note: null,
				control: 'doctor',
				on: false,
				fixed: 'Ορίζει ο γιατρός'
			}
		]);
		expect(rowOf(facts(), 'REMINDERS')?.cells[2]).toMatchObject({
			channel: 'SMS',
			note: 'Όταν το προσφέρει ο γιατρός',
			control: 'switch'
		});
		const english = rowsOf(facts(), en).find((row) => row.category === 'APPOINTMENT_UPDATES');
		expect(english?.cells.map((cell) => [cell.label, cell.fixed])).toEqual([
			['Email', 'Always'],
			['App notifications', null],
			['SMS', 'Set by your doctor']
		]);
		expect(buildNotificationGroups(facts(), en).map((group) => group.title)).toEqual([
			'Appointments',
			'Messages and questions',
			'Account'
		]);
	});

	it('🔴 U-173: Κριτικές — the kind `RATINGS` is «Κριτικές» / «Reviews» (D-W45-23), and no word of this page says «αξιολόγηση»', () => {
		expect(rowOf(facts(), 'RATINGS')?.title).toBe('Κριτικές');
		expect(rowsOf(facts(), en).find((row) => row.category === 'RATINGS')?.title).toBe('Reviews');
		expect(rowOf(facts(), 'RATINGS')?.line).toBe(
			'Η πρόσκληση να γράψετε κριτική για μια επίσκεψη και η απάντηση του γιατρού.'
		);
		// Every word the page draws (the kinds' codes are no words of it).
		for (const options of [el, en]) {
			const said = buildNotificationGroups(facts({ withDoctor: true }), options).flatMap(
				(group) => [
					group.title,
					...group.rows.flatMap((row) => [
						row.title,
						row.summary,
						row.line ?? '',
						...row.cells.flatMap((cell) => [cell.label, cell.note ?? '', cell.fixed ?? ''])
					])
				]
			);
			expect(said.length).toBeGreaterThan(20);
			expect(said.join(' · ')).not.toMatch(/αξιολ[οό]γ|rating/iu);
		}
	});

	it('record §5.5: the window’s one line for the four kinds with a switch, in both languages; a kind of «Πάντα» alone has none', () => {
		const lines = (options: typeof el | typeof en) =>
			Object.fromEntries(rowsOf(facts(), options).map((row) => [row.category, row.line]));
		expect(lines(el)).toEqual({
			APPOINTMENT_UPDATES: 'Όταν ένα ραντεβού επιβεβαιώνεται, αλλάζει ή ακυρώνεται.',
			REMINDERS: 'Πριν από κάθε ραντεβού σας.',
			RATINGS: 'Η πρόσκληση να γράψετε κριτική για μια επίσκεψη και η απάντηση του γιατρού.',
			MESSAGES: 'Όταν ένας γιατρός σάς γράφει.',
			QUESTIONS: null,
			ACCOUNT: null
		});
		expect(lines(en)).toEqual({
			APPOINTMENT_UPDATES: 'When an appointment is confirmed, changed or cancelled.',
			REMINDERS: 'Before each of your appointments.',
			RATINGS: 'The invitation to review a visit, and the doctor’s reply.',
			MESSAGES: 'When a doctor writes to you.',
			QUESTIONS: null,
			ACCOUNT: null
		});
	});

	it('the summary of the owner’s table (`not.js:36-40`): what is on, in the server’s order; «Πάντα: …» for a kind of «Πάντα» alone', () => {
		const summaries = (given: NotificationPreferencesFacts, options: typeof el | typeof en = el) =>
			Object.fromEntries(rowsOf(given, options).map((row) => [row.category, row.summary]));
		expect(summaries(facts())).toEqual({
			APPOINTMENT_UPDATES: 'Ενεργό: Email, Ειδοποιήσεις εφαρμογής',
			REMINDERS: 'Ενεργό: Email, Ειδοποιήσεις εφαρμογής, SMS',
			RATINGS: 'Ενεργό: Email, Ειδοποιήσεις εφαρμογής',
			MESSAGES: 'Ενεργό: Email, Ειδοποιήσεις εφαρμογής',
			QUESTIONS: 'Πάντα: Email',
			ACCOUNT: 'Πάντα: Email'
		});
		// Every switch off: «Αλλαγές» keeps its «Πάντα» email — «Ενεργό», never «Πάντα», for a kind that has a switch.
		expect(summaries(facts({ on: false }))).toEqual({
			APPOINTMENT_UPDATES: 'Ενεργό: Email',
			REMINDERS: 'Ανενεργό',
			RATINGS: 'Ανενεργό',
			MESSAGES: 'Ανενεργό',
			QUESTIONS: 'Πάντα: Email',
			ACCOUNT: 'Πάντα: Email'
		});
		expect(summaries(facts({ on: false }), en)).toMatchObject({
			APPOINTMENT_UPDATES: 'On: Email',
			REMINDERS: 'Off',
			QUESTIONS: 'Always: Email'
		});
		expect(summaries(facts(), en).REMINDERS).toBe('On: Email, App notifications, SMS');
	});

	it('the summary in every combination of a kind’s cells', () => {
		// One switch.
		expect(summaryOf([['EMAIL', 'TOGGLE', true]])).toBe('Ενεργό: Email');
		expect(summaryOf([['EMAIL', 'TOGGLE', false]])).toBe('Ανενεργό');
		// Two switches: both, either, none.
		expect(
			summaryOf([
				['EMAIL', 'TOGGLE', true],
				['PUSH', 'TOGGLE', true]
			])
		).toBe('Ενεργό: Email, Ειδοποιήσεις εφαρμογής');
		expect(
			summaryOf([
				['EMAIL', 'TOGGLE', false],
				['PUSH', 'TOGGLE', true]
			])
		).toBe('Ενεργό: Ειδοποιήσεις εφαρμογής');
		expect(
			summaryOf([
				['EMAIL', 'TOGGLE', true],
				['PUSH', 'TOGGLE', false]
			])
		).toBe('Ενεργό: Email');
		expect(
			summaryOf([
				['EMAIL', 'TOGGLE', false],
				['PUSH', 'TOGGLE', false]
			])
		).toBe('Ανενεργό');
		// «Πάντα» alone, one or more channels.
		expect(summaryOf([['EMAIL', 'ALWAYS', true]])).toBe('Πάντα: Email');
		expect(
			summaryOf([
				['EMAIL', 'ALWAYS', true],
				['SMS', 'ALWAYS', true]
			])
		).toBe('Πάντα: Email, SMS');
		// «Πάντα» beside a switch: «Ενεργό», with the switch on or off.
		expect(
			summaryOf([
				['EMAIL', 'ALWAYS', true],
				['PUSH', 'TOGGLE', true]
			])
		).toBe('Ενεργό: Email, Ειδοποιήσεις εφαρμογής');
		expect(
			summaryOf([
				['EMAIL', 'ALWAYS', true],
				['PUSH', 'TOGGLE', false]
			])
		).toBe('Ενεργό: Email');
		// The server's order of the channels, whatever it is.
		expect(
			summaryOf([
				['SMS', 'TOGGLE', true],
				['PUSH', 'TOGGLE', true],
				['EMAIL', 'TOGGLE', true]
			])
		).toBe('Ενεργό: SMS, Ειδοποιήσεις εφαρμογής, Email');
		// A switch the answer left undecided is not on.
		expect(summaryOf([['EMAIL', 'TOGGLE', null]])).toBe('Ανενεργό');
		// (negative) an «Πάντα» the answer says is off is not counted as on.
		expect(summaryOf([['EMAIL', 'ALWAYS', false]])).toBe('Ανενεργό');
	});

	it('🔴 record §5.5: `SET_BY_DOCTOR` δεν μετρά ως ανοιχτό — never in the summary, whatever the answer says of it; beside «Πάντα» the kind is «Ενεργό», alone it is «Ανενεργό»', () => {
		expect(
			summaryOf([
				['EMAIL', 'ALWAYS', true],
				['SMS', 'SET_BY_DOCTOR', null]
			])
		).toBe('Ενεργό: Email');
		expect(
			summaryOf([
				['EMAIL', 'TOGGLE', true],
				['SMS', 'SET_BY_DOCTOR', true]
			])
		).toBe('Ενεργό: Email');
		expect(summaryOf([['SMS', 'SET_BY_DOCTOR', true]])).toBe('Ανενεργό');
		expect(summaryOf([['SMS', 'SET_BY_DOCTOR', null]])).toBe('Ανενεργό');
		const row = rowsOf(kind('REMINDERS', [['SMS', 'SET_BY_DOCTOR', true]]))[0];
		expect(row?.cells[0]).toMatchObject({
			control: 'doctor',
			on: false,
			fixed: 'Ορίζει ο γιατρός'
		});
		expect(row?.canChange).toBe(false);
	});

	it('«Αλλαγή» only where the account has a switch: the four kinds of the table, never «Ερωτήσεις» or «Λογαριασμός και όροι»', () => {
		expect(Object.fromEntries(rowsOf(facts()).map((row) => [row.category, row.canChange]))).toEqual(
			{
				APPOINTMENT_UPDATES: true,
				REMINDERS: true,
				RATINGS: true,
				MESSAGES: true,
				QUESTIONS: false,
				ACCOUNT: false
			}
		);
		// It follows the answer, not the kind: «Λογαριασμός» with a switch has it, «Μηνύματα» of «Πάντα» alone has not.
		expect(rowsOf(kind('ACCOUNT', [['PUSH', 'TOGGLE', false]]))[0]?.canChange).toBe(true);
		expect(rowsOf(kind('MESSAGES', [['EMAIL', 'ALWAYS', true]]))[0]?.canChange).toBe(false);
	});

	it('🔴 D-W45-22: μόνο η πλευρά του ασθενή — a doctor’s account reads the same six rows; no kind, title or switch of the «DOCTOR» side (U-164.1)', () => {
		const doctor = buildNotificationGroups(facts({ withDoctor: true }), el);
		expect(doctor).toEqual(buildNotificationGroups(facts(), el));
		expect(JSON.stringify(doctor)).not.toMatch(/DOCTOR_/u);
		// (negative) the doctor's side alone — whatever it carries, a patient's kind included — is no row at all.
		const only = mapNotificationPreferences({
			sections: [
				{
					side: 'DOCTOR',
					categories: [
						{
							category: 'DOCTOR_MESSAGES',
							cells: [{ channel: 'EMAIL', mode: 'TOGGLE', enabled: true, scope: null }]
						},
						{
							category: 'MESSAGES',
							cells: [{ channel: 'EMAIL', mode: 'TOGGLE', enabled: true, scope: null }]
						}
					]
				}
			]
		});
		expect(buildNotificationGroups(only, el)).toEqual([]);
		// (negative) a doctor's kind sent on the patient's side has no name here, so no row: no code is drawn as a title.
		expect(
			rowsOf(kind('DOCTOR_RATINGS', [['EMAIL', 'TOGGLE', true]])).map((row) => row.category)
		).toEqual([]);
	});

	it('D-W45-22: a kind the server does not send has no row, and a group left with none is not drawn', () => {
		const some = mapNotificationPreferences({
			sections: [
				{
					side: 'PATIENT',
					categories: samplePreferencesView().sections[0].categories.filter((entry) =>
						['REMINDERS', 'ACCOUNT'].includes(entry.category)
					)
				}
			]
		});
		expect(
			buildNotificationGroups(some, el).map((group) => [
				group.id,
				group.rows.map((row) => row.category)
			])
		).toEqual([
			['appointments', ['REMINDERS']],
			['account', ['ACCOUNT']]
		]);
		expect(buildNotificationGroups({ sections: [] }, el)).toEqual([]);
		// A kind with no channel at all has nothing to say.
		expect(buildNotificationGroups(kind('RATINGS', []), el)).toEqual([]);
	});

	it('D-W45-22: είδος εκτός πίνακα μπαίνει στην τελευταία ομάδα — after that group’s own kinds, in the server’s order', () => {
		// The table without «Κριτικές» and «Ερωτήσεις»: both are kinds the page can name and the table does not list.
		const table = [
			{ id: 'appointments', categories: ['APPOINTMENT_UPDATES', 'REMINDERS'] },
			{ id: 'messages', categories: ['MESSAGES'] },
			{ id: 'account', categories: ['ACCOUNT'] }
		] as const;
		expect(
			buildNotificationGroups(facts(), el, table).map((group) => [
				group.id,
				group.rows.map((row) => row.category)
			])
		).toEqual([
			['appointments', ['APPOINTMENT_UPDATES', 'REMINDERS']],
			['messages', ['MESSAGES']],
			['account', ['ACCOUNT', 'RATINGS', 'QUESTIONS']]
		]);
		// The site's own table lists every kind the page can name: with it nothing is out of place.
		expect(notificationGroups.flatMap((group) => group.categories)).toEqual([
			'APPOINTMENT_UPDATES',
			'REMINDERS',
			'RATINGS',
			'MESSAGES',
			'QUESTIONS',
			'ACCOUNT'
		]);
	});

	it('(negative) a kind the answer names twice is ONE row (the first), never two rows of one switch', () => {
		const twice = mapNotificationPreferences({
			sections: [
				{
					side: 'PATIENT',
					categories: [
						{
							category: 'MESSAGES',
							cells: [{ channel: 'EMAIL', mode: 'TOGGLE', enabled: true, scope: null }]
						},
						{
							category: 'MESSAGES',
							cells: [{ channel: 'EMAIL', mode: 'TOGGLE', enabled: false, scope: null }]
						}
					]
				}
			]
		});
		expect(rowsOf(twice).map((row) => [row.category, row.summary])).toEqual([
			['MESSAGES', 'Ενεργό: Email']
		]);
	});

	it('a scope that is not the patient’s («Μόνο για νέα αιτήματα», the doctor’s) says nothing under the channel', () => {
		expect(
			rowsOf(kind('REMINDERS', [['SMS', 'TOGGLE', true, 'NEW_REQUESTS_ONLY']]))[0]?.cells[0]?.note
		).toBeNull();
	});
});

describe('modules/notifications/lib/preferences · a switch in its new place before the server answers (D-W45-24)', () => {
	it('moves the one cell it names and leaves every other as read; the summary behind follows', () => {
		const before = facts();
		const after = applyNotificationChanges(before, [
			{ category: 'REMINDERS', channel: 'SMS', enabled: false }
		]);
		expect(rowOf(after, 'REMINDERS')?.summary).toBe('Ενεργό: Email, Ειδοποιήσεις εφαρμογής');
		expect(rowOf(after, 'RATINGS')?.summary).toBe('Ενεργό: Email, Ειδοποιήσεις εφαρμογής');
		// What was read is not written over.
		expect(rowOf(before, 'REMINDERS')?.summary).toBe('Ενεργό: Email, Ειδοποιήσεις εφαρμογής, SMS');
		expect(applyNotificationChanges(before, [])).toBe(before);
	});

	it('(negative) only a `TOGGLE` cell moves: «Πάντα», one the doctor decides, a channel the kind lacks or a kind the account lacks change nothing', () => {
		const before = facts();
		expect(
			applyNotificationChanges(before, [
				{ category: 'ACCOUNT', channel: 'EMAIL', enabled: false },
				{ category: 'APPOINTMENT_UPDATES', channel: 'EMAIL', enabled: false },
				{ category: 'APPOINTMENT_UPDATES', channel: 'SMS', enabled: true },
				{ category: 'RATINGS', channel: 'SMS', enabled: true },
				{ category: 'DOCTOR_MESSAGES', channel: 'EMAIL', enabled: false }
			])
		).toEqual(before);
	});
});

/* Wave 5.3 · screen 93 «Ειδοποιήσεις και SMS» (D-W53-104.2; card w53-w8): the doctor's OWN side as the 59's rows. */
describe('modules/notifications/lib/preferences · «Οι ειδοποιήσεις σας» of the doctor (screen 93)', () => {
	const doctorFacts = (set?: Record<string, boolean>) =>
		mapNotificationPreferences(sampleDoctorCentreView(set));

	// Widened by D-W64-73 (card w64-w7 §3, screen 136): the closed list takes the till's three before «Λογαριασμός και
	// άδεια»; a doctor of the marketplace alone (Α) reads the same six rows as before — the server lists no till kind to him.
	it('🔴 D-W53-104.2 (`sw.js:828-835` `NTC`, `93-sms/shots/w-hub-1440.png`): the six kinds in the page’s order, each with its title and «Ενεργό: …» / «Πάντα: …»; «Αλλαγή» only where a switch is', () => {
		const rows = buildDoctorNotificationRows(doctorFacts(), el);
		expect(doctorNotificationCategories).toEqual([
			'DOCTOR_NEW_APPOINTMENTS',
			'DOCTOR_PATIENT_CHANGES',
			'DOCTOR_RATINGS',
			'DOCTOR_MESSAGES',
			'DOCTOR_TILL_ACTION',
			'DOCTOR_TILL_EXPORT',
			'DOCTOR_TILL_WEEKLY',
			'DOCTOR_ACCOUNT',
			'DOCTOR_OPERATIONS'
		]);
		expect(rows.map((row) => [row.title, row.summary, row.canChange])).toEqual([
			['Νέα ραντεβού και αιτήματα', 'Ενεργό: Email, Ειδοποιήσεις εφαρμογής', true],
			['Αλλαγές από ασθενείς', 'Ενεργό: Email, Ειδοποιήσεις εφαρμογής', true],
			['Κριτικές', 'Ενεργό: Email, Ειδοποιήσεις εφαρμογής', true],
			['Μηνύματα από ασθενείς', 'Ενεργό: Email, Ειδοποιήσεις εφαρμογής', true],
			['Λογαριασμός και άδεια', 'Πάντα: Email, Ειδοποιήσεις εφαρμογής', false],
			['Ημερολόγιο και αιτήματα που λήγουν', 'Πάντα: Email', false]
		]);
		expect(rows.map((row) => row.line)).toEqual([
			'Όταν κλείνεται ραντεβού ή φτάνει αίτημα.',
			'Όταν ένας ασθενής ακυρώνει ή αλλάζει ώρα.',
			'Όταν ένας ασθενής γράφει κριτική.',
			'Όταν ένας ασθενής σάς γράφει. Ισχύει και για τα μηνύματα που παίρνετε ως ασθενής.',
			null,
			null
		]);
	});

	it('🔴 D-W53-104.2 (`m-sheet.png`): the SMS to the doctor is a cell of «Νέα ραντεβού» / «Αλλαγές» — «SMS σε εσάς» with the prototype’s note in the window, «SMS» in the row once it is on', () => {
		const rows = buildDoctorNotificationRows(
			doctorFacts({ 'DOCTOR_NEW_APPOINTMENTS:SMS': true }),
			el
		);
		const [fresh, changes] = rows;
		expect(fresh.cells.map((cell) => [cell.label, cell.note, cell.control, cell.on])).toEqual([
			['Email', null, 'always', true],
			['Ειδοποιήσεις εφαρμογής', null, 'switch', true],
			['SMS σε εσάς', 'Χρεώνεται στο πακέτο σας', 'switch', true]
		]);
		expect(fresh.summary).toBe('Ενεργό: Email, Ειδοποιήσεις εφαρμογής, SMS');
		expect(changes.cells[2]).toMatchObject({
			label: 'SMS σε εσάς',
			note: 'Μόνο για ακύρωση μετά το όριο · χρεώνεται στο πακέτο σας',
			on: false
		});
		expect(changes.summary).toBe('Ενεργό: Email, Ειδοποιήσεις εφαρμογής');
		const english = buildDoctorNotificationRows(doctorFacts(), en);
		expect(english[0].title).toBe('New appointments and requests');
		expect(english[0].cells[2].label).toBe('SMS to you');
	});

	it('D-W53-104.2: «Ανενεργό» with every switch off; a press in flight moves the doctor’s cell as the 59’s (D-W45-24)', () => {
		const off = buildDoctorNotificationRows(
			doctorFacts({ 'DOCTOR_RATINGS:EMAIL': false, 'DOCTOR_RATINGS:PUSH': false }),
			el
		);
		expect(off[2].summary).toBe('Ανενεργό');
		const moved = applyNotificationChanges(doctorFacts(), [
			{ category: 'DOCTOR_MESSAGES', channel: 'PUSH', enabled: false }
		]);
		expect(buildDoctorNotificationRows(moved, el)[3].summary).toBe('Ενεργό: Email');
	});

	it('🔴 D-W53-104.2 · U-164.1 · U-65.6 (negative): ONLY the doctor’s side and ONLY its six kinds — a patient’s kind, a kind sent twice, one the page cannot name, one with no channel, a cell «the doctor decides» and the patient’s side are no row', () => {
		const hostile = mapNotificationPreferences({
			sections: [
				samplePreferencesView().sections[0],
				{
					side: 'DOCTOR',
					categories: [
						{
							category: 'MESSAGES',
							cells: [{ channel: 'EMAIL', mode: 'TOGGLE', enabled: true, scope: null }]
						},
						{
							category: 'DOCTOR_RATINGS',
							cells: [
								{ channel: 'EMAIL', mode: 'TOGGLE', enabled: false, scope: null },
								{ channel: 'SMS', mode: 'SET_BY_DOCTOR', enabled: null, scope: null }
							]
						},
						{
							category: 'DOCTOR_RATINGS',
							cells: [{ channel: 'EMAIL', mode: 'TOGGLE', enabled: true, scope: null }]
						},
						{ category: 'DOCTOR_ACCOUNT', cells: [] },
						{
							category: 'DOCTOR_OPERATIONS',
							cells: [{ channel: 'EMAIL', mode: 'SET_BY_DOCTOR', enabled: null, scope: null }]
						},
						{
							category: '<img src=x onerror=alert(1)>',
							cells: [{ channel: 'EMAIL', mode: 'TOGGLE', enabled: true, scope: null }]
						}
					]
				}
			]
		});
		const rows = buildDoctorNotificationRows(hostile, el);
		expect(rows.map((row) => row.category)).toEqual(['DOCTOR_RATINGS']);
		// The first the answer names, and never the cell the doctor «decides».
		expect(rows[0].summary).toBe('Ανενεργό');
		expect(rows[0].cells.map((cell) => cell.channel)).toEqual(['EMAIL']);
		// The patient's side alone, or no answer at all, is no row of the doctor's.
		expect(buildDoctorNotificationRows(facts({ withDoctor: false }), el)).toEqual([]);
		expect(buildDoctorNotificationRows(mapNotificationPreferences(null), el)).toEqual([]);
		// The patient's groups of the same answer stay the patient's (D-W45-22).
		expect(JSON.stringify(buildNotificationGroups(doctorFacts(), el))).not.toMatch(/DOCTOR_/u);
	});
});

/* Wave 6.4 · screen 136 «Ειδοποιήσεις ταμείου» (D-W64-73 · D-W64-77; card w64-w7 §3 / §4): the till's three rows of 93. */
describe('modules/notifications/lib/preferences · the till’s rows of «Οι ειδοποιήσεις σας» (screen 136)', () => {
	const tillFacts = (kind: 'both' | 'till', set?: Record<string, boolean>) =>
		mapNotificationPreferences(sampleDoctorTillCentreView(kind, set));
	const table = (rows: ReturnType<typeof buildDoctorNotificationRows>) =>
		rows.map((row) => [row.category, row.title, row.summary, row.canChange]);

	it('🔴 D-W64-73 (`docs.js` `ntcHook`, `136-notify/shots/w-1440-settings.png`): Γ — the till’s three right before «Λογαριασμός και άδεια», the prototype’s titles and lines; «Αλλαγή» on each (a switch each)', () => {
		const rows = buildDoctorNotificationRows(tillFacts('both'), el);
		expect(table(rows)).toEqual([
			[
				'DOCTOR_NEW_APPOINTMENTS',
				'Νέα ραντεβού και αιτήματα',
				'Ενεργό: Email, Ειδοποιήσεις εφαρμογής',
				true
			],
			[
				'DOCTOR_PATIENT_CHANGES',
				'Αλλαγές από ασθενείς',
				'Ενεργό: Email, Ειδοποιήσεις εφαρμογής',
				true
			],
			['DOCTOR_RATINGS', 'Κριτικές', 'Ενεργό: Email, Ειδοποιήσεις εφαρμογής', true],
			['DOCTOR_MESSAGES', 'Μηνύματα από ασθενείς', 'Ενεργό: Email, Ειδοποιήσεις εφαρμογής', true],
			[
				'DOCTOR_TILL_ACTION',
				'Ταμείο: χρειάζεται κίνηση',
				'Ενεργό: Email, Ειδοποιήσεις εφαρμογής',
				true
			],
			['DOCTOR_TILL_EXPORT', 'Εξαγωγή για τον λογιστή', 'Ενεργό: Email', true],
			['DOCTOR_TILL_WEEKLY', 'Σύνοψη εβδομάδας του ταμείου', 'Ανενεργό', true],
			['DOCTOR_ACCOUNT', 'Λογαριασμός και άδεια', 'Πάντα: Email, Ειδοποιήσεις εφαρμογής', false],
			['DOCTOR_OPERATIONS', 'Ημερολόγιο και αιτήματα που λήγουν', 'Πάντα: Email', false]
		]);
		const line = (category: string) => rows.find((row) => row.category === category)?.line;
		expect(line('DOCTOR_TILL_ACTION')).toBe(
			'Ο πάροχος σταμάτησε, η ΑΑΔΕ δεν δέχτηκε απόδειξη, κάρτα ή επιστροφή που δεν ξέρουμε αν πέρασε, διαβίβαση που αργεί πάνω από 36 ώρες.'
		);
		expect(line('DOCTOR_TILL_EXPORT')).toBe(
			'Όταν φεύγει η εξαγωγή στον λογιστή σας, ή αν δεν φτάσει.'
		);
		expect(line('DOCTOR_TILL_WEEKLY')).toBe(
			'Κάθε Δευτέρα στις 08:00: εισπράξεις, αποδείξεις, ό,τι εκκρεμεί.'
		);
		expect(line('DOCTOR_ACCOUNT')).toBe(
			'Η άδειά σας και η άδεια ταμείου, τα άρθρα σας, αλλαγές στον λογαριασμό.'
		);
	});

	it('🔴 D-W64-73 (`m-sheet.png`, `w-1440-sheet.png`): «Ταμείο: χρειάζεται κίνηση» — the email LOCKED on with the project’s word «Πάντα» (no switch), the push a switch, on; the export’s push off; the week’s email off', () => {
		const rows = buildDoctorNotificationRows(tillFacts('both'), el);
		const cells = (category: string) =>
			rows
				.find((row) => row.category === category)
				?.cells.map((cell) => [cell.label, cell.control, cell.on, cell.fixed]);
		expect(cells('DOCTOR_TILL_ACTION')).toEqual([
			['Email', 'always', true, 'Πάντα'],
			['Ειδοποιήσεις εφαρμογής', 'switch', true, null]
		]);
		expect(cells('DOCTOR_TILL_EXPORT')).toEqual([
			['Email', 'switch', true, null],
			['Ειδοποιήσεις εφαρμογής', 'switch', false, null]
		]);
		expect(cells('DOCTOR_TILL_WEEKLY')).toEqual([['Email', 'switch', false, null]]);
		// A press in flight moves the till's push as any switch (D-W45-24); the locked email never moves.
		const moved = applyNotificationChanges(tillFacts('both'), [
			{ category: 'DOCTOR_TILL_ACTION', channel: 'PUSH', enabled: false },
			{ category: 'DOCTOR_TILL_ACTION', channel: 'EMAIL', enabled: false }
		]);
		expect(
			buildDoctorNotificationRows(moved, el).find((row) => row.category === 'DOCTOR_TILL_ACTION')
				?.summary
		).toBe('Ενεργό: Email');
	});

	it('🔴 D-W64-77 · D-W64-K2 (`k2-settings.png`, `sw.js:600-602`): Β and Δ — the till’s three and «Λογαριασμός και άδεια» alone, its line «Η άδεια ταμείου και αλλαγές στον λογαριασμό σας.»; no kind of the marketplace', () => {
		const rows = buildDoctorNotificationRows(tillFacts('till'), el);
		expect(table(rows)).toEqual([
			[
				'DOCTOR_TILL_ACTION',
				'Ταμείο: χρειάζεται κίνηση',
				'Ενεργό: Email, Ειδοποιήσεις εφαρμογής',
				true
			],
			['DOCTOR_TILL_EXPORT', 'Εξαγωγή για τον λογιστή', 'Ενεργό: Email', true],
			['DOCTOR_TILL_WEEKLY', 'Σύνοψη εβδομάδας του ταμείου', 'Ανενεργό', true],
			['DOCTOR_ACCOUNT', 'Λογαριασμός και άδεια', 'Πάντα: Email, Ειδοποιήσεις εφαρμογής', false]
		]);
		expect(rows.at(-1)?.line).toBe('Η άδεια ταμείου και αλλαγές στον λογαριασμό σας.');
	});

	it('🔴 D-W64-77 (negative): Α — the marketplace alone keeps «Λογαριασμός και άδεια» as it was, with no line of the till, and no till row', () => {
		const rows = buildDoctorNotificationRows(
			mapNotificationPreferences(sampleDoctorCentreView()),
			el
		);
		expect(rows.map((row) => row.category)).not.toContain('DOCTOR_TILL_ACTION');
		expect(rows.find((row) => row.category === 'DOCTOR_ACCOUNT')?.line).toBeNull();
		expect(JSON.stringify(rows)).not.toMatch(/ταμείου|Ταμείο/u);
	});

	it('D-W64-73 · U-140: the English words', () => {
		const both = buildDoctorNotificationRows(tillFacts('both'), en);
		const titleOf = (category: string) => both.find((row) => row.category === category)?.title;
		expect(['DOCTOR_TILL_ACTION', 'DOCTOR_TILL_EXPORT', 'DOCTOR_TILL_WEEKLY'].map(titleOf)).toEqual(
			['Till: needs action', 'Export for the accountant', 'Weekly till summary']
		);
		expect(both.find((row) => row.category === 'DOCTOR_ACCOUNT')?.line).toBe(
			'Your licence and your till licence, your articles, changes to your account.'
		);
		expect(buildDoctorNotificationRows(tillFacts('till'), en).at(-1)?.line).toBe(
			'Your till licence and changes to your account.'
		);
	});

	it('🔴 D-W64-73 · U-65.6 (negative): a till kind with no channel, or sent twice, is no row / one row; a till kind on the patient’s side is no row of the doctor’s, and never of the patient’s groups', () => {
		const hostile = mapNotificationPreferences({
			sections: [
				{
					side: 'PATIENT',
					categories: [
						{
							category: 'DOCTOR_TILL_ACTION',
							cells: [{ channel: 'EMAIL', mode: 'TOGGLE', enabled: true, scope: null }]
						}
					]
				},
				{
					side: 'DOCTOR',
					categories: [
						{ category: 'DOCTOR_TILL_EXPORT', cells: [] },
						{
							category: 'DOCTOR_TILL_WEEKLY',
							cells: [{ channel: 'EMAIL', mode: 'TOGGLE', enabled: true, scope: null }]
						},
						{
							category: 'DOCTOR_TILL_WEEKLY',
							cells: [{ channel: 'EMAIL', mode: 'TOGGLE', enabled: false, scope: null }]
						}
					]
				}
			]
		});
		const rows = buildDoctorNotificationRows(hostile, el);
		expect(rows.map((row) => [row.category, row.summary])).toEqual([
			['DOCTOR_TILL_WEEKLY', 'Ενεργό: Email']
		]);
		expect(JSON.stringify(buildNotificationGroups(hostile, el))).not.toMatch(/DOCTOR_TILL/u);
	});
});
