import { describe, expect, it, vi } from 'vitest';
import { load } from './+page.server';

describe('routes/staff-invitation load (wave 7.1, screen 140)', () => {
	it('🔴 the document is never kept, never indexed, its address sent to nobody; the server reads nothing', () => {
		const setHeaders = vi.fn();
		expect(load({ setHeaders } as never)).toBeUndefined();
		expect(setHeaders).toHaveBeenCalledWith({
			'cache-control': 'no-store',
			'referrer-policy': 'no-referrer',
			'x-robots-tag': 'noindex, nofollow'
		});
	});
});
