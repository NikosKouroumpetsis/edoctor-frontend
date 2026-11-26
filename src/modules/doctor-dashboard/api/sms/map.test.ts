import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	DOCTOR_SMS_SWITCHES,
	doctorSmsLedgerQuery,
	getDoctorSmsAccount,
	getDoctorSmsSwitches,
	listDoctorSmsLedger,
	mapDoctorSmsAccount,
	mapDoctorSmsLedgerPage,
	mapDoctorSmsSwitches,
	readDoctorSmsFailure,
	toDoctorSmsSwitchesBody,
	updateDoctorSmsSwitches
} from '.';
import {
	SAMPLE_SMS_PACKAGES,
	sampleSmsLedger,
	sampleSmsPackages,
	sampleSmsServer,
	sampleSmsSettings
} from './sms.sample';

/* Wave 5.3 · screen 93 «Ειδοποιήσεις και SMS» (D-W53-104.6, U-65.6, U-169; card w53-w8): the mappers field by field over
 * the contract of `w53-b8` §7, and the calls through a made-up server. */

afterEach(() => vi.unstubAllGlobals());

const account = (overrides: Record<string, unknown> = {}) => ({
	doctorId: 'x',
	remainingUnits: 195,
	activePackages: [sampleSmsPackages()[0]],
	packages: sampleSmsPackages(),
	sentThisMonth: 4,
	unitsChargedThisMonth: 4,
	...overrides
});

describe('D-W53-104.3 · the four switches and the reminder', () => {
	it('each switch only when the answer says `true`; the hours offered ascending, each once; the reminder’s hours only among them', () => {
		expect(mapDoctorSmsSwitches(sampleSmsSettings())).toEqual({
			confirmed: true,
			rescheduled: true,
			rejectedOrExpired: false,
			canceledByDoctor: true,
			reminderHours: [24],
			reminderOptions: [3, 24]
		});
		expect(DOCTOR_SMS_SWITCHES).toEqual([
			'confirmed',
			'rescheduled',
			'rejectedOrExpired',
			'canceledByDoctor'
		]);
		// D-W53-102.7: the server's own list, whatever it is.
		expect(
			mapDoctorSmsSwitches(
				sampleSmsSettings({
					reminderOffsetOptionsHours: [48, 2, 24, 2],
					smsPatientReminderOffsetsHours: [24, 2]
				})
			)
		).toMatchObject({ reminderOptions: [2, 24, 48], reminderHours: [2, 24] });
	});

	it('🔴 D-W53-104.3 · U-65.6 (negative): «αγνοείται» — an hour the server does not offer, a non-hour, a word, a fraction are left out; a switch that is no `true` is off; no object is no read', () => {
		const read = mapDoctorSmsSwitches({
			smsPatientConfirmed: 'true',
			smsPatientRescheduled: 1,
			smsPatientRejectedOrExpired: null,
			smsPatientCanceledByDoctor: true,
			smsPatientReminderOffsetsHours: [24, 5, '3', 3.5, -3, 0, 1000, null, 24],
			reminderOffsetOptionsHours: [3, 24, 0, 169, 2.5, '6', 'x']
		});
		expect(read).toEqual({
			confirmed: false,
			rescheduled: false,
			rejectedOrExpired: false,
			canceledByDoctor: true,
			reminderHours: [24],
			reminderOptions: [3, 24]
		});
		expect(
			mapDoctorSmsSwitches({ ...sampleSmsSettings(), reminderOffsetOptionsHours: 'x' })
		).toMatchObject({
			reminderOptions: [],
			reminderHours: []
		});
		for (const broken of [null, undefined, 'x', 7, []]) {
			expect(mapDoctorSmsSwitches(broken), String(broken)).toBeNull();
		}
	});

	it('🔴 D-W53-104.6 · U-65.6 (mass assignment): ONE press is ONE field of the patch — never another; the reminder as whole hours, each once, ascending', () => {
		expect(toDoctorSmsSwitchesBody({ field: 'confirmed', on: false })).toEqual({
			smsPatientConfirmed: false
		});
		expect(toDoctorSmsSwitchesBody({ field: 'rescheduled', on: true })).toEqual({
			smsPatientRescheduled: true
		});
		expect(toDoctorSmsSwitchesBody({ field: 'rejectedOrExpired', on: true })).toEqual({
			smsPatientRejectedOrExpired: true
		});
		expect(toDoctorSmsSwitchesBody({ field: 'canceledByDoctor', on: false })).toEqual({
			smsPatientCanceledByDoctor: false
		});
		expect(toDoctorSmsSwitchesBody({ field: 'reminderHours', hours: [24, 3, 24] })).toEqual({
			smsPatientReminderOffsetsHours: [3, 24]
		});
		expect(toDoctorSmsSwitchesBody({ field: 'reminderHours', hours: [] })).toEqual({
			smsPatientReminderOffsetsHours: []
		});
		// A planted value never travels as anything but a boolean or an hour.
		expect(
			toDoctorSmsSwitchesBody({ field: 'confirmed', on: 'yes' as unknown as boolean })
		).toEqual({ smsPatientConfirmed: false });
		expect(
			toDoctorSmsSwitchesBody({
				field: 'reminderHours',
				hours: [3, '24', 2.5, -1, 999] as unknown as number[]
			})
		).toEqual({ smsPatientReminderOffsetsHours: [3] });
	});
});

