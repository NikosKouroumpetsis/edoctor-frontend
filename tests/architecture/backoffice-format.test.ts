import { describe, expect, it } from 'vitest';
import { readSourceFiles, stripComments, type SourceFile } from './source-scan';

/**
 * 🔴 Wave 7 (rev-web m10): the backoffice writes a day, an hour, an amount and a count in ONE place, `lib/format` — three
 * copies of «10/1/2027» had told two last days of the same licence. Nothing else of it formats: no `Intl`, no locale string,
 * no shared formatter of its own choice, no look of a date.
 */
const HOME = 'src/modules/backoffice/lib/format/';
const FORMATS =
	/\bIntl\.|\.toLocale(?:Date|Time)?String\(|\bformat(?:Euro|Decimal|Clock)\b|\bappointmentDaysAway\b|\b(?:month|weekday):\s*(?:locale\b|'(?:numeric|short|long)')/gu;

function formatFindings(files: SourceFile[]): string[] {
	return files
		.filter(({ path }) => /^src\/(?:modules|screens|routes)\/backoffice\//u.test(path))
		.filter(({ path }) => !path.startsWith(HOME) && !path.endsWith('.sample.ts'))
		.flatMap((file) =>
			[...file.text.matchAll(FORMATS)].map(
				(match) =>
					`${file.path}:${file.text.slice(0, match.index).split('\n').length} ${match[0].trim()}`
			)
		);
}

describe('the backoffice’s one source of days and amounts (wave 7, rev-web m10)', () => {
	it('no page, no lib and no read of the backoffice formats a day or an amount by itself', () => {
		const files = readSourceFiles();
		expect(files.some(({ path }) => path === `${HOME}when.ts`)).toBe(true);
		expect(formatFindings(files)).toEqual([]);
	});

	it('(negative) a copy is reported, in a lib or in a component; the source itself and other modules are not', () => {
		const planted = (path: string, text: string): SourceFile => ({
			path,
			text: stripComments(text)
		});
		const copy = "formatCalendarDay(day, locale, {\n\tday: 'numeric',\n\tmonth: 'long'\n});";
		expect(
			formatFindings([
				planted('src/modules/backoffice/lib/team/when.ts', copy),
				planted('src/modules/backoffice/ui/x/page/index.svelte', '{formatEuro(total, locale)}'),
				planted('src/modules/backoffice/lib/packages/index.ts', "new Intl.NumberFormat('el');"),
				planted(`${HOME}when.ts`, copy),
				planted('src/modules/till/lib/x/index.ts', copy)
			])
		).toEqual([
			"src/modules/backoffice/lib/team/when.ts:3 month: 'long'",
			'src/modules/backoffice/ui/x/page/index.svelte:1 formatEuro',
			'src/modules/backoffice/lib/packages/index.ts:1 Intl.'
		]);
	});
});
