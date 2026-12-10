import { afterEach, describe, expect, it, vi } from 'vitest';
import { readTillStation, writeTillStation } from '$shared/storage/till-station-storage';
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

function serve(replies: Reply[]) {
	const names: string[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const path = new URL(String(input)).pathname.replace(/^\/api\/v1/u, '');
			if (path === TILL_STATIONS_PATH && init?.method === 'POST') {
				names.push((JSON.parse(String(init.body)) as { stationName: string }).stationName);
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
const taken: Reply = {
	status: 422,
	body: {
		errorCode: 'EC422',
		errorMessage: 'Validation Error: stationName must be unique per office.'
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

	it('D-W62-BB: a name the office holds (the server’s own sentence) steps on; after five, none — and nothing kept', async () => {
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
