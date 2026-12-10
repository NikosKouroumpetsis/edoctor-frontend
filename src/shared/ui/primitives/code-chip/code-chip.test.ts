import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import CodeChip from './code-chip.svelte';

describe('CodeChip (D-W62-95: the code chip of the series, shared once it serves two screens)', () => {
	it('a short code on the chip’s fill — 14 / 600, at least a badge wide, figures of one width, never pressable', () => {
		render(CodeChip, { props: { code: 'ΑΠΥ-Α', 'data-testid': 'chip' } });
		const chip = screen.getByTestId('chip');
		expect(chip.tagName).toBe('SPAN');
		expect(chip).toHaveAttribute('data-slot', 'code-chip');
		expect(chip).toHaveTextContent(/^ΑΠΥ-Α$/u);
		expect(chip).toHaveClass(
			'min-w-badge-w',
			'rounded-sm',
			'bg-chip',
			'text-body-sm',
			'font-semibold',
			'tabular-nums',
			'text-foreground'
		);
		expect(chip).not.toHaveAttribute('data-muted');
		expect(chip.className).not.toMatch(/hover:/u);
	});

	it('muted: the code of a thing not in use in the muted words; (negative, U-65.6) a code is text, never markup', () => {
		render(CodeChip, { props: { code: '<b>Χ</b>', muted: true, 'data-testid': 'chip' } });
		const chip = screen.getByTestId('chip');
		expect(chip).toHaveClass('text-muted-foreground');
		expect(chip).not.toHaveClass('text-foreground');
		expect(chip).toHaveAttribute('data-muted', 'true');
		expect(chip).toHaveTextContent('<b>Χ</b>');
		expect(chip.querySelector('b')).toBeNull();
	});
});
