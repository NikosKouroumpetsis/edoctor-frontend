import prettier from 'eslint-config-prettier';
import path from 'node:path';
import { includeIgnoreFile } from '@eslint/compat';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';
import { svelteCompilerOptions } from './svelte.compiler.js';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	// Claude Code tooling/workflow files are not part of the application source
	// and are not held to the app's lint rules. Generated OpenAPI types are
	// tracked (not gitignored) but, like the Paraglide output, are exempt from
	// the app lint rules.
	{ ignores: ['.claude/**', 'storybook-static/**', 'src/generated/api/**'] },
	js.configs.recommended,
	ts.configs.recommended,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		rules: {
			// typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			// see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			'no-undef': 'off'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser,
				svelteConfig: { compilerOptions: svelteCompilerOptions }
			}
		}
	},
	{
		// Generic link renderers of the kit: the href is the caller's, already resolved by the page that knows
		// the route and the language (U-02.1 / U-03.8: shared/ui never reads either).
		files: [
			'src/shared/ui/primitives/button/button.svelte',
			'src/shared/ui/primitives/date-card/date-card.svelte',
			'src/shared/ui/primitives/dropdown-menu/dropdown-menu-item.svelte',
			'src/shared/ui/primitives/icon-button/icon-button.svelte',
			'src/shared/ui/primitives/text-button/text-button.svelte',
			'src/shared/ui/primitives/inline-link-text/inline-link-text.svelte',
			'src/shared/ui/primitives/chip/chip.svelte',
			'src/shared/ui/molecules/banner/banner.svelte',
			'src/shared/ui/molecules/conversation-row/conversation-row.svelte',
			'src/shared/ui/molecules/info-row/info-row.svelte',
			'src/shared/ui/molecules/link-rows/link-rows.svelte',
			'src/shared/ui/molecules/list-row/list-row.svelte',
			'src/shared/ui/molecules/profile-summary-card/profile-summary-card.svelte',
			'src/shared/ui/molecules/rich-text/rich-text.svelte',
			'src/shared/ui/organisms/status-page/status-page.svelte',
			'src/shared/ui/templates/document-page/document-page.svelte',
			'src/shared/ui/templates/wizard-screen/wizard-screen.svelte',
			'src/shared/ui/molecules/language-switcher/language-switcher.svelte',
			'src/shared/ui/molecules/link-directory/link-directory.svelte',
			'src/shared/ui/molecules/map-pin-card/map-pin-card.svelte',
			'src/shared/ui/organisms/bottom-nav/bottom-nav.svelte',
			'src/shared/ui/organisms/cookie-consent/cookie-consent.svelte',
			'src/shared/ui/organisms/media-card/media-card.svelte',
			'src/shared/ui/organisms/media-gallery/media-gallery.svelte',
			'src/shared/ui/organisms/photo-carousel/photo-carousel.svelte',
			'src/shared/ui/molecules/breadcrumbs/breadcrumbs.svelte',
			'src/shared/ui/templates/info-dialog/info-dialog.svelte',
			'src/shared/ui/organisms/site-footer/site-footer.svelte',
			'src/shared/ui/organisms/site-navbar/site-navbar.svelte'
		],
		rules: {
			'svelte/no-navigation-without-resolve': 'off'
		}
	},
	{
		// Override or add rule settings here, such as:
		// 'svelte/button-has-type': 'error'
		rules: {}
	}
);
