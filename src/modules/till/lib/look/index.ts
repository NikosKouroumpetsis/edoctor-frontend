import { m } from '$paraglide/messages.js';
import type { ImageFileRules } from '$shared/lib/image';
import type {
	TillLookCopyWhat,
	TillLookDesign,
	TillLookOffice,
	TillLookStyle
} from '$modules/till/api/look';
import {
	TILL_LOOK_LOGO_LEAST_ACROSS,
	TILL_LOOK_LOGO_LEAST_DOWN,
	TILL_LOOK_LOGO_MAX_BYTES,
	TILL_LOOK_LOGO_TYPES,
	TILL_LOOK_MESSAGE_MAX_LENGTH
} from '$modules/till/config';
import { tillPhoneOfOffice } from '$modules/till/lib/business';

/*
 * Wave 6.3 · screen 127 «Εμφάνιση απόδειξης» (U-303; D-W63-40 … 47; `review/wave6/print.js` `lookBody`, `lkSheet`): the
 * page's rules and words — pure, no runes. What the server answers is read by `api/look`.
 */

type Locale = 'el' | 'en';

/**
 * 🔴 D-W63-43 (`127-look.html` «Όρια»): what a logo must be before it is sent — a PNG, a JPEG or a WebP (the web converts
 * nothing), 2 MB at most, at least 200 pixels wide. The server checks all of it again.
 */
export const TILL_LOOK_LOGO_RULES: ImageFileRules = {
	types: TILL_LOOK_LOGO_TYPES,
	maxBytes: TILL_LOOK_LOGO_MAX_BYTES,
	minWidth: TILL_LOOK_LOGO_LEAST_ACROSS,
	minHeight: TILL_LOOK_LOGO_LEAST_DOWN
};

/** The file chooser's `accept`, the same three types. */
export const TILL_LOOK_LOGO_ACCEPT = TILL_LOOK_LOGO_TYPES.join(',');

/** 🔴 D-W63-43: why a logo is not put in place — too few pixels across, too heavy, no picture of the three types. */
export type TillLookLogoProblem =
	| { kind: 'small'; width: number | null }
	| { kind: 'size' }
	| { kind: 'type' };

/**
 * 🔴 D-W63-43 (`print.js` `err`, `127-look.html` «Λάθη»): a logo's problem in the page's words — its title, and for one too
 * small the line that says why and what to do («Αυτό έχει {ν}» only when the width is known).
 */
export function tillLookLogoProblemWords(
	problem: TillLookLogoProblem,
	locale: Locale
): { title: string; lines: string[] } {
	const options = { locale };
	switch (problem.kind) {
		case 'small':
			return {
				title: m.till_look_small_title({}, options),
				lines: [
					problem.width === null
						? m.till_look_small_line_unknown({}, options)
						: m.till_look_small_line({ width: problem.width }, options)
				]
			};
		case 'size':
			return { title: m.till_look_too_heavy({}, options), lines: [] };
		case 'type':
			return { title: m.till_look_wrong_type({}, options), lines: [] };
	}
}

// 🔴 U-65.6 · D-W63-45: a control character (all but the line break) is never kept — the server refuses one.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/gu;

/**
 * 🔴 D-W63-45 · U-65.6: the message as the field keeps it — its line breaks as `\n`, no control character, 255 characters at
 * most (as the server counts them, by code point).
 */
export function tillLookMessageTyped(raw: string): string {
	const kept = raw.replace(/\r\n?/gu, '\n').replace(CONTROL, '');
	return [...kept].slice(0, TILL_LOOK_MESSAGE_MAX_LENGTH).join('');
}

/** 🔴 D-W63-45 (`print.js` `lkSheet` `msg`): «{ν} / 255 χαρακτήρες. Κενό = χωρίς μήνυμα.» */
export function tillLookMessageCounter(message: string, locale: Locale): string {
	return m.till_look_message_counter({ count: [...message].length }, { locale });
}