describe('D-W53-104.3 / 104.4 · the SMS account', () => {
	it('the units left, the active packages, EVERY package (newest first, as the server orders them) and this month', () => {
		expect(mapDoctorSmsAccount(account())).toEqual({
			remaining: 195,
			active: [
				{
					id: SAMPLE_SMS_PACKAGES.active,
					units: 200,
					remaining: 195,
					grantedAt: '2026-10-14T09:00:00.000Z',
					expiresAt: '2026-12-31T21:59:00.000Z',
					revokedAt: null
				}
			],
			packages: [
				expect.objectContaining({ id: SAMPLE_SMS_PACKAGES.active }),
				expect.objectContaining({ id: SAMPLE_SMS_PACKAGES.lapsed, remaining: 194 })
			],
			sentThisMonth: 4,
			unitsThisMonth: 4
		});
	});

	it('🔴 U-169 · D-55: a package says no granter, no revoker and no note of the team’s, whatever the answer carries', () => {
		const read = mapDoctorSmsAccount(
			account({
				packages: [
					{
						...sampleSmsPackages()[0],
						grantedByUserId: 'u1',
						revokedByUserId: 'u2',
						note: 'internal',
						doctorId: 'd'
					}
				]
			})
		);
		expect(Object.keys(read?.packages[0] ?? {}).sort()).toEqual([
			'expiresAt',
			'grantedAt',
			'id',
			'remaining',
			'revokedAt',
			'units'
		]);
		expect(JSON.stringify(read)).not.toMatch(/internal|grantedBy|revokedBy|note/u);
	});

	it('U-65.6 (negative): a balance that is no whole number is no read; a package the page cannot say whole is left out, each once; a month’s count that is no number reads 0', () => {
		for (const units of [-1, 1.5, '195', null, undefined, 10_000_001]) {
			expect(mapDoctorSmsAccount(account({ remainingUnits: units })), String(units)).toBeNull();
		}
		expect(mapDoctorSmsAccount(null)).toBeNull();
		const [good] = sampleSmsPackages();
		const read = mapDoctorSmsAccount(
			account({
				activePackages: 'x',
				packages: [
					good,
					good,
					{ ...good, id: 'b', grantedAt: '14/10/2026' },
					{ ...good, id: 'c', expiresAt: 'never' },
					{ ...good, id: 'd', revokedAt: 5 },
					{ ...good, id: 'e', units: -5 },
					{ ...good, id: '<script>' },
					{ ...good, id: 'f', grantedAt: '2026-10-14' },
					'x',
					null
				],
				sentThisMonth: 'many',
				unitsChargedThisMonth: -2
			})
		);
		expect(read?.active).toEqual([]);
		expect(read?.packages.map((entry) => entry.id)).toEqual([good.id]);
		expect(read).toMatchObject({ sentThisMonth: 0, unitsThisMonth: 0 });
	});
});

