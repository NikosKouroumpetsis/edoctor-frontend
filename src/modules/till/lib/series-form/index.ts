import { m } from '$paraglide/messages.js';
import { readAmountInCents } from '$shared/lib/amount';
import { formatDecimal } from '$shared/lib/format';
import type { TillSeriesFailure } from '$modules/till/api/failure';
import type {
	TillSeriesChange,
	TillSeriesDetailFacts,
	TillSeriesFacts,
	TillSeriesInput,
	TillSeriesKind,
	TillSeriesTaxInput,
	TillSeriesTaxRule,
	TillTaxCategory,
	TillTaxOption,
	TillTaxPolicy
} from '$modules/till/api/series';
import {
	TILL_SERIES_DESCRIPTION_MAX_LENGTH,
	TILL_SERIES_NAME_MAX_LENGTH,
	TILL_SERIES_START_LENGTH,
	TILL_SERIES_START_MAX,
	TILL_TAX_THRESHOLD_MAX_CENTS
} from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';

/*
 * Wave 6.1 · screen 103 «Η σειρά» (U-251, U-259; D-W61-69 … 6H; `review/wave6/till.js` `SE_KIND`, `SE_TAX`, `SE_POL`,
 * `seBody`, `seTaxBody`, `seSheet`): the page's rules — pure, no runes. What a series is, what it issued and what follows
 * its removal are the server's (D-W61-62); here only how they are shown and what a press sends.
 */

type Locale = 'el' | 'en';

// `till.js` `SE_KIND`: the prefix of each kind's basic series (the server's, `bootstrap-defaults.ts`) — written in its
// own letters in every language: it is the series' name on the receipt.
const KIND_PREFIX: Record<TillSeriesKind, string> = {
	'11.2': 'ΑΠΥ',
	'11.1': 'ΑΛΠ',
	'2.1': 'ΤΠΥ',
	'1.1': 'ΤΙΠ',
	'11.4': 'ΠΣΛ',
	'5.2': 'ΠΤΜΣ'
};
const KINDS = Object.keys(KIND_PREFIX) as TillSeriesKind[];
const CREDIT_KINDS: readonly string[] = ['11.4', '5.2'];

/** One of the six kinds of the page (D-W61-60): a myDATA code the server names, else not. */
export function isTillSeriesKind(type: string): type is TillSeriesKind {
	return (KINDS as readonly string[]).includes(type);
}

/** 🔴 U-173: a kind's ONE name, the same word everywhere it is written («Απόδειξη λιανικής πώλησης»); `null` another type. */
export function tillSeriesKindName(type: string, locale: Locale): string | null {
	const options = { locale };
	switch (type) {
		case '11.2':
			return m.till_series_kind_apy({}, options);
		case '11.1':
			return m.till_series_kind_alp({}, options);
		case '2.1':
			return m.till_series_kind_tpy({}, options);
		case '1.1':
			return m.till_series_kind_tip({}, options);
		case '11.4':
			return m.till_series_kind_psl({}, options);
		case '5.2':
			return m.till_series_kind_ptms({}, options);
		default:
			return null;
	}
}

/** 🔴 D-W61-AA (screen 97): a kind's prefix as its basic series is named («ΑΠΥ»), before the server gives it its letter. */
export function tillSeriesKindPrefix(kind: TillSeriesKind): string {
	return KIND_PREFIX[kind];
}

/** What a kind is for, in a few words («Για ιδιώτες»). */
export function tillSeriesKindHint(kind: TillSeriesKind, locale: Locale): string {
	const options = { locale };
	switch (kind) {
		case '11.2':
			return m.till_series_kind_apy_hint({}, options);
		case '11.1':
			return m.till_series_kind_alp_hint({}, options);
		case '2.1':
			return m.till_series_kind_tpy_hint({}, options);
		case '1.1':
			return m.till_series_kind_tip_hint({}, options);
		case '11.4':
			return m.till_series_kind_psl_hint({}, options);
		case '5.2':
			return m.till_series_kind_ptms_hint({}, options);
	}
}

/** One radio of «Είδος παραστατικού»: its kind, its name, and under it what it is for, its prefix and its myDATA code. */
export type TillSeriesKindChoice = { value: TillSeriesKind; label: string; note: string };

/**
 * 🔴 D-W61-6B (`till.js` `seBody` new): the six kinds in the prototype's order — each its name, and under it «{εξήγηση} ·
 * {πρόθεμα} · myDATA {κωδικός}».
 */
