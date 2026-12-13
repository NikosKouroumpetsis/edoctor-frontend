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

describe('routes/doctor/(dashboard)/till-settings/[...path] load (wave 6.1, D-W61-2H, screens 98 / 99)', () => {
	it('🔴 D-W61-2H: the list of «Ρυθμίσεις ταμείου» and «Στοιχεία επιχείρησης», read against the closed list', () => {
		expect(run('')).toEqual({ address: { section: null } });
		expect(run('business')).toEqual({ address: { section: 'business' } });
	});

	it('🔴 D-W61-39 / 3E: «Έδρα και ιατρεία», one office, the steps of «Νέο ιατρείο» and of an office’s address', () => {
		const id = '0193d000-0000-7000-8000-000000000100';
		expect(run('offices')).toEqual({ address: { section: 'offices', officeId: null, step: null } });
		expect(run(`offices/${id}`)).toEqual({
			address: { section: 'offices', officeId: id, step: null }
		});
		expect(run('offices/new/confirm')).toEqual({
			address: { section: 'offices', officeId: null, step: 'confirm' }
		});
		expect(run(`offices/${id}/address/search`)).toEqual({
			address: { section: 'offices', officeId: id, step: 'find' }
		});
	});

	it('🔴 D-W61-4E: «Σύνδεση με τον πάροχο» and its two forms', () => {
		expect(run('provider')).toEqual({ address: { section: 'provider', form: null } });
		expect(run('provider/connection')).toEqual({
			address: { section: 'provider', form: 'connection' }
		});
		expect(run('provider/registry')).toEqual({
			address: { section: 'provider', form: 'registry' }
		});
	});

	it('🔴 D-W61-59: «Σειρές παραστατικών» — its office rides in the search, never in the path', () => {
		// Widened by D-W61-69 (card w61-w6): the section names no page under it (`page: null`).
		expect(run('series')).toEqual({ address: { section: 'series', page: null } });
	});

	it('🔴 D-W61-69: «Νέα σειρά», one series and each of its two taxes', () => {
		const id = '0193d000-0000-7000-8000-000000000100';
		expect(run('series/new')).toEqual({ address: { section: 'series', page: { kind: 'new' } } });
		expect(run(`series/${id}`)).toEqual({
			address: { section: 'series', page: { kind: 'series', seriesId: id, tax: null } }
		});
		expect(run(`series/${id}/taxes/withholding`)).toEqual({
			address: { section: 'series', page: { kind: 'series', seriesId: id, tax: 'withholding' } }
		});
		expect(run(`series/${id}/taxes/fee`)).toEqual({
			address: { section: 'series', page: { kind: 'series', seriesId: id, tax: 'fee' } }
		});
	});

	// Widened by D-W61-87 (card w61-w8): the section names no page (`page: null`); «Νέο είδος» and one item are its pages.
	it('🔴 D-W61-78 · D-W61-87: «Είδη και τιμές», «Νέο είδος» and one item (a server id) — nothing in their path but their words', () => {
		const id = '0193d000-0000-7000-8000-000000000100';
		expect(run('items')).toEqual({ address: { section: 'items', page: null } });
		expect(run('items/new')).toEqual({ address: { section: 'items', page: { kind: 'new' } } });
		expect(run(`items/${id}`)).toEqual({
			address: { section: 'items', page: { kind: 'item', itemId: id } }
		});
	});

	it('🔴 D-W61-93: «Από τις υπηρεσίες μου» — its words under «Είδη και τιμές», nothing else', () => {
		expect(run('items/from-services')).toEqual({
			address: { section: 'items', page: { kind: 'from-services' } }
		});
	});

	it('🔴 D-W62-14 (card w62-w1, screen 120): «Τρόποι πληρωμής» — its office rides in the search, never in the path', () => {
		expect(run('pay')).toEqual({ address: { section: 'pay' } });
	});

	// Widened by D-W62-38 (card w62-w3): the section names no WebECR page under it (`page: null`).
	it('🔴 D-W62-2D (card w62-w2, screen 121): «Τερματικά καρτών» — its office rides in the search, never in the path', () => {
		expect(run('terminals')).toEqual({ address: { section: 'terminals', page: null } });
	});

	// Widened by D-W63-25 (card w63-w2): the section names no device (`stationId: null`); one device's page under it.
	it('🔴 D-W63-11 (card w63-w1, screen 124): «Συσκευές και εκτυπωτές» — its office rides in the search, never in the path', () => {
		expect(run('devices')).toEqual({ address: { section: 'devices', stationId: null } });
		const id = '0193d000-0000-7000-8000-000000000100';
		expect(run(`devices/${id}`)).toEqual({ address: { section: 'devices', stationId: id } });
	});

	it('🔴 D-W63-40 (card w63-w4, screen 127): «Εμφάνιση απόδειξης» — its office rides in the search, never in the path', () => {
		expect(run('look')).toEqual({ address: { section: 'look' } });
	});

	it('🔴 D-W63-58 (card w63-w5, screen 128): «Αποστολή με email και SMS» — the doctor’s, nothing in its path', () => {
		expect(run('delivery')).toEqual({ address: { section: 'delivery' } });
	});

	it('🔴 D-W62-38 (card w62-w3, screen 122): «Νέο τερματικό WebECR», one terminal (a server id) and its «Ενεργοποίηση» / «Διόρθωση στοιχείων» — nothing in their path but their words', () => {
		const id = '0193d000-0000-7000-8000-000000000100';
		expect(run('terminals/webecr/new')).toEqual({
			address: { section: 'terminals', page: { kind: 'new' } }
		});
		expect(run(`terminals/webecr/${id}`)).toEqual({
			address: { section: 'terminals', page: { kind: 'terminal', terminalId: id, step: null } }
		});
		expect(run(`terminals/webecr/${id}/activate`)).toEqual({
			address: {
				section: 'terminals',
				page: { kind: 'terminal', terminalId: id, step: 'activate' }
			}
		});
		expect(run(`terminals/webecr/${id}/correct`)).toEqual({
			address: { section: 'terminals', page: { kind: 'terminal', terminalId: id, step: 'correct' } }
		});
	});

	it('🔴 D-W61-2H · D-W61-08 / U-65.6 (negative): anything out of the closed list is a 404 — a section without its screen yet, a look-alike, another case, a slash more, a page under it', () => {
		// Widened by D-W61-39 (card w61-w3): `offices` has its screen now; an unknown office's shape, a page it lacks stay out.
		// Widened by D-W61-4E (card w61-w4): `provider` has its screen now; a form it lacks, a level more, another case stay out.
		// Widened by D-W61-59 (card w61-w5): `series` has its screen now; a word or an id under it, another case stay out.
		// Widened by D-W61-69 (card w61-w6): a series' id has its page now (screen 103, it left this list); a word, a page a
		// series has not, another case and a level more stay out.
		// Widened by D-W61-78 (card w61-w7): `items` has its screen now; a look-alike, a word or an id under it, another case
		// stay out.
		// Widened by D-W61-87 (card w61-w8): `items/new` and an item's id have their page now (screen 105, they left this
		// list); a word, another case, a slash or a level more stay out.
		for (const path of [
			'series/x',
			'series/new/x',
			'series/New',
			'series/0193d000-0000-7000-8000-000000000100/taxes',
			'series/0193d000-0000-7000-8000-000000000100/taxes/vat',
			'series/0193d000-0000-7000-8000-000000000100/taxes/fee/x',
			'series/0193d000-0000-7000-8000-000000000100/x',
			'series/',
			'Series',
			'seriesx',
			'offices/x',
			'offices/0193d000-0000-7000-8000-000000000100/photos',
			'offices/new/x',
			'provider/x',
			'provider/gsis',
			'provider/connection/x',
			'provider/Registry',
			'providerx',
			'itemsx',
			'items/',
			'items/x',
			'items/New',
			'items/new/x',
			'items/0193d000-0000-7000-8000-000000000100/x',
			'items/0193d000-0000-7000-8000-000000000100/',
			'Items',
			// Widened by D-W61-93 (card w61-w9): `items/from-services` has its page now; its look-alikes stay out.
			'items/from-services/',
			'items/from-services/x',
			'items/From-services',
			'items/fromservices',
			// Widened by D-W62-14 (card w62-w1): `pay` has its page now (screen 120); its look-alikes stay out.
			'payx',
			'Pay',
			'pay/',
			'pay/x',
			'pay/0193d000-0000-7000-8000-000000000100',
			// Widened by D-W62-2D (card w62-w2): `terminals` has its page now (screen 121, it left this list); its look-alikes
			// and a word under it (122's pages join with their screen) stay out.
			'terminalsx',
			'Terminals',
			'terminals/',
			'terminals/x',
			'terminals/webecr',
			'terminals/0193d000-0000-7000-8000-000000000100',
			// Widened by D-W62-38 (card w62-w3): 122's pages have their page now (`webecr/new`, `webecr/<id>[/activate|/correct]`
			// left this list); a word alone, another case, a word in an id's place, a step it lacks and a level more stay out.
			'terminals/webecr/',
			'terminals/WebECR/new',
			'terminals/webecr/new/x',
			'terminals/webecr/x',
			'terminals/webecr/0193d000-0000-7000-8000-000000000100/provision',
			'terminals/webecr/0193d000-0000-7000-8000-000000000100/activate/x',
			// Widened by D-W63-11 (card w63-w1): `devices` has its page now (screen 124); its look-alikes and a word under it
			// stay out. Rewrites «an id under it» by D-W63-25 (card w63-w2): an id is one device's page (screen 125); a word or
			// a level more under it stays out.
			'devicesx',
			'Devices',
			'devices/',
			'devices/x',
			'devices/new',
			'devices/0193d000-0000-7000-8000-000000000100/printers',
			// Widened by D-W63-40 (card w63-w4): `look` has its page now (screen 127); its look-alikes, a word or an id under it
			// stay out.
			'lookx',
			'Look',
			'look/',
			'look/x',
			'look/0193d000-0000-7000-8000-000000000100',
			// Widened by D-W63-58 (card w63-w5): `delivery` has its page now (screen 128); its look-alikes, a word or an id
			// under it stay out.
			'deliveryx',
			'Delivery',
			'delivery/',
			'delivery/x',
			'delivery/0193d000-0000-7000-8000-000000000100',
			'businessx',
			'Business',
			'business/',
			'business/x',
			'business/registry',
			'%3Cscript%3E',
			'../practice-settings'
		]) {
			expect(thrown(() => run(path)).status, path).toBe(404);
		}
	});
});
