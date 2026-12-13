import { describe, expect, it } from 'vitest';
import type { TillSaleCart, TillSaleGoodsSeries } from '$modules/till/api/cart';
import {
	tillSaleBusinessWrite,
	tillSaleCustomerDone,
	tillSaleCustomerSearch,
	tillSalePatientGroups,
	tillSalePatientWrite
} from './index';

const target = (id: string, code: string, name: string): TillSaleGoodsSeries => ({
	id,
	code,
	name,
	myDataType: code === 'ΤΠΥ-Α' ? '2.1' : '11.2',
	nextNumber: 15
});
const TPY = target('s3', 'ΤΠΥ-Α', 'Τιμολόγιο παροχής υπηρεσιών');
const APY = target('s1', 'ΑΠΥ-Α', 'Απόδειξη παροχής υπηρεσιών');

const cart = (invoice: boolean, extra: Partial<TillSaleCart> = {}): TillSaleCart => ({
	id: 'c1',
	version: 4,
	officeId: 'o1',
	series: {
		...(invoice ? TPY : APY),
		name: (invoice ? TPY : APY).name ?? '',
		isInvoice: invoice,
		serviceOnly: true,
		goodsSeries: null,
		businessSeries: invoice ? null : TPY,
		privateSeries: invoice ? APY : null
	},
	customer: null,
	patient: null,
	appointment: null,
	lines: [],
	vatTable: [],
	totals: { netInCents: 0, vatInCents: 0, feeInCents: 0, taxInCents: 0, totalInCents: 0 },
	taxes: [],
	notes: null,
	blockers: [],
	accountBlocked: false,
	payment: {
		methods: [],
		smsMasked: null,
		smsSource: null,
		emailMasked: null,
		emailSource: null,
		sms: { available: true, refusal: null, unitsLeft: null },
		enabled: { sms: true, email: true }
	},
	...extra
});
const SOFIA = { kind: 'account' as const, id: 'p1' };

describe('🔴 screen 111 «Πελάτης» — the rules (wave 6.2, card w62-w10)', () => {
	it('D-W62-A8 · D-W62-A9 · U-65.6: the server is asked from three characters, without a hidden character, its spaces folded', () => {
		expect(tillSaleCustomerSearch('μα')).toBe('');
		expect(tillSaleCustomerSearch(' μ​α ')).toBe('');
		expect(tillSaleCustomerSearch('μαρ')).toBe('μαρ');
		expect(tillSaleCustomerSearch('  Φαρ   Αττ ')).toBe('Φαρ Αττ');
	});

	it('🔴 D-W62-AB: a patient or «Χωρίς όνομα» = ONE `PATCH`; on an invoice with the private series; the same choice nothing', () => {
		expect(tillSalePatientWrite(cart(false), SOFIA)).toEqual({ patient: SOFIA, seriesId: null });
		expect(tillSalePatientWrite(cart(false), null)).toBeNull();
		const linked = cart(false, {
			patient: { key: SOFIA, name: 'Σοφία Ρήγα', record: false, todayAt: null }
		});
		expect(tillSalePatientWrite(linked, SOFIA)).toBeNull();
		expect(tillSalePatientWrite(linked, null)).toEqual({ patient: null, seriesId: null });
		expect(tillSalePatientWrite(cart(true), null)).toEqual({ patient: null, seriesId: 's1' });
	});

	it('🔴 D-W62-AB: a business = ONE `PUT`; on a receipt with the invoice series (none ⇒ nothing); the invoice’s own business nothing', () => {
		const choice = { kind: 'trader' as const, traderId: 't1' };
		expect(tillSaleBusinessWrite(cart(false), choice)).toEqual({ choice, seriesId: 's3' });
		const noSeries = cart(false);
		if (noSeries.series) noSeries.series.businessSeries = null;
		expect(tillSaleBusinessWrite(noSeries, choice)).toBeNull();
		const held = cart(true, {
			customer: {
				kind: 'business',
				name: 'Α',
				taxTail: '0152',
				country: 'GR',
				city: null,
				traderId: 't1'
			}
		});
		expect(tillSaleBusinessWrite(held, choice)).toBeNull();
		expect(tillSaleBusinessWrite(held, { kind: 'trader', traderId: 't2' })).toEqual({
			choice: { kind: 'trader', traderId: 't2' },
			seriesId: null
		});
	});

	it('D-W62-AB: the toasts — the series it became, «Πελάτης: …» (· μπήκε στους πελάτες σας), «Πελάτης: Ιδιώτης»; in English too', () => {
		const business = cart(true, {
			customer: {
				kind: 'business',
				name: 'Φαρμακευτική',
				taxTail: '0152',
				country: 'GR',
				city: null,
				traderId: 't1'
			}
		});
		expect(tillSaleCustomerDone(cart(false), business, true, false, 'el')).toBe(
			'Φαρμακευτική · η απόδειξη έγινε Τιμολόγιο παροχής υπηρεσιών (ΤΠΥ-Α)'
		);
		expect(tillSaleCustomerDone(business, business, true, true, 'el')).toBe(
			'Πελάτης: Φαρμακευτική · μπήκε στους πελάτες σας'
		);
		expect(tillSaleCustomerDone(cart(false), cart(false), false, false, 'el')).toBe(
			'Πελάτης: Ιδιώτης'
		);
		expect(tillSaleCustomerDone(business, cart(false), false, false, 'en')).toBe(
			'Private individual · the receipt became Απόδειξη παροχής υπηρεσιών (ΑΠΥ-Α)'
		);
	});

	it('D-W62-A8: the receipt’s patient the page has not read stands first in its group, marked', () => {
		const patient = { key: SOFIA, name: 'Σοφία Ρήγα', record: false, todayAt: null };
		const groups = tillSalePatientGroups(
			[],
			patient,
			'',
			Date.parse('2026-11-14T10:00:00.000Z'),
			'el'
		);
		expect(groups).toEqual({
			kind: 'groups',
			today: [],
			mine: [{ id: 'account:p1', name: 'Σοφία Ρήγα', line: null, chosen: true }]
		});
	});

	it('D-W62-AG: «Ραντεβού σήμερα» follows the day’s clock — a visit of this morning before the ones still to come', () => {
		const choice = (id: string, nextAt: string | null, lastVisitAt: string | null) => ({
			key: { kind: 'account' as const, id },
			name: id,
			nextAt,
			arrived: false,
			lastVisitAt
		});
		const groups = tillSalePatientGroups(
			[
				choice('noon', '2026-11-14T10:40:00.000Z', null),
				choice('evening', '2026-11-14T16:10:00.000Z', null),
				choice('morning', null, '2026-11-14T07:10:00.000Z'),
				choice('other', null, '2026-10-28T09:00:00.000Z')
			],
			null,
			'',
			Date.parse('2026-11-14T12:00:00.000Z'),
			'el'
		);
		expect(groups.kind === 'groups' && groups.today.map((row) => row.id)).toEqual([
			'account:morning',
			'account:noon',
			'account:evening'
		]);
		expect(groups.kind === 'groups' && groups.mine.map((row) => row.id)).toEqual(['account:other']);
	});
});
