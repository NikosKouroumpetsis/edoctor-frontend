import type { Snippet } from 'svelte';

/** One of the team's tabs in the bar (from 744) and in the capsule (below it). */
export type BackofficeFrameLink = {
	key: 'home' | 'doctors';
	label: string;
	href: string;
	current: boolean;
};

export type BackofficeFrameProps = {
	children: Snippet;
	/** Somebody with an account of the site who is no member of the team: the site's own «not found», drawn by the route. */
	onRefused: () => void;
};
