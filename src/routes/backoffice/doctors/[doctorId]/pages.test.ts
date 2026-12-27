import { describe, expect, it } from 'vitest';
import { load as registration } from './registration/[...step]/+page';
import { load as setup } from './setup/[...path]/+page';

/* Wave 7.2 · screens 150, 151: the closed lists of a doctor's own pages for the team, and a 404 for anything else. */

const ID = '0193d000-0000-7000-8000-0000000000d1';

function statusOf(call: () => unknown): number | undefined {
	try {
		call();
	} catch (error) {
		return (error as { status?: number }).status;
	}
	return undefined;
}
const register = (step: string, doctorId = ID) =>
	registration({ params: { doctorId, step } } as never);
const setUp = (path: string, search = '', doctorId = ID) =>
	setup({
		params: { doctorId, path },
		url: new URL(`https://site.example/backoffice/doctors/${doctorId}/setup/${path}${search}`)
	} as never);

describe('the sign-up', () => {
	it('the doctor’s own addresses', () => {
		expect(register('')).toEqual({ doctorId: ID, screen: 'overview' });
		expect(register('location/pin')).toEqual({ doctorId: ID, screen: 'pin' });
		expect(register('done')).toEqual({ doctorId: ID, screen: 'done' });
	});
	it.each([
		['email/code', ID],
		['basic/x', ID],
		['basic', 'new'],
		['', '1']
	])('404 for %s of %s', (step, id) => {
		expect(statusOf(() => register(step, id))).toBe(404);
	});
});

describe('the setup', () => {
	it('the two parts, and the way back of the hours', () => {
		expect(setUp('')).toMatchObject({ setup: { area: 'profile' }, fromBooking: false });
		expect(setUp('practice-settings/hours', '?from=booking')).toMatchObject({
			setup: { area: 'practice-settings', address: { section: 'hours' } },
			fromBooking: true
		});
	});
	it.each([
		['profile/preview', ID],
		['practice-settings/calendar-sync', ID],
		['till-settings', ID],
		['profile', '../team']
	])('404 for %s of %s', (path, id) => {
		expect(statusOf(() => setUp(path, '', id))).toBe(404);
	});
});
