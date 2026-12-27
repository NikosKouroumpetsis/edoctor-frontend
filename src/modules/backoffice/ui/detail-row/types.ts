import type { Snippet } from 'svelte';

/** The one thing a row does, at its end: a press, or a link to its page; `disabled` while one press is on its way. */
export type DetailRowAction = {
	label: string;
	href?: string;
	onclick?: (event: MouseEvent) => void;
	disabled?: boolean;
};

export type DetailRowProps = {
	title: string;
	/** What it holds now, each on its own line; a line that is `null` is left out. */
	lines?: readonly (string | null)[];
	action?: DetailRowAction | null;
	testId: string;
	/** Anything that is more than lines (the devices, a refusal). */
	children?: Snippet;
};
