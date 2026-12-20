/**
 * Tests only: the centre of a patient's account as the server answers it (`GET /notification/preferences/me`), the
 * owner's table of D-132 (record §5.5) — six kinds in the SERVER's order («Ερωτήσεις» before «Μηνύματα»), every switch on.
 * A doctor's account has the second section too (`withDoctor`). No person's facts.
 */
type SampleCell = { channel: string; mode: string; enabled: boolean | null; scope: string | null };

const cell = (
	channel: string,
	mode: string,
	enabled: boolean | null,
	scope: string | null = null
): SampleCell => ({ channel, mode, enabled, scope });

export function samplePreferencesView(
	options: {
		/** Every switch of the patient's side in this place (`true`). */
		on?: boolean;
		/** One switch in another place: `{ 'REMINDERS:SMS': false }`. */
		set?: Record<string, boolean>;
		withDoctor?: boolean;
	} = {}
) {
	const on = options.on ?? true;
	const toggle = (category: string, channel: string, scope: string | null = null) =>
		cell(channel, 'TOGGLE', options.set?.[`${category}:${channel}`] ?? on, scope);
	const patient = {
		side: 'PATIENT',
		categories: [
			{
				category: 'APPOINTMENT_UPDATES',
				cells: [
					cell('EMAIL', 'ALWAYS', true),
					toggle('APPOINTMENT_UPDATES', 'PUSH'),
					cell('SMS', 'SET_BY_DOCTOR', null)
				]
			},
			{
				category: 'REMINDERS',
				cells: [
					toggle('REMINDERS', 'EMAIL'),
					toggle('REMINDERS', 'PUSH'),
					toggle('REMINDERS', 'SMS', 'WHEN_DOCTOR_OFFERS')
				]
			},
			{ category: 'RATINGS', cells: [toggle('RATINGS', 'EMAIL'), toggle('RATINGS', 'PUSH')] },
			{ category: 'QUESTIONS', cells: [cell('EMAIL', 'ALWAYS', true)] },
			{ category: 'MESSAGES', cells: [toggle('MESSAGES', 'EMAIL'), toggle('MESSAGES', 'PUSH')] },
			{ category: 'ACCOUNT', cells: [cell('EMAIL', 'ALWAYS', true)] }
		]
	};
	const doctor = {
		side: 'DOCTOR',
		categories: [
			{
				category: 'DOCTOR_NEW_APPOINTMENTS',
				cells: [
					cell('EMAIL', 'TOGGLE', true),
					cell('PUSH', 'TOGGLE', true),
					cell('SMS', 'TOGGLE', false, 'NEW_REQUESTS_ONLY')
				]
			},
			{
				category: 'DOCTOR_RATINGS',
				cells: [cell('EMAIL', 'TOGGLE', true), cell('PUSH', 'TOGGLE', true)]
			},
			{
				category: 'DOCTOR_MESSAGES',
				cells: [cell('EMAIL', 'TOGGLE', true), cell('PUSH', 'TOGGLE', true)]
			},
			{ category: 'DOCTOR_ACCOUNT', cells: [cell('EMAIL', 'ALWAYS', true)] }
		]
	};
	return { updatedAt: null, sections: options.withDoctor ? [patient, doctor] : [patient] };
}

/**
 * Tests only (screen 93, D-W53-104.2): a doctor's centre as the server answers it — the patient's side, and the doctor's
 * OWN side as the server's table writes it (`notification-preferences/Policy.ts:96-121`): email always for new
 * appointments and changes, a push switch each, the SMS to the doctor (off, with its scope); reviews and messages a switch
 * a channel; the account email and push always; the calendar and expiring requests email always.
 */
