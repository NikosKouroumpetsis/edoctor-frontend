import { describe, expect, it } from 'vitest';
import { readSourceFiles } from './source-scan';

const CLIENT = 'src/shared/query/query-client.ts';
/** `0` ends at once, `Infinity` sets no timer at all: neither holds the process. */
const HARMLESS: readonly string[] = ['0', 'Infinity'];

/** Every other `gcTime` written outside the site's one client, by file and value. */
function lastingGcTimes(files: readonly { path: string; text: string }[]): string[] {
	return files
		.filter(({ path }) => path !== CLIENT)
		.flatMap(({ path, text }) =>
			[...text.matchAll(/\bgcTime\s*:\s*([^,}\n]+)/gu)]
				.map((match) => match[1].trim())
				.filter((value) => !HARMLESS.includes(value))
				.map((value) => `${path}: ${value}`)
		);
}

describe('a page rendered on the server leaves no timer behind', () => {
	it('🔴 no query has a lasting `gcTime` of its own: it would beat the client’s and hold the process after a SIGTERM', () => {
		const files = readSourceFiles();
		expect(files.some(({ path }) => path === CLIENT)).toBe(true);
		expect(files.filter(({ text }) => /\bgcTime\s*:/u.test(text)).length).toBeGreaterThan(1);
		expect(lastingGcTimes(files)).toEqual([]);
	});

	it('(negative, planted) one that lasts is reported, `0` and `Infinity` are not', () => {
		const text =
			'a({ gcTime: 0, staleTime: 0 }); c({ gcTime: Infinity }); b({ gcTime: 10 * 60_000 });';
		expect(lastingGcTimes([{ path: 'planted.ts', text }])).toEqual(['planted.ts: 10 * 60_000']);
	});
});
