import { keepAmountTyped, readAmountInCents } from '$shared/lib/amount';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type {
	StaffLicenseCategory,
	StaffLicenseItem,
	StaffLicensesFacts,
	StaffLicenseTerm
} from '$modules/backoffice/api/licenses';
import type { StaffLicensePreset } from './types';

/** The most a licence may be charged in the form, and how many digits (its decimals too) the field keeps. */
export const STAFF_AMOUNT_MAX = 99_999.99;
export const STAFF_AMOUNT_MAX_LENGTH = 12;
const AMOUNT_DIGITS = 7;

/** The most a note of the team holds. */
export const STAFF_NOTE_MAX = 500;

/** The lengths the owner gave, and «μέχρι» a day of the member's own. */
export const STAFF_TERM_CHOICES = ['6', '12', '24', 'until'] as const;
export type StaffTermChoice = (typeof STAFF_TERM_CHOICES)[number];

/** One licence of the form as it is written: how long (none chosen yet: `null`), the day of «μέχρι», the amount as typed. */
export type StaffLicenseDraft = { choice: StaffTermChoice | null; until: string; cost: string };

/** The whole form: which licences, one length for both or each its own, and what each keeps by itself. */
export type StaffLicenseFormValues = {
	target: StaffLicensePreset | null;
	same: boolean;
	drafts: Record<StaffLicenseCategory, StaffLicenseDraft>;
	comment: string;
};

const EMPTY_DRAFT: StaffLicenseDraft = { choice: null, until: '', cost: '' };

/** The form as it opens: the licence the address names, one length for both, and no length chosen by the page. */
export function newStaffLicenseForm(preset: StaffLicensePreset | null): StaffLicenseFormValues {
	return {
		target: preset,
		same: true,
		drafts: { MARKETPLACE: { ...EMPTY_DRAFT }, PAYMENTS: { ...EMPTY_DRAFT } },
		comment: ''
	};
}

/** The licences a choice stands for, the search first. */
export function staffLicenseCategoriesOf(
	target: StaffLicensePreset | null
): StaffLicenseCategory[] {
	switch (target) {
		case 'marketplace':
			return ['MARKETPLACE'];
		case 'payments':
			return ['PAYMENTS'];
		case 'both':
			return ['MARKETPLACE', 'PAYMENTS'];
		default:
			return [];
	}
}

/**
 * What is wrong with a day of «μέχρι»: nothing written yet, or a day before today. A year half typed (`0002`) is a day
 * not written yet: the browser's own field gives it while the year is being typed.
 */
export function staffUntilError(until: string, today: string): 'missing' | 'past' | null {
	if (!/^[1-9]\d{3}-\d{2}-\d{2}$/u.test(until) || !formatCalendarDay(until, 'el', {})) {
		return 'missing';
	}
	return until < today ? 'past' : null;
}

/** The length a draft stands for; `null` while it is not whole. */
export function staffTermOf(draft: StaffLicenseDraft, today: string): StaffLicenseTerm | null {
	switch (draft.choice) {
		case '6':
			return { months: 6 };
		case '12':
			return { months: 12 };
		case '24':
			return { months: 24 };
		case 'until':
			return staffUntilError(draft.until, today) ? null : { until: draft.until };
		default:
			return null;
	}
}

// A whole amount pasted with its thousands apart: «1.234,50» in Greek, «1,234.50» in English.
const GROUPED: Record<SupportedLocale, RegExp> = {
	el: /^\d{1,3}(?:\.\d{3})+(?:,\d{0,2})?$/u,
	en: /^\d{1,3}(?:,\d{3})+(?:\.\d{0,2})?$/u
};
const SEPARATORS: Record<SupportedLocale, { decimal: string; group: RegExp }> = {
	el: { decimal: ',', group: /\./gu },
	en: { decimal: '.', group: /,/gu }
};

/** The amount as the field keeps it: digits and the language's one decimal sign, two decimals at most. */
export function keepStaffAmount(raw: string, locale: SupportedLocale): string {
	const { decimal, group } = SEPARATORS[locale];
	const plain = raw.replace(/[\s€]/gu, '');
	return keepAmountTyped(GROUPED[locale].test(plain) ? plain.replace(group, '') : plain, {
		separator: decimal,
		maxDigits: AMOUNT_DIGITS,
		maxDecimals: 2
	});
}

/** The amount of a field in cents: `null` for an empty one, `undefined` for what is no amount. */
export function staffAmountInCents(text: string): number | null | undefined {
	const typed = text.replace(/[.,]$/u, '');
	if (!typed.trim()) return null;
	return readAmountInCents(typed, Math.round(STAFF_AMOUNT_MAX * 100)) ?? undefined;
}

/** An amount of the server as its field shows it («120», «120,5»). */
export function staffAmountText(amount: number | null, locale: SupportedLocale): string {
	return amount === null ? '' : String(amount).replace('.', SEPARATORS[locale].decimal);
}

/** The sum of what is written for the licences chosen, in euros; `null` when no amount is. */
export function staffLicenseTotal(values: StaffLicenseFormValues): number | null {
	const cents = staffLicenseCategoriesOf(values.target).flatMap((category) => {
		const read = staffAmountInCents(values.drafts[category].cost);
		return typeof read === 'number' ? [read] : [];
	});
	return cents.length === 0 ? null : cents.reduce((sum, entry) => sum + entry, 0) / 100;
}

/**
 * The licences the form asks for, each on the newest one the member has SEEN (`basedOnLicenseId`: the server refuses it
 * when somebody else was first); `null` while anything of them is missing.
 */
export function toStaffLicenseItems(
	values: StaffLicenseFormValues,
	licenses: StaffLicensesFacts,
	today: string,
	amounts: 'with-amounts' | 'days-only'
): StaffLicenseItem[] | null {
	const categories = staffLicenseCategoriesOf(values.target);
	const items = categories.flatMap((category): StaffLicenseItem[] => {
		const draft = values.drafts[category];
		const term = staffTermOf(draft, today);
		const cents = amounts === 'with-amounts' ? staffAmountInCents(draft.cost) : null;
		if (!term || cents === undefined) return [];
		return [
			{
				category,
				term,
				cost: cents === null ? null : cents / 100,
				basedOnLicenseId: licenses[category].latestLicenseId
			}
		];
	});
	return categories.length > 0 && items.length === categories.length ? items : null;
}
