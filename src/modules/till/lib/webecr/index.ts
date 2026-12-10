import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { zonedDay } from '$shared/lib/format';
import type { TillWebEcrActivationFailure } from '$modules/till/api/failure';
import type { TillWebEcrAcquirer } from '$modules/till/api/terminals';
import type {
	TillWebEcrChange,
	TillWebEcrRoute,
	TillWebEcrTerminalFacts
} from '$modules/till/api/webecr';
import {
	TILL_WEBECR_CODE_MAX_LENGTH,
	TILL_WEBECR_NAME_MAX_LENGTH,
	TILL_WEBECR_TID_MAX_LENGTH,
	TILL_WEBECR_TID_MIN_LENGTH
} from '$modules/till/config';
import type { TillOffice } from '$modules/till/lib/offices';
import { tillWebEcrAcquirerName } from '$modules/till/lib/terminals';

/*
 * Wave 6.2 · screen 122 «Τερματικό WebECR» (U-292; D-W62-30 … 3A; `review/wave6/sale.js` `tmTidErr`, `tmEcrPage`,
 * `tmSheet` `bank` / `ename` / `erm`, `tmAct` `q-tme…`): the page's words and rules — pure, no runes. A terminal is the
 * DOCTOR's, shown in one office or more; it is registered in two steps (the bank and its TID, then the code the terminal
 * prints) and its bank and TID are corrected only until it is activated.
 */

type Locale = 'el' | 'en';

/**
 * 🔴 D-W62-38: the page under «Τερματικά καρτών» — «Νέο τερματικό WebECR» (Step 1), one terminal's page, its «Ενεργοποίηση»
 * (Step 2) and its «Διόρθωση στοιχείων».
 */
export type TillWebEcrPage =
	| { kind: 'new' }
	| { kind: 'terminal'; terminalId: string }
	| { kind: 'activate'; terminalId: string }
	| { kind: 'correct'; terminalId: string };

/**
 * 🔴 D-W62-01 · D-W62-38: what an ended licence shows while its screen sends it on — no Step 1 (the section, `null`), no
 * activation or correction (the terminal's page); everything else as asked.
 */
export function tillWebEcrShownPage(
	page: TillWebEcrPage | null,
	readOnly: boolean
): TillWebEcrPage | null {
	if (!page || !readOnly || page.kind === 'terminal') return page;
	return page.kind === 'new' ? null : { kind: 'terminal', terminalId: page.terminalId };
}

/** 🔴 D-W62-30: why a TID as written is refused, in the server's order (`WEBECR_TID_*`); `null` none. */
export type TillWebEcrTidProblem = 'required' | 'spaces' | 'characters' | 'length';

/** 🔴 D-W62-30 (`sale.js` `tmTidErr`): the TID's first problem — none, a space, not a Latin letter or digit, under 4. */
export function tillWebEcrTidProblem(raw: string): TillWebEcrTidProblem | null {
	const tid = raw.trim();
	if (!tid) return 'required';
	if (/\s/u.test(tid)) return 'spaces';
	if (!/^[A-Za-z0-9]+$/u.test(tid)) return 'characters';
	if (tid.length < TILL_WEBECR_TID_MIN_LENGTH || tid.length > TILL_WEBECR_TID_MAX_LENGTH) {
		return 'length';
	}
	return null;
}

/** 🔴 D-W62-30: the words of a TID's problem, under its field. */
export function tillWebEcrTidProblemText(problem: TillWebEcrTidProblem, locale: Locale): string {
	const options = { locale };
	if (problem === 'required') return m.till_webecr_tid_required({}, options);
	if (problem === 'spaces') return m.till_webecr_tid_spaces({}, options);
	if (problem === 'characters') return m.till_webecr_tid_characters({}, options);
	return m.till_webecr_tid_length({}, options);
}

// No character of control, C0 or C1 (the contract's `label` pattern); the code the terminal prints neither.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001F\u007F-\u009F]/gu;

/** 🔴 D-W62-30: the TID field keeps at most 64 (what it holds is checked as written: a space is told, never dropped). */
export function tillWebEcrTidTyped(raw: string): string {
	return raw.slice(0, TILL_WEBECR_TID_MAX_LENGTH);
}

/** 🔴 D-W62-32 · U-65.6: the name as typed — no character of control, 120 at most. */
export function tillWebEcrNameTyped(raw: string): string {
	return raw.replace(CONTROL, '').slice(0, TILL_WEBECR_NAME_MAX_LENGTH);
}

/** 🔴 D-W62-32: the name a write sends — trimmed; empty (or only spaces) is none (`null`: «Τερματικό {TID}»). */
export function tillWebEcrNameOf(typed: string): string | null {
	return tillWebEcrNameTyped(typed).trim() || null;
}

