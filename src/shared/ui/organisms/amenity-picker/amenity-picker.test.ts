import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { NO_OFFICE_AMENITIES } from '$shared/lib/office-form';
import Harness from './amenity-picker.harness.svelte';

describe('AmenityPicker (D-W53-39: the sign-up’s amenities, shared)', () => {
	it('U-112.1: the cards one under the other in ONE group; the elevator only off the ground floor', async () => {
		const { unmount } = render(Harness, { props: { floor: 2 } });
		expect(screen.getByRole('group', { name: 'Τι έχει' })).toBeInTheDocument();
		for (const id of ['parking', 'disabilityAccess', 'elevator', 'nearPublicTransport']) {
			expect(screen.getByTestId(`amenity-${id}`)).toBeInTheDocument();
		}
		unmount();
		render(Harness, { props: { floor: 0 } });
		expect(screen.queryByTestId('amenity-elevator')).toBeNull();
	});

	it('Ε6: Parking opens its kinds, in the server’s order; letting it go takes the kinds with it', async () => {
		const onChange = vi.fn();
		render(Harness, { props: { onChange } });
		await userEvent.click(screen.getByTestId('amenity-parking'));
		expect(onChange).toHaveBeenLastCalledWith({ ...NO_OFFICE_AMENITIES, parking: true });
		await userEvent.click(screen.getByTestId('parking-kind-STREET'));
		await userEvent.click(screen.getByTestId('parking-kind-PRIVATE'));
		expect(onChange).toHaveBeenLastCalledWith({
			...NO_OFFICE_AMENITIES,
			parking: true,
			parkingKinds: ['PRIVATE', 'STREET']
		});
		await userEvent.click(screen.getByTestId('amenity-parking'));
		expect(onChange).toHaveBeenLastCalledWith(NO_OFFICE_AMENITIES);
		expect(screen.queryByTestId('parking-kind')).toBeNull();
	});

	it('Ε6 (negative): the access’s details go with it; an elevator kept on the ground floor is never chosen', async () => {
		const onChange = vi.fn();
		render(Harness, {
			props: {
				floor: 0,
				onChange,
				start: {
					...NO_OFFICE_AMENITIES,
					disabilityAccess: true,
					accessibleToilet: true,
					elevator: true
				}
			}
		});
		expect(screen.getByTestId('access-detail-accessibleToilet')).toHaveAttribute(
			'aria-checked',
			'true'
		);
		await userEvent.click(screen.getByTestId('amenity-disabilityAccess'));
		expect(onChange).toHaveBeenLastCalledWith(NO_OFFICE_AMENITIES);
	});
});
