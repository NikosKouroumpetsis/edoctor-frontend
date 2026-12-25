import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from './public-env';

const internal = vi.hoisted(() => ({ API_INTERNAL_BASE_URL: undefined as string | undefined }));
vi.mock('$app/env/private', () => internal);

const { internalApiRequest } = await import('./api-internal.server');
const PUBLIC_BASE = 'https://api.edoctor.invalid/api/v1';

describe('shared/config · the API inside the cluster (Τ18)', () => {
	afterEach(() => {
		delete env.PUBLIC_API_BASE_URL;
		internal.API_INTERNAL_BASE_URL = undefined;
	});

	it('🔴 a server read of the API takes its internal address, its path, search and headers kept', () => {
		env.PUBLIC_API_BASE_URL = PUBLIC_BASE;
		internal.API_INTERNAL_BASE_URL = 'http://backend.edoctor.svc:8080/api/v1/';
		const sent = internalApiRequest(
			new Request(`${PUBLIC_BASE}/doctor/public?lang=el`, {
				headers: { accept: 'application/json' }
			})
		);
		expect(sent.url).toBe('http://backend.edoctor.svc:8080/api/v1/doctor/public?lang=el');
		expect(sent.headers.get('accept')).toBe('application/json');
	});

	it('(negative) without one, or for another host or a look-alike path, the read goes as it is', () => {
		env.PUBLIC_API_BASE_URL = PUBLIC_BASE;
		const own = new Request(`${PUBLIC_BASE}/doctor/public`);
		expect(internalApiRequest(own)).toBe(own);
		internal.API_INTERNAL_BASE_URL = 'http://backend.edoctor.svc:8080/api/v1';
		for (const address of [
			'https://elsewhere.invalid/api/v1/x',
			'https://api.edoctor.invalid/api/v10/x'
		]) {
			const other = new Request(address);
			expect(internalApiRequest(other)).toBe(other);
		}
	});
});
