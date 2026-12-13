import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import {
	getTillCardTerminals,
	getTillWebEcrTerminals,
	removeTillStationCard,
	saveTillWorldline,
	setTillOfficeIris
} from './endpoints';
import {
	mapTillCardTerminals,
	mapTillStationCardRemoved,
	mapTillWebEcrTerminals,
	toTillIrisBody,
	toTillWorldlineCreateBody,
	toTillWorldlineUpdateBody
} from './map';
import { tillCardTerminalsQuery, tillWebEcrTerminalsQuery } from './queries';

/*
 * 🔴 Wave 6.2 · screen 121 «Τερματικά καρτών» (card w62-w2; D-W62-27 / 28, D-W62-2C, `w62-b2` §4 / §5): an office's devices,
 * IRIS and Worldline account, its WebECR terminals, and the writes — made-up answers of the contract's shape, ids tied to
 * no doctor, synthetic TIDs and names.
 */

const OFFICE = '0199a0d0-0000-7000-8000-0000000000f1';
const IPHONE = '0199a0d0-0000-7000-8000-0000000000a1';
const SUNMI = '0199a0d0-0000-7000-8000-0000000000a2';
const SAMSUNG = '0199a0d0-0000-7000-8000-0000000000a3';
const ANDROID = ['viva', 'worldline', 'nexi', 'nbg', 'epay'];

const station = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
	id,
	name,
	platform: 'android',
	providers: ANDROID,
	card: null,
	cardWorks: false,
	stopsIris: false,
	prints: false,
	...extra
});
/** `w62-b2` §4's own example: iPhone + Sunmi with Viva, Samsung without a card, IRIS through Viva, no Worldline. */
const VIEW = () => ({
	officeId: OFFICE,
	stations: [
		station(IPHONE, 'iPhone 15', {
			platform: 'ios',
			providers: ['viva'],
			card: { provider: 'viva', tid: '16004533' },
			cardWorks: true
		}),
		station(SUNMI, 'Sunmi V3H', {
			card: { provider: 'viva', tid: '16004521' },
			cardWorks: true,
			prints: true
		}),
		station(SAMSUNG, 'Samsung Galaxy A54')
	],
	iris: { provider: 'viva', configured: true, options: ['viva'] },
	worldline: { required: false, missing: false, account: null }
});
const TERMINAL = (extra: Record<string, unknown> = {}) => ({
	id: '0199a0d0-0000-7000-8000-0000000000e1',
	doctorId: '0199a0d0-0000-7000-8000-0000000000d1',
	nspType: 'mellon',
	acquirerType: 'worldline',
	bankTerminalId: '87654321',
	internalTerminalId: 'INT-1',
	apiKeyMasked: '****9a1f',
	label: 'Ρεσεψιόν',
	friendlyName: null,
	merchant: 'Ιατρείο Δοκιμής',
	terminalType: 1,
	isEnabled: true,
	locked: false,
	currentBatchNumber: 4,
	isTaCAccepted: true,
	taCAcceptanceDatetime: null,
	provisioned: true,
	provisionedAt: '2026-11-12T10:00:00.000Z',
	lastProvisionErrorCode: null,
	links: [{ officeId: OFFICE, stationId: null }],
	createdAt: '2026-11-12T10:00:00.000Z',
	updatedAt: '2026-11-12T10:00:00.000Z',
	...extra
});

