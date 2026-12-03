import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import Harness from './check-rows.harness.svelte';
import CheckRows from './check-rows.svelte';

const options = [
	{ value: 'visit', label: 'Επίσκεψη', detail: '30 λεπτά · 60 €' },
	{ value: 'ecg', label: 'Ηλεκτροκαρδιογράφημα', detail: '20 λεπτά · 30 €' }
];

describe('CheckRows (many choices; shared since D-W51-52)', () => {
	it('🔴 U-112: one row under the other, framed, each a checkbox with its words and its muted line', () => {
		render(CheckRows, {
			props: { label: 'Υπηρεσίες', options, values: ['ecg'], onToggle: () => {}, testId: 'rows' }
		});
		const group = screen.getByRole('group', { name: 'Υπηρεσίες' });
		expect(group).toHaveAttribute('data-slot', 'check-rows');
		expect(group.className).toContain('flex-col');
		expect(group.className).not.toMatch(/\bgrid-cols-|\bflex-row\b/);
		const boxes = screen.getAllByRole('checkbox');
		expect(boxes.map((box) => box.getAttribute('aria-checked'))).toEqual(['false', 'true']);
		expect(boxes[0]).toHaveTextContent('Επίσκεψη 30 λεπτά · 60 €');
		expect(boxes[0].className).toContain('min-h-control-xl');
		expect(boxes[1].className).toContain('border-t');
		const tick = boxes[1].querySelector('[data-slot="check-rows-box"]');
		expect(tick).toHaveAttribute('data-state', 'checked');
		expect(tick?.className).toContain('rounded-checkbox');
	});

	it('D-W61-2L (screen 99): the box keeps its square beside words that wrap to several lines', () => {
		render(CheckRows, {
			props: { label: 'Υπηρεσίες', options, values: [], onToggle: () => {}, testId: 'rows' }
		});
		for (const row of screen.getAllByRole('checkbox')) {
			expect(row.querySelector('[data-slot="check-rows-box"]')?.className).toMatch(/\bshrink-0\b/);
		}
	});

	it('a press names its row’s value; the caller says what is chosen', async () => {
		const onToggle = vi.fn();
		render(CheckRows, { props: { label: 'Υπηρεσίες', options, values: [], onToggle } });
		await userEvent.click(screen.getByRole('checkbox', { name: /Ηλεκτροκαρδιογράφημα/u }));
		expect(onToggle).toHaveBeenCalledWith('ecg');
		expect(
			screen.getAllByRole('checkbox').every((box) => box.getAttribute('aria-checked') === 'false')
		).toBe(true);
	});

	it('🔴 D-W52-59 · U-112: a row the caller holds back stays in the list, dimmed and `aria-disabled`, and its press names nothing; the chosen rows and the free ones answer as before', async () => {
		const onToggle = vi.fn();
		render(CheckRows, {
			props: {
				label: 'Υπηρεσίες',
				options: [
					{ value: 'visit', label: 'Επίσκεψη' },
					{ value: 'ecg', label: 'Ηλεκτροκαρδιογράφημα', disabled: true },
					{ value: 'echo', label: 'Υπέρηχος καρδιάς', disabled: false }
				],
				values: ['visit'],
				onToggle
			}
		});
		const [chosen, held, free] = screen.getAllByRole('checkbox');
		expect(held).toHaveAttribute('aria-disabled', 'true');
		expect(held).toHaveAttribute('aria-checked', 'false');
		// It is no `disabled` button: it keeps its place for the keyboard, and a reader hears why it does not answer.
		expect(held).not.toBeDisabled();
		expect(held.querySelector('[data-slot="check-rows-box"]')?.className).toContain('opacity-45');
		expect(held.firstElementChild?.className).toContain('opacity-45');
		expect(chosen).not.toHaveAttribute('aria-disabled');
		expect(free).not.toHaveAttribute('aria-disabled');
		expect(chosen.innerHTML).not.toContain('opacity-45');
		expect(free.innerHTML).not.toContain('opacity-45');

		await userEvent.click(held);
		held.focus();
		await userEvent.keyboard('{Enter}');
		await userEvent.keyboard(' ');
		expect(onToggle).not.toHaveBeenCalled();

		await userEvent.click(chosen);
		await userEvent.click(free);
		expect(onToggle.mock.calls).toEqual([['visit'], ['echo']]);
	});

	it('🔴 D-W53-58 (screen 88): a `followed` row ends closer (48, 2 at its bottom) and the caller’s `after` stands under it inside the frame — a link of its own, never inside the row’s button; the next row keeps its line above it', () => {
		render(Harness, {
			props: {
				options: [
					{ value: 'a', label: 'Α', followed: true },
					{ value: 'b', label: 'Β', followed: false },
					{ value: 'c', label: 'Γ' }
				],
				values: ['a']
			}
		});
		const group = screen.getByTestId('rows');
		const [first, second, third] = screen.getAllByRole('checkbox');
		expect(first.className).toContain('min-h-control-md');
		expect(first.className).toContain('pb-0.5');
		expect(second.className).not.toContain('min-h-control-md');
		expect(third.className).not.toContain('pb-0.5');
		const link = screen.getByTestId('after-a');
		expect(link).toHaveAttribute('href', '#a');
		expect(group).toContainElement(link);
		expect(first).not.toContainElement(link);
		// It stands right under its row, above the next row and its line.
		expect(first.nextElementSibling).toBe(link);
		expect(link.nextElementSibling).toBe(second);
		expect(second.className).toContain('border-t');
		expect(screen.queryByTestId('after-b')).toBeNull();
		expect(screen.queryByTestId('after-c')).toBeNull();
	});

	it('(negative) a `followed` row without an `after` is a row as any other', () => {
		render(CheckRows, {
			props: {
				label: 'x',
				options: [{ value: 'a', label: 'A', followed: true }],
				values: [],
				onToggle: () => {}
			}
		});
		const box = screen.getByRole('checkbox');
		expect(box.className).not.toContain('min-h-control-md');
		expect(box.nextElementSibling).toBeNull();
	});

	it('🔴 D-W61-94 (screen 106, `till.css` `.k-ms .k-iamt`): a figure at the row’s end, between its words and its box — 15 / 600, figures of one width; muted words in its place in a narrow column; a row without one keeps its shape', () => {
		render(CheckRows, {
			props: {
				label: 'x',
				options: [
					{ value: 'a', label: 'Α', detail: 'δ', trailing: '80,00 €' },
					{ value: 'b', label: 'Β', trailing: 'Αργότερα', trailingMuted: true },
					{ value: 'c', label: 'Γ' }
				],
				values: ['a', 'b'],
				onToggle: () => {}
			}
		});
		const [first, second, third] = screen.getAllByRole('checkbox');
		const figure = first.querySelector('[data-slot="check-rows-trailing"]');
		expect(figure).toHaveTextContent('80,00 €');
		expect(figure?.className).toMatch(/\btabular-nums\b/);
		expect(figure?.className).toMatch(/\bfont-semibold\b/);
		expect(figure?.nextElementSibling).toHaveAttribute('data-slot', 'check-rows-box');
		expect(first.firstElementChild?.className).toMatch(/\bflex-1\b/);
		const words = second.querySelector('[data-slot="check-rows-trailing"]');
		expect(words).toHaveAttribute('data-muted');
		expect(words?.className).toContain('max-w-price-min-w');
		expect(words?.className).toContain('text-muted-foreground');
		expect(third.querySelector('[data-slot="check-rows-trailing"]')).toBeNull();
		expect(third.firstElementChild?.className).not.toMatch(/\bflex-1\b/);
		expect(first).toHaveTextContent('Α δ 80,00 €');
	});

	it('🔴 D-W61-94 (screen 106, `till.css` `.k-mrow.off`): with `mutedUnchecked` a row left out reads muted, its words and its figure 500; a chosen one as ever; without it nothing is muted', () => {
		const props = {
			label: 'x',
			options: [
				{ value: 'a', label: 'Α', trailing: '80,00 €' },
				{ value: 'b', label: 'Β', trailing: '70,00 €' }
			],
			values: ['a'],
			onToggle: () => {}
		};
		const { unmount } = render(CheckRows, { props: { ...props, mutedUnchecked: true } });
		const label = (row: Element) => row.querySelector('[data-slot="check-rows-label"]');
		const figure = (row: Element) => row.querySelector('[data-slot="check-rows-trailing"]');
		const [chosen, left] = screen.getAllByRole('checkbox');
		expect(label(chosen)?.className).toContain('font-semibold text-foreground');
		expect(figure(chosen)?.className).toContain('text-foreground');
		expect(label(left)?.className).toContain('font-medium text-muted-foreground');
		expect(figure(left)?.className).toContain('font-medium text-muted-foreground');
		unmount();
		render(CheckRows, { props });
		const plain = screen.getAllByRole('checkbox')[1];
		expect(label(plain)?.className).toContain('font-semibold text-foreground');
		expect(figure(plain)?.className).not.toContain('text-muted-foreground');
	});

	it('(negative) U-65.6: a word with markup is text; U-100: no colour under the pointer', () => {
		render(CheckRows, {
			props: {
				label: 'x',
				options: [{ value: 'a', label: '<b>A</b>', detail: '<i>d</i>', trailing: '<s>1</s>' }],
				values: [],
				onToggle: () => {}
			}
		});
		const box = screen.getByRole('checkbox');
		expect(box.querySelector('b, i, s')).toBeNull();
		expect(box).toHaveTextContent('<s>1</s>');
		expect(box).toHaveTextContent('<b>A</b>');
		expect(box.className).not.toMatch(/hover:bg-|hover:text-/);
	});
});