export function tillSeriesKindChoices(locale: Locale): TillSeriesKindChoice[] {
	return KINDS.map((kind) => ({
		value: kind,
		label: tillSeriesKindName(kind, locale) ?? kind,
		note: m.till_series_kind_line(
			{ hint: tillSeriesKindHint(kind, locale), prefix: KIND_PREFIX[kind], code: kind },
			{ locale }
		)
	}));
}

/** A credit kind: a cancellation issues it, nobody picks it (`till.js` `seBody` `credit`). */
export function isTillCreditKind(type: string): boolean {
	return CREDIT_KINDS.includes(type);
}

// U-65.6: the server refuses a control character in a name or a description (`ErpDocumentSeriesPolicy.cleanTypedText`).
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001F\u007F]/gu;

/** 🔴 U-65.6: «Όνομα σειράς» as typed — no control character, the abbreviation's 50 at most. */
export function tillSeriesNameTyped(raw: string): string {
	return raw.replace(CONTROL, '').slice(0, TILL_SERIES_NAME_MAX_LENGTH);
}

/** 🔴 U-65.6: «Περιγραφή» as typed — no control character, 255 at most. */
export function tillSeriesDescriptionTyped(raw: string): string {
	return raw.replace(CONTROL, '').slice(0, TILL_SERIES_DESCRIPTION_MAX_LENGTH);
}

/** 🔴 D-W61-6B (`till.js` `seBody` input): «Ξεκινά από τον αριθμό» as typed — digits only, seven at most. */
export function tillSeriesStartTyped(raw: string): string {
	return raw.replace(/\D/gu, '').slice(0, TILL_SERIES_START_LENGTH);
}

/**
 * 🔴 D-W61-6F (`till.js` `seDup`): a name another active series of the office already has — its code, the case and the
 * spaces around it aside (a name the server would hold apart is still too close to tell apart on a receipt).
 */
export function isTillSeriesNameTaken(
	name: string,
	list: readonly TillSeriesFacts[],
	exceptId: string | null
): boolean {
	const typed = name.trim().toLocaleLowerCase('el');
	return (
		typed !== '' &&
		list.some((series) => series.id !== exceptId && series.code.toLocaleLowerCase('el') === typed)
	);
}

/** What the form of a series holds: its name, its description, its start number (digits as typed) and «Προεπιλογή». */
export type TillSeriesValues = {
	name: string;
	description: string;
	start: string;
	isDefault: boolean;
};

/** What is wrong with the form, each under its field: the name (none, or taken) and the start number (below 1). */
export type TillSeriesProblems = { name: 'missing' | 'taken' | null; start: 'low' | null };

/**
 * 🔴 D-W61-6F (`till.js` `seErr`): a name another series has — at once; none written, and a start number below 1 — once
 * «Αποθήκευση» / «Δημιουργία σειράς» was tried.
 */
export function tillSeriesProblems(
	values: TillSeriesValues,
	facts: { tried: boolean; taken: boolean; startShown: boolean }
): TillSeriesProblems {
	const name = facts.taken ? 'taken' : facts.tried && values.name.trim() === '' ? 'missing' : null;
	const start = facts.startShown && facts.tried && !isStartNumber(values.start) ? 'low' : null;
	return { name, start };
}

/** A start number of the server's bounds (1 to 9 999 999), as typed. */
function isStartNumber(start: string): boolean {
	const value = Number(start);
	return /^\d+$/u.test(start) && value >= 1 && value <= TILL_SERIES_START_MAX;
}

/** The words of a name's problem under its field. */
export function tillSeriesNameError(
	problem: TillSeriesProblems['name'],
	locale: Locale
): string | undefined {
	if (problem === 'taken') return m.till_series_name_exists({}, { locale });
	return problem === 'missing' ? m.till_series_name_missing({}, { locale }) : undefined;
}

/** The words of a start number's problem under its field. */
export function tillSeriesStartError(
	problem: TillSeriesProblems['start'],
	locale: Locale
): string | undefined {
	return problem === 'low' ? m.till_series_number_low({}, { locale }) : undefined;
}

/** 🔴 D-W61-6C: what the form of an existing series starts from — its code, its own description, its start, its flag. */
export function tillSeriesSaved(series: TillSeriesDetailFacts): TillSeriesValues {
	return {
		name: series.code,
		description: series.ownDescription ?? '',
		start: String(series.startNumber),
		isDefault: series.isDefault
	};
}

