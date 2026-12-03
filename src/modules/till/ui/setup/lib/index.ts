import { tick } from 'svelte';

// 🔴 D-W61-8G: what a refused step marks as wrong — a field's own message in its error look, or a line that says so.
const PROBLEM =
	'[data-slot="field-message"][data-state="error"], [data-setup-problem], [role="alert"]';

/**
 * 🔴 D-W61-AE · D-W61-8G (the 105's way): once a step's «Επόμενο» found a problem and the step drew it, the FIRST one from
 * the top is brought to the middle of the screen; no colour moves (U-100).
 */
export async function scrollToFirstProblem(root: HTMLElement | null): Promise<void> {
	await tick();
	root?.querySelector(PROBLEM)?.scrollIntoView?.({ block: 'center' });
}
