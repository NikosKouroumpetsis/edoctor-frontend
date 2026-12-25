// @vitest-environment node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from '$shared/config/csp';
import { MAP_STYLE_URLS } from '$shared/config/map';
import { articleVideoEmbedUrl } from '$shared/lib/article-text';
import { projectRoot } from './source-scan';

type Directives = Record<string, string[] | undefined>;

const directives: Directives = contentSecurityPolicy.directives;
const originOf = (address: string | null) => (address ? new URL(address).origin : null);

describe('U-243.2: the web’s Content-Security-Policy (`src/shared/config/csp.ts`)', () => {
	it('nonces per answer (no page is prerendered), the fallback is this site', () => {
		expect(contentSecurityPolicy.mode).toBe('auto');
		const config = readFileSync(join(projectRoot, 'vite.config.ts'), 'utf8');
		expect(config).toContain('csp: contentSecurityPolicy');
		expect(directives['default-src']).toEqual(['self']);
	});

	it('🔴 a script runs only from this site or with the answer’s nonce: never inline, eval, a wildcard or a scheme', () => {
		const script = directives['script-src'] ?? [];
		expect(script[0]).toBe('self');
		for (const loose of [
			'unsafe-inline',
			'unsafe-eval',
			'strict-dynamic',
			'*',
			'https:',
			'http:',
			'data:',
			'blob:'
		]) {
			expect(script, loose).not.toContain(loose);
		}
		expect(directives['script-src-elem']).toBeUndefined();
		expect(directives['script-src-attr']).toBeUndefined();
	});

	it('🔴 the one inline handler allowed is Svelte’s event replay (`this.__e=event`), by its hash', () => {
		const replay = `sha256-${createHash('sha256').update('this.__e=event').digest('base64')}`;
		const script = directives['script-src'] ?? [];
		expect(script.filter((source) => source.startsWith('sha'))).toEqual([replay]);
		expect(script).toContain('unsafe-hashes');
	});

	it('🔴 no plugin, no other base, no form to elsewhere, no page of ours inside a foreign frame', () => {
		expect(directives['object-src']).toEqual(['none']);
		expect(directives['base-uri']).toEqual(['self']);
		expect(directives['form-action']).toEqual(['self']);
		expect(directives['frame-ancestors']).toEqual(['none']);
	});

	it('the map’s style host is reachable, its worker is a file of this site', () => {
		for (const style of Object.values(MAP_STYLE_URLS)) {
			expect(directives['connect-src']).toContain(originOf(style));
		}
		expect(directives['worker-src']).toEqual(['self']);
	});

	it('the only frames are the article video’s two fixed templates', () => {
		const embeds = [
			articleVideoEmbedUrl({ provider: 'youtube', id: 'aaaaaaaaaaa' }),
			articleVideoEmbedUrl({ provider: 'vimeo', id: '123456' })
		].map(originOf);
		expect(embeds).not.toContain(null);
		expect([...(directives['frame-src'] ?? [])].sort()).toEqual([...embeds].sort());
	});

	it('the API’s origin, known only at run time, has its two directives to join (hooks.server.ts)', () => {
		expect(directives['connect-src']?.[0]).toBe('self');
		expect(directives['img-src']?.[0]).toBe('self');
	});

	it('🔴 every inline script of `app.html` carries the answer’s nonce', () => {
		const html = readFileSync(join(projectRoot, 'src/app.html'), 'utf8');
		const scripts = [...html.matchAll(/<script\b[^>]*>/gu)].map((match) => match[0]);
		expect(scripts.length).toBeGreaterThan(0);
		for (const tag of scripts) expect(tag).toBe('<script nonce="%sveltekit.nonce%">');
	});
});