/** 🔴 D-W62-39 · U-65.6: the code as typed — no character of control, 128 at most (the contract's `authCode`). */
export function tillWebEcrCodeTyped(raw: string): string {
	return raw.replace(CONTROL, '').slice(0, TILL_WEBECR_CODE_MAX_LENGTH);
}

/** 🔴 D-W62-32 (`sale.js` `tmLabel`): a terminal's name — its own, else «Τερματικό {TID}». */
export function tillWebEcrTitle(
	terminal: Pick<TillWebEcrTerminalFacts, 'name' | 'tid'>,
	locale: Locale
): string {
	return terminal.name ?? m.till_terminals_webecr_unnamed({ tid: terminal.tid }, { locale });
}

/** 🔴 D-W62-38 (`sale.js` `tmEcrPage` lead): «{τράπεζα} · TID {TID}». */
export function tillWebEcrBankLine(
	acquirer: TillWebEcrAcquirer | null,
	tid: string,
	locale: Locale
): string {
	return m.till_terminals_card_line(
		{ provider: tillWebEcrAcquirerName(acquirer, locale), tid },
		{ locale }
	);
}

/**
 * 🔴 D-W62-38 (`sale.js` `tmEcrPage` code): the line over «Ενεργοποίηση» — «Βήμα 2 από 2 · {όνομα} · {τράπεζα} · TID {TID}»
 * right after Step 1, else without the step.
 */
export function tillWebEcrActivateEyebrow(
	terminal: TillWebEcrTerminalFacts,
	stepTwo: boolean,
	locale: Locale
): string {
	const values = {
		name: tillWebEcrTitle(terminal, locale),
		bank: tillWebEcrAcquirerName(terminal.acquirer, locale),
		tid: terminal.tid
	};
	return stepTwo
		? m.till_webecr_step_two(values, { locale })
		: m.till_webecr_eyebrow(values, { locale });
}

/**
 * 🔴 D-W62-3A (`sale.js` `WB`, the server's `/routes`): the banks of «Τράπεζα του τερματικού» — each routed bank by the
 * prototype's name, in the server's order (the network is not shown: it goes with the bank).
 */
export function tillWebEcrBankChoices(
	routes: readonly TillWebEcrRoute[],
	locale: Locale
): { value: string; label: string }[] {
	return routes.map((route) => ({
		value: route.acquirer,
		label: tillWebEcrAcquirerName(route.acquirer, locale)
	}));
}

/** 🔴 D-W62-3A: the routed pair of a bank the window gave (`null`: none the environment routes). */
export function tillWebEcrRouteOf(
	routes: readonly TillWebEcrRoute[],
	value: string | null
): TillWebEcrRoute | null {
	return routes.find((route) => route.acquirer === value) ?? null;
}

/**
 * 🔴 D-W62-30 (`sale.js` `tmTidErr` `dup`): the doctor's OTHER terminal with the same bank and TID (the server's identity:
 * network, bank, TID as written) — «Αυτό το τερματικό υπάρχει ήδη: «…»»; `null` none.
 */
export function tillWebEcrDuplicate(
	terminals: readonly TillWebEcrTerminalFacts[],
	route: TillWebEcrRoute | null,
	tid: string,
	exceptId: string | null = null
): TillWebEcrTerminalFacts | null {
	const written = tid.trim();
	if (!route || !written) return null;
	return (
		terminals.find(
			(terminal) =>
				terminal.id !== exceptId &&
				terminal.nsp === route.nsp &&
				terminal.acquirer === route.acquirer &&
				terminal.tid === written
		) ?? null
	);
}

/** 🔴 D-W62-30: «Αυτό το τερματικό υπάρχει ήδη: «{όνομα}».» — the doctor's list names it; else «Τερματικό {TID}». */
export function tillWebEcrExistsText(
	duplicate: TillWebEcrTerminalFacts | null,
	tid: string,
	locale: Locale
): string {
	const name = duplicate
		? tillWebEcrTitle(duplicate, locale)
		: m.till_terminals_webecr_unnamed({ tid: tid.trim() }, { locale });
	return m.till_webecr_exists({ name }, { locale });
}

/**
 * 🔴 D-W62-31 (`sale.js` `q-tmecrsave` edit): what «Αποθήκευση» of «Διόρθωση στοιχείων» sends — ONLY what changed, the
 * bank's pair together; `null` nothing changed.
 */
export function tillWebEcrCorrection(
	terminal: TillWebEcrTerminalFacts,
	route: TillWebEcrRoute | null,
	tid: string
): TillWebEcrChange | null {
	const change: TillWebEcrChange = {};
	if (route && (route.acquirer !== terminal.acquirer || route.nsp !== terminal.nsp)) {
		change.route = route;
	}
	const written = tid.trim();
	if (written !== terminal.tid) change.tid = written;
	return Object.keys(change).length > 0 ? change : null;
}

