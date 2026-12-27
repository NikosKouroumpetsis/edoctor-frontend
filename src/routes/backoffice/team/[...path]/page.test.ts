import { describe, expect, it } from 'vitest';
import { load } from './+page';

const ID = '0193d000-0000-7000-8000-0000000000b3';
const run = (path: string) => load({ params: { path } } as never);

function statusOf(path: string): number | undefined {
	try {
		run(path);
	} catch (error) {
		return (error as { status?: number }).status;
	}
	return undefined;
}

describe('routes/backoffice/team/[...path] load (screen 142)', () => {
	it('the team, «Νέο μέλος», one member and its role, one invitation', () => {
		expect(run('')).toEqual({ address: { view: 'list' } });
		expect(run('new')).toEqual({ address: { view: 'new' } });
		expect(run(ID)).toEqual({ address: { view: 'member', tenantUserId: ID } });
		expect(run(`${ID}/role`)).toEqual({ address: { view: 'role', tenantUserId: ID } });
		expect(run(`invitations/${ID}`)).toEqual({
			address: { view: 'invitation', invitationId: ID }
		});
	});

	it('🔴 U-65.6 (negative): anything out of the closed list is a 404', () => {
		for (const path of [
			'x',
			'new/x',
			'invitations',
			'invitations/x',
			`invitations/${ID}/x`,
			`${ID}/x`,
			`${ID}/role/x`,
			'%3Cscript%3E'
		]) {
			expect(statusOf(path), path).toBe(404);
		}
	});
});
