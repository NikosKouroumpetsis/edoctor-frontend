import { render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { applyAction } from '$app/forms';
import { goto } from '$app/navigation';
import { load } from './+layout.server';
import Harness from './layout.harness.svelte';

describe('routes/backoffice (wave 7.1, screen 141)', () => {
	it('🔴 the document is never kept, never indexed, its address sent to nobody; nothing is read on the server', () => {
		const setHeaders = vi.fn();
		expect(load({ setHeaders } as never)).toBeUndefined();
		expect(setHeaders).toHaveBeenCalledExactlyOnceWith({
			'cache-control': 'no-store',
			'referrer-policy': 'no-referrer',
			'x-robots-tag': 'noindex, nofollow'
		});
	});

	it('🔴 (negative) a patient or a doctor gets the site’s own «not found» at this address, never another page', async () => {
		render(Harness, { props: { status: 'member' } });
		await waitFor(() =>
			expect(applyAction).toHaveBeenCalledExactlyOnceWith({
				type: 'error',
				error: { status: 404, message: 'Not Found' }
			})
		);
		expect(screen.queryByText('Η σελίδα της ομάδας')).toBeNull();
		expect(goto).not.toHaveBeenCalled();
	});
});
