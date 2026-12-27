import { describe, expect, it } from 'vitest';
import { load } from './+page';

const run = (path: string) => load({ params: { path } } as never);

function statusOf(path: string): number | undefined {
	try {
		run(path);
	} catch (error) {
		return (error as { status?: number }).status;
	}
	return undefined;
}

describe('routes/backoffice/account/[...path] load (screen 144)', () => {
	it('the page and its three pages', () => {
		expect(run('')).toEqual({ address: { view: 'account' } });
		for (const view of ['password', 'phone', 'recovery-codes']) {
			expect(run(view)).toEqual({ address: { view } });
		}
	});

	it('🔴 U-65.6 (negative): anything out of the closed list is a 404', () => {
		for (const path of ['x', 'password/x', 'codes', 'Phone', '%3Cscript%3E']) {
			expect(statusOf(path), path).toBe(404);
		}
	});
});
