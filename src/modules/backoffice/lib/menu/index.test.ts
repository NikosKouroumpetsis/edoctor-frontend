import { describe, expect, it } from 'vitest';
import { buildBackofficeMenuGroups } from '.';

const idsOf = (role: Parameters<typeof buildBackofficeMenuGroups>[0]) =>
	buildBackofficeMenuGroups(role, 'el').map((group) => group.map((row) => row.id));

describe('backoffice/lib/menu (screen 141)', () => {
	it('each role has the rows it may open, in the prototype’s order', () => {
		expect(idsOf('ADMIN')).toEqual([
			['history', 'team'],
			['account', 'sign-out']
		]);
		expect(idsOf('SEMI_ADMIN')).toEqual([['history'], ['account', 'sign-out']]);
		expect(idsOf('SUPPORT')).toEqual([['account', 'sign-out']]);
	});

	it('the words, in both languages', () => {
		const words = (locale: 'el' | 'en') =>
			buildBackofficeMenuGroups('ADMIN', locale)
				.flat()
				.map((row) => row.label);
		expect(words('el')).toEqual(['Ιστορικό', 'Ομάδα', 'Ο λογαριασμός μου', 'Αποσύνδεση']);
		expect(new Set([...words('en'), ...words('el')]).size).toBe(8);
	});

	it('🔴 (negative) a role that is not known opens nothing but the account and the way out', () => {
		expect(idsOf(null)).toEqual([['account', 'sign-out']]);
	});
});
