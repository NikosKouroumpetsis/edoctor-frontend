import { describe, expect, it } from 'vitest';
import { load } from './+page';

const ID = '0193d000-0000-7000-8000-000000000090';
const OFFICE = '0193d000-0000-7000-8000-0000000000f1';

const run = (path: string, search = '') =>
	load({
		params: { path },
		url: new URL(`http://localhost/doctor/calendar/${path}${search}`)
	} as never);

function thrown(call: () => unknown): { status?: number } {
	try {
		call();
	} catch (error) {
		return error as { status?: number };
	}
	return {};
}

describe('routes/doctor/(dashboard)/calendar/[...path] load (D-W53-82 / 84, screen 90)', () => {
	it('🔴 D-W53-82: `/doctor/calendar` is the calendar — the month of today for every office; its view, day and office from the address', () => {
		expect(run('')).toEqual({
			address: { view: 'calendar', state: { view: 'month', date: null, officeId: null } }
		});
		expect(run('', `?view=day&date=2026-11-16&office=${OFFICE}`)).toEqual({
			address: { view: 'calendar', state: { view: 'day', date: '2026-11-16', officeId: OFFICE } }
		});
	});

	it('🔴 D-W53-82 / 84: inside the tab — 72 at `new`, 68 at `<id>`, its steps at `<id>/<step>`', () => {
		expect(run('new', '?date=2026-11-20')).toEqual({
			address: { view: 'new', state: { view: 'month', date: '2026-11-20', officeId: null } }
		});
		expect(run(ID)).toMatchObject({
			address: { view: 'appointment', appointmentId: ID, step: null }
		});
		expect(run(`${ID}/correction`, '?view=week')).toMatchObject({
			address: { view: 'appointment', step: 'correction', state: { view: 'week' } }
		});
	});

	it('D-W53-82 / U-65.6 (negative): anything else is a 404 — a word, a slash, deeper, an id that is not the server’s, a very long value', () => {
		for (const path of [
			'month',
			'week',
			'new/x',
			`${ID}/move`,
			`${ID}/time/x`,
			`${ID}/`,
			'0193d000-0000-7000-8000-00000000009z',
			'/',
			'../menu',
			'<script>',
			'a'.repeat(4096)
		]) {
			expect(
				thrown(() => run(path)),
				path.slice(0, 40)
			).toMatchObject({ status: 404 });
		}
	});
});
