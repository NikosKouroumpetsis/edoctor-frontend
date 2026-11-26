import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { projectRoot, readSourceFiles, stripComments, type SourceFile } from './source-scan';

/**
 * 🔴 D-W53-85.1 (screen 90, wave 5.3): Tailwind v4 writes a variable of the `@theme` only where CSS reads it — a
 * utility, a rule of `layout.css` — never for a `style` alone. A theme variable read only in a `style` does not exist
 * (the calendar's columns stood 0 high), so a component reads it through a utility of `layout.css` (`h-calendar-week`)
 * and passes its own numbers as its own properties (`style:--calendar-hours`). A name built at run time is never known.
 */
const THEME_FILES = ['src/generated/design-tokens.css', 'src/routes/layout.css'];

type Finding = { at: string; name: string };

/** The `@theme` blocks of a stylesheet (`@theme`, `@theme inline` …), braces matched, and the rest of it. */
function splitTheme(css: string): { theme: string; rest: string } {
	let theme = '';
	let rest = '';
	let index = 0;
	for (const match of css.matchAll(/@theme\b[^{]*\{/g)) {
		const start = match.index ?? 0;
		if (start < index) continue;
		let depth = 0;
		let end = start + match[0].length - 1;
		for (; end < css.length; end += 1) {
			if (css[end] === '{') depth += 1;
			if (css[end] === '}' && --depth === 0) break;
		}
		rest += css.slice(index, start);
		theme += css.slice(start, end + 1);
		index = end + 1;
	}
	return { theme, rest: rest + css.slice(index) };
}

/** The namespaces of the theme (`spacing`, `color`, `text` …) and every variable CSS reads outside it. */
function themeOf(stylesheets: string[]): { namespaces: Set<string>; read: Set<string> } {
	const namespaces = new Set<string>();
	const read = new Set<string>();
	for (const css of stylesheets.map(stripComments)) {
		const { theme, rest } = splitTheme(css);
		for (const match of theme.matchAll(/(?:^|[\s;{])--([a-z]+)[\w-]*(?:-\*)?\s*:/g))
			namespaces.add(match[1]);
		for (const match of rest.matchAll(/var\(\s*(--[\w-]+)/g)) read.add(match[1]);
	}
	return { namespaces, read };
}

/**
 * Every `var(--…)` of a component or a script that is not a class's arbitrary value (`grid-cols-[…var(--…)…]`, which
 * Tailwind reads) and names a theme variable no CSS reads — or a name built at run time — as `path:line --name`.
 */
function findStyleThemeVars(
	files: SourceFile[],
	theme: { namespaces: Set<string>; read: Set<string> }
): Finding[] {
	const findings: Finding[] = [];
	for (const { path, text } of files) {
		if (!path.endsWith('.svelte') && !path.endsWith('.ts')) continue;
		for (const match of text.matchAll(/var\(\s*(--[\w-]*(\$\{)?)/g)) {
			const at = match.index ?? 0;
			const token = /[^\s'"`{}]*$/.exec(text.slice(0, at))?.[0] ?? '';
			if (token.includes('[')) continue;
			const name = match[1];
			const built = match[2] !== undefined;
			const namespace = /^--([a-z]+)/.exec(name)?.[1] ?? '';
			const themed = namespace === '' || theme.namespaces.has(namespace);
			if (!themed) continue;
			if (!built && theme.read.has(name)) continue;
			findings.push({ at: `${path}:${text.slice(0, at).split('\n').length}`, name });
		}
	}
	return findings;
}

const read = (path: string) => readFileSync(join(projectRoot, path), 'utf8');
const projectTheme = () =>
	themeOf([
		...THEME_FILES.map(read),
		...readSourceFiles()
			.filter((file) => file.path.endsWith('.css') && !THEME_FILES.includes(file.path))
			.map((file) => file.text)
	]);
const fixture = (text: string, path = 'src/modules/x/ui/grid.svelte'): SourceFile[] => [
	{ path, text: stripComments(text) }
];
const PLANTED_THEME = themeOf([
	`@theme { --spacing: 4px; --spacing-calendar-hour: 52px; --spacing-row: 64px; --color-accent: red; }
@utility h-row { height: var(--spacing-row); }`
]);

describe('theme variables read in a `style` (D-W53-85.1)', () => {
	it('🔴 D-W53-85.1 (planted): reports a theme variable read only in a `style` — written, built at run time, in a script — and no other', () => {
		const text = `<script lang="ts">
	const height = \`height: calc(var(--spacing-\${week ? 'calendar-hour' : 'calendar-hour-lg'}) * 3)\`;
	const tint = 'color: var(--color-accent)';
</script>
<div style="height: calc(var(--spacing-calendar-hour) * 13)"></div>
<div style:height={\`var(--spacing-calendar-hour)\`}></div>
<div style={height}></div>
<div style="height: var(--spacing-row)"></div>
<div class="grid grid-cols-[minmax(0,var(--spacing-calendar-hour))_1fr]"></div>
<div class="h-calendar-week" style:--calendar-hours={13} style="top: var(--calendar-hours)"></div>
<p style="color: var(--background)"></p>`;
		expect(findStyleThemeVars(fixture(text), PLANTED_THEME)).toEqual([
			{ at: 'src/modules/x/ui/grid.svelte:2', name: '--spacing-${' },
			{ at: 'src/modules/x/ui/grid.svelte:3', name: '--color-accent' },
			{ at: 'src/modules/x/ui/grid.svelte:5', name: '--spacing-calendar-hour' },
			{ at: 'src/modules/x/ui/grid.svelte:6', name: '--spacing-calendar-hour' }
		]);
		expect(
			findStyleThemeVars(fixture('const x = `var(--${name})`;', 'src/lib/x.ts'), PLANTED_THEME)
		).toEqual([{ at: 'src/lib/x.ts:1', name: '--${' }]);
	});

	it('🔴 D-W53-85.1: the theme’s namespaces and the variables CSS reads come from the project’s stylesheets', () => {
		const theme = projectTheme();
		expect([...theme.namespaces]).toEqual(expect.arrayContaining(['spacing', 'color', 'text']));
		expect([...theme.read]).toEqual(
			expect.arrayContaining(['--spacing-calendar-hour', '--spacing-calendar-hour-lg'])
		);
	});

	it('🔴 D-W53-85.1: no component reads a theme variable in a `style` alone', () => {
		expect(findStyleThemeVars(readSourceFiles(), projectTheme())).toEqual([]);
	});

	it('🔴 D-W53-85.1: the calendar’s columns are as many hours high as the grid draws, an hour of the theme’s 52 or 84', () => {
		const layout = stripComments(read('src/routes/layout.css'));
		const utility = (name: string) =>
			(new RegExp(`@utility ${name} \\{([\\s\\S]*?)\\n\\}`, 'u').exec(layout)?.[1] ?? '').replace(
				/\s+/gu,
				' '
			);
		expect(utility('h-calendar-week')).toContain(
			'height: calc(var(--spacing-calendar-hour) * var(--calendar-hours));'
		);
		expect(utility('h-calendar-day')).toContain(
			'height: calc(var(--spacing-calendar-hour-lg) * var(--calendar-hours));'
		);
		const tokens = read('src/generated/design-tokens.css');
		expect(tokens).toMatch(/--spacing-calendar-hour: 52px;/u);
		expect(tokens).toMatch(/--spacing-calendar-hour-lg: 84px;/u);
	});
});