/**
 * 🔴 D-W61-63 (`till.js` `seDirty`): ONLY what changed — the name and the start number only while the series issued
 * nothing (they lock with its first document); a description written away is `null` (the kind's words come back);
 * «Προεπιλογή» only when it can change (another of its kind). `null`: nothing changed.
 */
export function tillSeriesChangePlan(
	series: TillSeriesDetailFacts,
	saved: TillSeriesValues,
	values: TillSeriesValues
): TillSeriesChange | null {
	const change: TillSeriesChange = {};
	const open = series.issuedCount === 0;
	const name = values.name.trim();
	if (open && name !== saved.name) change.name = name;
	const description = values.description.trim();
	if (description !== saved.description) change.description = description || null;
	if (open && values.start !== saved.start) change.startNumber = Number(values.start);
	if (!series.isOnlyOfKind && values.isDefault !== saved.isDefault) {
		change.isDefault = values.isDefault;
	}
	return Object.keys(change).length > 0 ? change : null;
}

/**
 * 🔴 D-W61-60 (`till.js` `seSave` new): «Δημιουργία σειράς» — the office, the kind, the ONE name, a description only when
 * written, the start number, «Προεπιλογή» only while its switch is shown (another of the kind in the office).
 */
export function tillSeriesInputOf(
	officeId: string,
	kind: TillSeriesKind,
	values: TillSeriesValues,
	defaultShown: boolean
): TillSeriesInput {
	return {
		officeId,
		kind,
		name: values.name.trim(),
		description: values.description.trim() || null,
		startNumber: Number(values.start),
		isDefault: defaultShown && values.isDefault
	};
}

/** 🔴 D-W61-6C: «Έχει κόψει {ν} παραστατικά» (one in its own words), or «Δεν έχει κόψει ακόμη παραστατικό». */
export function tillSeriesIssuedText(count: number, locale: Locale): string {
	const options = { locale };
	if (count === 0) return m.till_series_issued_none({}, options);
	return count === 1
		? m.till_series_issued_one({}, options)
		: m.till_series_issued({ count }, options);
}

/** 🔴 D-W61-6C: «Επόμενος αριθμός: {σειρά} {ν}.», with «Περιμένει μια πληρωμή με κάρτα.» before it while one waits. */
export function tillSeriesNextText(series: TillSeriesFacts, locale: Locale): string {
	const options = { locale };
	const next = m.till_series_next_number(
		{ series: series.code, number: series.nextNumber },
		options
	);
	return series.busy ? `${m.till_series_waits({}, options)} ${next}` : next;
}

/** A kind's name as a sentence writes it inside («απόδειξη παροχής υπηρεσιών»); another type its own words. */
function kindInSentence(
	series: Pick<TillSeriesFacts, 'myDataType' | 'description'>,
	locale: Locale
) {
	return (tillSeriesKindName(series.myDataType, locale) ?? series.description).toLocaleLowerCase(
		locale
	);
}

/**
 * 🔴 U-251 · D-W61-6B / 6C (`till.js` `defBlock`): what «Προεπιλογή σε αυτό το ιατρείο» means for the kind — a credit one
 * is what a cancellation issues; any other is what goes in when such a document is needed.
 */
export function tillSeriesDefaultLine(type: string, locale: Locale): string {
	const options = { locale };
	if (isTillCreditKind(type)) return m.till_series_default_credit({}, options);
	return m.till_series_default_line(
		{ type: kindInSentence({ myDataType: type, description: type }, locale) },
		options
	);
}

/** 🔴 D-W61-6E: the two taxes of an invoice, as their pages are named in the address. */
export type TillTaxPage = 'withholding' | 'fee';

export const TILL_TAX_PAGES: readonly TillTaxPage[] = ['withholding', 'fee'];

/** The tax of a page, as the server names it. */
export function tillTaxCategoryOf(page: TillTaxPage): TillTaxCategory {
	return page === 'withholding' ? 'WITHHOLDING_TAX' : 'DIGITAL_TRANSACTION_FEE';
}

/** A tax's title: «Παρακράτηση φόρου» / «Τέλος ψηφιακής συναλλαγής». */
export function tillTaxTitle(page: TillTaxPage, locale: Locale): string {
	return page === 'withholding'
		? m.till_series_withholding({}, { locale })
		: m.till_series_fee({}, { locale });
}

/** A rate of the server's catalogue in the language («20%», «1,2%»). */
function rateText(percent: number, locale: Locale): string {
	return `${formatDecimal(percent, locale, 2, 0)}%`;
}

