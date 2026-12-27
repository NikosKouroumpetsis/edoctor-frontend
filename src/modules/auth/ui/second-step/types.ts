import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** The key and the QR's address of a phone being connected (`SecondStepSetup` of `api/second-step`). */
export type SecondStepPhoneSetup = { secret: string; otpauthUri: string };

export type SecondStepPhoneProps = {
	/** `null` while the server has not answered: the places of the QR and the key wait. */
	setup: SecondStepPhoneSetup | null;
	/** The read failed: one line and «Δοκιμάστε ξανά» in their place. */
	failed?: boolean;
	onRetry?: () => void;
	locale: SupportedLocale;
};

export type SecondStepCodeProps = {
	/** The digits typed so far (`bind:value`). */
	value?: string;
	/** The line over the field («Γράψτε τα 6 ψηφία που δείχνει»); none by default. */
	prompt?: string;
	/** What went wrong, already in words. */
	error?: string | null;
	disabled?: boolean;
	/** Enter with all six digits in place. */
	onSubmit?: () => void;
	locale: SupportedLocale;
	testId?: string;
};

export type SecondStepRecoveryCodesProps = {
	/** The codes as the server wrote them (`XXXX-XXXX`); they are shown this once. */
	codes: readonly string[];
	/** «Τέλος», once «Τους αποθήκευσα…» is ticked. */
	onDone: () => void;
	/** The last button's words, «Τέλος» unless named. */
	doneLabel?: string;
	busy?: boolean;
	locale: SupportedLocale;
};
