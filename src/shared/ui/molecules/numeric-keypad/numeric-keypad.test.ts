import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import NumericKeypad from './numeric-keypad.svelte';

const base = {
	separator: ',',
	deleteLabel: 'Διαγραφή',
	'aria-label': 'Πληκτρολόγιο',
	testId: 'pad'
};

/** A keypad that keeps what it is handed, as a caller would. */
function draw(value = '', props: Record<string, unknown> = {}) {
	let typed = value;
	const onChange = vi.fn((next: string) => (typed = next));
	const view = render(NumericKeypad, { props: { ...base, value, onChange, ...props } });
	const press = async (...keys: string[]) => {
		for (const key of keys) {
			await userEvent.click(screen.getByTestId(`pad-${key}`));
			await view.rerender({ ...base, ...props, value: typed, onChange });
		}
	};
	return { onChange, press, typed: () => typed };
}

describe('NumericKeypad (U-273, D-W62-78: the amount typed on the phone)', () => {
	it('U-273: twelve keys in three columns — 1 … 9, the sign, 0, ⌫ — each 64 high, fully round, the figures large; named by the caller', () => {
		draw();
		const group = screen.getByRole('group', { name: 'Πληκτρολόγιο' });
		expect(group).toHaveClass('grid', 'grid-cols-3', 'gap-2.5');
		const keys = within(group).getAllByRole('button');
		expect(keys.map((key) => key.textContent?.trim())).toEqual([
			'1',
			'2',
			'3',
			'4',
			'5',
			'6',
			'7',
			'8',
			'9',
			',',
			'0',
			''
		]);
		for (const key of keys) {
			expect(key).toHaveClass('min-h-control-xl', 'rounded-full', 'text-heading-lg', 'bg-chip');
			expect(key.className).not.toMatch(/hover:/u);
		}
		expect(keys[11]).toHaveAccessibleName('Διαγραφή');
		expect(keys[11].querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
	});

	it('D-W62-78: «8», «0», «,», «5» make «80,5»; a third decimal is not taken; ⌫ takes the last', async () => {
		const { press, typed } = draw();
		await press('8', '0', 'separator', '5', '5', '5');
		expect(typed()).toBe('80,55');
		await press('backspace');
		expect(typed()).toBe('80,5');
	});

	it('D-W62-78: at most 7 digits; the sign once; a key that changes nothing hands nothing on', async () => {
		const { press, typed, onChange } = draw('1234567');
		await press('8');
		expect(onChange).not.toHaveBeenCalled();
		await press('backspace', 'separator', 'separator');
		expect(typed()).toBe('123456,');
		expect(onChange).toHaveBeenCalledTimes(2);
	});

	it('the sign of the reader’s language: «.» in English, on its key and in the amount', async () => {
		const { press, typed } = draw('', { separator: '.', deleteLabel: 'Delete' });
		expect(screen.getByTestId('pad-separator')).toHaveTextContent('.');
		expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
		await press('separator', '5');
		expect(typed()).toBe('0.5');
	});
});
