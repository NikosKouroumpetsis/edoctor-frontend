import { describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { fireEvent, render, screen } from '@testing-library/svelte';
import AmountField from './amount-field.svelte';

const base = { label: 'Τελική τιμή σε ευρώ', symbol: '€', maxLength: 12, testId: 'amount' };

describe('AmountField (an amount with its sign; shared since D-W51-52)', () => {
	it('the numbers’ keyboard, its name, its sign before it, at most the caller’s length', () => {
		render(AmountField, { props: { ...base, value: '75', onInput: () => {} } });
		const input = screen.getByRole('textbox', { name: 'Τελική τιμή σε ευρώ' });
		expect(input).toHaveAttribute('inputmode', 'decimal');
		expect(input).toHaveAttribute('maxlength', '12');
		expect(input).toHaveValue('75');
		expect(input).not.toHaveAttribute('aria-invalid');
		const box = screen.getByTestId('amount').querySelector('label');
		expect(box).toHaveTextContent('€');
		expect(box?.className).toContain('min-h-control-lg');
		expect(box?.className).toContain('focus-within:border-foreground');
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('D-W62-78 (`size="lg"`, `sale.css` `.q-amtin`): the whole column, its name shown over the figure, the figure large — no sign when the name says it', () => {
		render(AmountField, {
			props: { ...base, label: 'Ποσό (€)', symbol: '', size: 'lg', value: '80', onInput: () => {} }
		});
		const input = screen.getByRole('textbox', { name: 'Ποσό (€)' });
		const box = screen.getByTestId('amount').querySelector('label');
		expect(screen.getByTestId('amount')).toHaveAttribute('data-size', 'lg');
		expect(box?.className).toContain('w-full');
		expect(box?.className).toContain('rounded-lg');
		expect(box?.className).not.toContain('w-3/5');
		expect(box?.querySelector('[data-slot="amount-field-name"]')).toHaveTextContent('Ποσό (€)');
		expect(input.parentElement?.className).toContain('text-heading-xl');
		expect(box).not.toHaveTextContent('€80');
		expect(input).toHaveValue('80');
	});

	it('every keystroke hands the whole text over (the caller reads it)', async () => {
		const onInput = vi.fn();
		render(AmountField, { props: { ...base, value: '', onInput } });
		await fireEvent.input(screen.getByRole('textbox'), { target: { value: '70,5' } });
		expect(onInput).toHaveBeenLastCalledWith('70,5');
	});

	it('(negative) U-65.6: a caller that keeps less than was typed — the field shows what it kept, never the refused letter', async () => {
		let kept = '7';
		const view = render(AmountField, {
			props: { ...base, value: kept, onInput: (next: string) => (kept = next.replace(/\D/gu, '')) }
		});
		const input = screen.getByRole('textbox') as HTMLInputElement;
		await fireEvent.input(input, { target: { value: '7a' } });
		await view.rerender({ ...base, value: kept, onInput: () => {} });
		await tick();
		expect(input.value).toBe('7');
	});

	it('(negative) what is wrong is said under it, tied to it, the field red; the words are text (U-65.6)', () => {
		render(AmountField, {
			props: {
				...base,
				value: '1,234',
				error: '<b>Δύο δεκαδικά</b>',
				onInput: () => {},
				describedby: 'help'
			}
		});
		const input = screen.getByRole('textbox');
		const alert = screen.getByRole('alert');
		expect(input).toHaveAttribute('aria-invalid', 'true');
		expect(input.getAttribute('aria-describedby')).toBe(`help ${alert.id}`);
		expect(alert).toHaveTextContent('<b>Δύο δεκαδικά</b>');
		expect(alert.querySelector('b')).toBeNull();
		expect(screen.getByTestId('amount').querySelector('label')?.className).toContain(
			'border-danger-text'
		);
	});
});
