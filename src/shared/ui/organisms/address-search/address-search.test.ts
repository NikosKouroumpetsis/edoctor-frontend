import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import Harness from './address-search.harness.svelte';

const handlers = () => ({ onHere: vi.fn(), onPick: vi.fn(), onManual: vi.fn() });
const place = {
	placeId: 'ChIJplace1xyz',
	mainText: 'Κηφισίας 220',
	secondaryText: 'Χαλάνδρι, Ελλάδα'
};

describe('AddressSearch (D-W53-03: one search for every address)', () => {
	it('record §6.7.2: the field (at most 120, its words kept by the caller); below two letters the device’s position alone', async () => {
		const calls = handlers();
		render(Harness, { props: { view: { kind: 'idle' }, ...calls } });
		const field = screen.getByTestId('search-field');
		expect(field).toHaveAttribute('maxlength', '120');
		expect(field).toHaveAttribute('placeholder', 'Οδός και αριθμός, πόλη');
		expect(screen.getByRole('search')).toBeInTheDocument();
		await userEvent.type(field, 'Κη');
		expect(screen.getByTestId('typed')).toHaveTextContent('Κη');
		expect(screen.queryByTestId('search-manual')).toBeNull();
		await userEvent.click(screen.getByTestId('search-here'));
		expect(calls.onHere).toHaveBeenCalledTimes(1);
	});

	it('the suggestions: «Προτεινόμενα», each place as text, the manual row and the credit — heard whole, seen short', async () => {
		const calls = handlers();
		render(Harness, {
			props: {
				view: {
					kind: 'suggestions',
					suggestions: [place, { ...place, placeId: 'ChIJplace2xyz', mainText: '<b>x</b>' }]
				},
				...calls
			}
		});
		expect(screen.getByText('Προτεινόμενα')).toBeInTheDocument();
		const list = screen.getByTestId('search-suggestions');
		expect(within(list).getAllByRole('button')).toHaveLength(2);
		expect(within(list).getByText('<b>x</b>')).toBeInTheDocument();
		expect(list.querySelector('b')).toBeNull();
		await userEvent.click(screen.getByTestId('search-ChIJplace1xyz'));
		expect(calls.onPick).toHaveBeenCalledWith(place);
		const credit = screen.getByTestId('search-attribution');
		expect(within(credit).getByText('Προτάσεις από Google Maps')).toHaveClass('sr-only');
		expect(within(credit).getByText('Google Maps')).toHaveAttribute('aria-hidden', 'true');
		await userEvent.click(screen.getByTestId('search-manual'));
		expect(calls.onManual).toHaveBeenCalledTimes(1);
		expect(screen.queryByTestId('search-here')).toBeNull();
	});

	it('(negative) none, a failure, the wait and a notice — each says so; the manual row stays and the credit goes', () => {
		const calls = handlers();
		const view = render(Harness, { props: { view: { kind: 'none' }, ...calls } });
		expect(screen.getByTestId('search-empty')).toHaveTextContent('Δεν βρέθηκε η διεύθυνση.');
		expect(screen.getByTestId('search-manual')).toBeInTheDocument();
		expect(screen.queryByTestId('search-attribution')).toBeNull();
		view.unmount();
		const failed = render(Harness, {
			props: {
				view: { kind: 'failed', reason: 'unavailable' },
				notice: 'Εκτός Ελλάδας.',
				...calls
			}
		});
		expect(screen.getByTestId('search-empty')).toHaveTextContent(
			'Η αναζήτηση δεν είναι διαθέσιμη.'
		);
		expect(screen.getByTestId('search-notice')).toHaveAttribute('role', 'alert');
		failed.unmount();
		const { container } = render(Harness, {
			props: { view: { kind: 'waiting' }, picking: true, ...calls }
		});
		expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
		expect(screen.queryByTestId('search-manual')).toBeNull();
	});
});
