import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StatusPillValue } from '$shared/ui/molecules/status-pill';
import type { StaffPartState } from '$modules/backoffice/lib/licenses';

/** A page of one doctor that has no facts to draw yet, or none to draw at all. */
export type DoctorPartProps = {
	locale: SupportedLocale;
	state: Exclude<StaffPartState, 'ready'>;
	/** The page's title, what the wait is named by. */
	title: string;
	/** A line under «Δεν έχετε πρόσβαση εδώ», for something only some of the team do. */
	deniedLine?: string;
	onRetry: () => void;
	testId: string;
};

/** One thing with a state in a list of the doctor's parts: a licence, a package, an SMS. */
export type PartRowProps = {
	id: string;
	title: string;
	/** What else is known of it, each on its own line; an empty one is left out. */
	lines: readonly string[];
	pill: StatusPillValue | null;
	/** Under the pill, muted: what it cost. */
	aside?: string;
	/** What the team may do with it, under its words. */
	actions?: Snippet;
	testId: string;
};

/** What a press of a form came to, said beside its button. */
export type PartMessageProps = {
	message: string;
	/** `danger` a refusal (the default), `warm` something to look at before the next press. */
	tone?: 'danger' | 'warm';
	action?: { label: string; onPress: () => void };
	testId: string;
};
