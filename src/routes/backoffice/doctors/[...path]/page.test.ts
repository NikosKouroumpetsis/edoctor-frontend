import { describe, expect, it } from 'vitest';
import { load } from './+page';

/* Wave 7.2 · the one route of the doctors: the closed list of its addresses, and a 404 for anything else. */

const ID = '0193d000-0000-7000-8000-0000000000d1';
const LICENSE = '0193d000-0000-7000-8000-0000000000e1';

const run = (path: string, search = '') =>
	load({
		params: { path },
		url: new URL(`https://site.example/backoffice/doctors/${path}${search}`)
	} as never) as { address: Record<string, unknown> };

function statusOf(call: () => unknown): number | undefined {
	try {
		call();
	} catch (error) {
		return (error as { status?: number }).status;
	}
	return undefined;
}

describe('routes/backoffice/doctors/[...path] load (screens 145 to 149)', () => {
	it('the list with its choice and its words, in every page opened from it', () => {
		expect(run('', '?view=expiring&q=%CE%B1%CE%BB%CE%B5').address).toEqual({
			view: 'list',
			list: { filter: 'expiring', q: 'αλε' }
		});
		expect(run(ID, '?view=waiting').address).toEqual({
			view: 'doctor',
			doctorId: ID,
			list: { filter: 'waiting', q: '' }
		});
	});

	it('the pages under the card: the licences, a new one, a change, the SMS, a new package', () => {
		expect(run(`${ID}/licenses`).address.view).toBe('licenses');
		expect(run(`${ID}/licenses/new`, '?for=both').address).toMatchObject({
			view: 'new-license',
			target: 'both'
		});
		expect(run(`${ID}/licenses/${LICENSE}/change`).address).toMatchObject({
			view: 'change-license',
			licenseId: LICENSE
		});
		expect(run(`${ID}/sms`).address.view).toBe('sms');
		expect(run(`${ID}/sms/new`).address.view).toBe('new-sms');
	});

	it('a choice the list does not have reads as none', () => {
		expect(run('', '?view=<script>').address).toMatchObject({ list: { filter: 'all' } });
	});

	it('«Νέα εγγραφή γιατρού», with the list beside it as it was', () => {
		expect(run('new', '?view=waiting').address).toEqual({
			view: 'new-doctor',
			list: { filter: 'waiting', q: '' }
		});
	});

	it.each(['1', 'new/x', `${ID}/edit`, `${ID}/licenses/new/x`, `${ID}/sms/${LICENSE}`, `${ID}/`])(
		'404 for %s',
		(path) => {
			expect(statusOf(() => run(path))).toBe(404);
		}
	);
});
