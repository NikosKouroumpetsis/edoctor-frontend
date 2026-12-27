import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import type { Component } from 'svelte';
import { page } from '$app/state';
import QueryHarness from '$shared/query/query.harness.svelte';
import type { ProfileScreenData } from '../types';
import Harness from './screen.harness.svelte';

/* Wave 7.1 · screen 140: the two pages of the «Προφίλ» that are anybody's (D-W45-29), read by the eDoctor team. */

let paths: string[];

const visit = (path: string) => {
	(page as { url: typeof page.url }).url = new URL(path, 'http://localhost');
};

beforeEach(() => {
	paths = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string) => {
			paths.push(new URL(String(input), 'https://api.test').pathname.replace(/^\/api\/v\d+/u, ''));
			return new Response(
				JSON.stringify({ status: 'success', data: { registryVersion: '1.0.0', tools: [] } })
			);
		})
	);
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
	window.localStorage.clear();
	visit('/');
});

const draw = (path: string, data: ProfileScreenData) => {
	visit(path);
	render(QueryHarness, {
		props: {
			component: Harness as unknown as Component<never>,
			props: { data, start: 'staff' }
		}
	});
};

describe('screens/profile/[...path] for the eDoctor team (wave 7.1, screen 140)', () => {
	it('«Απόρρητο» opens as a guest’s: no «Διαγραφή λογαριασμού», no wait, nothing personal asked', async () => {
		draw('/profile/privacy', { address: { view: 'settings', section: 'privacy' } });
		expect(screen.getByTestId('settings-section-privacy')).toBeInTheDocument();
		expect(screen.getByTestId('privacy-tools')).toHaveAttribute(
			'href',
			'/profile/third-party-tools'
		);
		expect(screen.queryByTestId('privacy-deletion')).not.toBeInTheDocument();
		await new Promise((done) => setTimeout(done, 0));
		expect(paths.filter((path) => path !== '/consent/registry')).toEqual([]);
	});

	it('«Εργαλεία τρίτων και cookies» opens too', () => {
		draw('/profile/third-party-tools', {
			address: { view: 'settings', section: 'privacy', page: 'tools' }
		});
		expect(screen.getByTestId('settings-section-privacy')).toHaveAttribute('data-page', 'tools');
	});
});
