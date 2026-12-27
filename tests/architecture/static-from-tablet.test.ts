import { describe, expect, it } from 'vitest';
import { readSourceFiles } from './source-scan';

/** A class list that lifts a sheet (`z-50`) over the page below 744 and puts it back in the page's flow from there. */
const CLASS_LIST = /(["'`])([^"'`]*\btablet:static\b[^"'`]*)\1/gu;

const keepsItsLayer = (classes: string) =>
	/(?:^|\s)z-50\b/u.test(classes) && !/\btablet:z-/u.test(classes);

const liftedOverTheBar = (files: { path: string; text: string }[]) =>
	files
		.filter(({ text }) => [...text.matchAll(CLASS_LIST)].some(([, , list]) => keepsItsLayer(list)))
		.map(({ path }) => path);

describe('a sheet of the phone that is a card from 744 (wave 7.1, live check 26/12)', () => {
	it('🔴 gives its layer back with its place: in a flex box a static card with a `z-50` slides over the site’s bar', () => {
		const files = readSourceFiles();
		expect(files.filter(({ text }) => /\btablet:static\b/u.test(text)).length).toBeGreaterThan(2);
		expect(liftedOverTheBar(files)).toEqual([]);
	});

	it('(negative) the old class list of the invitation is reported', () => {
		const text = (layer: string) => `<div class="fixed z-50 bg-card tablet:static ${layer}"></div>`;
		expect(
			liftedOverTheBar([
				{ path: 'old.svelte', text: text('tablet:w-full') },
				{ path: 'right.svelte', text: text('tablet:z-auto tablet:w-full') }
			])
		).toEqual(['old.svelte']);
	});
});
