import type { StorybookConfig } from '@storybook/sveltekit';
import { fileURLToPath } from 'node:url';
import { mergeConfig } from 'vite';

const config: StorybookConfig = {
	framework: '@storybook/sveltekit',
	// Co-located stories. The kit's glob lives under src/shared/ui so it NATURALLY
	// excludes src/modules/doctors (doctor-specific components are out of scope).
	// 🔴 D-W62-CA (wave 6.2, card w62-w12): plus the till's PAGES whose live check on the
	// web is their Storybook (screen 113: no payment runs on the test server, no provider is
	// ever called) — only `src/modules/till/ui/**`, never another module.
	stories: [
		'../src/shared/ui/**/*.stories.@(svelte|ts)',
		'../src/modules/till/ui/**/*.stories.@(svelte|ts)'
	],
	addons: ['@storybook/addon-svelte-csf', '@storybook/addon-a11y', '@storybook/addon-docs'],
	// @storybook/sveltekit reuses our vite.config.ts and mocks `$app/*`. Storybook has no
	// SvelteKit server to inject runtime env, so `$env/dynamic/public` points to the same
	// empty stand-in the Vitest config uses and every `PUBLIC_*` setting keeps its default.
	viteFinal: (viteConfig) =>
		mergeConfig(viteConfig, {
			resolve: {
				alias: {
					'$env/dynamic/public': fileURLToPath(
						new URL('../vitest-mocks/env-dynamic-public.ts', import.meta.url)
					)
				}
			}
		})
};

export default config;
