import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import CheckboxList from './checkbox-list.svelte';

describe('CheckboxList (D-W53-39: the details under a chosen card, shared)', () => {
	it('U-112.1: the heading names ONE group, the rows one under the other, each its own id; a press reaches the caller', async () => {
		const onToggle = vi.fn();
		render(CheckboxList, {
			props: {
				title: 'Τι άλλο υπάρχει;',
				items: [
					{ id: 'toilet', label: 'Τουαλέτα', checked: true, onToggle: vi.fn() },
					{ id: 'space', label: 'Θέση στάθμευσης', checked: false, onToggle }
				],
				testId: 'more'
			}
		});
		const group = screen.getByRole('group', { name: 'Τι άλλο υπάρχει;' });
		expect(group).toBe(screen.getByTestId('more'));
		expect(screen.getByTestId('more-toilet')).toBeInTheDocument();
		await userEvent.click(screen.getByTestId('more-space'));
		expect(onToggle).toHaveBeenCalledTimes(1);
	});

	it('U-65.6 (negative): a label with markup stays words', () => {
		render(CheckboxList, {
			props: {
				title: '<b>x</b>',
				items: [{ id: 'a', label: '<img src=x>', checked: false, onToggle: vi.fn() }],
				testId: 'raw'
			}
		});
		expect(screen.getByText('<b>x</b>')).toBeInTheDocument();
		expect(document.querySelector('[data-slot="checkbox-list"] img')).toBeNull();
	});
});
