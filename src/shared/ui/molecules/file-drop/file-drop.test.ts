import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import FileDrop from './file-drop.svelte';

const WORDS = {
	title: 'Σύρετε εδώ μια εικόνα',
	hint: 'ή',
	browseLabel: 'διαλέξτε αρχείο',
	accept: 'image/png,image/jpeg,image/webp'
};

const picture = (name = 'logo.png', type = 'image/png') => new File(['x'], name, { type });

/** A drag event carrying files (jsdom has no `DataTransfer` of its own). */
function drag(target: Element, type: 'dragOver' | 'drop' | 'dragLeave', files: File[] = []) {
	return fireEvent[type](target, { dataTransfer: { files, types: ['Files'] } });
}

afterEach(() => cleanup());

describe('FileDrop (wave 6.3, screen 127: a file dropped or chosen; shared, U-02.1)', () => {
	it('ONE button with the caller’s words, the underlined way to the files, a hidden chooser of the caller’s types', () => {
		render(FileDrop, { props: { ...WORDS, onFiles: vi.fn(), testId: 'drop' } });
		const zone = screen.getByRole('button', {
			name: 'Σύρετε εδώ μια εικόνα ή διαλέξτε αρχείο'
		});
		expect(zone).toHaveAttribute('data-slot', 'file-drop');
		expect(zone).toHaveAttribute('data-testid', 'drop');
		expect(zone.className).toContain('border-dashed');
		expect(screen.getByText('διαλέξτε αρχείο').className).toContain('underline');
		const input = document.querySelector<HTMLInputElement>('[data-slot="file-drop-input"]');
		expect(input?.type).toBe('file');
		expect(input).toHaveAttribute('accept', WORDS.accept);
		expect(input?.hidden).toBe(true);
		expect(input?.multiple).toBe(false);
	});

	it('a press opens the chooser; what it chooses reaches the caller, the first file alone', async () => {
		const onFiles = vi.fn();
		render(FileDrop, { props: { ...WORDS, onFiles } });
		const input = document.querySelector<HTMLInputElement>('[data-slot="file-drop-input"]');
		const opened = vi.spyOn(input as HTMLInputElement, 'click');
		await fireEvent.click(screen.getByRole('button'));
		expect(opened).toHaveBeenCalledTimes(1);
		const first = picture();
		Object.defineProperty(input, 'files', { value: [first, picture('b.png')], configurable: true });
		await fireEvent.change(input as HTMLInputElement);
		expect(onFiles).toHaveBeenCalledWith([first]);
	});

	it('a file held over it darkens the border; a drop hands it over and the border is plain again', async () => {
		const onFiles = vi.fn();
		render(FileDrop, { props: { ...WORDS, onFiles } });
		const zone = screen.getByRole('button');
		await drag(zone, 'dragOver');
		expect(zone).toHaveAttribute('data-drag-over');
		await drag(zone, 'dragLeave');
		expect(zone).not.toHaveAttribute('data-drag-over');
		const file = picture('photo.jpg', 'image/jpeg');
		await drag(zone, 'dragOver');
		await drag(zone, 'drop', [file]);
		expect(onFiles).toHaveBeenCalledWith([file]);
		expect(zone).not.toHaveAttribute('data-drag-over');
	});

	it('`multiple`: every file, in its order', async () => {
		const onFiles = vi.fn();
		render(FileDrop, { props: { ...WORDS, multiple: true, onFiles } });
		const files = [picture('a.png'), picture('b.png')];
		await drag(screen.getByRole('button'), 'drop', files);
		expect(onFiles).toHaveBeenCalledWith(files);
	});

	it('(negative) disabled: neither a press nor a drop reaches the caller; a drop of nothing is nothing', async () => {
		const onFiles = vi.fn();
		const { rerender } = render(FileDrop, { props: { ...WORDS, onFiles, disabled: true } });
		const zone = screen.getByRole('button');
		expect(zone).toBeDisabled();
		await drag(zone, 'drop', [picture()]);
		expect(onFiles).not.toHaveBeenCalled();
		await rerender({ ...WORDS, onFiles, disabled: false });
		await drag(zone, 'drop', []);
		expect(onFiles).not.toHaveBeenCalled();
	});

	it('(negative, U-65.6) the caller’s words are text, never HTML', () => {
		render(FileDrop, { props: { ...WORDS, title: '<b>x</b>', onFiles: vi.fn() } });
		expect(screen.getByRole('button').querySelector('b')).toBeNull();
		expect(screen.getByRole('button')).toHaveTextContent('<b>x</b>');
	});
});
