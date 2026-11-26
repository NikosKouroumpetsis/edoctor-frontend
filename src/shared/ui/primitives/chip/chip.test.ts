import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { platform } from '$shared/design/tokens';
import Chip from './chip.svelte';

const pillOf = (button: HTMLElement) =>
	button.querySelector('[data-slot="chip-pill"]') as HTMLElement;

describe('Chip', () => {
	it('U-03.1: is a 48 toggle around a 40 pill; at rest card with a border (K1.4)', async () => {
		const user = userEvent.setup({ delay: null });
		const onclick = vi.fn();
		render(Chip, { props: { label: 'Κάρτα', onclick } });
		const chip = screen.getByRole('button', { name: 'Κάρτα' });
		expect(chip).toHaveClass('min-h-touch', 'min-w-touch');
		expect(chip).toHaveAttribute('aria-pressed', 'false');
		expect(pillOf(chip)).toHaveClass(
			'rounded-full',
			'border',
			'border-border',
			'bg-card',
			'min-h-control-sm',
			'px-4'
		);
		expect(screen.getByText('Κάρτα')).toHaveClass(
			'font-medium',
			'text-label-lg',
			'text-foreground'
		);
		await user.click(chip);
		expect(onclick).toHaveBeenCalledOnce();
	});

	it('U-03.1: selected is the solid primary pill; tinted is the filter tint with primary-text', () => {
		const filled = render(Chip, { props: { label: 'Α', selected: true } });
		const a = screen.getByRole('button', { name: 'Α' });
		expect(a).toHaveAttribute('aria-pressed', 'true');
		expect(pillOf(a)).toHaveClass('border-primary', 'bg-primary');
		expect(screen.getByText('Α')).toHaveClass('text-primary-foreground');
		filled.unmount();

		render(Chip, {
			props: { label: 'Β', selected: true, variant: 'tinted', icon: 'card-outline', count: '12' }
		});
		const b = screen.getByRole('button', { name: 'Β 12' });
		expect(pillOf(b)).toHaveClass('border-primary', 'bg-primary/10');
		expect(screen.getByText('Β')).toHaveClass('text-primary-text');
		expect(screen.getByText('12')).toHaveClass('text-label-md', 'text-primary-text');
		expect(b.querySelector('[data-icon="card-outline"]')).toHaveClass('icon-sm', 'text-primary');
	});

	it('U-24.3: `outline` is the results’ filters chip — chosen ⇒ the 2 dark ring (inset) on the band, the words dark, the count muted', () => {
		const chosen = render(Chip, {
			props: {
				label: 'Κάρτα',
				selected: true,
				variant: 'outline',
				icon: 'card-outline',
				count: '64'
			}
		});
		const card = screen.getByRole('button', { name: 'Κάρτα 64' });
		expect(pillOf(card)).toHaveClass(
			'border-foreground',
			'bg-background',
			'ring-1',
			'ring-inset',
			'ring-foreground'
		);
		expect(pillOf(card)).not.toHaveClass('bg-primary', 'bg-primary/10');
		expect(screen.getByText('Κάρτα')).toHaveClass('text-foreground');
		expect(screen.getByText('64')).toHaveClass('text-muted-foreground');
		expect(card.querySelector('[data-icon="card-outline"]')).toHaveClass('text-foreground');
		chosen.unmount();

		render(Chip, { props: { label: 'Μετρητά', variant: 'outline' } });
		const idle = screen.getByRole('button', { name: 'Μετρητά' });
		expect(pillOf(idle)).toHaveClass('border-border', 'bg-card');
		expect(pillOf(idle)).not.toHaveClass('ring-1');
	});

	it('D-W4-28 (screen 50’s `.a-chip.on`): `contrast` is the chosen pill filled dark with light words; at rest it is every chip’s card', () => {
		const chosen = render(Chip, {
			props: { label: 'Επερχόμενα', href: '/appointments', selected: true, variant: 'contrast' }
		});
		const link = screen.getByRole('link', { name: 'Επερχόμενα' });
		expect(link).toHaveAttribute('aria-current', 'page');
		expect(pillOf(link)).toHaveClass('border-foreground', 'bg-foreground');
		expect(pillOf(link)).not.toHaveClass('ring-1', 'bg-primary', 'bg-background');
		expect(screen.getByText('Επερχόμενα')).toHaveClass('text-card');
		chosen.unmount();

		render(Chip, {
			props: {
				label: 'Ιστορικό',
				href: '/appointments?tab=history',
				variant: 'contrast',
				hover: false
			}
		});
		const idle = screen.getByRole('link', { name: 'Ιστορικό' });
		expect(idle).not.toHaveAttribute('aria-current');
		expect(pillOf(idle)).toHaveClass('border-border', 'bg-card');
		expect(pillOf(idle)).not.toHaveClass('bg-foreground');
		expect(screen.getByText('Ιστορικό')).toHaveClass('text-foreground');
		// U-100: no colour under the pointer when the caller asks for none.
		expect(pillOf(idle).className).not.toMatch(/hover:/u);
	});

	it('D-W4-66 (screen 50’s `.a-chip`, `appt.css:73`): `size="tab"` is a page’s tab — a 36 pill, 14 words — inside the same 48 target', () => {
		render(Chip, {
			props: {
				label: 'Ιστορικό',
				href: '/appointments?tab=history',
				variant: 'contrast',
				size: 'tab'
			}
		});
		const link = screen.getByRole('link', { name: 'Ιστορικό' });
		expect(link).toHaveClass('min-h-touch', 'min-w-touch');
		expect(pillOf(link)).toHaveClass('min-h-chip-tab', 'px-4');
		expect(pillOf(link)).not.toHaveClass('min-h-control-sm', 'min-h-control-xs');
		expect(screen.getByText('Ιστορικό')).toHaveClass('text-body-sm', 'font-medium');
		expect(screen.getByText('Ιστορικό')).not.toHaveClass('text-label-lg');
		expect(platform.spacing['chip-tab']).toBe(36);
	});

	it('U-24.3 (NIT-3 of r1): the count sits on the label’s baseline, as the prototype’s `.fchip small` — never raised', () => {
		render(Chip, { props: { label: 'Κάρτα', variant: 'outline', count: '64' } });
		const pair = screen.getByText('64').parentElement;
		expect(pair).toHaveAttribute('data-slot', 'chip-label-count');
		expect(pair).toHaveClass('inline-flex', 'items-baseline');
		expect(pair).toContainElement(screen.getByText('Κάρτα'));
	});

	it('U-24.3 (negative, final round): on a narrow chip only the label gives way — the count never shrinks nor is clipped', () => {
		render(Chip, {
			props: { label: 'Πληρωμή με κάρτα στο ιατρείο', variant: 'outline', count: '1.234' }
		});
		const count = screen.getByText('1.234');
		expect(count).toHaveAttribute('data-slot', 'chip-count');
		expect(count).toHaveClass('shrink-0', 'whitespace-nowrap');
		expect(count).not.toHaveClass('truncate');
		expect(count.className).not.toMatch(/\b(overflow-|line-clamp-|text-ellipsis)/);
		expect(screen.getByText('Πληρωμή με κάρτα στο ιατρείο')).toHaveClass('truncate');
	});

	it('wave 5.1 · screen 67 (`.l-n`): `countLook="bubble"` draws the count as a 20 round bubble — the chip’s grey when idle, the page’s fill on the chosen dark chip; the words stay the label’s', () => {
		const { unmount } = render(Chip, {
			props: {
				label: 'Αιτήματα',
				href: '/doctor/appointments?tab=requests',
				variant: 'contrast',
				size: 'tab',
				count: '2',
				countLook: 'bubble',
				hover: false
			}
		});
		const idle = screen.getByText('2');
		expect(idle).toHaveAttribute('data-look', 'bubble');
		expect(idle).toHaveClass('h-5', 'min-w-5', 'rounded-full', 'bg-chip', 'text-foreground');
		expect(idle).toHaveClass('shrink-0', 'whitespace-nowrap', 'font-semibold');
		expect(screen.getByRole('link', { name: 'Αιτήματα 2' })).toBeInTheDocument();
		unmount();
		render(Chip, {
			props: {
				label: 'Αιτήματα',
				href: '/doctor/appointments?tab=requests',
				variant: 'contrast',
				size: 'tab',
				count: '2',
				countLook: 'bubble',
				selected: true,
				hover: false
			}
		});
		const chosen = screen.getByText('2');
		expect(chosen).toHaveClass('bg-card', 'text-foreground');
		expect(chosen).not.toHaveClass('bg-chip');
	});

	it('(negative) the default count is the words after the label — no bubble', () => {
		render(Chip, { props: { label: 'Κάρτα', variant: 'outline', count: '64' } });
		const count = screen.getByText('64');
		expect(count).toHaveAttribute('data-look', 'text');
		expect(count).not.toHaveClass('rounded-full', 'bg-chip');
	});

	it('U-24.3 (negative, NIT-3 of r1): a chip without a count draws its label alone (no pair)', () => {
		render(Chip, { props: { label: 'Μετρητά', variant: 'outline' } });
		const chip = screen.getByRole('button', { name: 'Μετρητά' });
		expect(chip.querySelector('[data-slot="chip-label-count"]')).toBeNull();
		expect(screen.getByText('Μετρητά').parentElement).toHaveAttribute('data-slot', 'chip-pill');
	});

	it('U-03.1: a removable chip shows the ✕ and calls onRemove, not onclick', async () => {
		const user = userEvent.setup({ delay: null });
		const onRemove = vi.fn();
		const onclick = vi.fn();
		render(Chip, {
			props: { label: 'Αθήνα', removable: true, onRemove, onclick, 'aria-label': 'Αφαίρεση: Αθήνα' }
		});
		const chip = screen.getByRole('button', { name: 'Αφαίρεση: Αθήνα' });
		expect(chip).not.toHaveAttribute('aria-pressed');
		expect(chip.querySelector('[data-icon="close"]')).not.toBeNull();
		await user.click(chip);
		expect(onRemove).toHaveBeenCalledOnce();
		expect(onclick).not.toHaveBeenCalled();
	});

	it('U-03.1: size sm is the 32 pill with the label-md role; disabled dims and refuses', () => {
		render(Chip, { props: { label: 'Μικρό', size: 'sm', disabled: true } });
		const chip = screen.getByRole('button', { name: 'Μικρό' });
		expect(pillOf(chip)).toHaveClass('min-h-control-xs', 'px-3');
		expect(screen.getByText('Μικρό')).toHaveClass('text-label-md');
		expect(chip).toBeDisabled();
		expect(chip).toHaveClass('disabled:opacity-50');
	});

	it('U-58.1 (app = web): `phoneVariant` draws the chosen chip as another variant below 744 — the application’s outline ring — and `variant` from 744', () => {
		render(Chip, {
			props: {
				label: 'Όλα',
				href: '/help',
				selected: true,
				variant: 'tinted',
				phoneVariant: 'outline'
			}
		});
		const link = screen.getByRole('link', { name: 'Όλα' });
		expect(link).toHaveAttribute('aria-current', 'page');
		expect(pillOf(link)).toHaveClass(
			'max-tablet:border-foreground',
			'max-tablet:ring-1',
			'max-tablet:ring-foreground',
			'tablet:border-primary',
			'tablet:bg-primary/10'
		);
		expect(pillOf(link)).not.toHaveClass('bg-primary/10');
		expect(screen.getByText('Όλα')).toHaveClass(
			'max-tablet:text-foreground',
			'tablet:text-primary-text'
		);
	});

	it('U-58.1 (negative): an idle chip is the same at every width, whatever its zones', () => {
		render(Chip, {
			props: {
				label: 'Άρθρα',
				href: '/articles?type=article',
				variant: 'tinted',
				phoneVariant: 'outline'
			}
		});
		const pill = pillOf(screen.getByRole('link', { name: 'Άρθρα' }));
		expect(pill).toHaveClass('border-border', 'bg-card');
		expect(pill.className).not.toMatch(/tablet:/u);
	});
	it('U-28.4: a chip not chosen darkens under the pointer (the default, a link too); U-100 / D-W3-27: `hover={false}` never — the pill otherwise the same', () => {
		const hovers = (node: HTMLElement) =>
			[...node.classList].filter((name) => name.includes('hover:'));
		const withHover = render(Chip, { props: { label: '30 λεπτά', variant: 'outline' } });
		const pill = () => pillOf(screen.getByRole('button', { name: '30 λεπτά' }));
		expect(hovers(pill())).toEqual(['can-hover:group-enabled:group-hover:border-foreground']);
		const kept = [...pill().classList].filter((name) => !name.includes('hover:'));
		withHover.unmount();
		const without = render(Chip, {
			props: { label: '30 λεπτά', variant: 'outline', hover: false }
		});
		expect(hovers(pill())).toEqual([]);
		expect([...pill().classList]).toEqual(kept);
		without.unmount();
		render(Chip, { props: { label: 'Άρθρα', href: '/articles', hover: false } });
		const link = screen.getByRole('link', { name: 'Άρθρα' });
		expect(hovers(link.querySelector('[data-slot="chip-pill"]') as HTMLElement)).toEqual([]);
	});

	it('🔴 D-W53-73 (`89-hours/shots/m-step.png`, `sw.css` `.w-hr .b-pill`): `variant="ring"` — the chosen pill ringed 2 in the words’ colour (border and inset ring, no reflow), NO fill, its words bold; idle the thin `line-2` border', () => {
		const chosen = render(Chip, { props: { label: '30 λεπτά', variant: 'ring', selected: true } });
		const pill = () => pillOf(screen.getByRole('button', { name: '30 λεπτά' }));
		expect(pill()).toHaveClass(
			'border-foreground',
			'bg-card',
			'ring-1',
			'ring-foreground',
			'ring-inset'
		);
		expect(pill().className).not.toMatch(/\bbg-(?:background|foreground|primary)\b/u);
		const words = pill().querySelector('span') as HTMLElement;
		expect(words).toHaveClass('font-semibold', 'text-foreground');
		expect(words).not.toHaveClass('font-medium');
		chosen.unmount();
		render(Chip, { props: { label: '30 λεπτά', variant: 'ring' } });
		expect(pill()).toHaveClass('border-line-2', 'bg-card');
		expect(pill()).not.toHaveClass('ring-1');
		expect(pill().querySelector('span')).toHaveClass('font-medium');
	});
});
