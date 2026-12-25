// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ESLint, type Linter } from 'eslint';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const scripts = (
	JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
		scripts: Record<string, string>;
	}
).scripts;

const TYPE_RULES = [
	'svelte/no-navigation-without-resolve',
	'svelte/no-unused-props',
	'svelte/require-store-reactive-access'
];
const SVELTE_FILES = ['src/routes/+layout.svelte', 'src/shared/lib/example.svelte.ts'];

const configFor = async (file: string, overrideConfigFile?: string) =>
	(await new ESLint({ cwd: root, overrideConfigFile }).calculateConfigForFile(
		file
	)) as Linter.Config;

const parserOptionsOf = (config: Linter.Config) =>
	(config.languageOptions?.parserOptions ?? {}) as { project?: unknown; projectService?: unknown };
const levelOf = (config: Linter.Config, rule: string) =>
	[config.rules?.[rule] ?? 0].flat()[0] as number;

describe('the commit check stays fast (it once took more than 30 minutes)', () => {
	it.each(SVELTE_FILES)('🔴 %s is linted without building the TypeScript program', async (file) => {
		const config = await configFor(file);
		expect(parserOptionsOf(config).projectService ?? false).toBe(false);
		expect(parserOptionsOf(config).project ?? false).toBe(false);
		for (const rule of TYPE_RULES) expect(levelOf(config, rule)).toBe(0);
	});

	it('the commit check remembers the files that did not change', () => {
		expect(scripts.lint).toMatch(/prettier --check \. .*--cache/);
		expect(scripts.lint).toMatch(/eslint \. .*--cache --cache-strategy content/);
		expect(scripts['verify:commit']).toContain('bun run lint');
	});

	it.each(SVELTE_FILES)('%s keeps its type rules in `lint:types`', async (file) => {
		expect(scripts['lint:types']).toContain('--config eslint.types.config.js');
		const config = await configFor(file, 'eslint.types.config.js');
		expect(parserOptionsOf(config).projectService).toBe(true);
		for (const rule of TYPE_RULES) expect(levelOf(config, rule)).toBe(2);
	});
});
