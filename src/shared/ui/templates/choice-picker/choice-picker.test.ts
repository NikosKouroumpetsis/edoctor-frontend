import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import Harness from './choice-picker.harness.svelte';

const user = () => userEvent.setup({ delay: null });
const words = (element: Element) => element.textContent?.replace(/\s+/gu, ' ').trim();

describe('ChoicePicker / ChoiceDialog (D-W61-5A: screen 89’s «Ιατρείο», shared)', () => {
	it('🔴 D-W61-5A (`sw.css` `.w-hrpick`): the box — the 40 tile with the caller’s glyph, the small word over the choice (16 / 600, one line), «⌄»; it says it opens a window', () => {
		render(Harness);
		const box = screen.getByTestId('choice-box');
		expect(box.tagName).toBe('BUTTON');
		expect(box).toHaveAttribute('aria-haspopup', 'dialog');
		expect(box).toHaveClass('mt-4', 'min-h-touch', 'rounded-md', 'border-input');
		expect(words(box)).toBe('Ιατρείο Λεωφ. Κηφισίας 120');
		expect(box.querySelector('[data-slot="choice-picker-value"]')).toHaveClass(
			'truncate',
			'text-body-lg',
			'font-semibold'
		);
		expect(box.querySelector('.size-control-sm.bg-chip svg')).not.toBeNull();
		expect(box.querySelector('[data-icon="chevron-down"]')).not.toBeNull();
		expect(screen.queryByTestId('choice-window')).toBeNull();
	});

	it('🔴 D-W53-67 · U-112: a press opens the window — its title the box’s word, the choices one under the other with their line, the chosen one checked', async () => {
		render(Harness);
		await user().click(screen.getByTestId('choice-box'));
		const dialog = await screen.findByTestId('choice-window');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent('Ιατρείο');
		const rows = within(screen.getByTestId('choice-window-rows')).getAllByRole('radio');
		expect(rows.map(words)).toEqual([
			'Λεωφ. Κηφισίας 120 115 26 Αθήνα · έδρα',
			'Πατησίων 45 106 81 Αθήνα',
			'Ηρώων Πολυτεχνείου 8'
		]);
		expect(rows.map((row) => row.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
	});

	it('another choice closes the window and is handed on; the chosen one again closes it and hands on nothing', async () => {
		const onPick = vi.fn();
		render(Harness, { props: { onPick } });
		await user().click(screen.getByTestId('choice-box'));
		let dialog = await screen.findByTestId('choice-window');
		await user().click(within(dialog).getAllByRole('radio')[1]);
		expect(onPick).toHaveBeenCalledExactlyOnceWith('b');
		expect(dialog).toHaveAttribute('data-state', 'closed');
		await user().click(screen.getByTestId('choice-box'));
		dialog = await screen.findByTestId('choice-window');
		await user().click(within(dialog).getAllByRole('radio')[0]);
		expect(onPick).toHaveBeenCalledOnce();
		expect(dialog).toHaveAttribute('data-state', 'closed');
	});

	it('(negative) a choice the options do not hold: the box shows none, no row is checked', async () => {
		render(Harness, { props: { value: 'x' } });
		expect(words(screen.getByTestId('choice-box'))).toBe('Ιατρείο');
		await user().click(screen.getByTestId('choice-box'));
		const rows = within(await screen.findByTestId('choice-window-rows')).getAllByRole('radio');
		expect(rows.every((row) => row.getAttribute('aria-checked') === 'false')).toBe(true);
	});

	it('🔴 D-W61-5C (`till.js` `srSheet` start): the window alone — a question on its lines, its line of what it means, and with `closeOnPick` off it stays open for the caller’s write', async () => {
		const onPick = vi.fn();
		render(Harness, { props: { dialog: true, open: true, closeOnPick: false, onPick } });
		const dialog = await screen.findByTestId('choice-dialog');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Με ποια σειρά ανοίγει η «Νέα απόδειξη»;'
		);
		expect(within(dialog).getByRole('heading', { level: 2 })).not.toHaveClass('truncate');
		expect(screen.getByTestId('choice-dialog-lead')).toHaveTextContent(
			'Ισχύει για αυτό το ιατρείο.'
		);
		await user().click(within(dialog).getAllByRole('radio')[2]);
		expect(onPick).toHaveBeenCalledExactlyOnceWith('c');
		expect(dialog).toHaveAttribute('data-state', 'open');
	});

	it('(negative) `disabled`: the choice shown, no press taken (a write on its way)', async () => {
		const onPick = vi.fn();
		render(Harness, { props: { dialog: true, open: true, disabled: true, onPick } });
		const dialog = await screen.findByTestId('choice-dialog');
		const rows = within(dialog).getAllByRole('radio');
		expect(rows[0]).toHaveAttribute('aria-checked', 'true');
		await user().click(rows[1]);
		expect(onPick).not.toHaveBeenCalled();
		expect(dialog).toHaveAttribute('data-state', 'open');
	});
});