/**
 * 🔴 U-214 · D-W63-45 (`print.js` `LK_CHIPS`, `127-look.html` «τρεις προτάσεις»): what an empty message offers, each put in
 * the field only by its press — «Ευχαριστούμε για την προτίμηση!», «Καλή ανάρρωση!» and, with a phone of the office's till
 * (else the business's), «Για ραντεβού: {τηλέφωνο}».
 */
export function tillLookSuggestions(phone: string | null, locale: Locale): string[] {
	const options = { locale };
	const shown = tillPhoneOfOffice(phone);
	return [
		m.till_look_suggest_thanks({}, options),
		m.till_look_suggest_recover({}, options),
		...(shown ? [m.till_look_suggest_phone({ phone: shown }, options)] : [])
	];
}

/** An office of the doctor's tills as «Ίδιο … και στο ιατρείο …» names it. */
export type TillLookOfficeRef = { id: string; title: string };

/**
 * 🔴 D-W63-44 (`print.js` `copy`): «Ίδιο λογότυπο / μήνυμα και στο ιατρείο …» — for each OTHER till of the doctor's whose
 * logo (or message) is not this office's, while this office has one; none with an ended licence (the page hides it).
 */
export function tillLookCopyTargets(
	what: TillLookCopyWhat,
	current: TillLookOffice,
	others: readonly (TillLookOfficeRef & { look: TillLookOffice })[]
): TillLookOfficeRef[] {
	const own = what === 'logo' ? (current.logo?.dataUri ?? null) : current.message;
	if (own === null) return [];
	return others
		.filter((office) =>
			what === 'logo' ? office.look.logo?.dataUri !== own : office.look.message !== own
		)
		.map(({ id, title }) => ({ id, title }));
}

/** 🔴 D-W63-44: the link's words — «Ίδιο λογότυπο και στο ιατρείο {ιατρείο}» / «Ίδιο μήνυμα …». */
export function tillLookCopyLabel(what: TillLookCopyWhat, office: string, locale: Locale): string {
	return what === 'logo'
		? m.till_look_logo_copy({ office }, { locale })
		: m.till_look_message_copy({ office }, { locale });
}

/**
 * 🔴 D-W63-46 (`print.js` `tpl`): «A4 και PDF» — «Κλασική» and «Μοντέρνα» with their lines, a row each, only a design the
 * server offers.
 */
export function tillLookDesignChoices(
	design: TillLookDesign,
	locale: Locale
): { value: TillLookStyle; label: string; note: string }[] {
	const options = { locale };
	const rows: { value: TillLookStyle; label: string; note: string }[] = [
		{
			value: 'classic',
			label: m.till_look_classic({}, options),
			note: m.till_look_classic_line({}, options)
		},
		{
			value: 'modern',
			label: m.till_look_modern({}, options),
			note: m.till_look_modern_line({}, options)
		}
	];
	return rows.filter((row) => design[row.value] !== null);
}

/** 🔴 D-W63-41 (`print.js` `pills`): the preview's papers — «57 mm» (the server's `58`, U-298.4), «80 mm», «A4». */
export type TillLookPaper = '58' | '80' | 'A4';

export function tillLookPaperTabs(locale: Locale): { value: TillLookPaper; label: string }[] {
	const options = { locale };
	return [
		{ value: '58', label: m.till_look_roll_57({}, options) },
		{ value: '80', label: m.till_look_roll_80({}, options) },
		{ value: 'A4', label: m.till_look_a4({}, options) }
	];
}

/** 🔴 D-W63-41: the paper's name for a reader («Η απόδειξη σε θερμικό χαρτί 57 mm» / «… σε A4»). */
export function tillLookPaperLabel(paper: TillLookPaper, locale: Locale): string {
	const options = { locale };
	if (paper === 'A4') return m.till_look_paper_a4({}, options);
	return m.till_look_paper_roll({ width: paper === '58' ? 57 : 80 }, options);
}

/** 🔴 D-W63-41: a paper the address or a press names, read against the closed three. */
export function isTillLookPaper(value: string): value is TillLookPaper {
	return value === '58' || value === '80' || value === 'A4';
}
