import { describe, expect, it } from 'vitest';
import {
	mapDoctorSmsAccount,
	mapDoctorSmsLedgerPage,
	mapDoctorSmsSwitches,
	type DoctorSmsAccountFacts,
	type DoctorSmsLedgerEntryFacts,
	type DoctorSmsPackageFacts
} from '$modules/doctor-dashboard/api/sms';
import {
	sampleSmsLedger,
	sampleSmsPackages,
	sampleSmsSettings
} from '$modules/doctor-dashboard/api/sms/sms.sample';
import {
	applyDoctorSmsChanges,
	buildDoctorSmsBalance,
	buildDoctorSmsHistory,
	doctorSmsReminderRows,
	doctorSmsStatusPill,
	doctorSmsSwitchWords,
	doctorSmsTemplateLabel,
	doctorSmsUnitsLabel,
	nextDoctorSmsReminder
} from '.';

/* Wave 5.3 · screen 93 «Ειδοποιήσεις και SMS» (D-W53-104.3 / 104.4; card w53-w8): the page's words built from the facts —
 * the balance, the reminder, the history's months in Athens. The facts are made-up, the days fixed (no clock is read). */

const pkg = (overrides: Partial<DoctorSmsPackageFacts>): DoctorSmsPackageFacts => ({
	id: 'p',
	units: 200,
	remaining: 200,
	grantedAt: '2026-11-03T09:00:00.000Z',
	expiresAt: null,
	revokedAt: null,
	...overrides
});
const account = (overrides: Partial<DoctorSmsAccountFacts> = {}): DoctorSmsAccountFacts => ({
	remaining: 140,
	active: [pkg({ remaining: 140, expiresAt: '2026-12-31T21:59:00.000Z' })],
	packages: [],
	sentThisMonth: 38,
	unitsThisMonth: 41,
	...overrides
});
const entry = (overrides: Partial<DoctorSmsLedgerEntryFacts>): DoctorSmsLedgerEntryFacts => ({
	id: 'l',
	template: 'APPOINTMENT_CONFIRMED_PATIENT',
	recipient: '***21',
	status: 'SENT',
	units: 1,
	sentAt: '2026-11-14T10:41:00.000Z',
	...overrides
});

describe('D-W53-104.3 · the balance', () => {
	it('`sw.js:856`: «Υπόλοιπο: N SMS» over «R από T μονάδες, έως Δ · αυτόν τον μήνα: S SMS, U μονάδες» — Δ in Athens', () => {
		expect(buildDoctorSmsBalance(account(), 'el')).toEqual({
			title: 'Υπόλοιπο: 140 SMS',
			line: '140 από 200 μονάδες, έως 31 Δεκεμβρίου 2026 · αυτόν τον μήνα: 38 SMS, 41 μονάδες'
		});
		expect(buildDoctorSmsBalance(account(), 'en')).toEqual({
			title: 'Balance: 140 SMS',
			line: '140 of 200 units, until December 31, 2026 · this month: 38 SMS, 41 units'
		});
	});

	it('T is the sum of the ACTIVE packages; Δ the nearest end of one that still has units; none ⇒ no «έως»; an end at 23:30 UTC is the next day in Athens', () => {
		const two = account({
			remaining: 300,
			active: [
				pkg({ id: 'a', units: 200, remaining: 0, expiresAt: '2026-11-20T10:00:00.000Z' }),
				pkg({ id: 'b', units: 100, remaining: 100, expiresAt: '2027-02-20T23:30:00.000Z' }),
				pkg({ id: 'c', units: 300, remaining: 200, expiresAt: '2027-03-01T10:00:00.000Z' })
			]
		});
		expect(buildDoctorSmsBalance(two, 'el')?.line).toBe(
			'300 από 600 μονάδες, έως 21 Φεβρουαρίου 2027 · αυτόν τον μήνα: 38 SMS, 41 μονάδες'
		);
		const endless = account({ active: [pkg({ remaining: 140, expiresAt: null })] });
		expect(buildDoctorSmsBalance(endless, 'el')?.line).toBe(
			'140 από 200 μονάδες · αυτόν τον μήνα: 38 SMS, 41 μονάδες'
		);
	});

	it('one unit is «μονάδα»; thousands in the page’s numbers; with no unit left — `null`, «Χωρίς υπόλοιπο SMS»', () => {
		const one = account({
			remaining: 1,
			active: [pkg({ units: 1, remaining: 1 })],
			sentThisMonth: 1,
			unitsThisMonth: 1
		});
		expect(buildDoctorSmsBalance(one, 'el')?.line).toBe(
			'1 από 1 μονάδα · αυτόν τον μήνα: 1 SMS, 1 μονάδα'
		);
		const many = account({ remaining: 12000, active: [pkg({ units: 12000, remaining: 12000 })] });
		expect(buildDoctorSmsBalance(many, 'el')?.title).toBe('Υπόλοιπο: 12.000 SMS');
		expect(buildDoctorSmsBalance(account({ remaining: 0, active: [] }), 'el')).toBeNull();
	});

	it('the seed’s doctor 8 as the server answers it (`w53-b8` §10.1): 195 of the active 200, until the active package’s end', () => {
		const read = mapDoctorSmsAccount({
			remainingUnits: 195,
			activePackages: [sampleSmsPackages()[0]],
			packages: sampleSmsPackages(),
			sentThisMonth: 4,
			unitsChargedThisMonth: 4
		});
		expect(read && buildDoctorSmsBalance(read, 'el')).toEqual({
			title: 'Υπόλοιπο: 195 SMS',
			line: '195 από 200 μονάδες, έως 31 Δεκεμβρίου 2026 · αυτόν τον μήνα: 4 SMS, 4 μονάδες'
		});
	});
});

