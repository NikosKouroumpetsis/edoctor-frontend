import { createHash } from 'node:crypto';
import { MAP_STYLE_URLS } from './map';

/**
 * 🔴 U-243.2: the hash of the one inline handler a page may run, `this.__e=event`, which Svelte's SSR writes on an
 * element with `onload` / `onerror` so an event before hydration is replayed. Every other inline handler is refused.
 */
const svelteEventReplayHash: `sha256-${string}` = `sha256-${createHash('sha256').update('this.__e=event').digest('base64')}`;

/** The map's host (`map.ts` alone names it): its style, tiles, glyphs and sprites. */
const mapOrigin = new URL(MAP_STYLE_URLS.light).origin as `https://${string}.${string}`;

/**
 * 🔴 U-243.2: the page's Content-Security-Policy, fixed at build (`vite.config.ts`; `documentation/development-workflow.md`,
 * guards `tests/architecture/csp-rules.test.ts`). SvelteKit adds each answer's nonce to `script-src`; `hooks.server.ts` adds
 * the API's origin, known only at run time, to `connect-src` and `img-src`. Read by the build alone, never by a page.
 */
export const contentSecurityPolicy = {
	mode: 'auto' as const,
	directives: {
		'default-src': ['self' as const],
		'script-src': ['self' as const, 'unsafe-hashes' as const, svelteEventReplayHash],
		'style-src': ['self' as const, 'unsafe-inline' as const],
		'img-src': ['self' as const, 'data:' as const, 'blob:' as const, 'https:' as const],
		'font-src': ['self' as const],
		'connect-src': ['self' as const, mapOrigin],
		'worker-src': ['self' as const],
		'frame-src': ['https://www.youtube-nocookie.com' as const, 'https://player.vimeo.com' as const],
		'object-src': ['none' as const],
		'base-uri': ['self' as const],
		'form-action': ['self' as const],
		'frame-ancestors': ['none' as const]
	}
};
