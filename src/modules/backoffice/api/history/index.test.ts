import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	SAMPLE_HISTORY_DOCTOR_ID,
	SAMPLE_HISTORY_STAFF_ID,
	sampleHistoryEntry,
	sampleHistoryId
} from './history.sample';
import {
	listStaffHistory,
	mapStaffHistoryEntry,
	mapStaffHistoryPage,
	readStaffHistoryFailure,
	staffHistoryQuery
} from '.';

let asked: URL[] = [];

beforeEach(() => {
	forgetStaffSession();
	asked = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string) => {
			asked.push(new URL(String(input)));
			const data = { items: [sampleHistoryEntry(1)], nextCursor: null };
			return new Response(JSON.stringify({ status: 'success', data }), { status: 200 });
		})
	);
});
afterEach(() => vi.unstubAllGlobals());

describe('backoffice/api/history, one action (screen 143)', () => {
	it('reads every field the contract names', () => {
		expect(mapStaffHistoryEntry(sampleHistoryEntry(1))).toEqual({
			id: sampleHistoryId(1),
			at: '2026-12-26T12:32:00.000Z',
			kind: 'LICENSE',
			action: 'LICENSE_RENEWED',
			actor: { tenantUserId: SAMPLE_HISTORY_STAFF_ID, name: 'Μαρία Κωστή', role: 'SUPPORT' },
			subject: { type: 'DOCTOR', label: 'Δρ Νίκος Αλεξίου' },
			doctorId: SAMPLE_HISTORY_DOCTOR_ID,
			reason: 'Πλήρωσε με κατάθεση στην τράπεζα.',
			changes: [
				{
					field: 'marketplaceEndsAt',
					before: '2027-01-10T21:59:59.000Z',
					after: '2028-01-10T21:59:59.000Z'
				},
				{
					field: 'paymentsEndsAt',
					before: '2027-01-25T21:59:59.000Z',
					after: '2028-01-25T21:59:59.000Z'
				}
			],
			unnamedChanges: false
		});
	});

	it('(negative) a word of a newer server reads as none, and a change this page cannot name is told apart', () => {
		const entry = mapStaffHistoryEntry(
			sampleHistoryEntry(1, {
				kind: 'INVOICE',
				action: 'INVOICE_VOIDED',
				actor: { tenantUserId: 'x', name: '  ', role: 'DOCTOR' },
				subject: { type: 'INVOICE', id: '1', label: '' },
				doctorId: '../x',
				changes: [
					{ field: 'invoiceState', before: 'A', after: 'B' },
					{ field: 'role', before: null, after: 'ADMIN' },
					'toString'
				]
			})
		);
		expect(entry).toMatchObject({
			kind: null,
			action: null,
			actor: { tenantUserId: null, name: null, role: null },
			subject: { type: null, label: null },
			doctorId: null,
			changes: [{ field: 'role', before: null, after: 'ADMIN' }],
			unnamedChanges: true
		});
	});

	it('(negative) without a server id or a whole moment it is no action', () => {
		for (const patch of [{ id: '1' }, { at: '2026-12-26' }, { at: null }]) {
			expect(mapStaffHistoryEntry(sampleHistoryEntry(1, patch))).toBeNull();
		}
		for (const view of [null, 'x', [], undefined]) expect(mapStaffHistoryEntry(view)).toBeNull();
	});
});

describe('backoffice/api/history, a page', () => {
	it('keeps the server’s order, each action once, and what is no action stays out', () => {
		const page = mapStaffHistoryPage({
			items: [sampleHistoryEntry(2), null, sampleHistoryEntry(1), sampleHistoryEntry(2)],
			nextCursor: 'abc'
		});
		expect(page?.items.map((entry) => entry.id)).toEqual([sampleHistoryId(2), sampleHistoryId(1)]);
		expect(page?.nextCursor).toBe('abc');
	});

	it('(negative) an answer that is no page is none, never an empty history', () => {
		for (const view of [null, {}, { items: 'x' }, []]) expect(mapStaffHistoryPage(view)).toBeNull();
	});

	it('asks with what was chosen alone, and never with a longer search than the server takes', async () => {
		await listStaffHistory({ kind: 'TEAM', query: '', doctorId: null, limit: 20 });
		const call = asked.at(-1);
		expect(call?.pathname).toBe('/api/v1/staff-history');
		expect(Object.fromEntries(call?.searchParams ?? [])).toEqual({ kind: 'TEAM', limit: '20' });

		const query = staffHistoryQuery({ query: 'α'.repeat(100) }, 500);
		expect(query.queryKey).toContain('α'.repeat(80));
		expect(query.queryKey).toContain(50);
	});

	it('a doctor’s, a member’s and the whole history never share an answer', () => {
		const keys = [
			staffHistoryQuery({}).queryKey,
			staffHistoryQuery({ doctorId: SAMPLE_HISTORY_DOCTOR_ID }).queryKey,
			staffHistoryQuery({ actorId: SAMPLE_HISTORY_STAFF_ID }).queryKey,
			staffHistoryQuery({ actorId: SAMPLE_HISTORY_STAFF_ID }, 3).queryKey
		];
		expect(new Set(keys.map((key) => JSON.stringify(key))).size).toBe(keys.length);
	});
});

describe('backoffice/api/history, a refusal', () => {
	it('tells the session, the role and an unknown action from an outage', () => {
		const refusal = (status: number) => readStaffHistoryFailure(new ApiError('x', status, '/x'));
		expect([401, 403, 404, 422, 500, 0].map(refusal)).toEqual([
			'session',
			'denied',
			'missing',
			'missing',
			'unknown',
			'unknown'
		]);
		expect(readStaffHistoryFailure(new TypeError('x'))).toBe('unknown');
	});
});
