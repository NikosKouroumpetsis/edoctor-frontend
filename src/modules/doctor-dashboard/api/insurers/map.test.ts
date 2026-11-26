import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import { getDoctorInsurerOptions, getDoctorInsurers, replaceDoctorInsurers } from './endpoints';
import { readDoctorInsurersFailure } from './failure';
import { sampleInsurerOptions, sampleInsurers, sampleInsurersServer } from './insurers.sample';
import { mapDoctorInsurerOptions, mapDoctorInsurers } from './map';

/*
 * Wave 5.3 · screen 88 (U-234, D-W53-51 … 54, D-W53-58): the client of the doctor's insurers — the wire read field by
 * field, the three calls, and the server's refusals. The server's own catalogue only; made-up offices.
 */

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('mapDoctorInsurerOptions (D-W53-51 / 58, U-65.6)', () => {
	it('🔴 D-W53-50: the 17 of the catalogue one to one, in the server’s order — `id`, `name`, `group`, `description` (EOPYY alone), `normalized`', () => {
		const options = mapDoctorInsurerOptions(sampleInsurerOptions());
		expect(options).toHaveLength(17);
		expect(options?.[0]).toEqual({
			id: 'EOPYY',
			name: 'ΕΟΠΥΥ',
			group: 'PUBLIC_FUND',
			description: 'Εθνικός Οργανισμός Παροχής Υπηρεσιών Υγείας',
			normalized: 'εοπυυ'
		});
		expect(options?.filter((line) => line.group === 'PUBLIC_FUND')).toHaveLength(6);
		expect(options?.filter((line) => line.description !== null).map((line) => line.id)).toEqual([
			'EOPYY'
		]);
		expect(options?.find((line) => line.id === 'ALLIANZ_EUROPEAN_RELIANCE')).toEqual({
			id: 'ALLIANZ_EUROPEAN_RELIANCE',
			name: 'Allianz Ευρωπαϊκή Πίστη',
			group: 'PRIVATE',
			description: null,
			normalized: 'allianz ευρωπαικη πιστη'
		});
		expect(mapDoctorInsurerOptions(sampleInsurerOptions('en'))?.[3].name).toBe(
			'Armed Forces and Coast Guard'
		);
	});

	it('an answer that is no list is a failed read; `[]` is an empty catalogue', () => {
		expect(mapDoctorInsurerOptions([])).toEqual([]);
		for (const broken of [undefined, null, {}, 'x', 3, { 0: {} }]) {
			expect(mapDoctorInsurerOptions(broken), String(broken)).toBeNull();
		}
	});

	it('🔴 U-65.6 (negative): a line that is no line of the catalogue cannot be picked — an id out of shape, no name, a name too long, an unknown group, a long name that is no text, no `normalized`, one twice; markup stays text; the list is cut at its bound', () => {
		const good = {
			id: 'EOPYY',
			name: 'ΕΟΠΥΥ',
			group: 'PUBLIC_FUND',
			description: null,
			normalized: 'εοπυυ'
		};
		const lines = mapDoctorInsurerOptions([
			{ ...good, name: '<img src=x onerror=alert(1)>' },
			{ ...good, id: 'eopyy' },
			{ ...good, id: 'E' },
			{ ...good, id: '../EOPYY' },
			{ ...good, id: 'EOPYY ' },
			{ ...good, id: `E${'A'.repeat(40)}` },
			{ ...good, id: 'EDOEAP', name: '' },
			{ ...good, id: 'EDOEAP', name: 'x'.repeat(121) },
			{ ...good, id: 'EDOEAP', group: 'PUBLIC' },
			{ ...good, id: 'EDOEAP', description: 7 },
			{ ...good, id: 'EDOEAP', description: '' },
			{ ...good, id: 'EDOEAP', normalized: undefined },
			{ ...good, id: 'EOPYY', name: 'Δεύτερη' },
			null,
			'EOPYY'
		]);
		expect(lines).toEqual([{ ...good, name: '<img src=x onerror=alert(1)>' }]);
		const long = Array.from({ length: 150 }, (_, index) => ({
			...good,
			id: `I${String(index).padStart(3, '0')}`
		}));
		expect(mapDoctorInsurerOptions(long)).toHaveLength(100);
	});
});

describe('mapDoctorInsurers (D-W53-53 / 58, U-65.6)', () => {
	it('🔴 D-W53-53: the doctor’s insurers — the id and the offices (`[]` every office), nothing else of a row', () => {
		expect(
			mapDoctorInsurers(
				sampleInsurers([
					{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] },
					{ id: 'INTERAMERICAN' },
					{ id: 'NN_ORANGE_CROSS' }
				])
			)
		).toEqual([
			{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] },
			{ id: 'INTERAMERICAN', officeIds: [] },
			{ id: 'NN_ORANGE_CROSS', officeIds: [] }
		]);
		expect(mapDoctorInsurers([])).toEqual([]);
		// The contract always writes `officeIds`; a line without it is every office.
		expect(mapDoctorInsurers([{ id: 'EOPYY' }])).toEqual([{ id: 'EOPYY', officeIds: [] }]);
	});

	it('🔴 U-65.6 (negative): a save sends the WHOLE set, so a broken answer is a failed read — never an insurer dropped in silence', () => {
		const good = { id: 'EOPYY', officeIds: [] };
		const broken: unknown[] = [
			undefined,
			null,
			{},
			'EOPYY',
			[good, null],
			[good, { id: 'eopyy', officeIds: [] }],
			[good, { officeIds: [] }],
			[good, good],
			[{ id: 'EDOEAP', officeIds: ['x'] }],
			[{ id: 'EDOEAP', officeIds: [SAMPLE_OFFICE_A, SAMPLE_OFFICE_A.toUpperCase()] }],
			[{ id: 'EDOEAP', officeIds: 'all' }],
			[{ id: 'EDOEAP', officeIds: Array.from({ length: 11 }, () => SAMPLE_OFFICE_A) }],
			Array.from({ length: 18 }, (_, index) => ({
				id: `I${String(index).padStart(3, '0')}`,
				officeIds: []
			}))
		];
		for (const view of broken) {
			expect(mapDoctorInsurers(view), JSON.stringify(view)).toBeNull();
		}
		// Seventeen is the catalogue's own bound: an answer.
		expect(
			mapDoctorInsurers(
				Array.from({ length: 17 }, (_, index) => ({
					id: `I${String(index).padStart(3, '0')}`,
					officeIds: []
				}))
			)
		).toHaveLength(17);
	});
});

