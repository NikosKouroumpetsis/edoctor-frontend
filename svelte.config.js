import adapter from '@sveltejs/adapter-auto';
import { createHash } from 'node:crypto';

/**
 * 🔴 U-243.2: the hash of the one inline handler a page may run, `this.__e=event`, which Svelte's SSR writes on an
 * element with `onload` / `onerror` so an event before hydration is replayed. Every other inline handler is refused.
 * @returns {`sha256-${string}`}
 */
const svelteEventReplayHash = () =>
	`sha256-${createHash('sha256').update('this.__e=event').digest('base64')}`;

/** @type {import('@sveltejs/kit').Config} */
const config = {
	compilerOptions: {
		// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
		runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
	},
	kit: {
		// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
		// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
		// See https://svelte.dev/docs/kit/adapters for more information about adapters.
		adapter: adapter(),
		// 🔴 U-243.2: the page's Content-Security-Policy (`documentation/development-workflow.md`, guards
		// `tests/architecture/csp-rules.test.ts`). SvelteKit adds each answer's nonce to `script-src`; `hooks.server.ts`
		// adds the API's origin, known only at run time, to `connect-src` and `img-src`.
		csp: {
			mode: 'auto',
			directives: {
				'default-src': ['self'],
				'script-src': ['self', 'unsafe-hashes', svelteEventReplayHash()],
				'style-src': ['self', 'unsafe-inline'],
				'img-src': ['self', 'data:', 'blob:', 'https:'],
				'font-src': ['self'],
				'connect-src': ['self', 'https://tiles.openfreemap.org'],
				'worker-src': ['self'],
				'frame-src': ['https://www.youtube-nocookie.com', 'https://player.vimeo.com'],
				'object-src': ['none'],
				'base-uri': ['self'],
				'form-action': ['self'],
				'frame-ancestors': ['none']
			}
		},
		alias: {
			$generated: 'src/generated',
			$modules: 'src/modules',
			$paraglide: 'src/generated/paraglide',
			$screens: 'src/screens',
			$shared: 'src/shared'
		}
	}
};

export default config;