export function sampleDoctorCentreView(set: Record<string, boolean> = {}) {
	const toggle = (category: string, channel: string, on: boolean, scope: string | null = null) =>
		cell(channel, 'TOGGLE', set[`${category}:${channel}`] ?? on, scope);
	return {
		updatedAt: null,
		sections: [
			samplePreferencesView().sections[0],
			{
				side: 'DOCTOR',
				categories: [
					{
						category: 'DOCTOR_NEW_APPOINTMENTS',
						cells: [
							cell('EMAIL', 'ALWAYS', true),
							toggle('DOCTOR_NEW_APPOINTMENTS', 'PUSH', true),
							toggle('DOCTOR_NEW_APPOINTMENTS', 'SMS', false, 'NEW_REQUESTS_ONLY')
						]
					},
					{
						category: 'DOCTOR_PATIENT_CHANGES',
						cells: [
							cell('EMAIL', 'ALWAYS', true),
							toggle('DOCTOR_PATIENT_CHANGES', 'PUSH', true),
							toggle('DOCTOR_PATIENT_CHANGES', 'SMS', false, 'LATE_CANCELLATIONS_ONLY')
						]
					},
					{
						category: 'DOCTOR_RATINGS',
						cells: [toggle('DOCTOR_RATINGS', 'EMAIL', true), toggle('DOCTOR_RATINGS', 'PUSH', true)]
					},
					{
						category: 'DOCTOR_MESSAGES',
						cells: [
							toggle('DOCTOR_MESSAGES', 'EMAIL', true),
							toggle('DOCTOR_MESSAGES', 'PUSH', true)
						]
					},
					{
						category: 'DOCTOR_ACCOUNT',
						cells: [cell('EMAIL', 'ALWAYS', true), cell('PUSH', 'ALWAYS', true)]
					},
					{ category: 'DOCTOR_OPERATIONS', cells: [cell('EMAIL', 'ALWAYS', true)] }
				]
			}
		]
	};
}

/**
 * Tests only (screen 136, D-W64-73 · D-W64-77, `w64-b7` «Για τους clients»): the doctor's centre with a till — the till's
 * three kinds as the server's table writes them («Ταμείο: χρειάζεται κίνηση» email always and a push switch on, the export
 * email on and push off, the week email off), right after `DOCTOR_MESSAGES`. `both` (Γ): the marketplace's kinds around
 * them; `till` (Β, and Δ with an ended till): the till's three and `DOCTOR_ACCOUNT` alone (D-W64-K2).
 */
export function sampleDoctorTillCentreView(
	kind: 'both' | 'till',
	set: Record<string, boolean> = {}
) {
	const toggle = (category: string, channel: string, on: boolean) =>
		cell(channel, 'TOGGLE', set[`${category}:${channel}`] ?? on);
	const till = [
		{
			category: 'DOCTOR_TILL_ACTION',
			cells: [cell('EMAIL', 'ALWAYS', true), toggle('DOCTOR_TILL_ACTION', 'PUSH', true)]
		},
		{
			category: 'DOCTOR_TILL_EXPORT',
			cells: [
				toggle('DOCTOR_TILL_EXPORT', 'EMAIL', true),
				toggle('DOCTOR_TILL_EXPORT', 'PUSH', false)
			]
		},
		{ category: 'DOCTOR_TILL_WEEKLY', cells: [toggle('DOCTOR_TILL_WEEKLY', 'EMAIL', false)] }
	];
	const [patient, doctor] = sampleDoctorCentreView(set).sections;
	const marketplace = doctor.categories;
	const account = marketplace.filter((entry) => entry.category === 'DOCTOR_ACCOUNT');
	const categories =
		kind === 'both'
			? [
					...marketplace.filter((entry) =>
						[
							'DOCTOR_NEW_APPOINTMENTS',
							'DOCTOR_PATIENT_CHANGES',
							'DOCTOR_RATINGS',
							'DOCTOR_MESSAGES'
						].includes(entry.category)
					),
					...till,
					...account,
					...marketplace.filter((entry) => entry.category === 'DOCTOR_OPERATIONS')
				]
			: [...till, ...account];
	return { updatedAt: null, sections: [patient, { side: 'DOCTOR', categories }] };
}
