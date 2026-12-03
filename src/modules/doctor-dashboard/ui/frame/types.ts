import type { Snippet } from 'svelte';

/**
 * One of the doctor's tabs in the bar (from 744): its words, its page, whether it is the page shown. 🔴 D-W53-82: since
 * screen 90 «Ημερολόγιο» after «Σήμερα» (U-186.2). 🔴 D-W61-B5 (screen 96): «Ταμείο» after «Ημερολόγιο», with a licence
 * of the till only.
 */
export type DoctorFrameLink = {
	key: 'today' | 'calendar' | 'till' | 'messages';
	label: string;
	href: string;
	current: boolean;
};

export type DoctorFrameProps = { children: Snippet };
