import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import Harness from './menu.harness.svelte';

describe('«Μενού» of the team (wave 7.1, screen 141)', () => {
	it('the rows of the role, each a page', () => {
		render(Harness, { props: { role: 'ADMIN', signOut: async () => true } });
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Μενού');
		expect(
			screen.getAllByRole('link').map((row) => [row.textContent?.trim(), row.getAttribute('href')])
		).toEqual([
			['Ιστορικό', '/backoffice/history'],
			['Ομάδα', '/backoffice/team'],
			['Ο λογαριασμός μου', '/backoffice/account']
		]);
	});

	it('🔴 (negative) the back office has no row of «Ιστορικό» or «Ομάδα»', () => {
		render(Harness, { props: { role: 'SUPPORT', signOut: async () => true } });
		expect(screen.getAllByRole('link').map((row) => row.textContent?.trim())).toEqual([
			'Ο λογαριασμός μου'
		]);
	});

	it('«Αποσύνδεση» is one sign-out however many times it is pressed', async () => {
		let done: (ended: boolean) => void = () => undefined;
		const signOut = vi.fn(() => new Promise<boolean>((resolve) => (done = resolve)));
		render(Harness, { props: { role: 'SUPPORT', signOut } });
		const row = screen.getByRole('button', { name: 'Αποσύνδεση' });
		await fireEvent.click(row);
		await fireEvent.click(row);
		expect(signOut).toHaveBeenCalledOnce();
		expect(row).toBeDisabled();
		done(false);
		await vi.waitFor(() => expect(row).toBeEnabled());
	});
});
