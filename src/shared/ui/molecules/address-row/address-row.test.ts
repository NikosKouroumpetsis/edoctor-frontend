import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import Harness from './address-row.harness.svelte';

describe('AddressRow (D-W53-03: one row for every address search)', () => {
	it('record §6.7.2: the 48 tile with its glyph, the words 16/500 over one 14 muted line, at least 64 high; no colour under the pointer', async () => {
		const onclick = vi.fn();
		render(Harness, { props: { title: 'Κηφισίας 220', line: 'Χαλάνδρι, Ελλάδα', onclick } });
		const row = screen.getByTestId('row');
		expect(row.tagName).toBe('BUTTON');
		expect(row).toHaveAttribute('data-slot', 'address-row');
		expect(row).toHaveClass('min-h-control-xl', 'w-full');
		expect(row.className).not.toMatch(/hover:/u);
		expect(row.querySelector('[aria-hidden="true"]')).toHaveClass('size-icon-tile', 'rounded-md');
		expect(screen.getByText('Κηφισίας 220')).toHaveClass('text-body-lg', 'font-medium');
		expect(screen.getByText('Χαλάνδρι, Ελλάδα')).toHaveClass(
			'text-body-sm',
			'text-muted-foreground'
		);
		await userEvent.click(row);
		expect(onclick).toHaveBeenCalledTimes(1);
	});

	it('U-65.6: a place’s words are text nodes; busy, the tile spins and the row takes no press', async () => {
		const onclick = vi.fn();
		render(Harness, { props: { title: '<img src=x onerror=alert(1)>', busy: true, onclick } });
		const row = screen.getByTestId('row');
		expect(row.querySelector('img')).toBeNull();
		expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
		expect(screen.queryByTestId('row-glyph')).toBeNull();
		expect(row).toBeDisabled();
		await userEvent.click(row);
		expect(onclick).not.toHaveBeenCalled();
	});
});