describe('D-W53-104.4 · one page of the history', () => {
	it('🔴 D-W53-102.1 · U-169: each line only what the page says — the kind, the recipient as the server hides it, how it ended, its units, when; never its package, subject, parts or a reason', () => {
		const page = mapDoctorSmsLedgerPage({
			items: [{ ...sampleSmsLedger()[0], error: 'unsubscribed recipient' }],
			nextCursor: 'after-20',
			total: 13
		});
		expect(page).toEqual({
			items: [
				{
					id: sampleSmsLedger()[0].id,
					template: 'APPOINTMENT_CONFIRMED_PATIENT',
					recipient: '***31',
					status: 'SKIPPED',
					units: 0,
					sentAt: '2026-11-14T08:40:00.000Z'
				}
			],
			nextCursor: 'after-20'
		});
		expect(JSON.stringify(page)).not.toMatch(/unsubscribed|packageId|subject|segments|error/u);
	});

	it('🔴 U-65.6 (negative): a kind out of the list is «SMS» (`null`); a recipient that is no mask is none (never a whole number); a line without an id, a status of the list, its units or an instant is left out; each line once; a cursor out of its alphabet is none', () => {
		const [base] = sampleSmsLedger();
		const page = mapDoctorSmsLedgerPage({
			items: [
				{ ...base, id: 'a1', templateKey: 'ACCOUNT_DELETED' },
				{ ...base, id: 'a2', templateKey: '<img src=x>' },
				{ ...base, id: 'a3', recipientMasked: '+306912345678' },
				{ ...base, id: 'a4', recipientMasked: '<b>***78</b>' },
				{ ...base, id: 'a1' },
				{ ...base, id: 'b1', status: 'QUEUED' },
				{ ...base, id: 'b2', status: 'sent' },
				{ ...base, id: 'b3', unitsCharged: -1 },
				{ ...base, id: 'b4', unitsCharged: 21 },
				{ ...base, id: 'b5', sentAt: 'yesterday' },
				{ ...base, id: 'b6', sentAt: '2026-11-14' },
				{ ...base, id: '../x' },
				'x',
				null
			],
			nextCursor: '<script>'
		});
		expect(page.items.map((entry) => [entry.id, entry.template, entry.recipient])).toEqual([
			['a1', null, '***31'],
			['a2', null, '***31'],
			['a3', 'APPOINTMENT_CONFIRMED_PATIENT', null],
			['a4', 'APPOINTMENT_CONFIRMED_PATIENT', null]
		]);
		expect(page.nextCursor).toBeNull();
		expect(mapDoctorSmsLedgerPage(null)).toEqual({ items: [], nextCursor: null });
		expect(mapDoctorSmsLedgerPage({ items: 'x', nextCursor: 5 })).toEqual({
			items: [],
			nextCursor: null
		});
	});

	it('every status of the list, and every kind of it', () => {
		const kinds = [
			'APPOINTMENT_CONFIRMED_PATIENT',
			'APPOINTMENT_RESCHEDULED_PATIENT',
			'APPOINTMENT_REJECTED_PATIENT',
			'APPOINTMENT_EXPIRED_PATIENT',
			'APPOINTMENT_CANCELED_BY_DOCTOR_PATIENT',
			'APPOINTMENT_REMINDER_PATIENT',
			'APPOINTMENT_REQUESTED_DOCTOR',
			'APPOINTMENT_CANCELED_BY_PATIENT_DOCTOR',
			'ERP_RECEIPT_PATIENT'
		];
		const [base] = sampleSmsLedger();
		const page = mapDoctorSmsLedgerPage({
			items: kinds.map((templateKey, index) => ({
				...base,
				id: `k${index}`,
				templateKey,
				status: ['SENT', 'FAILED', 'SKIPPED'][index % 3]
			}))
		});
		expect(page.items.map((entry) => entry.template)).toEqual(kinds);
		expect(page.items.map((entry) => entry.status).slice(0, 3)).toEqual([
			'SENT',
			'FAILED',
			'SKIPPED'
		]);
	});
});

describe('D-W53-104.6 · the calls', () => {
	it('the reads and the write: the session’s own doctor, with the cookies; the write a patch of one field; the history by its cursor', async () => {
		const server = sampleSmsServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		expect(await getDoctorSmsSwitches()).toMatchObject({ confirmed: true, reminderHours: [24] });
		expect(await getDoctorSmsAccount()).toMatchObject({ remaining: 195, unitsThisMonth: 4 });
		expect(await updateDoctorSmsSwitches({ field: 'reminderHours', hours: [3, 24] })).toMatchObject(
			{ reminderHours: [3, 24] }
		);
		expect(server.callsOf('PUT', '/settings/me')[0]?.body).toEqual({
			smsPatientReminderOffsetsHours: [3, 24]
		});
		const first = await listDoctorSmsLedger({ limit: 5 });
		expect(first.items).toHaveLength(5);
		expect(first.nextCursor).toBe('after-5');
		await listDoctorSmsLedger({ limit: 5, cursor: first.nextCursor ?? undefined });
		expect(server.callsOf('GET', '/ledger').map((call) => call.query)).toEqual([
			{ limit: '5' },
			{ limit: '5', cursor: 'after-5' }
		]);
		const init = (vi.mocked(fetch).mock.calls[0] as unknown as [string, RequestInit])[1];
		expect(init.credentials).toBe('include');
		const query = doctorSmsLedgerQuery();
		expect(query.meta).toBeDefined();
		expect(query.getNextPageParam({ items: [], nextCursor: 'n1' }, [], undefined, [])).toBe('n1');
		expect(
			query.getNextPageParam({ items: [], nextCursor: null }, [], undefined, [])
		).toBeUndefined();
	});

	it('🔴 D-W53-102.4 (negative): an hour the server does not offer is refused (422) and nothing is kept; the refusals read as the page says them', async () => {
		const server = sampleSmsServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		const refused = await updateDoctorSmsSwitches({ field: 'reminderHours', hours: [5] }).catch(
			(error: unknown) => error
		);
		// The body never carries an hour out of a week's; 5 is one, so the server is the one that refuses it.
		expect(server.callsOf('PUT')[0]?.body).toEqual({ smsPatientReminderOffsetsHours: [5] });
		expect(readDoctorSmsFailure(refused)).toBe('invalid');
		expect(server.settings().smsPatientReminderOffsetsHours).toEqual([24]);
		expect(readDoctorSmsFailure(new ApiError('x', 401, '/'))).toBe('session');
		expect(readDoctorSmsFailure(new ApiError('x', 429, '/'))).toBe('rate-limited');
		expect(readDoctorSmsFailure(new ApiError('x', 403, '/'))).toBe('unknown');
		expect(readDoctorSmsFailure(new Error('offline'))).toBe('unknown');
	});
});
