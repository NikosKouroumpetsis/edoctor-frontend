import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import SwitchCard from './switch-card.svelte';

describe('SwitchCard', () => {
	it('🔴 D-W53-67 · D-W53-90: the title over its line, the switch named by the title and described by the line, in the page’s ink without a check', () => {
		render(SwitchCard, {
			props: {
				title: 'Δέχεστε ραντεβού online',
				line: 'Οι ασθενείς βλέπουν τις ελεύθερες ώρες σας και κλείνουν.',
				checked: true,
				onChange: () => {},
				testId: 'card'
			}
		});
		const card = screen.getByTestId('card');
		expect(card).toHaveAttribute('data-on');
		expect(card.className).toContain('border-line-2');
		const toggle = screen.getByRole('switch', { name: 'Δέχεστε ραντεβού online' });
		expect(toggle).toBe(screen.getByTestId('card-switch'));
		expect(toggle).toHaveAttribute('aria-checked', 'true');
		expect(toggle).toHaveAccessibleDescription(
			'Οι ασθενείς βλέπουν τις ελεύθερες ώρες σας και κλείνουν.'
		);
		expect(card.querySelector('svg')).toBeNull();
	});

	it('the press asks the caller for the other value and the switch stays what the caller holds (a save not done yet)', async () => {
		const onChange = vi.fn();
		render(SwitchCard, {
			props: { title: 'Ανοιχτά', line: 'Κλειστά.', checked: false, onChange, testId: 'card' }
		});
		const toggle = screen.getByTestId('card-switch');
		await userEvent.setup({ delay: null }).click(toggle);
		expect(onChange).toHaveBeenCalledWith(true);
		expect(toggle).toHaveAttribute('aria-checked', 'false');
		expect(screen.getByTestId('card')).not.toHaveAttribute('data-on');
	});

	it('(negative) held: a disabled switch takes no press; every word a text node, never HTML (U-65.6)', async () => {
		const onChange = vi.fn();
		render(SwitchCard, {
			props: {
				title: '<b>x</b>',
				line: '<i>y</i>',
				checked: false,
				disabled: true,
				onChange,
				testId: 'card'
			}
		});
		const toggle = screen.getByTestId('card-switch');
		expect(toggle).toBeDisabled();
		await userEvent.setup({ delay: null }).click(toggle);
		expect(onChange).not.toHaveBeenCalled();
		expect(screen.getByTestId('card').querySelector('b, i')).toBeNull();
		expect(screen.getByText('<i>y</i>')).toBeInTheDocument();
	});

	it('🔴 D-W53-104.3 (`sw.css:965-968` `.w-ntsw`, screen 93): `look="row"` — no frame, one row of a list with a line under it, 72 high, the title 15 over a muted 13 line; the switch the same', () => {
		render(SwitchCard, {
			props: {
				title: 'Επιβεβαίωση ραντεβού',
				line: 'SMS στον ασθενή μόλις κλείσει το ραντεβού.',
				checked: false,
				look: 'row',
				onChange: () => {},
				testId: 'row'
			}
		});
		const row = screen.getByTestId('row');
		expect(row).toHaveAttribute('data-look', 'row');
		expect(row).toHaveClass('min-h-row-lg', 'border-b', 'border-line', 'py-2.5');
		expect(row.className).not.toMatch(/\brounded-md\b|\bborder-line-2\b|\bmt-4\b/u);
		expect(screen.getByText('Επιβεβαίωση ραντεβού')).toHaveClass('text-body-md', 'font-semibold');
		expect(row.querySelector('[data-slot="switch-card-line"]')).toHaveClass('text-label-lg');
		const toggle = screen.getByRole('switch', { name: 'Επιβεβαίωση ραντεβού' });
		expect(toggle).toHaveAttribute('aria-checked', 'false');
		expect(toggle).toHaveAccessibleDescription('SMS στον ασθενή μόλις κλείσει το ραντεβού.');
		// The card stays the card by default (89, 91).
		expect(screen.queryByTestId('card')).toBeNull();
	});

	it('the default look is still the framed card of 89 and 91', () => {
		render(SwitchCard, {
			props: { title: 'Α', line: 'Β', checked: true, onChange: () => {}, testId: 'card' }
		});
		const card = screen.getByTestId('card');
		expect(card).toHaveAttribute('data-look', 'card');
		expect(card).toHaveClass('mt-4', 'rounded-md', 'border', 'border-line-2', 'px-4.5', 'py-4');
		expect(screen.getByText('Α')).toHaveClass('text-body-lg');
	});
});
