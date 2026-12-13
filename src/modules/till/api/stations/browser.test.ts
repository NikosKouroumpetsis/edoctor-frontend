import { afterEach, describe, expect, it, vi } from 'vitest';
import { tillStationStorageKey } from '$shared/config/env';
import {
	readTillDeviceKey,
	readTillStation,
	writeTillStation
} from '$shared/storage/till-station-storage';
import { ensureTillBrowserStation, readTillBrowserStation } from './browser';
import { TILL_STATIONS_PATH } from './endpoints';
import { tillBrowserStationName } from './map';

/*
 * 🔴 D-W62-BB · E1 · EI (card w62-w14b, round B of 115): this browser's station in an office — the till's ONE place that
 * reads and writes it (no copy in 112 or 115). The server stubbed at `fetch`, ids tied to nobody.
 */

const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const OFFICE = id(0xb1);
const STATION = id(0xe9);
type Reply = { status: number; body: unknown };

type Body = { stationName: string; deviceKey?: string };

function serve(replies: Reply[], bodies: Body[] = []) {
	const names: string[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const path = new URL(String(input)).pathname.replace(/^\/api\/v1/u, '');
			if (path === TILL_STATIONS_PATH && init?.method === 'POST') {
				const body = JSON.parse(String(init.body)) as Body;
				names.push(body.stationName);
				bodies.push(body);
			}
			const reply = replies.shift() ?? { status: 500, body: { errorMessage: 'none' } };
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return names;
}
const created = (station = STATION): Reply => ({
	status: 201,
	body: { status: 'success', message: '', data: { id: station } }
});
// Rewrites «the server's own sentence» (D-W62-BB) by D-W63-20 (card w63-w2): a name the office holds is the server's CODE
// `PRINT_STATION_NAME_TAKEN` (409), never its words.
const taken: Reply = {
	status: 409,
	body: {
		errorCode: 'EC415',
		errorMessage:
			'Already exist: PRINT_STATION_NAME_TAKEN: another active station of the doctor in this office already has this name.'
	}
};
const oldSentence: Reply = {
	status: 422,
	body: {
		errorCode: 'EC422',
		errorMessage: 'Validation Error: stationName must be unique per office.'
	}
};
const deviceThere: Reply = {
	status: 409,
	body: {
		errorCode: 'EC415',
		errorMessage:
			'Already exist: PRINT_STATION_DEVICE_IN_OFFICE: this device already has an active station in this office.'
	}
};

afterEach(() => {
	vi.unstubAllGlobals();
	window.localStorage.clear();
});

describe('🔴 D-W62-EI · this browser’s station in ONE place (wave 6.2, card w62-w14b)', () => {
	it('D-W62-BB: the names it asks for — «edoctor web», then «(2)», «(3)»; never a word of a person', () => {
		expect([0, 1, 2].map(tillBrowserStationName)).toEqual([
			'edoctor web',
			'edoctor web (2)',
			'edoctor web (3)'
		]);
	});

	it('D-W62-BB · EI: one it remembers is no write; none ⇒ ONE `BROWSER_CLIENT`, remembered by the office alone', async () => {
		writeTillStation(OFFICE, id(0xe7));
		const none = serve([]);
		expect(await ensureTillBrowserStation(OFFICE)).toBe(id(0xe7));
		expect(readTillBrowserStation(OFFICE)).toBe(id(0xe7));
		expect(none).toEqual([]);
		window.localStorage.clear();
		const names = serve([created()]);
		expect(readTillBrowserStation(OFFICE)).toBeNull();
		expect(await ensureTillBrowserStation(OFFICE)).toBe(STATION);
		expect(names).toEqual(['edoctor web']);
		expect(readTillStation(OFFICE)).toBe(STATION);
	});

	it('D-W62-BB · D-W63-20: a name the office holds (the server’s code) steps on; after five, none — and nothing kept', async () => {
		const names = serve([taken, created()]);
		expect(await ensureTillBrowserStation(OFFICE)).toBe(STATION);
		expect(names).toEqual(['edoctor web', 'edoctor web (2)']);
		window.localStorage.clear();
		const all = serve([taken, taken, taken, taken, taken]);
		expect(await ensureTillBrowserStation(OFFICE)).toBeNull();
		expect(all).toHaveLength(5);
		expect(readTillStation(OFFICE)).toBeNull();
	});

	it('🔴 D-W62-EI (negative): any other refusal is thrown to the page (never a silent «none»); nothing kept', async () => {
		serve([{ status: 403, body: { errorCode: 'EC403', errorMessage: 'Forbidden' } }]);
		await expect(ensureTillBrowserStation(OFFICE)).rejects.toMatchObject({ status: 403 });
		expect(readTillStation(OFFICE)).toBeNull();
	});
});

describe('🔴 D-W63-0A · D-W63-20 · D-W63-23: this browser’s device key and the server’s codes (wave 6.3, card w63-w2)', () => {
	it('D-W63-0A: a new station carries this browser’s ONE device key (made with the first station, kept for the next)', async () => {
		const bodies: Body[] = [];
		serve([created(), created(id(0xea))], bodies);
		expect(readTillDeviceKey()).toBeNull();
		await ensureTillBrowserStation(OFFICE);
		const key = readTillDeviceKey();
		expect(key).toMatch(/^[a-z0-9-]{6,64}$/u);
		await ensureTillBrowserStation(id(0xb2));
		expect(bodies.map((body) => body.deviceKey)).toEqual([key, key]);
		expect(bodies[0]).not.toHaveProperty('pushDeviceId');
	});

	it('D-W63-0A: the key holds a station in the office already (`PRINT_STATION_DEVICE_IN_OFFICE`) — that station, found in the list by the key, remembered', async () => {
		const key = 'aaaaaaaa-0000-4000-8000-000000000001';
		window.localStorage.setItem(tillStationStorageKey, JSON.stringify({ v: 1, stations: {}, key }));
		const reads: string[] = [];
		vi.stubGlobal(
			'fetch',
			vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
				const url = new URL(String(input));
				if (init?.method === 'POST')
					return new Response(JSON.stringify(deviceThere.body), { status: 409 });
				reads.push(url.searchParams.get('officeId') ?? '');
				return new Response(
					JSON.stringify({
						status: 'success',
						message: '',
						data: [
							{ id: id(0xe1), deviceKey: 'someone-else-key' },
							{ id: STATION, deviceKey: key }
						]
					}),
					{ status: 200 }
				);
			})
		);
		expect(readTillDeviceKey()).toBe(key);
		expect(await ensureTillBrowserStation(OFFICE)).toBe(STATION);
		expect(reads).toEqual([OFFICE]);
		expect(readTillStation(OFFICE)).toBe(STATION);
	});

	it('🔴 D-W63-20 (negative): the old sentence «stationName must be unique» is no code — thrown to the page, never a step to «(2)»', async () => {
		const names = serve([oldSentence]);
		await expect(ensureTillBrowserStation(OFFICE)).rejects.toMatchObject({ status: 422 });
		expect(names).toEqual(['edoctor web']);
		expect(readTillStation(OFFICE)).toBeNull();
	});
});
