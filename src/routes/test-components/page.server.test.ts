import { afterEach, describe, expect, it, vi } from 'vitest';
import { isHttpError } from '@sveltejs/kit';

/** The page's load as a server of `appEnv` runs it: the status it answers with (200 when it lets the page through). */
async function statusIn(appEnv: string): Promise<number> {
	vi.resetModules();
	const { env } = await import('$shared/config/public-env');
	Object.assign(env, { PUBLIC_APP_ENV: appEnv });
	const { load } = await import('./+page.server');
	try {
		await load({} as Parameters<typeof load>[0]);
		return 200;
	} catch (failure) {
		if (isHttpError(failure)) return failure.status;
		throw failure;
	}
}

describe('routes/test-components (Τ11)', () => {
	afterEach(() => vi.resetModules());

	it('🔴 a deployed site has no such page', async () => {
		expect(await statusIn('production')).toBe(404);
		expect(await statusIn('preview')).toBe(404);
	});

	it('the developer’s machine keeps it', async () => {
		expect(await statusIn('development')).toBe(200);
	});
});
