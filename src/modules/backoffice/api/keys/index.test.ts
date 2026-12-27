import { QueryClient } from '@tanstack/svelte-query';
import { describe, expect, it } from 'vitest';
import { backofficeQueryKeys as keys } from '.';

const DOCTOR = '0193d000-0000-7000-8000-0000000000d1';
const OTHER = '0193d000-0000-7000-8000-0000000000d2';

/** Which of the given reads an invalidation of `prefix` makes old. */
async function invalidatedBy(
	prefix: readonly unknown[],
	reads: Record<string, readonly unknown[]>
) {
	const client = new QueryClient();
	for (const key of Object.values(reads)) client.setQueryData(key, {});
	await client.invalidateQueries({ queryKey: prefix });
	return Object.keys(reads).filter((name) => client.getQueryState(reads[name])?.isInvalidated);
}

describe('backoffice/api/keys (wave 7)', () => {
	const reads = {
		staffMe: keys.staffMe(),
		summary: keys.summary(),
		doctorsAll: keys.doctors({ filter: 'all', q: '' }),
		doctorsWaiting: keys.doctors({ filter: 'waiting', q: 'παπα' }),
		doctor: keys.doctor(DOCTOR),
		licenses: keys.licenses(DOCTOR),
		packages: keys.packages(DOCTOR),
		ledger: keys.ledger(DOCTOR),
		otherLicenses: keys.licenses(OTHER),
		team: keys.team(),
		member: keys.member(DOCTOR),
		history: keys.history({ kind: 'TEAM', q: '' }),
		doctorHistory: keys.history({ doctorId: DOCTOR }),
		entry: keys.historyEntry(OTHER),
		sessions: keys.sessions()
	};

	it('every read is its own, under the one root', async () => {
		expect(new Set(Object.values(reads).map((key) => JSON.stringify(key))).size).toBe(
			Object.keys(reads).length
		);
		expect(await invalidatedBy(keys.all, reads)).toEqual(Object.keys(reads));
	});

	it('a prefix takes every choice of its list, and one doctor everything of that doctor alone', async () => {
		expect(await invalidatedBy(keys.doctors(), reads)).toEqual(['doctorsAll', 'doctorsWaiting']);
		expect(await invalidatedBy(keys.doctor(DOCTOR), reads)).toEqual([
			'doctor',
			'licenses',
			'packages',
			'ledger'
		]);
		expect(await invalidatedBy(keys.team(), reads)).toEqual(['team', 'member']);
		expect(await invalidatedBy(keys.history(), reads)).toEqual(['history', 'doctorHistory']);
	});

	it('no search and an empty search are one read', () => {
		expect(keys.history({ kind: null, q: '' })).toEqual(keys.history({}));
	});
});
