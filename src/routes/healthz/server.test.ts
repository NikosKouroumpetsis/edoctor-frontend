import { describe, expect, it } from 'vitest';
import { GET } from './+server';

describe('routes/healthz (Τ8: the container’s checks)', () => {
	it('answers 200 «ok», kept by no cache', async () => {
		const response = await GET({} as Parameters<typeof GET>[0]);
		expect(response.status).toBe(200);
		expect(await response.text()).toBe('ok');
		expect(response.headers.get('cache-control')).toBe('no-store');
	});
});