/** An amount in the language with its two decimals, as every amount of the till (D-W61-0A: «300,00»). */
function amountText(cents: number, locale: Locale): string {
	return formatDecimal(cents / 100, locale, 2);
}

/**
 * 🔴 D-W61-6C (`till.js` `seTaxLine`): a tax's line under its row — «Όχι» without a rule, else «{ποσοστό} · ρωτά στην
 * πληρωμή» / «… · πάντα» / «… · πάνω από {ποσό} €»: the rate the server keeps, the amount with its two decimals.
 */
export function tillTaxLine(rule: TillSeriesTaxRule | null, locale: Locale): string {
	const options = { locale };
	if (!rule) return m.doctor_no({}, options);
	const rate = rateText(rule.percent, locale);
	if (rule.policy === 'ASK_AT_PAYMENT') return m.till_series_tax_line_ask({ rate }, options);
	if (rule.policy === 'AUTO') return m.till_series_tax_line_auto({ rate }, options);
	return m.till_series_tax_line_over(
		{ rate, amount: amountText(rule.thresholdInCents, locale) },
		options
	);
}

/** One radio of a tax's policies: its policy, its words, and under them what it means. */
export type TillTaxPolicyChoice = { value: TillTaxPolicy; label: string; note: string };

/** 🔴 D-W61-6E (`till.js` `SE_POL`): the four policies in their order — «Όχι» with what it means for this tax. */
export function tillTaxPolicyChoices(page: TillTaxPage, locale: Locale): TillTaxPolicyChoice[] {
	const options = { locale };
	return [
		{
			value: 'DISABLED',
			label: m.doctor_no({}, options),
			note:
				page === 'withholding'
					? m.till_series_withholding_none({}, options)
					: m.till_series_fee_none({}, options)
		},
		{
			value: 'ASK_AT_PAYMENT',
			label: m.till_series_tax_ask({}, options),
			note: m.till_series_tax_ask_hint({}, options)
		},
		{
			value: 'AUTO',
			label: m.till_series_tax_auto({}, options),
			note: m.till_series_tax_auto_hint({}, options)
		},
		{
			value: 'AUTO_OVER_THRESHOLD',
			label: m.till_series_tax_over({}, options),
			note: m.till_series_tax_over_hint({}, options)
		}
	];
}

/** What the page of a tax holds: its policy, the catalogue's code chosen (`null` none) and the amount as typed. */
export type TillTaxValues = { policy: TillTaxPolicy; taxCategory: number | null; amount: string };

/**
 * 🔴 D-W61-6E · U-214: what the page of a tax starts from — the series' rule of that tax, else «Όχι» with no code and no
 * amount: no rate and no amount is ever chosen for the doctor.
 */
export function tillTaxSaved(rule: TillSeriesTaxRule | null, locale: Locale): TillTaxValues {
	if (!rule) return { policy: 'DISABLED', taxCategory: null, amount: '' };
	return {
		policy: rule.policy,
		taxCategory: rule.taxCategory,
		amount:
			rule.policy === 'AUTO_OVER_THRESHOLD' && rule.thresholdInCents > 0
				? fieldAmount(rule.thresholdInCents, locale)
				: ''
	};
}

/** An amount as its field holds it: the language's decimal sign, two decimals, no grouping («1500,00»: read back as is). */
function fieldAmount(cents: number, locale: Locale): string {
	return new Intl.NumberFormat(locale, {
		useGrouping: false,
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	}).format(cents / 100);
}

/** 🔴 D-W61-0A: the amount as typed — digits and one comma or dot, the field's length at most (a letter leaves nothing). */
export function tillTaxAmountTyped(raw: string, maxLength: number): string {
	return raw.replace(/[^\d.,]/gu, '').slice(0, maxLength);
}

/** What is wrong with the page of a tax: no line of the catalogue chosen, an amount that is not above 0. */
export type TillTaxProblems = { pick: boolean; amount: boolean };

/**
 * 🔴 D-W61-6E / 6F (`till.js` `k-etsave`): once «Αποθήκευση» was tried — a policy that is a rule wants a line of the
 * catalogue (one it still has); «Μόνο πάνω από ένα ποσό» an amount above 0 that the server can hold.
 */
