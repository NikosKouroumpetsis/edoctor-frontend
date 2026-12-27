import { describe, expect, it } from 'vitest';
import { readDescriptionText, toDescriptionText } from '.';

/* Wave 7.2 · screen 151: the description as a field holds it and as the page draws it. */
describe('a description as plain text', () => {
	it('opens with an empty line between its paragraphs and reads back the same ones', () => {
		const paragraphs = ['Καρδιολόγος στην Κηφισιά.', 'Δέχομαι ενήλικες.'];
		expect(toDescriptionText(paragraphs)).toBe('Καρδιολόγος στην Κηφισιά.\n\nΔέχομαι ενήλικες.');
		expect(readDescriptionText(toDescriptionText(paragraphs))).toEqual(paragraphs);
	});

	it('every line with words is a paragraph, whatever the line ends and the spaces around it', () => {
		expect(readDescriptionText('  Μία.\r\nΔύο.  \n\n\n   \nΤρία.')).toEqual([
			'Μία.',
			'Δύο.',
			'Τρία.'
		]);
		expect(readDescriptionText(' \n ')).toEqual([]);
	});

	it('🔴 U-65.6: a tag that was typed stays words', () => {
		expect(readDescriptionText('<b>Έντονα</b>')).toEqual(['<b>Έντονα</b>']);
	});
});