/** The mapper over a made-up answer (its literals the contract's, untyped here). */
const mapOf = (view: unknown) => mapTillCardTerminals(view as never);
const ok = (data: unknown) => ({ status: 'success', message: '', data });
function answer(...replies: { status: number; body: unknown }[]) {
	const fetchMock = vi.fn(async () => {
		const reply = replies.shift() ?? { status: 500, body: {} };
		return new Response(JSON.stringify(reply.body), { status: reply.status });
	});
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const sent = (fetchMock: ReturnType<typeof vi.fn>, call = 0) => {
	const [url, init] = fetchMock.mock.calls[call] as unknown as [string, RequestInit];
	const address = new URL(url);
	return {
		url: address.pathname.replace(/^\/api\/v1/u, ''),
		search: Object.fromEntries(address.searchParams),
		method: init.method,
		body: init.body ? JSON.parse(String(init.body)) : undefined
	};
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 D-W62-28 · an office’s devices, IRIS and Worldline account (wave 6.2, screen 121)', () => {
	it('🔴 D-W62-28 · D-W62-2H: the devices in the server’s order (as registered), each with its system, card, `cardWorks`, `stopsIris`; the IRIS with its options; no Worldline account', () => {
		expect(mapOf(VIEW())).toEqual({
			stations: [
				{
					id: IPHONE,
					name: 'iPhone 15',
					platform: 'ios',
					card: { provider: 'viva', tid: '16004533' },
					cardWorks: true,
					stopsIris: false,
					prints: false
				},
				{
					id: SUNMI,
					name: 'Sunmi V3H',
					platform: 'android',
					card: { provider: 'viva', tid: '16004521' },
					cardWorks: true,
					stopsIris: false,
					// D-W62-B1 (card w62-w11, screen 112): the device prints — «Στη {συσκευή}, μόλις πληρωθεί.».
					prints: true
				},
				{
					id: SAMSUNG,
					name: 'Samsung Galaxy A54',
					platform: 'android',
					card: null,
					cardWorks: false,
					stopsIris: false,
					prints: false
				}
			],
			iris: { provider: 'viva', configured: true, options: ['viva'] },
			worldline: { required: false, missing: false, account: null }
		});
	});

	it('🔴 U-169 · D-W62-28: the Worldline account only as the server masked it, with its switch; «λείπει» only when needed', () => {
		const withAccount = {
			...VIEW(),
			worldline: {
				required: true,
				missing: false,
				account: { login: 'd***s@example.gr', dccSupport: true }
			}
		};
		expect(mapOf(withAccount).worldline).toEqual({
			required: true,
			missing: false,
			account: { login: 'd***s@example.gr', dcc: true }
		});
		const missing = { ...VIEW(), worldline: { required: true, missing: true, account: null } };
		expect(mapOf(missing).worldline).toEqual({
			required: true,
			missing: true,
			account: null
		});
		// A «missing» the server says without needing it is no missing.
		const odd = { ...VIEW(), worldline: { required: false, missing: true, account: null } };
		expect(mapOf(odd).worldline.missing).toBe(false);
	});

	it('U-65.6 (negative): a station without a uuid or a name, twice, an unknown provider or system, a TID too long, a flag that is no boolean — none or off; an unknown IRIS option or provider — none; a broken answer — an office without devices', () => {
		const view = {
			officeId: OFFICE,
			stations: [
				station('not-a-uuid', 'X'),
				station(IPHONE, '   '),
				station(SUNMI, 'Sunmi V3H', {
					platform: 'web',
					card: { provider: 'paypal', tid: '1234' },
					cardWorks: true,
					stopsIris: true
				}),
				station(SUNMI, 'Sunmi again', { card: { provider: 'viva', tid: '16004521' } }),
				station(SAMSUNG, 'S'.repeat(130), {
					card: { provider: 'nexi', tid: '9'.repeat(33) },
					cardWorks: 'true',
					prints: 'true'
				}),
				'<b>x</b>',
				null
			],
			iris: { provider: 'paypal', configured: true, options: ['viva', 'crypto', 'viva', 'webecr'] },
			worldline: { required: 'yes', missing: true, account: { login: '', dccSupport: 1 } }
		};
		const facts = mapOf(view);
		expect(facts.stations).toEqual([
			{
				id: SUNMI,
				name: 'Sunmi V3H',
				platform: null,
				card: null,
				cardWorks: false,
				stopsIris: false,
				prints: false
			},
			{
				id: SAMSUNG,
				name: 'S'.repeat(120),
				platform: 'android',
				card: null,
				cardWorks: false,
				stopsIris: false,
				prints: false
			}
		]);
		expect(facts.iris).toEqual({ provider: null, configured: false, options: ['viva', 'webecr'] });
		expect(facts.worldline).toEqual({ required: false, missing: false, account: null });
		for (const broken of [null, undefined, 'x', [], { stations: 'x' }]) {
			expect(mapOf(broken)).toEqual({
				stations: [],
				iris: { provider: null, configured: false, options: [] },
				worldline: { required: false, missing: false, account: null }
			});
		}
	});

	it('🔴 D-W62-28: an IRIS whose provider is not among the office’s options does not work, whatever `configured` says', () => {
		const view = { ...VIEW(), iris: { provider: 'nexi', configured: true, options: ['viva'] } };
		expect(mapOf(view).iris).toEqual({
			provider: 'nexi',
			configured: false,
			options: ['viva']
		});
	});

	it('🔴 D-W62-28: ONE read — `GET …/office/card-terminals?officeId` with the cookies, nothing naming a doctor; under `terminals()`, personal, no retry after an answer', async () => {
		const fetchMock = answer({ status: 200, body: ok(VIEW()) });
		expect((await getTillCardTerminals(OFFICE)).stations).toHaveLength(3);
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/office/card-terminals',
			search: { officeId: OFFICE },
			method: 'GET',
			body: undefined
		});
		const query = tillCardTerminalsQuery(OFFICE);
		expect(query.queryKey).toEqual(['till', 'terminals', 'card', OFFICE]);
		expect(query.meta).toBe(personalQueryMeta);
		expect(query.refetchOnWindowFocus).toBe(false);
		const retry = query.retry as (failures: number, error: unknown) => boolean;
		for (const status of [401, 403, 404])
			expect(retry(0, new ApiError('x', status, '/erp'))).toBe(false);
		expect(retry(0, new ApiError('x', 500, '/erp'))).toBe(true);
		expect(retry(1, new ApiError('x', 500, '/erp'))).toBe(false);
	});
});

