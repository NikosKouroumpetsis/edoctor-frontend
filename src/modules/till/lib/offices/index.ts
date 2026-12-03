import { m } from '$paraglide/messages.js';
import type {
	TillBranchChange,
	TillBranchFacts,
	TillBranchInput
} from '$modules/till/api/branches';
import type { TillBranchFailure } from '$modules/till/api/failure';
import { tillPhoneOfOffice } from '$modules/till/lib/business';
import { TILL_BRANCH_NUMBER_LENGTH, TILL_NEW_SERIES_NAMED } from '$modules/till/config';

type Locale = 'el' | 'en';

/**
 * One office of the doctor's as the screen hands it in (the till never reads the offices itself, D-W61-03): its server id,
 * its street and number («Λεωφ. Κηφισίας 120»), its postal code and town («115 26 Αθήνα») and the address its receipts
 * print («Λεωφ. Κηφισίας 120, 115 26 Αθήνα»; U-250.2: never typed here).
 */
export type TillOfficePlace = { id: string; title: string; town: string; address: string };

/** 🔴 D-W61-38: an office with its till (`null`: «Χωρίς ταμείο»). */
export type TillOffice = TillOfficePlace & { branch: TillBranchFacts | null };

/**
 * 🔴 D-W61-38 · D-W61-39: two reads, one picture — every office of the doctor's in their own order (screen 86's), each
 * with the till of its office; an office without one is «Χωρίς ταμείο», and a till whose office is no longer the doctor's
 * (a seat that waits, D-W61-3D) belongs to no office.
 */
export function joinTillOffices(
	places: readonly TillOfficePlace[],
	branches: readonly TillBranchFacts[]
): TillOffice[] {
	return places.map((place) => ({
		...place,
		branch: branches.find((branch) => branch.officeId === place.id && branch.officeOpen) ?? null
	}));
}

/** The third line of an office's card: its words and whether they are what it lacks (the pink line of screen 86). */
export type TillOfficeLine = { text: string; attention: boolean };

/**
 * 🔴 D-W61-39 (`till.js` `ofcLine`): «Δ.Ο.Υ. … · Εγκατάσταση Ν» for an office with a till; «Λείπει η Δ.Ο.Υ.» for one whose
 * till has none; «Χωρίς ταμείο: δεν κόβετε αποδείξεις εδώ» for one without a till.
 */
export function tillOfficeLine(office: TillOffice, locale: Locale): TillOfficeLine {
	const options = { locale };
	if (!office.branch) return { text: m.till_offices_line_no_till({}, options), attention: true };
	if (!office.branch.taxOffice) {
		return { text: m.till_offices_line_no_tax_office({}, options), attention: true };
	}
	return {
		text: m.till_offices_line(
			{ taxOffice: office.branch.taxOffice, number: office.branch.number },
			options
		),
		attention: false
	};
}

// The field takes three digits (`100-offices` «Αριθμός εγκατάστασης»): the largest number it can hold.
const MAX_TYPED = 10 ** TILL_BRANCH_NUMBER_LENGTH - 1;

/**
 * 🔴 D-W61-3B (`till.js` `ofcNextBr`): the number an office without a till starts with — the largest of the offices with
 * a till plus one, `0` for the first; past what the field holds, the smallest one no office has.
 */
export function tillNextBranchNumber(offices: readonly TillOffice[]): number {
	const taken = offices.flatMap((office) => (office.branch ? [office.branch.number] : []));
	if (taken.length === 0) return 0;
	const next = Math.max(...taken) + 1;
	if (next <= MAX_TYPED) return next;
	let free = 0;
	while (taken.includes(free)) free += 1;
	return free;
}

/** What the page of one office holds: «Δ.Ο.Υ.», «Αριθμός εγκατάστασης» (its digits as typed) and the phone (`''` none). */
export type TillOfficeValues = { taxOffice: string; number: string; phone: string };

const NOTHING: TillOfficeValues = { taxOffice: '', number: '', phone: '' };

/**
 * 🔴 D-W61-3B: the page's values as saved — an office's till as the server keeps it; for an office without one, what
 * «Προσθήκη ταμείου» starts from: the seat's tax office, the next number, the office's own phone. Nothing is written
 * before the button. 🔴 D-W61-2O · D-W61-3F: an ended licence reads only what is stored — nothing is prefilled.
 */
export function tillOfficeSaved(
	office: TillOffice,
	start: {
		seatTaxOffice: string | null;
		nextNumber: number;
		phone: string | null;
		readOnly: boolean;
	}
): TillOfficeValues {
	if (office.branch) {
		return {
			taxOffice: office.branch.taxOffice,
			number: String(office.branch.number),
			phone: office.branch.phone ?? ''
		};
	}
	if (start.readOnly) return NOTHING;
	return {
		taxOffice: start.seatTaxOffice?.trim() ?? '',
		number: String(start.nextNumber),
		phone: tillPhoneOfOffice(start.phone)
	};
}

