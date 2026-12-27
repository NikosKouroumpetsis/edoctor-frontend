import { afterEach, describe, expect, it, vi } from 'vitest';
import { isRedirect } from '@sveltejs/kit';
import { env } from '$shared/config/public-env';
import { handle } from './hooks.server';

/** Runs the hook for an address; the `Location` of its redirect, or `null` when it lets the request through. */
async function locationOf(address: string): Promise<string | null> {
	const resolve = vi.fn(async () => new Response('page'));
	const event = { url: new URL(address, 'https://edoctor.invalid'), request: new Request(address) };
	try {
		await handle({ event, resolve } as unknown as Parameters<typeof handle>[0]);
	} catch (error) {
		if (isRedirect(error)) {
			expect(error.status).toBe(308);
			return error.location;
		}
		throw error;
	}
	return null;
}

describe('hooks.server · `/el/…` ⇒ the Greek canonical address (🔴 D-W3-38, security web)', () => {
	it('`/el` is the home; `/el/…` the same page, the query kept', async () => {
		expect(await locationOf('https://edoctor.invalid/el')).toBe('/');
		expect(await locationOf('https://edoctor.invalid/el/doctors/x?q=1')).toBe('/doctors/x?q=1');
	});

	it('(negative) never another host: `/el//evil.example`, `/el/\\evil.example`, `/el/%2F%2Fevil.example` stay on this site', async () => {
		const tries = [
			'https://edoctor.invalid/el//evil.example',
			'https://edoctor.invalid/el/%5Cevil.example',
			'https://edoctor.invalid/el/%2F%2Fevil.example'
		];
		const backslash = new URL('https://edoctor.invalid/el/x');
		backslash.pathname = '/el/\\evil.example';
		for (const address of [...tries, backslash.href]) {
			const location = await locationOf(address);
			expect(location, address).not.toBeNull();
			expect(location, address).toMatch(/^\/(?![/\\])/u);
			expect(new URL(location ?? '', 'https://edoctor.invalid').origin, address).toBe(
				'https://edoctor.invalid'
			);
		}
		expect(await locationOf('https://edoctor.invalid/el//evil.example')).toBe('/evil.example');
	});
});

describe('hooks.server · the page’s before-paint keys (D-W51-19)', () => {
	it('the doctor standing’s memory key reaches `app.html`, the theme’s too', async () => {
		let html = '';
		const resolve = vi.fn(
			async (
				_event: unknown,
				options?: { transformPageChunk?: (input: { html: string; done: boolean }) => string }
			) => {
				html =
					options?.transformPageChunk?.({
						html: '%edoctor.preferences.key% %edoctor.doctor-mode.key%',
						done: true
					}) ?? '';
				return new Response('page');
			}
		);
		const address = 'https://edoctor.invalid/';
		const event = { url: new URL(address), request: new Request(address) };
		await handle({ event, resolve } as unknown as Parameters<typeof handle>[0]);
		expect(html).toMatch(/^edoctor\.[a-z]+\.preferences\.v1 edoctor\.[a-z]+\.doctor-mode\.v1$/u);
	});
});

describe('hooks.server · the API’s origin joins the page’s policy (🔴 U-243.2)', () => {
	const POLICY =
		"default-src 'self'; script-src 'self' 'nonce-abc'; img-src 'self' https:; connect-src 'self' https://tiles.example";

	async function policyOf(answer: Response): Promise<string | null> {
		const resolve = vi.fn(async () => answer);
		const address = 'https://edoctor.invalid/doctors';
		const event = { url: new URL(address), request: new Request(address) };
		const response = await handle({ event, resolve } as unknown as Parameters<typeof handle>[0]);
		return response.headers.get('content-security-policy');
	}

	afterEach(() => {
		delete env.PUBLIC_API_BASE_URL;
	});

	it('the configured API’s origin, and only its origin, in `connect-src` and `img-src`', async () => {
		env.PUBLIC_API_BASE_URL = 'https://api.edoctor.invalid/api/v1';
		const policy = await policyOf(
			new Response('page', { headers: { 'content-security-policy': POLICY } })
		);
		expect(policy).toBe(
			"default-src 'self'; script-src 'self' 'nonce-abc'; img-src 'self' https: https://api.edoctor.invalid; connect-src 'self' https://tiles.example https://api.edoctor.invalid"
		);
	});

	it('without a configured API, the local one (`http://localhost:8080`)', async () => {
		const policy = await policyOf(
			new Response('page', { headers: { 'content-security-policy': POLICY } })
		);
		expect(policy).toContain("connect-src 'self' https://tiles.example http://localhost:8080");
	});

	it('(negative) an answer without a policy (a file, an endpoint) gets none', async () => {
		env.PUBLIC_API_BASE_URL = 'https://api.edoctor.invalid/api/v1';
		expect(await policyOf(new Response('{}'))).toBeNull();
	});

	it('(negative) a value that is not an http(s) address adds nothing to the policy', async () => {
		env.PUBLIC_API_BASE_URL = "javascript:alert(1); script-src 'unsafe-inline'";
		const policy = await policyOf(
			new Response('page', { headers: { 'content-security-policy': POLICY } })
		);
		expect(policy).toBe(POLICY);
	});
});

