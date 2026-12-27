import { describe, expect, it } from 'vitest';
import { load } from './+page';

const ID = '0193f000-0000-7000-8000-000000000c01';

const run = (path: string, search = '') =>
	load({
		params: { path },
		url: new URL(`https://edoctor.test/backoffice/history${search}`)
	} as never);

function thrown(call: () => unknown): { status?: number } {
	try {
		call();
	} catch (error) {
		return error as { status?: number };
	}
	return {};
}

describe('routes/backoffice/history/[...path] load (screen 143)', () => {
	it('the list with its kind and its words, and one action with the list it was opened from', () => {
		expect(run('')).toEqual({ address: { view: 'list', list: { kind: null, q: '' } } });
		expect(run('', '?kind=license&q=Αλεξίου')).toEqual({
			address: { view: 'list', list: { kind: 'LICENSE', q: 'Αλεξίου' } }
		});
		expect(run(ID, '?kind=team')).toEqual({
			address: { view: 'entry', entryId: ID, list: { kind: 'TEAM', q: '' } }
		});
	});

	it('U-65.6 (negative): a kind out of the closed words reads as every kind', () => {
		expect(run('', '?kind=%3Cscript%3E')).toMatchObject({ address: { list: { kind: null } } });
	});

	it('U-65.6 (negative): anything out of the closed list is a 404', () => {
		for (const path of ['1', `${ID}/x`, `x/${ID}`, 'new', '%3Cscript%3E']) {
			expect(thrown(() => run(path)).status, path).toBe(404);
		}
	});
});
