import { afterEach, describe, expect, it, vi } from 'vitest';
import { correctTillDocument, getTillNextSeriesNumber } from './endpoints';
import { mapTillNextNumber } from './map';

/*
 * Wave 6.4 · screen 134 (card w64-w5; D-W64-51 … 55): the five writes on a refused document and the series' next number,
 * with the server stubbed at `fetch` — a made-up document id, no provider reached.
 */

const DOCUMENT = '0199a0d0-0000-7000-8000-000000000125';
const BASE = `/erp-financial-document/documents/${DOCUMENT}`;
type Sent = {
	path: string;
	method: string;
	body: unknown;
	credentials: RequestCredentials | undefined;
};

function serve(data: unknown = {}) {
	const calls: Sent[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			calls.push({
				path: url.pathname.replace(/^\/api\/v1/u, ''),
				method: init?.method ?? 'GET',
				body: init?.body ? JSON.parse(String(init.body)) : undefined,
				credentials: init?.credentials
			});
			return new Response(JSON.stringify({ status: 'success', message: '', data }), {
				status: 200
			});
		})
	);
	return calls;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 the writes of «Διόρθωση» (wave 6.4, card w64-w5, screen 134)', () => {
	it('D-W64-51 · D-W64-52 · D-W64-53: each correction to its own path with the cookies — the reason the till wrote, the date as an instant, a stored customer by its id ALONE, the number the doctor saw', async () => {
		const calls = serve();
		await correctTillDocument(DOCUMENT, { kind: 'restore' }, 'Ξανά αποστολή');
		await correctTillDocument(
			DOCUMENT,
			{ kind: 'issue-date', issueDate: '2026-11-13T13:08:00.000Z' },
			'Αλλαγή ημερομηνίας σε 13/11/2026'
		);
		await correctTillDocument(
			DOCUMENT,
			{ kind: 'counterpart', traderId: '0199a0d0-0000-7000-8000-0000000000aa' },
			'Ενημέρωση πελάτη από το μητρώο'
		);
		await correctTillDocument(
			DOCUMENT,
			{ kind: 'series-number', number: 130 },
			'Αλλαγή αριθμού σε ΑΠΥ-Α 130'
		);
		await correctTillDocument(DOCUMENT, { kind: 'cancel' }, 'Κόπηκε κατά λάθος');
		expect(calls.map(({ path, method, body }) => [method, path, body])).toEqual([
			['POST', `${BASE}/actions/restore-transmission`, { reason: 'Ξανά αποστολή' }],
			[
				'PATCH',
				`${BASE}/issue-date`,
				{ issueDate: '2026-11-13T13:08:00.000Z', reason: 'Αλλαγή ημερομηνίας σε 13/11/2026' }
			],
			[
				'PATCH',
				`${BASE}/counterpart`,
				{
					counterpart: { id: '0199a0d0-0000-7000-8000-0000000000aa' },
					reason: 'Ενημέρωση πελάτη από το μητρώο'
				}
			],
			['PATCH', `${BASE}/series-number`, { number: 130, reason: 'Αλλαγή αριθμού σε ΑΠΥ-Α 130' }],
			['POST', `${BASE}/actions/cancel`, { reason: 'Κόπηκε κατά λάθος' }]
		]);
		expect(calls.every((call) => call.credentials === 'include')).toBe(true);
	});

	it('D-W64-51 · U-65.6 (negative): the document’s id is escaped — one segment, whatever it holds', async () => {
		const calls = serve();
		await correctTillDocument('../x?y', { kind: 'restore' }, 'Ξανά αποστολή');
		expect(calls[0].path).toBe(
			'/erp-financial-document/documents/..%2Fx%3Fy/actions/restore-transmission'
		);
	});

	it('D-W64-51: the series’ next free number and whether a card payment holds it; anything else none', async () => {
		const calls = serve({ nextNumber: 130, busy: null });
		expect(await getTillNextSeriesNumber(DOCUMENT)).toEqual({ number: 130, busy: false });
		expect(calls[0]).toMatchObject({ method: 'GET', path: `${BASE}/next-series-number` });
		expect(
			mapTillNextNumber({
				nextNumber: 7,
				busy: {
					pendingDocumentId: DOCUMENT,
					abbreviation: 'ΑΠΥ-Α',
					number: 6,
					stationId: null,
					since: ''
				}
			} as never)
		).toEqual({ number: 7, busy: true });
		for (const nextNumber of [0, -1, 1.5, '130', null, 1e12]) {
			expect(mapTillNextNumber({ nextNumber, busy: null } as never), String(nextNumber)).toBeNull();
		}
		expect(mapTillNextNumber(null)).toBeNull();
	});
});
