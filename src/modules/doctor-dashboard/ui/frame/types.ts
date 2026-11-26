import type { Snippet } from 'svelte';

/**
 * One of the doctor's tabs in the bar (from 744): its words, its page, whether it is the page shown. 🔴 D-W53-82: since
 * screen 90 «Ημερολόγιο» after «Σήμερα» (U-186.2).
 */
export type DoctorFrameLink = {
	key: 'today' | 'calendar' | 'messages';
	label: string;
	href: string;
	current: boolean;
};

export type DoctorFrameProps = { children: Snippet };
