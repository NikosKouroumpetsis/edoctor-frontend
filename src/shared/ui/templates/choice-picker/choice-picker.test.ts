import { describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/svelte';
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

	it('🔴 w64-w8b Ε5 (screen 137, `m-office-o2.png`): without a glyph the box is a labelled field — no tile, the small word over the choice, «⌄»; the same window', async () => {
		render(Harness, { props: { bare: true } });
		const box = screen.getByTestId('choice-box');
		expect(box.querySelector('.size-control-sm.bg-chip')).toBeNull();
		expect(words(box)).toBe('Ιατρείο Λεωφ. Κηφισίας 120');
		expect(box).toHaveClass('w-full', 'min-h-touch', 'rounded-md', 'border-input');
		expect(box.querySelector('[data-icon="chevron-down"]')).not.toBeNull();
		await user().click(box);
		expect(
			within(await screen.findByTestId('choice-window')).getByRole('heading', { level: 2 })
		).toHaveTextContent('Ιατρείο');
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

	it('🔴 D-W62-14 (`sale.js` `pmSheet` `.w-php`): a line under the choices of the box’s window — what another choice would cost; none without one', async () => {
		render(Harness, {
			props: { note: 'Οι αλλαγές που δεν αποθηκεύσατε σε αυτό το ιατρείο χάνονται.' }
		});
		await user().click(screen.getByTestId('choice-box'));
		const dialog = await screen.findByTestId('choice-window');
		const note = within(dialog).getByTestId('choice-window-note');
		expect(note).toHaveTextContent('Οι αλλαγές που δεν αποθηκεύσατε σε αυτό το ιατρείο χάνονται.');
		expect(note).toHaveClass('text-body-md', 'text-muted-foreground');
		// Under the rows, never over them (the window's `lead` is the line over them).
		const rows = screen.getByTestId('choice-window-rows');
		expect(rows.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('(negative) no `note`: nothing under the choices, and markup in one stays words', async () => {
		render(Harness);
		await user().click(screen.getByTestId('choice-box'));
		await screen.findByTestId('choice-window');
		expect(screen.queryByTestId('choice-window-note')).toBeNull();
		cleanup();
		render(Harness, { props: { note: '<img src=x onerror=alert(1)>' } });
		await user().click(screen.getByTestId('choice-box'));
		const note = await screen.findByTestId('choice-window-note');
		expect(note).toHaveTextContent('<img src=x onerror=alert(1)>');
		expect(note.querySelector('img')).toBeNull();
	});

	it('D-W62-78 (`sale.js` `.q-isheet`, screen 108): a box under the rows and the window’s own buttons — a press only chooses, the buttons decide', async () => {
		const onPick = vi.fn();
		const onDone = vi.fn();
		render(Harness, {
			props: { dialog: true, open: true, closeOnPick: false, extras: true, onPick, onDone }
		});
		const dialog = await screen.findByTestId('choice-dialog');
		const box = within(dialog).getByTestId('choice-dialog-box');
		const rows = within(dialog).getByTestId('choice-dialog-rows');
		expect(rows.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		await user().click(within(dialog).getAllByRole('radio')[1]);
		expect(onPick).toHaveBeenCalledExactlyOnceWith('b');
		expect(dialog).toHaveAttribute('data-state', 'open');
		const footer = dialog.querySelector('[data-slot="action-dialog-footer"]');
		expect(footer).not.toBeNull();
		await user().click(within(footer as HTMLElement).getByRole('button', { name: 'Επιλογή' }));
		expect(onDone).toHaveBeenCalledOnce();
	});

	it('(negative) without `after` / `footer`: nothing under the rows, no footer of buttons', async () => {
		render(Harness, { props: { dialog: true, open: true } });
		const dialog = await screen.findByTestId('choice-dialog');
		expect(within(dialog).queryByTestId('choice-dialog-box')).toBeNull();
		expect(dialog.querySelector('[data-slot="action-dialog-footer"]')).toBeNull();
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
