import type { SupportedLocale } from '$shared/preferences/i18n/locales';

export type ReasonDialogProps = {
	open?: boolean;
	locale: SupportedLocale;
	/** The question, and what follows if the answer is yes. */
	title: string;
	body: string;
	/** The button that does it, in the words of what it does. */
	confirmLabel: string;
	/** The reason's field, which the history keeps; `null` for a question that asks for none. */
	reasonLabel?: string | null;
	/** One press is on its way: the window stays and takes no other. */
	pending?: boolean;
	/** Why the last press did not go through; what was typed stays. */
	failure?: string | null;
	onConfirm: (reason: string) => void;
	testId: string;
};
