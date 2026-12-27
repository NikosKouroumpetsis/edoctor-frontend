import prettier from 'eslint-config-prettier';
import path from 'node:path';
import { includeIgnoreFile } from '@eslint/compat';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	// Claude Code tooling/workflow files are not part of the application source
	// and are not held to the app's lint rules. Generated OpenAPI types are
	// tracked (not gitignored) but, like the Paraglide output, are exempt from
	// the app lint rules, and so are the published plugins of `inlang-plugins`.
	{
		ignores: ['.claude/**', 'storybook-static/**', 'src/generated/api/**', 'inlang-plugins/**']
	},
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
		// No `projectService` here: it rebuilds the TypeScript program for every Svelte file, which took the
		// commit check past 20 minutes. The rules that need types run through `eslint.types.config.js`.
		// Values stay serializable (no functions), otherwise `--cache` fails.
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				extraFileExtensions: ['.svelte'],
				parser: ts.parser,
				svelteFeatures: { runes: true }
			}
		}
	},
	{
		// Their `eslint-disable` comments answer to `lint:types`, so this run does not call them unused.
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		linterOptions: { reportUnusedDisableDirectives: 'off' },
		rules: {
			'svelte/no-navigation-without-resolve': 'off',
			'svelte/no-unused-props': 'off',
			'svelte/require-store-reactive-access': 'off'
		}
	},
	{
		// Override or add rule settings here, such as:
		// 'svelte/button-has-type': 'error'
		rules: {}
	}
);
