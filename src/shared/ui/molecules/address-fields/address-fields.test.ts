import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import Harness from './address-fields.harness.svelte';

const EMPTY = { streetLine: '', postalCode: '', city: '' };

describe('AddressFields (D-W53-03: one group for every address)', () => {
	it('record §6.7.3 · W8-Δ5: the country read only, the street line, the postal code, the town — ONE joined group, edge on edge, the corners at its two ends', () => {
		render(Harness, {
			props: {
				start: { streetLine: 'Κηφισίας 220', postalCode: '152 31', city: 'Χαλάνδρι' },
				onChange: vi.fn()
			}
		});
		const group = screen.getByTestId('place-address-fields');
		expect(group).toHaveAttribute('data-slot', 'address-fields');
		const country = screen.getByLabelText('Χώρα');
		expect(country).toHaveValue('Ελλάδα');
		expect(country).toHaveAttribute('readonly');
		expect(country).toHaveAttribute('tabindex', '-1');
		expect(country).toHaveClass('rounded-b-none');
		expect(screen.getByLabelText('Οδός και αριθμός')).toHaveValue('Κηφισίας 220');
		expect(screen.getByLabelText('Οδός και αριθμός')).toHaveClass('-mt-px', 'rounded-none');
		expect(screen.getByLabelText('Ταχυδρομικός κώδικας')).toHaveValue('152 31');
		expect(screen.getByLabelText('Πόλη ή περιοχή')).toHaveClass('-mt-px', 'rounded-t-none');
		expect(screen.queryByTestId('place-postal-code-error')).toBeNull();
	});

	it('U-65.6: each field stops at the server’s limit; the postal code keeps digits and a space alone, and says so until it has five', async () => {
		const onChange = vi.fn();
		render(Harness, { props: { start: EMPTY, onChange } });
		expect(screen.getByLabelText('Οδός και αριθμός')).toHaveAttribute('maxlength', '200');
		expect(screen.getByLabelText('Πόλη ή περιοχή')).toHaveAttribute('maxlength', '200');
		const postal = screen.getByLabelText('Ταχυδρομικός κώδικας');
		expect(postal).toHaveAttribute('maxlength', '6');
		expect(postal).toHaveAttribute('inputmode', 'numeric');
		await userEvent.type(postal, '1a5<2');
		expect(postal).toHaveValue('152');
		expect(screen.getByTestId('place-postal-code-error')).toHaveTextContent(
			'Ο ταχυδρομικός κώδικας έχει 5 ψηφία.'
		);
		expect(screen.getByTestId('place-postal-code-error')).toHaveAttribute('role', 'alert');
		await userEvent.type(postal, ' 31');
		expect(postal).toHaveValue('152 31');
		expect(screen.queryByTestId('place-postal-code-error')).toBeNull();
		await userEvent.type(screen.getByLabelText('Πόλη ή περιοχή'), 'Χ');
		expect(onChange).toHaveBeenLastCalledWith({ city: 'Χ' });
		expect(onChange.mock.calls.some(([edits]) => /[^\d ]/u.test(edits.postalCode ?? ''))).toBe(
			false
		);
	});
});