export function tillTaxProblems(
	values: TillTaxValues,
	options: readonly TillTaxOption[],
	tried: boolean
): TillTaxProblems {
	if (!tried || values.policy === 'DISABLED') return { pick: false, amount: false };
	const pick =
		values.taxCategory === null || !options.some((option) => option.code === values.taxCategory);
	const cents = readAmountInCents(values.amount, TILL_TAX_THRESHOLD_MAX_CENTS);
	const amount = values.policy === 'AUTO_OVER_THRESHOLD' && !(cents !== null && cents > 0);
	return { pick, amount };
}

/**
 * 🔴 D-W61-65: what «Αποθήκευση» of a tax sends — «Όχι» alone; a rule with its code; «Μόνο πάνω από ένα ποσό» with its
 * amount in cents. `null` while the page's problems stand.
 */
export function tillTaxPlan(
	values: TillTaxValues,
	options: readonly TillTaxOption[]
): TillSeriesTaxInput | null {
	if (values.policy === 'DISABLED') return { policy: 'DISABLED' };
	const problems = tillTaxProblems(values, options, true);
	if (problems.pick || problems.amount || values.taxCategory === null) return null;
	if (values.policy !== 'AUTO_OVER_THRESHOLD') {
		return { policy: values.policy, taxCategory: values.taxCategory };
	}
	const cents = readAmountInCents(values.amount, TILL_TAX_THRESHOLD_MAX_CENTS);
	return cents === null
		? null
		: { policy: values.policy, taxCategory: values.taxCategory, thresholdInCents: cents };
}

/** The words of the window of a removal (U-255): its question, what it says, and its strong button. */
export type TillSeriesRemoval = { title: string; body: string; action: string };

/**
 * 🔴 U-255 · D-W61-6D (`till.js` `seSheet`): «Αρχειοθέτηση σειράς;» for a series that issued documents (they stay, it
 * comes back from «Αρχειοθετημένες»), «Διαγραφή σειράς;» for one that issued none (gone for good); then, ONLY from the
 * server's facts, which series becomes the default of its kind — or that it is the only one of its kind — and, when «Νέα
 * απόδειξη» opens with it, the series it will open with.
 */
export function tillSeriesRemoval(
	series: TillSeriesDetailFacts,
	locale: Locale
): TillSeriesRemoval {
	const options = { locale };
	const archive = series.issuedCount > 0;
	const why = !archive
		? m.till_series_delete_body({ series: series.code }, options)
		: series.issuedCount === 1
			? m.till_series_archive_body_one({ series: series.code }, options)
			: m.till_series_archive_body({ series: series.code, count: series.issuedCount }, options);
	const after = series.afterRemoval;
	const kind = after.defaultSeries
		? m.till_series_after_default({ series: after.defaultSeries.code }, options)
		: series.isOnlyOfKind
			? m.till_series_after_only({ type: kindInSentence(series, locale) }, options)
			: null;
	const start =
		series.isStart && after.startSeries
			? m.till_series_after_start({ series: after.startSeries.code }, options)
			: null;
	return {
		title: archive
			? m.till_series_archive_title({}, options)
			: m.till_series_delete_title({}, options),
		body: [why, kind, start].filter(Boolean).join(' '),
		action: archive ? m.till_series_archive({}, options) : m.till_series_delete({}, options)
	};
}

/** 🔴 D-W61-6D: what the list says once it is done — «Η σειρά {σειρά} αρχειοθετήθηκε» / «… διαγράφηκε». */
export function tillSeriesRemovedText(series: TillSeriesDetailFacts, locale: Locale): string {
	return series.issuedCount > 0
		? m.till_series_archived_done({ series: series.code }, { locale })
		: m.till_series_deleted({ series: series.code }, { locale });
}

/**
 * 🔴 D-W61-6F: a refused write of the page in its words — a document issued meanwhile (the name and the number locked, and
 * a deletion that became an archive's), a card payment that waits (the series' own note), too many writes in the bound's;
 * any other (the licence, the network, a series gone) «Η αλλαγή δεν αποθηκεύτηκε…», the till's settings' words.
 */
export function tillSeriesPageFailureText(
	failure: Exclude<TillSeriesFailure, 'session'>,
	locale: Locale
): string {
	if (failure === 'series-locked' || failure === 'has-documents') {
		return m.till_series_locked_meanwhile({}, { locale });
	}
	if (failure === 'busy') return m.till_series_busy_note({}, { locale });
	if (failure === 'name-taken') return m.till_series_name_exists({}, { locale });
	return tillWriteFailureText(failure === 'rate-limited' ? 'rate-limited' : 'unknown', locale);
}
