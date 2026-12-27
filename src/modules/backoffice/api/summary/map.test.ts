import { describe, expect, it } from 'vitest';
import { mapStaffSummary } from '.';
import { staffSummarySample } from './summary.sample';

describe('backoffice/api/summary map (screen 141, `api-contract.md` §Δ)', () => {
	it('the two cards with their counts and at most three doctors each', () => {
		const summary = mapStaffSummary(staffSummarySample());
		expect(summary?.waiting.count).toBe(4);
		expect(summary?.waiting.items.map((row) => row.name)).toEqual([
			'Δήμητρα Κόκκινου',
			'Γιώργος Σαρρής',
			'Ιωάννα Μελά'
		]);
		expect(summary?.expiring).toMatchObject({ count: 1, items: [{ name: 'Στέλλα Βέργου' }] });
		const many = staffSummarySample();
		many.waiting.items.push({ ...many.expiring.items[0] });
		expect(mapStaffSummary(many)?.waiting.items).toHaveLength(3);
	});

	it('an empty answer is «nothing waits»; a doctor without the ids is left out, the count stays the server’s', () => {
		const none = { count: 0, items: [] };
		expect(mapStaffSummary({ waiting: none, expiring: none })).toEqual({
			waiting: none,
			expiring: none
		});
		const broken = staffSummarySample();
		broken.waiting.items[0] = { ...broken.waiting.items[0], doctorId: '<script>' };
		expect(mapStaffSummary(broken)?.waiting).toMatchObject({ count: 4 });
		expect(mapStaffSummary(broken)?.waiting.items).toHaveLength(2);
	});

	it('🔴 (negative) an answer without its counts is no answer, never «nothing waits»', () => {
		const { waiting, expiring } = staffSummarySample();
		for (const value of [
			null,
			[],
			'x',
			{},
			{ waiting },
			{ waiting, expiring: { items: [] } },
			{ waiting: { count: '3', items: [] }, expiring },
			{ waiting: { count: -1, items: [] }, expiring }
		]) {
			expect(mapStaffSummary(value), JSON.stringify(value)).toBeNull();
		}
	});
});
