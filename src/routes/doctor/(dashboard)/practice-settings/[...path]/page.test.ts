import { describe, expect, it } from 'vitest';
import { load } from './+page';

const run = (path: string) => load({ params: { path } } as never);

function thrown(call: () => unknown): { status?: number } {
	try {
		call();
	} catch (error) {
		return error as { status?: number };
	}
	return {};
}

describe('routes/doctor/(dashboard)/practice-settings/[...path] load (D-W53-21, screen 86)', () => {
	it('🔴 D-W53-21: the list of «Ρυθμίσεις ιατρείου», «Ιατρεία» and the three steps of «Νέο ιατρείο»', () => {
		expect(run('')).toEqual({ address: { section: null } });
		expect(run('offices')).toEqual({ address: { section: 'offices', step: null } });
		expect(run('offices/new')).toEqual({ address: { section: 'offices', step: 'find' } });
		expect(run('offices/new/confirm')).toEqual({
			address: { section: 'offices', step: 'confirm' }
		});
		expect(run('offices/new/pin')).toEqual({ address: { section: 'offices', step: 'pin' } });
	});

	// Card w53-w2 (D-W53-40, card §2): «an office before screen 87» is screen 87's page now; its look-alikes stay 404s.
	it('🔴 D-W53-40: one office (a server id) and its pages', () => {
		const id = '0193d000-0000-7000-8000-000000000087';
		expect(run(`offices/${id}`)).toEqual({
			address: { section: 'offices', step: null, officeId: id, page: null }
		});
		expect(run(`offices/${id}/address/pin`)).toEqual({
			address: {
				section: 'offices',
				step: null,
				officeId: id,
				page: { view: 'address', step: 'pin' }
			}
		});
		expect(run(`offices/${id}/payments`)).toEqual({
			address: { section: 'offices', step: null, officeId: id, page: { view: 'payments' } }
		});
	});

	it('🔴 D-W53-58 (screen 88): «Ασφαλιστικοί φορείς και ΕΟΠΥΥ»', () => {
		expect(run('insurers')).toEqual({ address: { section: 'insurers' } });
	});

	it('🔴 D-W53-59 / U-65.6 (negative): nothing under the insurers is an address — «Σε ποια ιατρεία;» is a window over the section; `insurers/<id>/offices`, a look-alike, a slash more are 404s', () => {
		for (const path of [
			'insurers/EOPYY/offices',
			'insurers/NN_ORANGE_CROSS/offices',
			'insurersx',
			'insurers/',
			'insurers/EOPYY',
			'insurers/eopyy/offices',
			'insurers/EOPYY/offices/x',
			'insurers/%3Cscript%3E/offices',
			'insurers/EOPYY/hours'
		]) {
			expect(thrown(() => run(path)).status, path).toBe(404);
		}
	});

	it('🔴 D-W53-21 · D-W53-40 / U-65.6 (negative): anything out of the closed list is a 404 — a section without its screen yet, a look-alike, an id that is not the server’s, a page of an office that does not exist', () => {
		// Card w53-w4 (D-W53-68): `hours` is screen 89 now — its addresses are read below.
		for (const path of [
			'calendar',
			'officesx',
			'offices/x',
			'offices/new/x',
			'offices/new/pin/x',
			'offices/0193d000-0000-7000-8000-00000000008',
			'offices/0193d000-0000-7000-8000-000000000087/hours',
			'offices/0193d000-0000-7000-8000-000000000087/photos/x/crop',
			'%3Cscript%3E'
		]) {
			expect(thrown(() => run(path)).status, path).toBe(404);
		}
	});

	it('🔴 D-W53-68 (screen 89): «Ώρες διαθεσιμότητας» of the main office, of one office, and each page under them', () => {
		const id = '0193d000-0000-7000-8000-000000000089';
		const vacation = '0199b053-0000-7000-8000-000000000089';
		expect(run('hours')).toEqual({ address: { section: 'hours', officeId: null, page: null } });
		expect(run(`hours/${id}`)).toEqual({
			address: { section: 'hours', officeId: id, page: null }
		});
		expect(run(`hours/${id}/day/sunday`)).toEqual({
			address: { section: 'hours', officeId: id, page: { view: 'day', weekday: 'sunday' } }
		});
		expect(run(`hours/${id}/date`)).toEqual({
			address: { section: 'hours', officeId: id, page: { view: 'date', date: null } }
		});
		expect(run(`hours/${id}/date/2026-12-31`)).toEqual({
			address: { section: 'hours', officeId: id, page: { view: 'date', date: '2026-12-31' } }
		});
		expect(run(`hours/${id}/vacation/${vacation}`)).toEqual({
			address: { section: 'hours', officeId: id, page: { view: 'vacation', vacationId: vacation } }
		});
		expect(run(`hours/${id}/step`)).toEqual({
			address: { section: 'hours', officeId: id, page: { view: 'step' } }
		});
		expect(run(`hours/${id}/period`)).toEqual({
			address: { section: 'hours', officeId: id, page: { view: 'period' } }
		});
	});

	it('🔴 D-W53-68 / U-65.6 (negative): the hours are a closed list — a look-alike, a word in an id’s place, a day the week or the calendar lacks, a page they do not have, a slash more are 404s', () => {
		const id = '0193d000-0000-7000-8000-000000000089';
		for (const path of [
			'hoursx',
			'hours/',
			'hours/x',
			'hours/step',
			`hours/${id}/`,
			`hours/${id}/day/funday`,
			`hours/${id}/date/2026-02-30`,
			`hours/${id}/vacation/x`,
			`hours/${id}/week`,
			`hours/${id}/period/x`,
			`hours/${id}/%3Cscript%3E`
		]) {
			expect(thrown(() => run(path)).status, path).toBe(404);
		}
	});

	it('🔴 D-W53-84: `?from=calendar` with the calendar’s view, day and office is the hours’ way back to «Ημερολόγιο»; any other search is none', () => {
		const OFFICE = '0193d000-0000-7000-8000-000000000089';
		const withUrl = (path: string, search: string) =>
			load({
				params: { path },
				url: new URL(`http://localhost/doctor/practice-settings/${path}${search}`)
			} as never);
		expect(withUrl('hours', '?from=calendar&view=week&date=2026-11-16')).toEqual({
			address: { section: 'hours', officeId: null, page: null },
			calendar: { view: 'week', date: '2026-11-16', officeId: null }
		});
		expect(withUrl(`hours/${OFFICE}/date/2026-11-20`, '?from=calendar&date=2026-11-20')).toEqual({
			address: {
				section: 'hours',
				officeId: OFFICE,
				page: { view: 'date', date: '2026-11-20' }
			},
			calendar: { view: 'month', date: '2026-11-20', officeId: null }
		});
		// 🔴 D-W53-85.9: a page of the hub the calendar opened keeps it, its way back the hub (`hub`).
		expect(
			withUrl(`hours/${OFFICE}/day/monday`, '?from=calendar&date=2026-11-20&back=hours')
		).toEqual({
			address: {
				section: 'hours',
				officeId: OFFICE,
				page: { view: 'day', weekday: 'monday' }
			},
			calendar: { view: 'month', date: '2026-11-20', officeId: null, hub: true }
		});
		for (const search of ['', '?from=today', '?view=week', '?from=Calendar', '?back=hours']) {
			expect(withUrl('hours', search), search).toEqual({
				address: { section: 'hours', officeId: null, page: null }
			});
		}
	});

	it('🔴 D-W53-90 (screen 91): «Ρυθμίσεις κρατήσεων» and the page of each of its four rules', () => {
		expect(run('booking')).toEqual({ address: { section: 'booking', rule: null } });
		for (const rule of ['mode', 'cancellation', 'notice', 'horizon'] as const) {
			expect(run(`booking/${rule}`)).toEqual({ address: { section: 'booking', rule } });
		}
	});

	it('🔴 D-W53-90 / U-65.6 (negative): the rules are a closed list — a look-alike, a rule it does not have, a rule in another case, a slash or a level more are 404s', () => {
		for (const path of [
			'bookingx',
			'booking/',
			'booking/x',
			'booking/Mode',
			'booking/phone',
			'booking/sms',
			'booking/mode/',
			'booking/mode/0193d000-0000-7000-8000-000000000091',
			'booking/cancellation/x',
			'booking/%3Cscript%3E'
		]) {
			expect(thrown(() => run(path)).status, path).toBe(404);
		}
	});

	it('🔴 D-W53-100.1 (screen 92): «Σύνδεση ημερολογίου» and the two pages of each connection — opened at their own address, never empty', () => {
		expect(run('calendar-sync')).toEqual({ address: { section: 'calendar-sync', choice: null } });
		for (const provider of ['google', 'microsoft'] as const) {
			for (const page of ['read', 'write'] as const) {
				expect(run(`calendar-sync/${provider}/${page}`)).toEqual({
					address: { section: 'calendar-sync', choice: { provider, page } }
				});
			}
		}
	});

	it('🔴 D-W53-100.1 / U-65.6 (negative): the pages of a connection are a closed list — a look-alike, a provider alone, one out of the list, another case, a page it does not have, a level more are 404s', () => {
		for (const path of [
			'calendar-syncx',
			'calendar-sync/',
			'calendar-sync/google',
			'calendar-sync/apple/read',
			'calendar-sync/Google/read',
			'calendar-sync/google/Write',
			'calendar-sync/google/both',
			'calendar-sync/google/read/x',
			'calendar-sync/microsoft/read/',
			'calendar-sync/%3Cscript%3E/read'
		]) {
			expect(thrown(() => run(path)).status, path).toBe(404);
		}
	});

	it('🔴 D-W53-100.3: on the hub alone, the return from the provider’s consent page — what its closed lists say, words out of them `outcome: null` (still taken out of the address); none — no return; a page of the choice reads none', () => {
		const withUrl = (path: string, search: string) =>
			load({
				params: { path },
				url: new URL(`http://localhost/doctor/practice-settings/${path}${search}`)
			} as never);
		expect(withUrl('calendar-sync', '?code=CONNECTED&provider=GOOGLE')).toEqual({
			address: { section: 'calendar-sync', choice: null },
			calendarSyncReturn: { outcome: { code: 'CONNECTED', provider: 'google' } }
		});
		expect(withUrl('calendar-sync', '?code=EXCHANGE_FAILED&provider=MICROSOFT')).toEqual({
			address: { section: 'calendar-sync', choice: null },
			calendarSyncReturn: { outcome: { code: 'EXCHANGE_FAILED', provider: 'microsoft' } }
		});
		expect(withUrl('calendar-sync', '?code=<b>x</b>&provider=GOOGLE')).toEqual({
			address: { section: 'calendar-sync', choice: null },
			calendarSyncReturn: { outcome: null }
		});
		expect(withUrl('calendar-sync', '')).toEqual({
			address: { section: 'calendar-sync', choice: null }
		});
		expect(withUrl('calendar-sync/google/read', '?code=CONNECTED&provider=GOOGLE')).toEqual({
			address: { section: 'calendar-sync', choice: { provider: 'google', page: 'read' } }
		});
		expect(withUrl('booking', '?code=CONNECTED&provider=GOOGLE')).toEqual({
			address: { section: 'booking', rule: null }
		});
	});

	it('🔴 D-W53-90: `?from=booking` is the hours’ way back to «Ρυθμίσεις κρατήσεων»; any other `from` is none, and the calendar’s way stays its own', () => {
		const withUrl = (path: string, search: string) =>
			load({
				params: { path },
				url: new URL(`http://localhost/doctor/practice-settings/${path}${search}`)
			} as never);
		expect(withUrl('hours', '?from=booking')).toEqual({
			address: { section: 'hours', officeId: null, page: null },
			fromBooking: true
		});
		for (const search of ['', '?from=Booking', '?from=booking-x', '?back=booking']) {
			expect(withUrl('hours', search), search).toEqual({
				address: { section: 'hours', officeId: null, page: null }
			});
		}
		expect(withUrl('hours', '?from=calendar')).toEqual({
			address: { section: 'hours', officeId: null, page: null },
			calendar: { view: 'month', date: null, officeId: null }
		});
	});

	it('🔴 D-W53-104.1 (screen 93): «Ειδοποιήσεις και SMS» and its «Ιστορικό SMS» — opened at their own address, never empty; the address carries nothing else', () => {
		expect(run('notifications')).toEqual({ address: { section: 'notifications', page: null } });
		expect(run('notifications/history')).toEqual({
			address: { section: 'notifications', page: 'history' }
		});
		// A search of another section's says nothing here (no way back of the hours, no return of a provider).
		const withUrl = (path: string, search: string) =>
			load({
				params: { path },
				url: new URL(`https://edoctor.test/doctor/practice-settings/${path}${search}`)
			} as never);
		expect(withUrl('notifications', '?code=CONNECTED&provider=GOOGLE')).toEqual({
			address: { section: 'notifications', page: null }
		});
		expect(withUrl('notifications/history', '?cursor=abc&limit=100')).toEqual({
			address: { section: 'notifications', page: 'history' }
		});
	});

	it('🔴 D-W53-104.1 / U-65.6 (negative): the pages of «Ειδοποιήσεις και SMS» are a closed list — a look-alike, a page it does not have, another case, a level more are 404s', () => {
		for (const path of [
			'notificationsx',
			'notifications/',
			'notifications/History',
			'notifications/ledger',
			'notifications/history/',
			'notifications/history/2026-11',
			'notifications/%3Cscript%3E',
			'sms',
			'sms/history'
		]) {
			expect(thrown(() => run(path)).status, path).toBe(404);
		}
	});

	it('🔴 D-W53-108.1 (screen 94): «Λογαριασμός γιατρού» and its three pages — opened at their own address, never empty; the address carries nothing else', () => {
		expect(run('account')).toEqual({ address: { section: 'account', page: null } });
		for (const page of ['licences', 'email', 'insurance'] as const) {
			expect(run(`account/${page}`)).toEqual({ address: { section: 'account', page } });
		}
		const withUrl = (path: string, search: string) =>
			load({
				params: { path },
				url: new URL(`https://edoctor.test/doctor/practice-settings/${path}${search}`)
			} as never);
		// A search of another section's says nothing here (no return of a provider).
		expect(withUrl('account', '?code=CONNECTED&provider=GOOGLE')).toEqual({
			address: { section: 'account', page: null }
		});
	});

	it('🔴 D-W53-108.1 / U-65.6 (negative): the pages of «Λογαριασμός γιατρού» are a closed list — a look-alike, a page it does not have, another case, a level more are 404s', () => {
		for (const path of [
			'accountx',
			'account/',
			'account/Email',
			'account/terms',
			'account/email/code',
			'account/insurance/contract',
			'account/%3Cscript%3E',
			'licences'
		]) {
			expect(thrown(() => run(path)).status, path).toBe(404);
		}
	});
});
