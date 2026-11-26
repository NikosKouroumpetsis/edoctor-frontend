import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import Harness from './textarea-field.harness.svelte';
import TextareaField from './textarea-field.svelte';

const props = {
	label: 'Οδηγίες (προαιρετικό)',
	placeholder: 'π.χ. Είσοδος από πίσω.',
	value: '',
	counter: '0/10',
	maxLength: 10,
	onInput: vi.fn(),
	testId: 'directions'
};

describe('TextareaField (D-W53-39: the sign-up’s directions field, shared)', () => {
	it('the name above the field, the field at the caller’s bound, the counter it describes', () => {
		render(TextareaField, { props });
		const field = screen.getByLabelText('Οδηγίες (προαιρετικό)');
		expect(field).toBe(screen.getByTestId('directions'));
		expect(field).toHaveAttribute('maxlength', '10');
		expect(field).toHaveAttribute('placeholder', 'π.χ. Είσοδος από πίσω.');
		const counter = screen.getByTestId('directions-counter');
		expect(counter).toHaveTextContent('0/10');
		expect(field.getAttribute('aria-describedby')).toBe(counter.id);
		expect(document.querySelector('[data-slot="textarea-field"]')).not.toBeNull();
	});

	it('U-65.6 (negative): a paste past the bound is cut in the box too, and only the kept words reach the caller', async () => {
		const onInput = vi.fn();
		render(Harness, { props: { onInput } });
		const field = screen.getByTestId('directions') as HTMLTextAreaElement;
		await fireEvent.input(field, { target: { value: '<b>x</b> 123456789' } });
		expect(field.value).toBe('<b>x</b> 1');
		expect(onInput).toHaveBeenLastCalledWith('<b>x</b> 1');
		expect(screen.getByTestId('directions-counter')).toHaveTextContent('10/10');
		expect(document.querySelector('[data-slot="textarea-field"] b')).toBeNull();
	});

	it('typed words go to the caller as typed', async () => {
		const onInput = vi.fn();
		render(TextareaField, { props: { ...props, onInput } });
		await userEvent.type(screen.getByTestId('directions'), 'Πίσω');
		expect(onInput).toHaveBeenLastCalledWith('Πίσω');
	});
});
