import { describe, expect, it } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	mapStaffLicenseQuote,
	mapStaffLicenses,
	readStaffLicensesFailure,
	toStaffLicenseItemBody
} from '.';
import { sampleLicense, sampleLicenseId, sampleLicensesView } from './licenses.sample';

/** The sample with a change of one category's answer. */
function withCategory(index: 0 | 1, change: Record<string, unknown>) {
	const view = sampleLicensesView();
	return {
		...view,
		categories: view.categories.map((entry, at) => (at === index ? { ...entry, ...change } : entry))
	};
}

describe('backoffice/api/licenses (wave 7.2 · screen 147, U-65.6)', () => {
	it('reads both categories whole: the licence in force, the older ones, the newest id, amounts, names, reasons', () => {
		const licenses = mapStaffLicenses(sampleLicensesView());
		expect(licenses?.MARKETPLACE.current).toEqual({
			id: sampleLicenseId(1),
			category: 'MARKETPLACE',
			state: 'expiring',
			startsAt: '2026-01-10T22:00:00.000Z',
			endsAt: '2027-01-10T21:59:59.999Z',
			cost: 120,
			comment: null,
			grantedByName: 'Μάνος Ρήγας',
			createdAt: '2026-01-10T09:00:00.000Z',
			revokedAt: null,
			revokedReason: null,
			replaced: false
		});
		expect(licenses?.MARKETPLACE.history[0]).toMatchObject({
			state: 'revoked',
			cost: null,
			revokedReason: 'Το ζήτησε ο γιατρός'
		});
		expect(licenses?.PAYMENTS).toMatchObject({
			current: null,
			next: null,
			latestLicenseId: sampleLicenseId(3)
		});
	});

	it('🔴 (negative) a licence in force the page cannot read, a missing category or a broken newest id is a broken answer, never «no licence»', () => {
		const broken = [
			withCategory(0, { current: { ...sampleLicense(1, 'MARKETPLACE'), endsAt: '2027-01-10' } }),
			withCategory(0, { current: sampleLicense(1, 'PAYMENTS') }),
			withCategory(0, { next: { licenseId: 'x' } }),
			withCategory(1, { latestLicenseId: 'not-an-id' }),
			withCategory(1, { history: null }),
			{ ...sampleLicensesView(), categories: sampleLicensesView().categories.slice(0, 1) },
			null,
			[]
		];
		for (const view of broken) expect(mapStaffLicenses(view)).toBeNull();
	});

	it('(negative) an unknown state is none, an amount that is no number is none, an older licence unread or told twice is left out', () => {
		const older = sampleLicense(2, 'MARKETPLACE', { state: 'PAUSED', cost: '120' });
		const read = mapStaffLicenses(
			withCategory(0, {
				history: [older, older, sampleLicense(1, 'MARKETPLACE'), { licenseId: 'x' }, null]
			})
		);
		expect(read?.MARKETPLACE.history).toHaveLength(1);
		expect(read?.MARKETPLACE.history[0]).toMatchObject({ state: null, cost: null });
	});

	it('🔴 a quote answers exactly what was asked, in the page’s order; one line short or unread is no quote', () => {
		const line = (category: string) => ({
			category,
			action: 'renew',
			startsAt: '2027-01-10T22:00:00.000Z',
			endsAt: '2027-07-10T20:59:59.999Z'
		});
		const both = { items: [line('PAYMENTS'), line('MARKETPLACE')], total: 180 };
		expect(
			mapStaffLicenseQuote(both, ['MARKETPLACE', 'PAYMENTS'])?.items.map((item) => item.category)
		).toEqual(['MARKETPLACE', 'PAYMENTS']);
		expect(
			mapStaffLicenseQuote({ items: [line('PAYMENTS')] }, ['MARKETPLACE', 'PAYMENTS'])
		).toBeNull();
		expect(
			mapStaffLicenseQuote({ items: [{ ...line('PAYMENTS'), endsAt: null }] }, ['PAYMENTS'])
		).toBeNull();
		expect(mapStaffLicenseQuote({ items: [] }, [])).toBeNull();
	});

	it('🔴 a refusal is read by its status, and a 422 names which licence runs until when', () => {
		const refused = (status: number, details?: Record<string, string>) =>
			readStaffLicensesFailure(new ApiError('Refused', status, '/x', undefined, details));
		expect([401, 403, 404, 409, 429, 422, 500, 0].map((status) => refused(status).kind)).toEqual([
			'session',
			'forbidden',
			'gone',
			'conflict',
			'rate-limited',
			'invalid',
			'unknown',
			'unknown'
		]);
		// 🔴 m12: a `403` for my own doctor account is no missing right.
		expect(
			readStaffLicensesFailure(
				new ApiError('Forbidden: nobody decides on their own doctor account.', 403, '/x', 'EC403')
			)
		).toEqual({ kind: 'own-account' });
		const currentEndsAt = '2027-01-10T21:59:59.999Z';
		const day = (refusal: string, facts: Record<string, string> = {}) =>
			refused(422, { refusal, category: 'PAYMENTS', currentEndsAt, ...facts });
		expect(day('NOT_AFTER_CURRENT_END')).toEqual({
			kind: 'ends-later',
			category: 'PAYMENTS',
			currentEndsAt
		});
		expect(day('IN_THE_PAST')).toEqual({ kind: 'past' });
		expect(day('TOO_FAR', { latestUntil: '2037-01-03' })).toEqual({
			kind: 'too-far',
			latestUntil: '2037-01-03'
		});
		expect(day('PAST_NEXT_START', { nextStartsAt: '2027-01-10T22:00:00.000Z' })).toEqual({
			kind: 'past-next',
			nextStartsAt: '2027-01-10T22:00:00.000Z'
		});
		for (const broken of [
			day('NOT_AFTER_CURRENT_END', { category: 'TILL' }),
			day('TOO_FAR', { latestUntil: 'never' }),
			day('PAST_NEXT_START'),
			day('SOMETHING_NEW')
		]) {
			expect(broken).toEqual({ kind: 'invalid' });
		}
		expect(readStaffLicensesFailure(new Error('x')).kind).toBe('unknown');
	});

	it('writes only the contract’s fields: no `cost` when none was written, 0 when it was', () => {
		const item = { category: 'MARKETPLACE', basedOnLicenseId: null } as const;
		expect(toStaffLicenseItemBody({ ...item, term: { months: 12 }, cost: null })).toEqual({
			category: 'MARKETPLACE',
			term: { months: 12 },
			basedOnLicenseId: null
		});
		expect(
			toStaffLicenseItemBody({ ...item, term: { until: '2027-12-31' }, cost: 0 })
		).toMatchObject({ term: { until: '2027-12-31' }, cost: 0 });
	});
});
