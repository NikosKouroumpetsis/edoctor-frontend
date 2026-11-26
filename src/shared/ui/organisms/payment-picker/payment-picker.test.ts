import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import PaymentPicker from './payment-picker.svelte';

const labels = {
	group: 'Τρόποι πληρωμής',
	options: {
		CASH: { title: 'Μετρητά', description: 'Την ημέρα.' },
		CARD: { title: 'Κάρτα' },
		IRIS: { title: 'IRIS' },
		STUDENT_CARD: { title: 'Φοιτητική κάρτα' },
		UNEMPLOYMENT_CARD: { title: 'Κάρτα ανεργίας' }
	}
};

describe('PaymentPicker (D-W53-39: the sign-up’s ways to pay, shared)', () => {
	it('🔴 U-111.2: exactly the five ways, one under the other, in ONE group; the chosen ones ticked', () => {
		render(PaymentPicker, {
			props: { labels, value: ['CARD', 'ONLINE_CARD'], onChange: vi.fn(), testId: 'pay' }
		});
		expect(screen.getByRole('group', { name: 'Τρόποι πληρωμής' })).toBeInTheDocument();
		for (const way of ['CASH', 'CARD', 'IRIS', 'STUDENT_CARD', 'UNEMPLOYMENT_CARD']) {
			expect(screen.getByTestId(`pay-${way}`)).toBeInTheDocument();
		}
		expect(screen.queryByTestId('pay-ONLINE_CARD')).toBeNull();
		expect(screen.getByTestId('pay-CARD')).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByTestId('pay-CASH')).toHaveAttribute('aria-checked', 'false');
	});

	it('🔴 U-111.2 (negative): a press sends only the five offered, in their order — an online way kept is never sent back', async () => {
		const onChange = vi.fn();
		render(PaymentPicker, {
			props: { labels, value: ['IRIS', 'ONLINE_CARD'], onChange, testId: 'pay' }
		});
		await userEvent.click(screen.getByTestId('pay-CASH'));
		expect(onChange).toHaveBeenLastCalledWith(['CASH', 'IRIS']);
	});
});
