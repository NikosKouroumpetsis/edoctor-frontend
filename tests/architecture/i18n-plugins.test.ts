// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { compile } from '@inlang/paraglide-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { projectRoot } from './source-scan';

const read = (path: string) => readFileSync(join(projectRoot, path), 'utf8');
const { modules, locales } = JSON.parse(read('project.inlang/settings.json')) as {
	modules: string[];
	locales: string[];
};
/** The names of a language's messages; `$schema` is the file's own, no text. */
const messagesOf = (locale: string) =>
	Object.keys(JSON.parse(read(`messages/${locale}.json`)) as object).filter(
		(name) => name !== '$schema'
	);

describe('the plugins of the texts’ compiler are files of this repository (`inlang-plugins/`)', () => {
	it('🔴 every module is a local file that exists, never an address', () => {
		expect(modules).toHaveLength(2);
		for (const path of modules) {
			expect(path).toMatch(/^\.\/inlang-plugins\/[\w.-]+\.js$/u);
			expect(existsSync(join(projectRoot, path)), path).toBe(true);
		}
	});

	it('🔴 git does not ignore them, so a clone and a build machine have them', () => {
		for (const path of modules) {
			const { status } = spawnSync('git', ['check-ignore', '--no-index', '--quiet', path], {
				cwd: projectRoot
			});
			expect(status, path).toBe(1);
		}
	});

	it('each is the published file, untouched: its SHA-256 is the one its README names', () => {
		const readme = read('inlang-plugins/README.md');
		for (const path of modules) {
			const sum = createHash('sha256').update(read(path)).digest('hex');
			const row = readme.split('\n').find((line) => line.includes(`\`${basename(path)}\``));
			expect(row, path).toContain(`\`${sum}\``);
		}
	});
});

describe('the compile needs no network', () => {
	const outdir = mkdtempSync(join(tmpdir(), 'paraglide-'));
	afterEach(() => {
		vi.unstubAllGlobals();
		rmSync(outdir, { recursive: true, force: true });
	});

	it('🔴 without one it writes every message of the catalogues (it once wrote none, and exited 0)', async () => {
		vi.stubGlobal('fetch', () => Promise.reject(new Error('no network')));
		await compile({
			project: join(projectRoot, 'project.inlang'),
			outdir,
			outputStructure: 'message-modules'
		});
		const compiled = readdirSync(join(outdir, 'messages')).filter((file) => file !== '_index.js');
		for (const locale of locales) {
			expect(messagesOf(locale).length, locale).toBeGreaterThan(5_000);
			expect(compiled.length, locale).toBe(messagesOf(locale).length);
		}
	}, 60_000);
});
