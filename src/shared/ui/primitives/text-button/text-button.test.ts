import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import TextButton from './text-button.svelte';

const labelOf = (target: HTMLElement) => target.querySelector('span') as HTMLElement;

describe('TextButton', () => {
	it('U-03.1: is a 48 target whose label is the caption: semibold body-sm muted', async () => {
		const user = userEvent.setup({ delay: null });
		const onclick = vi.fn();
		render(TextButton, { props: { label: 'Δείτε όλους', onclick } });
		const button = screen.getByRole('button', { name: 'Δείτε όλους' });
		expect(button).toHaveClass('min-h-touch', 'min-w-touch');
		expect(labelOf(button)).toHaveClass('font-semibold', 'text-body-sm', 'text-muted-foreground');
		await user.click(button);
		expect(onclick).toHaveBeenCalledOnce();
	});

	it('U-03.1: each tone has ONE colour; a named role turns the default foreground (S-32.19)', () => {
		const looks = {
			foreground: 'text-foreground',
			primary: 'text-primary-text',
			muted: 'text-muted-foreground',
			danger: 'text-danger-text',
			accent: 'text-accent'
		} as const;
		for (const [tone, colour] of Object.entries(looks)) {
			const view = render(TextButton, { props: { label: tone, tone: tone as keyof typeof looks } });
			expect(labelOf(screen.getByRole('button', { name: tone }))).toHaveClass(colour);
			view.unmount();
		}
		render(TextButton, { props: { label: 'Ρόλος', textClass: 'text-label-md', underline: true } });
		const label = labelOf(screen.getByRole('button', { name: 'Ρόλος' }));
		expect(label).toHaveClass('text-label-md', 'text-foreground', 'underline');
		expect(label).not.toHaveClass('text-body-sm');
	});

	it('🔴 D-W61-3C · U-255.1: `accent` with `underline` is the destructive link of the settings — underlined, the colour of «Διαγραφή ιατρείου», no colour under the pointer (only its line grows)', () => {
		render(TextButton, {
			props: {
				label: 'Αφαίρεση ταμείου',
				tone: 'accent',
				underline: true,
				textClass: 'text-body-md'
			}
		});
		const button = screen.getByRole('button', { name: 'Αφαίρεση ταμείου' });
		expect(labelOf(button)).toHaveClass(
			'text-accent',
			'underline',
			'text-body-md',
			'font-semibold'
		);
		expect(button).toHaveClass('can-hover:not-disabled:hover:[&>span]:decoration-2');
		expect(button.className).not.toMatch(/hover:(?:text|bg)-/u);
	});

	it('U-03.1: an href makes it a link', () => {
		render(TextButton, { props: { label: 'Όροι', href: '/terms' } });
		expect(screen.getByRole('link', { name: 'Όροι' })).toHaveAttribute('href', '/terms');
	});
});