/** 🔴 D-W62-38: the day it was activated, on the platform's calendar, as the doctor reads it («12 Νοεμβρίου 2026»). */
export function tillWebEcrActivatedDay(activatedAt: string | null, locale: Locale): string | null {
	if (!activatedAt) return null;
	const instant = Date.parse(activatedAt);
	if (Number.isNaN(instant)) return null;
	return formatCalendarDay(zonedDay(instant, PLATFORM_TIME_ZONE), locale, {
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	});
}

/**
 * 🔴 D-W62-38 (`sale.js` `tmEcrPage` `state`): the line under «Ανοιχτό για πληρωμές» — «Ενεργοποιήθηκε {ημερομηνία}.
 * Φαίνεται στην «Πληρωμή».» while open, «Κλειστό· δεν φαίνεται στην «Πληρωμή».» while closed.
 */
export function tillWebEcrOpenLine(terminal: TillWebEcrTerminalFacts, locale: Locale): string {
	const options = { locale };
	if (terminal.state !== 'active') return m.till_webecr_closed_line({}, options);
	const date = tillWebEcrActivatedDay(terminal.activatedAt, locale) ?? '';
	return m.till_webecr_open_line({ date }, options);
}

/**
 * 🔴 D-W62-3A · D-W62-33 (`sale.js` `tmEcrPage` `where`): the rows of «Ιατρεία» — every office of the doctor's with a till,
 * and an office the terminal already shows in (so it can leave it), in their own order, each by its street.
 */
export function tillWebEcrOfficeChoices(
	offices: readonly TillOffice[],
	linked: readonly string[]
): { value: string; label: string }[] {
	return offices
		.filter((office) => office.branch !== null || linked.includes(office.id))
		.map((office) => ({ value: office.id, label: office.title }));
}

/**
 * 🔴 D-W62-33 (`sale.js` `q-tmecroff`): what a press of an office's box does — shows the terminal there (`link`), takes it
 * away (`unlink`), or nothing for its last office (`last`: «Χρειάζεται τουλάχιστον ένα ιατρείο. …»).
 */
export function tillWebEcrOfficeToggle(
	linked: readonly string[],
	officeId: string
): 'link' | 'unlink' | 'last' {
	if (!linked.includes(officeId)) return 'link';
	return linked.length > 1 ? 'unlink' : 'last';
}

/**
 * 🔴 D-W62-34 / 35 · U-255 (`sale.js` `tmSheet` `erm`): the window of «Αφαίρεση τερματικού» — «Δεν αφαιρείται ακόμη» while a
 * payment on it waits for a decision; else «Αφαίρεση του «{όνομα}»;», what stops and what stays, and for every office whose
 * IRIS it alone carries «Στο ιατρείο {ιατρείο} το IRIS γίνεται μέσω τερματικού WebECR· σταματά κι αυτό.» (by its street).
 */
export function tillWebEcrRemoveWords(
	terminal: TillWebEcrTerminalFacts,
	offices: readonly Pick<TillOffice, 'id' | 'title'>[],
	locale: Locale
): { blocked: boolean; title: string; lines: string[] } {
	const options = { locale };
	if (terminal.hasUndecidedPayment) {
		return {
			blocked: true,
			title: m.till_webecr_blocked_title({}, options),
			lines: [m.till_webecr_blocked_body({}, options)]
		};
	}
	const iris = terminal.stopsIrisOfficeIds.flatMap((id) => {
		const office = offices.find((entry) => entry.id === id);
		return office ? [m.till_webecr_remove_iris({ office: office.title }, options)] : [];
	});
	return {
		blocked: false,
		title: m.till_webecr_remove_question({ name: tillWebEcrTitle(terminal, locale) }, options),
		lines: [m.till_webecr_remove_body({}, options), ...iris]
	};
}

/**
 * 🔴 D-W62-39 (`sale.js` `tmEcrPage` code `note`): the bank's answer over the field — «Η τράπεζα δεν βρίσκει τερματικό με
 * TID …» (with «Διόρθωση στοιχείων»), «Η τράπεζα δεν απάντησε» (plain: the same code goes on), «Η τράπεζα έχει κλειστό
 * αυτό το τερματικό»; `null` for any other (a code that is not valid is told under the field).
 */
export function tillWebEcrActivationNote(
	failure: TillWebEcrActivationFailure | null,
	tid: string,
	locale: Locale
): { kind: 'not-found' | 'no-answer' | 'closed'; title: string; body: string } | null {
	const options = { locale };
	if (failure === 'not-found') {
		return {
			kind: failure,
			title: m.till_webecr_not_found_title({ tid }, options),
			body: m.till_webecr_not_found_body({}, options)
		};
	}
	if (failure === 'no-answer') {
		return {
			kind: failure,
			title: m.till_webecr_no_answer_title({}, options),
			body: m.till_webecr_no_answer_body({}, options)
		};
	}
	if (failure === 'closed') {
		return {
			kind: failure,
			title: m.till_webecr_closed_title({}, options),
			body: m.till_webecr_closed_body({}, options)
		};
	}
	return null;
}