describe('hooks.server · the security headers (🔴 Τ12)', () => {
	it('a page carries them; a test’s http site asks for no https', async () => {
		const address = 'https://edoctor.invalid/';
		const event = { url: new URL(address), request: new Request(address) };
		const resolve = vi.fn(async () => new Response('page'));
		const { headers } = await handle({ event, resolve } as unknown as Parameters<typeof handle>[0]);
		expect(headers.get('x-content-type-options')).toBe('nosniff');
		expect(headers.get('permissions-policy')).toContain('camera=()');
		expect(headers.has('strict-transport-security')).toBe(false);
	});
});

describe('hooks.server · a deployed site knows its API (🔴 Τ9 of the web)', () => {
	/** The server's start with these settings: the error it stops with, or `null` when it starts. */
	async function startWith(settings: Record<string, string>): Promise<string | null> {
		vi.resetModules();
		const { env: fresh } = await import('$shared/config/public-env');
		Object.assign(fresh, settings);
		const { init } = await import('./hooks.server');
		try {
			await init();
			return null;
		} catch (failure) {
			return (failure as Error).message;
		}
	}
	afterEach(() => vi.resetModules());

	it('🔴 without the API’s https address it does not start, never a silent `localhost`', async () => {
		expect(await startWith({ PUBLIC_APP_ENV: 'production' })).toContain('PUBLIC_API_BASE_URL');
		expect(
			await startWith({
				PUBLIC_APP_ENV: 'preview',
				PUBLIC_API_BASE_URL: 'http://api.edoctor.invalid/api/v1'
			})
		).toContain('PUBLIC_API_BASE_URL');
	});

	it('with it, or on a developer’s machine, it starts', async () => {
		expect(
			await startWith({
				PUBLIC_APP_ENV: 'production',
				PUBLIC_API_BASE_URL: 'https://api.edoctor.invalid/api/v1'
			})
		).toBeNull();
		expect(await startWith({ PUBLIC_APP_ENV: 'development' })).toBeNull();
	});
});

describe('hooks.server · a page on `localhost` opens on the site’s own host (🔴 one address, the local Kubernetes)', () => {
	const SITE = 'http://192.168.1.10:5173';
	const LOCAL = { PUBLIC_APP_ENV: 'development', PUBLIC_SITE_ORIGIN: SITE };
	type Visit = { path?: string; host?: string; method?: string; isDataRequest?: boolean };

	/**
	 * One request to a server started with these settings, as the Node adapter hands it over: `event.url` on `ORIGIN` (the
	 * site's address) whatever was asked, the asked host in its `Host`. Where it is sent, or the answer's status.
	 */
	async function visit(settings: Record<string, string>, asked: Visit = {}): Promise<string> {
		vi.resetModules();
		const { env: fresh } = await import('$shared/config/public-env');
		Object.assign(fresh, settings);
		const { handle: freshHandle } = await import('./hooks.server');
		const address = `${settings.PUBLIC_SITE_ORIGIN ?? 'http://localhost:5174'}${asked.path ?? '/doctors/x?office=2'}`;
		const request = new Request(address, {
			method: asked.method ?? 'GET',
			headers: { host: asked.host ?? 'localhost:5173' }
		});
		const event = { url: new URL(address), request, isDataRequest: asked.isDataRequest ?? false };
		const resolve = vi.fn(async () => new Response('page'));
		try {
			const answer = await freshHandle({ event, resolve } as unknown as Parameters<
				typeof freshHandle
			>[0]);
			return String(answer.status);
		} catch (thrown) {
			const { status, location } = thrown as { status: number; location: string };
			return `${status} ${location}`;
		}
	}
	afterEach(() => vi.resetModules());

	it('🔴 307 to the same page and query there, read from the `Host`, not from `event.url`', async () => {
		expect(await visit(LOCAL)).toBe(`307 ${SITE}/doctors/x?office=2`);
		expect(await visit(LOCAL, { host: '127.0.0.1:5173', method: 'HEAD' })).toBe(
			`307 ${SITE}/doctors/x?office=2`
		);
		expect(await visit(LOCAL, { path: '//evil.example' })).toBe(`307 ${SITE}//evil.example`);
	});

	it('🔴 (negative) never on a deployed site', async () => {
		for (const PUBLIC_APP_ENV of ['preview', 'production']) {
			expect(await visit({ ...LOCAL, PUBLIC_APP_ENV }), PUBLIC_APP_ENV).toBe('200');
		}
	});

	it('🔴 (negative) `bun run dev` has no `PUBLIC_SITE_ORIGIN`: it stays on `localhost`', async () => {
		for (const host of ['localhost:5173', 'localhost:5174', '127.0.0.1:5173']) {
			expect(await visit({ PUBLIC_APP_ENV: 'development' }, { host }), host).toBe('200');
		}
	});

	it('(negative) the site’s own host, the container’s check, a write and an in-app read stay', async () => {
		expect(await visit(LOCAL, { host: '192.168.1.10:5173' })).toBe('200');
		expect(await visit(LOCAL, { path: '/healthz' })).toBe('200');
		expect(await visit(LOCAL, { method: 'POST' })).toBe('200');
		expect(await visit(LOCAL, { isDataRequest: true })).toBe('200');
	});
});