describe('🔴 D-W62-2C · an office’s WebECR terminals (wave 6.2, screen 121)', () => {
	// D-W62-3C (round 2 of card w62-w3): the name is ONLY the doctor's `label` — the bank's `friendlyName` («POS ΤΡΑΠΕΖΑΣ»)
	// never one: not beside the doctor's (the first), not alone (the third stays nameless).
	it('🔴 D-W62-2C · D-W62-3C · U-169: name (the doctor’s only), bank, the bank’s TID and the state (activated and on ⇒ active; not activated ⇒ waiting; activated and off ⇒ off) — no key’s mask, merchant, internal id or links kept', () => {
		const terminals = mapTillWebEcrTerminals([
			TERMINAL({ label: 'Ρεσεψιόν', friendlyName: 'POS ΤΡΑΠΕΖΑΣ' }),
			TERMINAL({
				id: '0199a0d0-0000-7000-8000-0000000000e2',
				friendlyName: null,
				label: 'Γραφείο γιατρού',
				acquirerType: 'nexi',
				bankTerminalId: '55018822',
				provisioned: false,
				provisionedAt: null,
				isEnabled: true
			}),
			TERMINAL({
				id: '0199a0d0-0000-7000-8000-0000000000e3',
				friendlyName: 'POS ΤΡΑΠΕΖΑΣ',
				label: null,
				acquirerType: 'nbg',
				bankTerminalId: '70012894',
				isEnabled: false
			})
		] as never);
		expect(terminals).toEqual([
			{
				id: '0199a0d0-0000-7000-8000-0000000000e1',
				name: 'Ρεσεψιόν',
				acquirer: 'worldline',
				tid: '87654321',
				state: 'active'
			},
			{
				id: '0199a0d0-0000-7000-8000-0000000000e2',
				name: 'Γραφείο γιατρού',
				acquirer: 'nexi',
				tid: '55018822',
				state: 'waiting'
			},
			{
				id: '0199a0d0-0000-7000-8000-0000000000e3',
				name: null,
				acquirer: 'nbg',
				tid: '70012894',
				state: 'off'
			}
		]);
		expect(JSON.stringify(terminals)).not.toMatch(/9a1f|INT-1|Ιατρείο Δοκιμής|links|POS ΤΡΑΠΕΖΑΣ/u);
	});

	it('U-65.6 (negative): no uuid, no TID, a TID past 64, twice, an unknown bank, a name too long — none or a nameless terminal; a broken answer — none', () => {
		const terminals = mapTillWebEcrTerminals([
			TERMINAL({ id: 'x' }),
			TERMINAL({ id: '0199a0d0-0000-7000-8000-0000000000e4', bankTerminalId: '' }),
			TERMINAL({ id: '0199a0d0-0000-7000-8000-0000000000e5', bankTerminalId: '1'.repeat(65) }),
			TERMINAL({
				id: '0199a0d0-0000-7000-8000-0000000000e6',
				acquirerType: 'paypal',
				friendlyName: 'Ν'.repeat(121),
				label: '<script>x</script>'
			}),
			TERMINAL({ id: '0199a0d0-0000-7000-8000-0000000000e6' })
		] as never);
		expect(terminals).toEqual([
			{
				id: '0199a0d0-0000-7000-8000-0000000000e6',
				name: '<script>x</script>',
				acquirer: null,
				tid: '87654321',
				state: 'active'
			}
		]);
		for (const broken of [null, undefined, 'x', { rows: [] }]) {
			expect(mapTillWebEcrTerminals(broken as never)).toEqual([]);
		}
	});

	it('🔴 D-W62-2C: the existing list of the office — `GET …/doctor/webecr-terminals?officeId`; under `terminals()`, personal', async () => {
		const fetchMock = answer({ status: 200, body: ok([TERMINAL()]) });
		expect(await getTillWebEcrTerminals(OFFICE)).toHaveLength(1);
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/webecr-terminals',
			search: { officeId: OFFICE },
			method: 'GET',
			body: undefined
		});
		const query = tillWebEcrTerminalsQuery(OFFICE);
		expect(query.queryKey).toEqual(['till', 'terminals', 'webecr', OFFICE]);
		expect(query.meta).toBe(personalQueryMeta);
	});
});