describe('D-W53-104.3 · the switches and the reminder', () => {
	it('`sw.js:836-837` `NT_SMS`: the four rows’ words', () => {
		expect(doctorSmsSwitchWords('confirmed', 'el')).toEqual({
			title: 'Επιβεβαίωση ραντεβού',
			line: 'SMS στον ασθενή μόλις κλείσει το ραντεβού.'
		});
		expect(doctorSmsSwitchWords('rescheduled', 'el').line).toBe(
			'SMS στον ασθενή όταν αλλάζει η ώρα του ραντεβού.'
		);
		expect(doctorSmsSwitchWords('rejectedOrExpired', 'el')).toEqual({
			title: 'Απόρριψη ή λήξη αιτήματος',
			line: 'SMS στον ασθενή όταν το αίτημα απορρίπτεται ή λήγει.'
		});
		expect(doctorSmsSwitchWords('canceledByDoctor', 'el')).toEqual({
			title: 'Ακύρωση από εσάς',
			line: 'SMS στον ασθενή όταν ακυρώνετε εσείς το ραντεβού.'
		});
	});

	it('🔴 D-W53-104.3 · D-W53-102.7: the reminder offers ONLY the server’s hours, the longest first («24 ώρες πριν» over «3 ώρες πριν»); `[24]` chosen', () => {
		const switches = mapDoctorSmsSwitches(sampleSmsSettings());
		expect(switches && doctorSmsReminderRows(switches, 'el')).toEqual({
			options: [
				{ value: '24', label: '24 ώρες πριν' },
				{ value: '3', label: '3 ώρες πριν' }
			],
			values: ['24']
		});
		const other = mapDoctorSmsSwitches(
			sampleSmsSettings({ reminderOffsetOptionsHours: [1, 48], smsPatientReminderOffsetsHours: [] })
		);
		expect(other && doctorSmsReminderRows(other, 'en')).toEqual({
			options: [
				{ value: '48', label: '48 hours before' },
				{ value: '1', label: '1 hour before' }
			],
			values: []
		});
	});

	it('🔴 D-W53-104.3 (`sw.js:2427` `nt-rem`): a press puts that hour in or out — one, both or none; (negative) an hour not offered writes nothing', () => {
		const switches = mapDoctorSmsSwitches(sampleSmsSettings());
		if (!switches) throw new Error('no switches');
		expect(nextDoctorSmsReminder(switches, '3')).toEqual([3, 24]);
		expect(nextDoctorSmsReminder(switches, '24')).toEqual([]);
		const both = { ...switches, reminderHours: [3, 24] };
		expect(nextDoctorSmsReminder(both, '24')).toEqual([3]);
		for (const pressed of ['5', '', '24 ', 'constructor', '<b>3</b>']) {
			expect(nextDoctorSmsReminder(switches, pressed), pressed).toBeNull();
		}
	});

	it('D-W53-104.6: the presses still out stand in their place over what was read (the 59’s way); an hour not offered is never shown chosen', () => {
		const switches = mapDoctorSmsSwitches(sampleSmsSettings());
		if (!switches) throw new Error('no switches');
		const moved = applyDoctorSmsChanges(switches, [
			{ field: 'confirmed', on: false },
			{ field: 'rejectedOrExpired', on: true },
			{ field: 'reminderHours', hours: [3, 24, 5] }
		]);
		expect(moved).toMatchObject({
			confirmed: false,
			rejectedOrExpired: true,
			reminderHours: [3, 24]
		});
		// What was read is not written over.
		expect(switches.confirmed).toBe(true);
		expect(applyDoctorSmsChanges(switches, [])).toEqual(switches);
	});
});