/** «Αριθμός εγκατάστασης» as typed (`till.js` `input`): its digits alone, three at most. */
export function tillBranchNumberTyped(raw: string): string {
	return raw.replace(/\D/gu, '').slice(0, TILL_BRANCH_NUMBER_LENGTH);
}

/** «Άκυρο · Αποθήκευση» wait for a change of the three fields. */
export function tillOfficeChanged(saved: TillOfficeValues, values: TillOfficeValues): boolean {
	return (
		saved.taxOffice.trim() !== values.taxOffice.trim() ||
		saved.number !== values.number ||
		saved.phone.trim() !== values.phone.trim()
	);
}

/** 🔴 D-W61-3B: a number another office's till holds — seen as it is typed, from the list. */
export function isTillBranchNumberTaken(
	number: string,
	offices: readonly TillOffice[],
	officeId: string
): boolean {
	if (number === '') return false;
	const typed = Number(number);
	return offices.some((office) => office.id !== officeId && office.branch?.number === typed);
}

export type TillOfficeProblems = {
	taxOffice: 'missing' | null;
	number: 'missing' | 'taken' | null;
};

/**
 * 🔴 D-W61-3B (`till.js` `ofcErr`): what stands under a field — a number another office holds at once (the list, or the
 * server's `ISSUER_BRANCH_CODE_TAKEN`), an empty tax office or number only after the button.
 */
export function tillOfficeProblems(
	values: TillOfficeValues,
	state: { tried: boolean; taken: boolean }
): TillOfficeProblems {
	return {
		taxOffice: state.tried && !values.taxOffice.trim() ? 'missing' : null,
		number: state.taken ? 'taken' : state.tried && values.number === '' ? 'missing' : null
	};
}

/** The write of a page: «Προσθήκη ταμείου» whole, or ONLY what changed of an office's till; `null` nothing. */
export type TillOfficeSavePlan =
	| { kind: 'create'; input: TillBranchInput }
	| { kind: 'update'; change: TillBranchChange };

/**
 * 🔴 D-W61-32 · D-W61-3B: an office without a till ⇒ `POST` with every field (an empty phone none: the business's); with
 * one ⇒ `PATCH` of the fields that changed only; nothing changed ⇒ `null`.
 */
export function tillOfficeSavePlan(
	office: TillOffice,
	saved: TillOfficeValues,
	values: TillOfficeValues
): TillOfficeSavePlan | null {
	const phone = values.phone.trim() || null;
	if (!office.branch) {
		return {
			kind: 'create',
			input: {
				officeId: office.id,
				number: Number(values.number),
				taxOffice: values.taxOffice.trim(),
				phone
			}
		};
	}
	const change: TillBranchChange = {
		...(values.taxOffice.trim() !== saved.taxOffice.trim()
			? { taxOffice: values.taxOffice.trim() }
			: {}),
		...(values.number !== saved.number ? { number: Number(values.number) } : {}),
		...(values.phone.trim() !== saved.phone.trim() ? { phone } : {})
	};
	return Object.keys(change).length > 0 ? { kind: 'update', change } : null;
}

/**
 * 🔴 D-W61-32 (`100-offices` «Με το ταμείο φτιάχνονται…»): the note's second line — the series by their names (ΑΠΥ, ΤΠΥ)
 * «και οι υπόλοιπες, από το 1». The prototype's «ΑΠΥ-Γ, ΤΠΥ-Γ» is its third office's; the letter is the server's.
 */
export function tillNewSeriesLine(locale: Locale): string {
	return m.till_offices_add_note_body({ series: TILL_NEW_SERIES_NAMED.join(', ') }, { locale });
}

/**
 * 🔴 D-W61-3C: what «Προσθήκη ταμείου» says once done — «Το ταμείο προστέθηκε · φτιάχτηκαν {ν} σειρές παραστατικών», one
 * series in its own words, none made (the office kept those of an earlier till) the first part alone.
 */
export function tillOfficeAddedText(createdSeries: number, locale: Locale): string {
	const options = { locale };
	if (createdSeries === 1) return m.till_offices_added_series_one({}, options);
	return createdSeries > 1
		? m.till_offices_added_series({ count: createdSeries }, options)
		: m.till_offices_added({}, options);
}

/**
 * A refused write in the page's words: a payment in progress (D-W61-34) and the seat's rule in their own sentences, too
 * many writes in the bound's, anything else «Η αλλαγή δεν αποθηκεύτηκε…» (the 5.3 forms' words, no new sentence).
 */
export function tillBranchFailureText(
	failure: Exclude<TillBranchFailure, 'session' | 'code-taken' | 'no-issuer'>,
	locale: Locale
): string {
	const options = { locale };
	switch (failure) {
		case 'checkout':
			return m.till_offices_checkout({}, options);
		case 'seat':
			return m.till_offices_seat_stays({}, options);
		case 'rate-limited':
			return m.doctor_reason_rate_limited({}, options);
		default:
			return m.doctor_my_specializations_error_failed({}, options);
	}
}
