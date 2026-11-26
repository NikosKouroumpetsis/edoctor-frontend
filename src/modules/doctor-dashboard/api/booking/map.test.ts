import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	SAMPLE_SCHEDULE_A,
	SAMPLE_SCHEDULE_B
} from '$modules/doctor-dashboard/api/availability/availability.sample';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import {
	getDoctorBookingReadiness,
	mapDoctorBookingReadiness,
	mapDoctorBookingRules,
	mapDoctorOfficeRules,
	readDoctorBookingFailure,
	toDoctorBookingRulesBody,
	toDoctorOfficeRulesBody,
	updateDoctorBookingRules,
	updateDoctorOfficeRules
} from '.';
import {
	sampleBookingReadiness,
	sampleBookingRules,
	sampleBookingSchedules,
	sampleBookingServer
} from './booking.sample';

afterEach(() => vi.unstubAllGlobals());

describe('«Ρυθμίσεις κρατήσεων» (wave 5.3 · screen 91), the reads and the writes of its API', () => {
	it('🔴 D-W53-91: the doctor’s own rules of the base profile — the switch and the four, nothing else of it (no link, no email, no licence)', () => {
		const read = mapDoctorBookingRules({
			...sampleBookingRules(),
			doctorId: '0193d000-0000-7000-8000-0000000000d1',
			website: 'https://example.test',
			notificationEmailMasked: 'd***r@example.test',
			licenseNumber: '12345'
		});
		expect(read).toEqual({
			online: true,
			mode: 'MANUAL',
			cancellationHours: 8,
			noticeHours: 2,
			horizonDays: 60
		});
	});

	it('🔴 D-W53-88.2: a value of the server outside the page’s lists but inside its bounds is read as it is (3 hours, 45 days); the bounds themselves too', () => {
		expect(
			mapDoctorBookingRules({
				...sampleBookingRules(),
				cancellationCutoffHours: 3,
				minBookingNoticeHours: 3,
				maxBookingHorizonDays: 45
			})
		).toMatchObject({ cancellationHours: 3, noticeHours: 3, horizonDays: 45 });
		expect(
			mapDoctorBookingRules({
				...sampleBookingRules(),
				cancellationCutoffHours: 48,
				minBookingNoticeHours: 0,
				maxBookingHorizonDays: 7
			})
		).toMatchObject({ cancellationHours: 48, noticeHours: 0, horizonDays: 7 });
	});

	it('🔴 U-65.6 (negative): a base profile out of shape is no read — a rule out of the bounds, a fraction, a text, `null`, another mode, no switch', () => {
		const broken: Record<string, unknown>[] = [
			{ cancellationCutoffHours: 0 },
			{ cancellationCutoffHours: 49 },
			{ minBookingNoticeHours: -1 },
			{ minBookingNoticeHours: 73 },
			{ maxBookingHorizonDays: 6 },
			{ maxBookingHorizonDays: 181 },
			{ cancellationCutoffHours: 1.5 },
			{ cancellationCutoffHours: '8' },
			{ minBookingNoticeHours: null },
			{ appointmentConfirmationMode: 'SEMI_AUTO' },
			{ appointmentConfirmationMode: '<b>AUTO</b>' },
			{ appointmentsEnabled: 'true' }
		];
		for (const patch of broken) {
			expect(
				mapDoctorBookingRules({ ...sampleBookingRules(), ...patch }),
				JSON.stringify(patch)
			).toBe(undefined);
		}
		expect(mapDoctorBookingRules(null)).toBeUndefined();
		expect(mapDoctorBookingRules([sampleBookingRules()])).toBeUndefined();
	});

	it('🔴 D-W53-88.1: the three rules of each office with a schedule — `null` «Όπως παραπάνω»; one office once; a broken rule reads as «Όπως παραπάνω», a broken schedule as none (U-65.6)', () => {
		const [first, second] = sampleBookingSchedules();
		const read = mapDoctorOfficeRules([
			{ ...first, cancellationCutoffHours: 24, minBookingNoticeHours: 4 },
			second,
			{ ...second, id: '0193d000-0000-7000-8000-0000000000b3', confirmationMode: 'MANUAL' },
			{ ...first, id: 'x', officeId: '0193d000-0000-7000-8000-0000000000a9' },
			{ ...first, id: '0193d000-0000-7000-8000-0000000000b4', officeId: '<b>' },
			{
				...first,
				id: '0193d000-0000-7000-8000-0000000000b5',
				officeId: '0193d000-0000-7000-8000-0000000000a5',
				confirmationMode: 'SEMI_AUTO',
				cancellationCutoffHours: 49,
				minBookingNoticeHours: 2.5
			}
		]);
		expect(read).toEqual([
			{
				scheduleId: SAMPLE_SCHEDULE_A,
				officeId: SAMPLE_OFFICE_A,
				mode: null,
				cancellationHours: 24,
				noticeHours: 4
			},
			{
				scheduleId: SAMPLE_SCHEDULE_B,
				officeId: SAMPLE_OFFICE_B,
				mode: 'AUTO',
				cancellationHours: null,
				noticeHours: null
			},
			{
				scheduleId: '0193d000-0000-7000-8000-0000000000b5',
				officeId: '0193d000-0000-7000-8000-0000000000a5',
				mode: null,
				cancellationHours: null,
				noticeHours: null
			}
		]);
		expect(mapDoctorOfficeRules({ data: [] })).toBeNull();
		expect(mapDoctorOfficeRules([])).toEqual([]);
	});

	it('🔴 D-W53-91 (`w53-b6` §8.3): the missing mobile is `facts.loginPhone.verified` — never the blocker alone; the missing hours the blocker `NO_ENABLED_AVAILABILITY`; the other blockers say nothing', () => {
		expect(mapDoctorBookingReadiness(sampleBookingReadiness())).toEqual({
			phoneVerified: true,
			hoursMissing: false
		});
		// No intent and the switch off: the server names no `DOCTOR_PHONE_UNVERIFIED`, the fact still says it.
		expect(
			mapDoctorBookingReadiness(
				sampleBookingReadiness({
					phoneVerified: false,
					blockers: ['APPOINTMENT_INTENT_MISSING', 'DEFAULT_DOCTOR_SERVICE_MISSING']
				})
			)
		).toEqual({ phoneVerified: false, hoursMissing: false });
		expect(
			mapDoctorBookingReadiness(
				sampleBookingReadiness({ blockers: ['NO_ENABLED_AVAILABILITY', 'APPOINTMENTS_DISABLED'] })
			)
		).toEqual({ phoneVerified: true, hoursMissing: true });
		// A blocker alone (no fact) names no missing mobile.
		expect(mapDoctorBookingReadiness({ blockers: [{ code: 'DOCTOR_PHONE_UNVERIFIED' }] })).toEqual({
			phoneVerified: null,
			hoursMissing: false
		});
	});

	it('🔴 U-65.6 (negative): a broken readiness says no mobile missing it did not name, and no hours missing', () => {
		for (const view of [
			null,
			'x',
			{ facts: { loginPhone: { verified: 'false' } }, blockers: 'NO_ENABLED_AVAILABILITY' },
			{ facts: { loginPhone: null }, blockers: [null, { code: 7 }] },
			{ facts: [], blockers: [{ code: '<b>NO_ENABLED_AVAILABILITY</b>' }] }
		]) {
			expect(mapDoctorBookingReadiness(view), JSON.stringify(view)).toEqual({
				phoneVerified: null,
				hoursMissing: false
			});
		}
	});

	it('🔴 D-W53-91 (the `PATCH` of 82 with its own fields alone): the doctor’s body carries ONLY the fields that changed, under the server’s names — never a link, never `null`', () => {
		expect(toDoctorBookingRulesBody({ cancellationHours: 4 })).toEqual({
			cancellationCutoffHours: 4
		});
		expect(toDoctorBookingRulesBody({ online: false })).toEqual({ appointmentsEnabled: false });
		expect(toDoctorBookingRulesBody({ mode: 'AUTO', horizonDays: 90, noticeHours: 0 })).toEqual({
			appointmentConfirmationMode: 'AUTO',
			maxBookingHorizonDays: 90,
			minBookingNoticeHours: 0
		});
		expect(toDoctorBookingRulesBody({})).toEqual({});
	});

	it('🔴 D-W53-88.1: an office’s body carries only the rules that changed, `null` «Όπως παραπάνω», never a horizon or anything of the schedule', () => {
		expect(toDoctorOfficeRulesBody({ mode: null })).toEqual({ confirmationMode: null });
		expect(toDoctorOfficeRulesBody({ cancellationHours: 24, noticeHours: null })).toEqual({
			cancellationCutoffHours: 24,
			minBookingNoticeHours: null
		});
		expect(toDoctorOfficeRulesBody({ horizonDays: 30, isEnabled: false } as never)).toEqual({});
	});

	it('🔴 D-W53-91: the writes go to the two existing routes with those bodies alone; the readiness is read as the page reads it', async () => {
		const server = sampleBookingServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		expect(await updateDoctorBookingRules({ noticeHours: 4 })).toMatchObject({ noticeHours: 4 });
		await updateDoctorOfficeRules(SAMPLE_SCHEDULE_B, { mode: null });
		expect(server.calls.filter((call) => call.method === 'PATCH')).toEqual([
			{ method: 'PATCH', path: '/doctor/profile/base', body: { minBookingNoticeHours: 4 } },
			{
				method: 'PATCH',
				path: `/availability/availabilities/${SAMPLE_SCHEDULE_B}`,
				body: { confirmationMode: null }
			}
		]);
		expect(await getDoctorBookingReadiness()).toEqual({ phoneVerified: true, hoursMissing: false });
	});

	it('🔴 D-W53-91 (`w53-b6` §8.3): why a write was refused — the session, the switch without a verified mobile, any other 403, an office without a phone, a value refused, too many writes, else nobody decided', () => {
		const error = (status: number, message: string) => new ApiError(message, status, '/x');
		expect(readDoctorBookingFailure(error(401, 'Unauthorized'))).toBe('session');
		expect(readDoctorBookingFailure(error(403, 'Forbidden: DOCTOR_PHONE_UNVERIFIED'))).toBe(
			'phone-unverified'
		);
		expect(
			readDoctorBookingFailure(
				error(403, 'Forbidden: Doctor licence is required before profile updates.')
			)
		).toBe('forbidden');
		expect(
			readDoctorBookingFailure(
				error(403, 'Forbidden: availability record is not accessible to this account.')
			)
		).toBe('forbidden');
		expect(readDoctorBookingFailure(error(422, 'Validation Error: OFFICE_PHONE_REQUIRED'))).toBe(
			'office-phone-required'
		);
		expect(readDoctorBookingFailure(error(422, 'Validation Error: cancellationCutoffHours'))).toBe(
			'invalid'
		);
		expect(readDoctorBookingFailure(error(429, 'Too many'))).toBe('rate-limited');
		expect(readDoctorBookingFailure(error(500, 'x'))).toBe('unknown');
		expect(readDoctorBookingFailure(new Error('x'))).toBe('unknown');
		// (negative) a code inside another word is no code.
		expect(readDoctorBookingFailure(error(403, 'Forbidden: XDOCTOR_PHONE_UNVERIFIEDX'))).toBe(
			'forbidden'
		);
		expect(readDoctorBookingFailure(error(422, 'NOT_OFFICE_PHONE_REQUIRED_X'))).toBe('invalid');
	});
});