describe('🔴 D-W62-27 / 28 · the writes of «Τερματικά καρτών» (wave 6.2, screen 121)', () => {
	it('🔴 D-W62-27 · U-255: «Αφαίρεση» — `DELETE …/office/stations/<id>/card` with the office alone; whether the IRIS stopped (only a `true`)', async () => {
		const fetchMock = answer({
			status: 200,
			body: ok({ stationId: SUNMI, card: null, irisStopped: true })
		});
		expect(await removeTillStationCard(OFFICE, SUNMI)).toEqual({ irisStopped: true });
		expect(sent(fetchMock)).toEqual({
			url: `/erp-financial-settings/office/stations/${SUNMI}/card`,
			search: {},
			method: 'DELETE',
			body: { officeId: OFFICE }
		});
		expect(mapTillStationCardRemoved({ irisStopped: 'true' } as never)).toEqual({
			irisStopped: false
		});
		expect(mapTillStationCardRemoved(null)).toEqual({ irisStopped: false });
	});

	it('(negative) a station id is escaped in the path — a slash or a dot never reaches another route', async () => {
		const fetchMock = answer({ status: 404, body: { errorCode: 'EC404', errorMessage: 'x' } });
		await expect(removeTillStationCard(OFFICE, '../../x')).rejects.toBeInstanceOf(ApiError);
		expect(sent(fetchMock).url).toBe('/erp-financial-settings/office/stations/..%2F..%2Fx/card');
	});

	it('🔴 D-W62-28 «Το IRIS γίνεται μέσω»: a change is a `PATCH` (the office and its provider, «Κανένας» `null`); nothing stored yet (404) ⇒ the same body as a `POST`', async () => {
		let fetchMock = answer({ status: 200, body: ok({}) });
		await setTillOfficeIris(OFFICE, 'webecr');
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/office/iris-settings',
			search: {},
			method: 'PATCH',
			body: { officeId: OFFICE, paymentServiceProvider: 'webecr' }
		});
		fetchMock = answer(
			{ status: 404, body: { errorCode: 'EC404', errorMessage: 'Not found' } },
			{ status: 201, body: ok({}) }
		);
		await setTillOfficeIris(OFFICE, null);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(sent(fetchMock, 1)).toEqual({
			url: '/erp-financial-settings/office/iris-settings',
			search: {},
			method: 'POST',
			body: { officeId: OFFICE, paymentServiceProvider: null }
		});
	});

	it('(negative) any other refusal of the `PATCH` is the refusal — no `POST` after a 403, a 422, a 429', async () => {
		for (const status of [403, 422, 429, 500]) {
			const fetchMock = answer({ status, body: { errorCode: `EC${status}`, errorMessage: 'x' } });
			await expect(setTillOfficeIris(OFFICE, 'viva')).rejects.toBeInstanceOf(ApiError);
			expect(fetchMock, String(status)).toHaveBeenCalledTimes(1);
		}
		expect(toTillIrisBody(OFFICE, 'paypal' as never)).toEqual({
			officeId: OFFICE,
			paymentServiceProvider: null
		});
	});

	it('🔴 D-W62-28 · U-169 «Λογαριασμός Worldline»: the first time `POST` (the name and the switch), then `PATCH` (the switch; the name only when typed) — never a `tenantUserId`', async () => {
		let fetchMock = answer({ status: 201, body: ok({}) });
		await saveTillWorldline({ kind: 'create', login: 'synthetic.user', dcc: true });
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/worldline-doctor-settings',
			search: {},
			method: 'POST',
			body: { login: 'synthetic.user', dccSupport: true }
		});
		fetchMock = answer({ status: 200, body: ok({}) });
		await saveTillWorldline({ kind: 'update', login: null, dcc: false });
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/worldline-doctor-settings',
			search: {},
			method: 'PATCH',
			body: { dccSupport: false }
		});
		expect(toTillWorldlineUpdateBody({ kind: 'update', login: 'new.user', dcc: true })).toEqual({
			login: 'new.user',
			dccSupport: true
		});
		expect(toTillWorldlineCreateBody({ kind: 'create', login: 'a', dcc: false })).toEqual({
			login: 'a',
			dccSupport: false
		});
	});
});

