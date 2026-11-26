import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import PlaceDetails from './place-details.svelte';

const labels = {
	phone: 'Τηλέφωνο',
	floor: 'Όροφος',
	floorDown: 'Χαμηλότερος όροφος',
	floorUp: 'Ψηλότερος όροφος',
	floorValue: (floor: number) => (floor < 0 ? 'Υπόγειο' : floor === 0 ? 'Ισόγειο' : `${floor}ος`),
	directions: 'Οδηγίες',
	directionsPlaceholder: 'π.χ.',
	directionsCount: (count: number) => `${count}/1000`
};

const base = () => ({
	labels,
	phone: '',
	floor: 0,
	directions: '',
	onPhone: vi.fn(),
	onPhoneBlur: vi.fn(),
	onFloor: vi.fn(),
	onDirections: vi.fn(),
	phoneTestId: 'phone',
	directionsTestId: 'directions'
});

describe('PlaceDetails (D-W53-39: the sign-up’s «Πώς θα σας βρουν», shared)', () => {
	it('the phone at 16, the floor as a counter starting on «Ισόγειο», the directions at 1000 with their count', () => {
		render(PlaceDetails, { props: base() });
		expect(screen.getByTestId('phone')).toHaveAttribute('maxlength', '16');
		expect(screen.getByTestId('phone')).toHaveAttribute('type', 'tel');
		expect(screen.getByLabelText('Όροφος')).toHaveValue('Ισόγειο');
		expect(screen.getByTestId('directions')).toHaveAttribute('maxlength', '1000');
		expect(screen.getByTestId('directions-counter')).toHaveTextContent('0/1000');
		expect(
			document.querySelector('[data-slot="place-details"] [data-slot="stepper"]')
		).not.toBeNull();
	});

	it('«−» / «+» send the next floor, never past −1 or 20; the phone and the directions go to the caller as typed', async () => {
		const props = base();
		const { rerender } = render(PlaceDetails, { props: { ...props, floor: 2 } });
		await userEvent.click(screen.getByRole('button', { name: 'Ψηλότερος όροφος' }));
		expect(props.onFloor).toHaveBeenLastCalledWith(3);
		await rerender({ ...props, floor: 20 });
		expect(screen.getByRole('button', { name: 'Ψηλότερος όροφος' })).toBeDisabled();
		await rerender({ ...props, floor: -1 });
		expect(screen.getByRole('button', { name: 'Χαμηλότερος όροφος' })).toBeDisabled();
		await userEvent.type(screen.getByTestId('phone'), '2');
		expect(props.onPhone).toHaveBeenLastCalledWith('2');
		await fireEvent.blur(screen.getByTestId('phone'));
		expect(props.onPhoneBlur).toHaveBeenCalled();
		await fireEvent.input(screen.getByTestId('directions'), { target: { value: 'Πίσω' } });
		expect(props.onDirections).toHaveBeenLastCalledWith('Πίσω');
	});

	it('the caller’s error and help under the phone; U-65.6 (negative): a phone with markup stays text', () => {
		render(PlaceDetails, {
			props: { ...base(), phone: '<b>1</b>', phoneError: 'Λάθος.', phoneHelp: 'Χρειάζεται.' }
		});
		expect(screen.getByTestId('phone')).toHaveValue('<b>1</b>');
		expect(screen.getByTestId('phone')).toHaveAttribute('aria-invalid', 'true');
		expect(screen.getByText('Λάθος.')).toBeInTheDocument();
		expect(document.querySelector('[data-slot="place-details"] b')).toBeNull();
	});
});