describe('D-W53-104.4 · the history', () => {
	it('the labels: every kind of the closed list, anything else «SMS»; the pill of each ending; the units', () => {
		expect(
			(
				[
					'APPOINTMENT_CONFIRMED_PATIENT',
					'APPOINTMENT_RESCHEDULED_PATIENT',
					'APPOINTMENT_REJECTED_PATIENT',
					'APPOINTMENT_EXPIRED_PATIENT',
					'APPOINTMENT_CANCELED_BY_DOCTOR_PATIENT',
					'APPOINTMENT_REMINDER_PATIENT',
					'APPOINTMENT_REQUESTED_DOCTOR',
					'APPOINTMENT_CANCELED_BY_PATIENT_DOCTOR',
					'ERP_RECEIPT_PATIENT',
					null
				] as const
			).map((template) => doctorSmsTemplateLabel(template, 'el'))
		).toEqual([
			'Επιβεβαίωση ραντεβού',
			'Αλλαγή ώρας',
			'Απόρριψη αιτήματος',
			'Λήξη αιτήματος',
			'Ακύρωση από εσάς',
			'Υπενθύμιση ραντεβού',
			'Νέο αίτημα · SMS σε εσάς',
			'Ακύρωση από ασθενή · SMS σε εσάς',
			'Απόδειξη',
			'SMS'
		]);
		expect(doctorSmsStatusPill('SENT', 'el')).toEqual({ label: 'Στάλθηκε', tone: 'muted' });
		expect(doctorSmsStatusPill('FAILED', 'el')).toEqual({ label: 'Απέτυχε', tone: 'refused' });
		expect(doctorSmsStatusPill('SKIPPED', 'el')).toEqual({ label: 'Παραλείφθηκε', tone: 'muted' });
		expect([0, 1, 2].map((units) => doctorSmsUnitsLabel(units, 'el'))).toEqual([
			'χωρίς χρέωση',
			'1 μονάδα',
			'2 μονάδες'
		]);
		expect(doctorSmsUnitsLabel(1, 'en')).toBe('1 unit');
	});

	it('`sw.js:842-851`: months of Athens, newest first; each line «14 Νοε, 12:41 · ***21», its pill and units; a package «Πακέτο από το eDoctor» · «+200 μονάδες» on its day', () => {
		const months = buildDoctorSmsHistory(
			[
				entry({ id: 'a', sentAt: '2026-11-14T10:41:00.000Z' }),
				entry({ id: 'b', status: 'FAILED', units: 0, sentAt: '2026-11-13T16:20:00.000Z' }),
				entry({ id: 'c', template: null, recipient: null, sentAt: '2026-10-30T14:40:00.000Z' })
			],
			[pkg({ id: 'p1', grantedAt: '2026-11-03T09:00:00.000Z' })],
			false,
			'el'
		);
		expect(months.map((month) => [month.key, month.title])).toEqual([
			['2026-11', 'Νοέμβριος 2026'],
			['2026-10', 'Οκτώβριος 2026']
		]);
		expect(months[0].rows).toEqual([
			{
				kind: 'sms',
				id: 'a',
				title: 'Επιβεβαίωση ραντεβού',
				meta: '14 Νοε, 12:41 · ***21',
				status: { label: 'Στάλθηκε', tone: 'muted' },
				units: '1 μονάδα'
			},
			{
				kind: 'sms',
				id: 'b',
				title: 'Επιβεβαίωση ραντεβού',
				meta: '13 Νοε, 18:20 · ***21',
				status: { label: 'Απέτυχε', tone: 'refused' },
				units: 'χωρίς χρέωση'
			},
			{
				kind: 'package',
				id: 'p1',
				title: 'Πακέτο από το eDoctor',
				meta: '3 Νοε',
				units: '+200 μονάδες',
				revoked: null
			}
		]);
		// No recipient said: the time alone; a kind out of the list: «SMS».
		expect(months[1].rows[0]).toMatchObject({ title: 'SMS', meta: '30 Οκτ, 16:40' });
	});

	it('🔴 D-W53-104.4 · D-W53-102.8: the month is ATHENS’ — 31/10 22:30 UTC is already November there (EET), 31/8 21:30 UTC already September (EEST)', () => {
		const months = buildDoctorSmsHistory(
			[
				entry({ id: 'nov', sentAt: '2026-10-31T22:30:00.000Z' }),
				entry({ id: 'oct', sentAt: '2026-10-31T21:30:00.000Z' }),
				entry({ id: 'sep', sentAt: '2026-08-31T21:30:00.000Z' }),
				entry({ id: 'aug', sentAt: '2026-08-31T20:30:00.000Z' })
			],
			[],
			false,
			'el'
		);
		expect(months.map((month) => [month.key, month.rows.map((row) => row.id)])).toEqual([
			['2026-11', ['nov']],
			['2026-10', ['oct']],
			['2026-09', ['sep']],
			['2026-08', ['aug']]
		]);
		expect(months[0].rows[0]).toMatchObject({ meta: '1 Νοε, 00:30 · ***21' });
		expect(months[2].rows[0]).toMatchObject({ meta: '1 Σεπ, 00:30 · ***21' });
	});

	it('🔴 D-W53-104.4: a package joins when its day is inside what was read (not before the oldest line); with no page left, every one; a revoked one says «Ανακλήθηκε»; each once', () => {
		const lines = [
			entry({ id: 'a', sentAt: '2026-11-10T10:00:00.000Z' }),
			entry({ id: 'b', sentAt: '2026-10-20T10:00:00.000Z' })
		];
		const packages = [
			pkg({ id: 'in', grantedAt: '2026-10-25T09:00:00.000Z' }),
			pkg({ id: 'edge', grantedAt: '2026-10-20T10:00:00.000Z', units: 1 }),
			pkg({
				id: 'old',
				grantedAt: '2026-08-05T09:00:00.000Z',
				revokedAt: '2026-09-01T09:00:00.000Z'
			}),
			pkg({ id: 'in', grantedAt: '2026-10-25T09:00:00.000Z' })
		];
		const ids = (more: boolean) =>
			buildDoctorSmsHistory(lines, packages, more, 'el').flatMap((month) =>
				month.rows.map((row) => `${row.kind}:${row.id}`)
			);
		expect(ids(true)).toEqual(['sms:a', 'package:in', 'sms:b', 'package:edge']);
		expect(ids(false)).toEqual(['sms:a', 'package:in', 'sms:b', 'package:edge', 'package:old']);
		const last = buildDoctorSmsHistory(lines, packages, false, 'el').at(-1);
		expect(last?.title).toBe('Αύγουστος 2026');
		expect(last?.rows[0]).toMatchObject({
			units: '+200 μονάδες',
			revoked: 'Ανακλήθηκε'
		});
		expect(buildDoctorSmsHistory(lines, packages, false, 'el')[1].rows[2]).toMatchObject({
			units: '+1 μονάδα'
		});
		// Nothing read yet and pages to come: no package stands alone.
		expect(buildDoctorSmsHistory([], packages, true, 'el')).toEqual([]);
		// Nothing sent at all: the packages alone.
		expect(
			buildDoctorSmsHistory([], packages.slice(0, 1), false, 'el').map((month) => month.key)
		).toEqual(['2026-10']);
	});

	it('the seed’s doctor 8 (`w53-b8` §10.1) in one page: three months, 13 lines and the two packages, «2 μονάδες» once, the expired package in August', () => {
		const page = mapDoctorSmsLedgerPage({ items: sampleSmsLedger(), nextCursor: null });
		const packages =
			mapDoctorSmsAccount({ remainingUnits: 195, packages: sampleSmsPackages() })?.packages ?? [];
		const months = buildDoctorSmsHistory(page.items, packages, false, 'el');
		expect(months.map((month) => [month.title, month.rows.length])).toEqual([
			['Νοέμβριος 2026', 5],
			['Οκτώβριος 2026', 4],
			['Σεπτέμβριος 2026', 5],
			['Αύγουστος 2026', 1]
		]);
		const rows = months.flatMap((month) => month.rows);
		expect(rows.filter((row) => row.units === '2 μονάδες')).toHaveLength(1);
		expect(rows.filter((row) => row.kind === 'package').map((row) => row.meta)).toEqual([
			'14 Οκτ',
			'5 Αυγ'
		]);
		expect(rows.filter((row) => row.kind === 'sms' && row.status.label === 'Απέτυχε')).toHaveLength(
			1
		);
		expect(
			rows.filter((row) => row.kind === 'sms' && row.status.label === 'Παραλείφθηκε')
		).toHaveLength(2);
	});
});
