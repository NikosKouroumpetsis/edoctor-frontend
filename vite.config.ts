import { paraglideVitePlugin } from '@inlang/paraglide-js';
import adapter from '@sveltejs/adapter-node';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import Icons from 'unplugin-icons/vite';
import { defineConfig } from 'vite';
import { contentSecurityPolicy } from './src/shared/config/csp';
import { designTokensPlugin } from './src/shared/design/tokens/vite-plugin';
import { svelteCompilerOptions } from './svelte.compiler.js';

export default defineConfig({
	plugins: [
		// Generate the token theme CSS before Tailwind reads it.
		designTokensPlugin(),
		tailwindcss(),
		sveltekit({
			compilerOptions: svelteCompilerOptions,
			// A standalone server for a container: `bun run start` runs what `bun run build` leaves in `build/`.
			adapter: adapter(),
			csp: contentSecurityPolicy,
			alias: {
				$generated: 'src/generated',
				$modules: 'src/modules',
				$paraglide: 'src/generated/paraglide',
				$screens: 'src/screens',
				$shared: 'src/shared'
			}
		}),
		Icons({
			compiler: 'svelte'
		}),
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/generated/paraglide',
			strategy: ['url', 'cookie', 'baseLocale'],
			urlPatterns: [
				{
					pattern: '/:path(.*)?',
					localized: [
						['en', '/en/:path(.*)?'],
						['el', '/:path(.*)?']
					]
				}
			]
		})
	]
});
