import { describe, expect, it } from 'vitest';
import { load } from './+page';

const read = (search: string) =>
	load({ url: new URL(`http://localhost/login${search}`) } as Parameters<typeof load>[0]);

describe('routes/login load', () => {
	it('hands the screen the address’s parts, checked', () => {
		expect(read('?next=/doctors/x&do=book&error=google&via=apple')).toEqual({
			params: { next: '/doctors/x', action: 'book', error: 'google', via: 'apple' }
		});
	});

	it('U-65.6 (negative): what does not pass is nothing — no open redirect, no free text', () => {
		expect(read('?next=https://evil.example&do=%3Cscript%3E&error=boom&via=boom')).toEqual({
			params: { next: null, action: null, error: null, via: null }
		});
	});

	it('wave 7.1 (screen 140): `reason` from its closed list alone, beside a page of the backoffice', () => {
		expect(read('?reason=idle&next=/backoffice/team')).toEqual({
			params: { next: '/backoffice/team', action: null, error: null, via: null, reason: 'idle' }
		});
		expect(read('?reason=%3Cb%3E')).toEqual({
			params: { next: null, action: null, error: null, via: null }
		});
	});
});