describe('the calls of the doctor’s insurers (D-W53-53 / 54)', () => {
	it('🔴 D-W53-53 · U-65.6: every call carries the cookies and is never cached; the catalogue in the page’s language; `PUT` sends `{ insurers: [{ id, officeIds? }] }` ALONE — every office without `officeIds` — and names NO doctor', async () => {
		const server = sampleInsurersServer({ offices: sampleOffices });
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		expect(await getDoctorInsurerOptions('en')).toHaveLength(17);
		expect(await getDoctorInsurers()).toEqual([]);
		const saved = await replaceDoctorInsurers([
			{ id: 'NN_ORANGE_CROSS', officeIds: [] },
			{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] }
		]);
		// The server answers in the catalogue's order, whatever the order of the presses.
		expect(saved).toEqual([
			{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] },
			{ id: 'NN_ORANGE_CROSS', officeIds: [] }
		]);
		expect(server.calls.map((call) => [call.method, call.path, call.search, call.body])).toEqual([
			['GET', '/doctor/profile/insurers/options', '?lang=en', undefined],
			['GET', '/doctor/profile/insurers', '', undefined],
			[
				'PUT',
				'/doctor/profile/insurers',
				'',
				{ insurers: [{ id: 'NN_ORANGE_CROSS' }, { id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] }] }
			]
		]);
		expect(server.calls.map((call) => call.credentials)).toEqual(['include', 'include', 'include']);
		expect(server.calls.map((call) => call.cache)).toEqual(['no-store', 'no-store', 'no-store']);
		expect(JSON.stringify(server.calls)).not.toMatch(/tenantUserId|doctorId/u);
		// `[]` takes them all away; both offices named is every office.
		expect(await replaceDoctorInsurers([])).toEqual([]);
		expect(server.calls.at(-1)?.body).toEqual({ insurers: [] });
		expect(
			await replaceDoctorInsurers([{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A, SAMPLE_OFFICE_B] }])
		).toEqual([{ id: 'EOPYY', officeIds: [] }]);
	});

	it('🔴 D-W53-57: the reads live under the insurers’ root — the catalogue by the page’s language, the choice whatever the language', () => {
		const root = doctorDashboardQueryKeys.insurers();
		for (const key of [
			doctorDashboardQueryKeys.insurerOptions('el'),
			doctorDashboardQueryKeys.insurerChoice()
		]) {
			expect(key.slice(0, root.length)).toEqual([...root]);
		}
		expect(doctorDashboardQueryKeys.insurerOptions('el')).not.toEqual(
			doctorDashboardQueryKeys.insurerOptions('en')
		);
		// Not under the profile's root: a save of «Το προφίλ μου» never reads them again, nor the other way round.
		const profile = doctorDashboardQueryKeys.profile();
		expect(doctorDashboardQueryKeys.insurers().slice(0, profile.length)).not.toEqual([...profile]);
	});
});

describe('readDoctorInsurersFailure (D-W53-54, `w53-b3` §7.5)', () => {
	const failure = (status: number, message = 'Refused') =>
		readDoctorInsurersFailure(new ApiError(message, status, '/doctor/profile/insurers'));

	it('🔴 D-W53-54: 422 out of shape, 422 «not in the catalogue» by the server’s marker, 403 a foreign office or no licence, 429, 401 — and anything else nobody decided', () => {
		expect(failure(422, 'Validation Error: insurers must not repeat an insurer.')).toBe('invalid');
		expect(failure(422, 'Validation Error: DOCTOR_INSURER_NOT_IN_CATALOGUE')).toBe(
			'not-in-catalogue'
		);
		expect(failure(403, 'Forbidden: office is not accessible to this account.')).toBe('forbidden');
		expect(failure(429)).toBe('rate-limited');
		expect(failure(401)).toBe('session');
		expect(failure(409)).toBe('unknown');
		expect(failure(500)).toBe('unknown');
		expect(failure(0)).toBe('unknown');
		expect(readDoctorInsurersFailure(new Error('offline'))).toBe('unknown');
		expect(readDoctorInsurersFailure(undefined)).toBe('unknown');
	});

	it('🔴 U-65.6 (negative): the marker counts only as a whole word and only with its status', () => {
		expect(failure(422, 'XDOCTOR_INSURER_NOT_IN_CATALOGUE')).toBe('invalid');
		expect(failure(422, 'DOCTOR_INSURER_NOT_IN_CATALOGUE_X')).toBe('invalid');
		expect(failure(422, 'doctor_insurer_not_in_catalogue')).toBe('invalid');
		expect(failure(500, 'DOCTOR_INSURER_NOT_IN_CATALOGUE')).toBe('unknown');
	});
});