describe('🔴 D-W63-09 · the stations that hide a WebECR terminal (wave 6.3, card w63-w2, screens 125 / 112)', () => {
	const STATION = '0199a0d0-0000-7000-8000-0000000000a5';
	const ROW = {
		id: '0199a0d0-0000-7000-8000-0000000000e6',
		acquirerType: 'worldline',
		bankTerminalId: '87654321',
		label: 'Ρεσεψιόν',
		provisionedAt: '2026-11-01T09:00:00.000Z',
		isEnabled: true
	};

	it('D-W63-09: its `hiddenStationIds` as server ids, each once; none hidden — no field at all (6.2’s shape)', () => {
		const [hidden] = mapTillWebEcrTerminals([
			{ ...ROW, hiddenStationIds: [STATION, STATION] }
		] as never);
		expect(hidden.hiddenStations).toEqual([STATION]);
		const [shown] = mapTillWebEcrTerminals([{ ...ROW, hiddenStationIds: [] }] as never);
		expect(shown).not.toHaveProperty('hiddenStations');
	});

	it('U-65.6 (negative): a word, markup, a number or a list that is none — none of it kept', () => {
		const [terminal] = mapTillWebEcrTerminals([
			{ ...ROW, hiddenStationIds: ['x', '<img src=x>', 7, null, STATION] }
		] as never);
		expect(terminal.hiddenStations).toEqual([STATION]);
		const [none] = mapTillWebEcrTerminals([{ ...ROW, hiddenStationIds: STATION }] as never);
		expect(none).not.toHaveProperty('hiddenStations');
	});
});
