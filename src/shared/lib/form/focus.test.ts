import { afterEach, describe, expect, it } from 'vitest';
import { focusFirstInvalid } from '.';

afterEach(() => {
	document.body.innerHTML = '';
});

describe('shared::lib::form::focusFirstInvalid', () => {
	it('takes the focus to the first field marked wrong, in the page’s order', async () => {
		document.body.innerHTML =
			'<form><input id="a" /><input id="b" aria-invalid="true" /><textarea id="c" aria-invalid="true"></textarea></form>';
		await focusFirstInvalid(document.querySelector('form'));
		expect(document.activeElement?.id).toBe('b');
	});

	it('(negative) with none marked, or no form, the focus stays where it is', async () => {
		document.body.innerHTML = '<form><input id="a" /><input id="b" aria-invalid="false" /></form>';
		document.getElementById('a')?.focus();
		await focusFirstInvalid(document.querySelector('form'));
		await focusFirstInvalid(null);
		expect(document.activeElement?.id).toBe('a');
	});
});
