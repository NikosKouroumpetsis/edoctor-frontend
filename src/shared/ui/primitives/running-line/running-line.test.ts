import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import RunningLine from './running-line.svelte';

describe('RunningLine (wave 6.2 · screen 113, the line of screen 64)', () => {
	it('running by default: two fifths run across the chip’s track, a picture only', () => {
		render(RunningLine, { props: { testId: 'line', class: 'w-full' } });
		const line = screen.getByTestId('line');
		expect(line).toHaveAttribute('aria-hidden', 'true');
		expect(line).toHaveAttribute('data-state', 'running');
		expect(line).toHaveClass('relative', 'block', 'h-1', 'overflow-hidden', 'bg-chip', 'w-full');
		const run = line.querySelector('[data-slot="running-line-run"]');
		expect(run).toHaveClass('absolute', 'w-2/5', 'animate-mode-run', 'bg-foreground');
	});

	it('D-W62-C6: full once done, the track alone when still — nothing runs in either', () => {
		const done = render(RunningLine, { props: { state: 'done', testId: 'done' } });
		const full = screen.getByTestId('done');
		expect(full).toHaveClass('bg-foreground');
		expect(full).not.toHaveClass('bg-chip');
		expect(full.querySelector('[data-slot="running-line-run"]')).toBeNull();
		done.unmount();
		render(RunningLine, { props: { state: 'still', testId: 'still' } });
		const still = screen.getByTestId('still');
		expect(still).toHaveClass('bg-chip');
		expect(still.querySelector('[data-slot="running-line-run"]')).toBeNull();
	});

	it('U-12 · U-100: CSS motion that always plays, in the theme’s own colours — no motion setting, no tint', () => {
		render(RunningLine, { props: { testId: 'line' } });
		const html = screen.getByTestId('line').outerHTML;
		expect(html).toContain('animate-mode-run');
		expect(html).not.toMatch(/motion-(reduce|safe):/u);
		expect(html).not.toMatch(/bg-(primary|accent|danger|warning|success)/u);
	});
});
