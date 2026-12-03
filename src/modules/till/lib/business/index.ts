import { m } from '$paraglide/messages.js';
import { Validators } from '$shared/lib/form';
import { officePhoneLabel } from '$shared/lib/office';
import type {
	TillIssuerChange,
	TillIssuerFacts,
	TillIssuerInput,
	TillRegistryLookup,
	TillVatRegime
} from '$modules/till/api/issuer';
import type { TillWriteFailure } from '$modules/till/api/failure';
import type { TillServicesVatChange } from '$modules/till/api/services-vat';
import {
	TILL_ACTIVITY_MAX_LENGTH,
	TILL_BUSINESS_NAME_MAX_LENGTH,
	TILL_PHONE_MAX_LENGTH,
	TILL_TAX_NUMBER_LENGTH
} from '$modules/till/config';

type Locale = 'el' | 'en';

/**
 * What «Στοιχεία επιχείρησης» holds (screen 99, D-W61-2J): the tax number (its digits), the business name, the activity, the
 * phone on the receipt (`''` none), «ΦΠΑ στις υπηρεσίες σας» (`exempt`: «Χωρίς ΦΠΑ (άρθρο 22)») and «Ειδικό καθεστώς ΦΠΑ».
 */
export type TillBusinessValues = {
	taxNumber: string;
	businessName: string;
	activity: string;
	phone: string;
	exempt: boolean;
	regime: TillVatRegime;
};

/**
 * 🔴 U-250.2 · D-W61-2J: what the screen hands in for the FIRST time (no issuer yet) from what the doctor declared on the
 * marketplace — the name of the registration, the specialty of the catalogue, the first office's phone. `null` for the
 * till's licence alone (U-250.3: he declared nothing, he writes everything once).
 */
export type TillBusinessPrefill = { businessName: string; activity: string; phone: string };

/**
 * 🔴 U-250.2: the first time's values from the profile — «Επωνυμία» ← the name of the registration (first and last), the
 * activity ← the specialty of the catalogue (U-122), the phone ← the main office's as the sign-in shows a number; a part
 * the profile lacks is empty.
 */
export function tillBusinessPrefill(profile: {
	firstName: string | null;
	lastName: string | null;
	specialty: string | null;
	phone: string | null;
}): TillBusinessPrefill {
	return {
		businessName: [profile.firstName, profile.lastName]
			.map((part) => part?.trim() ?? '')
			.filter(Boolean)
			.join(' '),
		activity: profile.specialty?.trim() ?? '',
		phone: tillPhoneOfOffice(profile.phone)
	};
}

/** «Ειδικό καθεστώς ΦΠΑ» in the page's order (U-253.1): «Κανένα», «Μειωμένοι συντελεστές», «Απαλλαγή από ΦΠΑ σε όλα». */
export const TILL_VAT_REGIMES: readonly TillVatRegime[] = ['standard', 'reduced', 'zero'];

/** U-65.6: a choice of the page read against the closed list, else none. */
export function readTillVatRegime(value: string): TillVatRegime | null {
	return TILL_VAT_REGIMES.find((regime) => regime === value) ?? null;
}

/** 🔴 U-121.3: the tax number as typed — its digits alone, nine at most (`99-business` `till.js` `input`). */
export function tillTaxNumberTyped(raw: string): string {
	return raw.replace(/\D/gu, '').slice(0, TILL_TAX_NUMBER_LENGTH);
}

/**
 * 🔴 D-W61-23 (the server's `IssuerPolicy`, `w61-b2` §1): the phone as typed — only digits, spaces, `+`, `-` and
 * parentheses, 32 at most; any other character never reaches the field (the server would refuse it with a 422).
 */
export function tillPhoneTyped(raw: string): string {
	return raw.replace(/[^0-9 +\-()]/gu, '').slice(0, TILL_PHONE_MAX_LENGTH);
}

/**
 * 🔴 D-W61-4W: an office's stored phone offered into the receipt's field as the prototype writes it («210 692 4410»,
 * `officePhoneLabel`'s groups) in plain spaces, which the field keeps and the server takes. `''` without a digit.
 */
export function tillPhoneOfOffice(stored: string | null | undefined): string {
	return tillPhoneTyped((officePhoneLabel(stored ?? undefined) ?? '').replace(/\u00a0/gu, ' '));
}

/** 🔴 U-121.3: nine digits whose last is the check digit of the first eight (the server's rule, `afmCheckDigit`). */
export function isTillTaxNumberValid(taxNumber: string): boolean {
	return (
		taxNumber.length === TILL_TAX_NUMBER_LENGTH &&
		/^\d+$/u.test(taxNumber) &&
		Validators.afmCheckDigit(taxNumber) === null
	);
}

/**
 * The page's values as saved: the issuer's (its phone `''` when none), or — the first time — the profile's (U-250.2) with
 * no tax number and «Κανένα» (U-250.3: the regime starts «Κανονικό»). The services' VAT is the server's either way.
 */
export function tillBusinessSaved(
	issuer: TillIssuerFacts | null,
	exempt: boolean,
	prefill: TillBusinessPrefill | null
): TillBusinessValues {
	if (issuer) {
		return {
			taxNumber: issuer.taxNumber,
			businessName: issuer.businessName,
			activity: issuer.activity,
			phone: issuer.phone ?? '',
			exempt,
			regime: issuer.regime
		};
	}
	return {
		taxNumber: '',
		businessName: (prefill?.businessName ?? '').trim().slice(0, TILL_BUSINESS_NAME_MAX_LENGTH),
		activity: (prefill?.activity ?? '').trim().slice(0, TILL_ACTIVITY_MAX_LENGTH),
		phone: tillPhoneTyped((prefill?.phone ?? '').trim()),
		exempt,
		regime: 'standard'
	};
}

const sameText = (a: string, b: string) => a.trim() === b.trim();

/** «Άκυρο · Αποθήκευση» wait for a change (a field's words as trimmed, a choice). */
export function tillBusinessChanged(
	saved: TillBusinessValues,
	values: TillBusinessValues
): boolean {
	return (
		values.taxNumber !== saved.taxNumber ||
		!sameText(values.businessName, saved.businessName) ||
		!sameText(values.activity, saved.activity) ||
		!sameText(values.phone, saved.phone) ||
		values.exempt !== saved.exempt ||
		values.regime !== saved.regime
	);
}

/** What is wrong with the tax number: not its check digit, fewer than nine at «Αποθήκευση», locked by the server. */
export type TillTaxNumberProblem = 'invalid' | 'short' | 'locked';

export type TillBusinessProblems = {
	taxNumber: TillTaxNumberProblem | null;
	businessName: boolean;
	activity: boolean;
};

/**
 * 🔴 D-W61-2J (`till.js` `bzErr`): a wrong check digit shows the moment the ninth digit is typed; fewer than nine, an empty
 * name or activity only once «Αποθήκευση» was pressed (`tried`); the server's `USER_LOCKED` until the number changes.
 */
export function tillBusinessProblems(
	values: TillBusinessValues,
	{ tried, locked }: { tried: boolean; locked: boolean }
): TillBusinessProblems {
	const digits = values.taxNumber.length;
	const taxNumber: TillTaxNumberProblem | null =
		digits === TILL_TAX_NUMBER_LENGTH && !isTillTaxNumberValid(values.taxNumber)
			? 'invalid'
			: tried && digits < TILL_TAX_NUMBER_LENGTH
				? 'short'
				: locked
					? 'locked'
					: null;
	return {
		taxNumber,
		businessName: tried && !values.businessName.trim(),
		activity: tried && !values.activity.trim()
	};
}

/** «Αποθήκευση» may write: a valid tax number, a business name and an activity. */
export function isTillBusinessComplete(values: TillBusinessValues): boolean {
	return (
		isTillTaxNumberValid(values.taxNumber) &&
		values.businessName.trim().length > 0 &&
		values.activity.trim().length > 0
	);
}

/**
 * 🔴 D-W61-2J (`till.js` `changed`): the note «Αλλάζετε το ΑΦΜ της επιχείρησης» — a saved number, another valid one typed,
 * not refused as locked.
 */
export function isTillTaxNumberChanging(
	saved: TillBusinessValues,
	values: TillBusinessValues,
	locked: boolean
): boolean {
	return (
		saved.taxNumber !== '' &&
		values.taxNumber !== saved.taxNumber &&
		isTillTaxNumberValid(values.taxNumber) &&
		!locked
	);
}

/** The issuer's write of a save: the first one whole, a later one with only what changed; `null` nothing of it changed. */
export type TillIssuerWrite =
	| { kind: 'create'; input: TillIssuerInput }
	| { kind: 'update'; change: TillIssuerChange };

/** 🔴 D-W61-22: «Αποθήκευση»'s writes, in their order — the issuer first, then «ΦΠΑ στις υπηρεσίες σας». */
export type TillBusinessSavePlan = {
	issuer: TillIssuerWrite | null;
	services: TillServicesVatChange | null;
};

/**
 * 🔴 D-W61-8D (`w61-b8` Γύρος 2): «Κανονικός ΦΠΑ σε όλα» under «Απαλλαγή από ΦΠΑ σε όλα» — the services' VAT stays a
 * default of new items, combined with the scheme (U-253.1), and never moves the services there are (the server refuses
 * `applyToExistingServices` then: no VAT under that scheme).
 */
export function isTillServicesApplyBarred(
	values: Pick<TillBusinessValues, 'exempt' | 'regime'>
): boolean {
	return values.regime === 'zero' && !values.exempt;
}

/**
 * 🔴 D-W61-22 · U-253.3: only what changed, the issuer first (`POST` when there is none, else `PATCH` of the changed fields,
 * the words trimmed, an empty phone `null`), then the services' VAT when its choice changed — with the box only when it
 * was ticked (`apply`) and 🔴 D-W61-8D never «Κανονικός ΦΠΑ σε όλα» under «Απαλλαγή από ΦΠΑ σε όλα»; a choice back where
 * it was sends nothing. 🔴 D-W61-4K / 47: the tax office «Συμπλήρωση από το μητρώο» brought (`registryTaxOffice`) goes with
 * the issuer when it is not the one the server keeps already.
 */
export function tillBusinessSavePlan(
	issuer: TillIssuerFacts | null,
	saved: TillBusinessValues,
	values: TillBusinessValues,
	apply: boolean,
	registryTaxOffice: string | null = null
): TillBusinessSavePlan {
	const businessName = values.businessName.trim();
	const activity = values.activity.trim();
	const phone = values.phone.trim();
	const services =
		values.exempt !== saved.exempt
			? {
					exempt: values.exempt,
					applyToExistingServices: apply && !isTillServicesApplyBarred(values)
				}
			: null;
	if (!issuer) {
		return {
			issuer: {
				kind: 'create',
				input: {
					businessName,
					taxNumber: values.taxNumber,
					activity,
					regime: values.regime,
					phone: phone || null,
					...(registryTaxOffice ? { registryTaxOffice } : {})
				}
			},
			services
		};
	}
	const change: TillIssuerChange = {
		...(values.taxNumber !== saved.taxNumber ? { taxNumber: values.taxNumber } : {}),
		...(!sameText(businessName, saved.businessName) ? { businessName } : {}),
		...(!sameText(activity, saved.activity) ? { activity } : {}),
		...(values.regime !== saved.regime ? { regime: values.regime } : {}),
		...(!sameText(phone, saved.phone) ? { phone: phone || null } : {}),
		...(isTillRegistryTaxOfficeNew(issuer, registryTaxOffice) ? { registryTaxOffice } : {})
	};
	return {
		issuer: Object.keys(change).length > 0 ? { kind: 'update', change } : null,
		services
	};
}

/** The words under the tax number for what is wrong with it. */
export function tillTaxNumberProblemText(problem: TillTaxNumberProblem, locale: Locale): string {
	const options = { locale };
	switch (problem) {
		case 'invalid':
			return m.till_business_tax_number_invalid({}, options);
		case 'short':
			return m.till_business_tax_number_short({}, options);
		case 'locked':
			return m.till_business_tax_number_locked({}, options);
	}
}

/** What stands under «ΦΠΑ στις υπηρεσίες σας»: the box for the services there are, a line, or nothing. */
export type TillServicesHelp =
	| { kind: 'apply'; count: number }
	| { kind: 'line'; text: string }
	| null;

/**
 * 🔴 U-253.3 · D-W61-2J (`till.js` `svcHelp`): nothing with an ended licence; the box «Αλλαγή και στις {ν} υπηρεσίες που έχω
 * ήδη» only when the choice changed AND services carry the VAT that goes (`servicesOnDefault > 0`) — 🔴 D-W61-8D never for
 * «Κανονικός ΦΠΑ σε όλα» under «Απαλλαγή από ΦΠΑ σε όλα» (`values`, the form's two answers); the first time, while the
 * choice is still the profession's, «Το διαλέξαμε από την ειδικότητά σας ({ειδικότητα})…» — or «Διαλέξτε ό,τι ισχύει…» for
 * the till's licence alone or with no specialty; else «Ισχύει για κάθε νέο είδος…».
 */
export function tillServicesHelp(
	input: {
		readOnly: boolean;
		changed: boolean;
		servicesOnDefault: number;
		firstTime: boolean;
		chosenByDoctor: boolean;
		specialty: string | null;
		values?: Pick<TillBusinessValues, 'exempt' | 'regime'>;
	},
	locale: Locale
): TillServicesHelp {
	if (input.readOnly) return null;
	const barred = input.values ? isTillServicesApplyBarred(input.values) : false;
	if (input.changed && input.servicesOnDefault > 0 && !barred) {
		return { kind: 'apply', count: input.servicesOnDefault };
	}
	const options = { locale };
	if (input.firstTime && !input.chosenByDoctor) {
		return {
			kind: 'line',
			text: input.specialty
				? m.till_business_services_from_specialty({ specialty: input.specialty }, options)
				: m.till_business_services_choose({}, options)
		};
	}
	return { kind: 'line', text: m.till_business_services_new_items({}, options) };
}

/** «Αλλαγή και στις {ν} υπηρεσίες που έχω ήδη», one service in its own words. */
export function tillServicesApplyLabel(count: number, locale: Locale): string {
	const options = { locale };
	return count === 1
		? m.till_business_services_apply_one({}, options)
		: m.till_business_services_apply({ count }, options);
}

/** 🔴 D-W61-2J: «Αποθηκεύτηκε.», or «Αποθηκεύτηκε · άλλαξαν {ν} είδη» when services moved with the choice. */
export function tillBusinessSavedText(changedItems: number, locale: Locale): string {
	const options = { locale };
	if (changedItems === 1) return m.till_business_saved_item({}, options);
	return changedItems > 1
		? m.till_business_saved_items({ count: changedItems }, options)
		: m.doctor_photos_saved({}, options);
}

/** A refusal of a save in the page's words (the 5.3 forms' words): too many writes, else «Η αλλαγή δεν αποθηκεύτηκε…». */
export function tillWriteFailureText(
	failure: Exclude<TillWriteFailure, 'session' | 'locked'>,
	locale: Locale
): string {
	const options = { locale };
	return failure === 'rate-limited'
		? m.doctor_reason_rate_limited({}, options)
		: m.doctor_my_specializations_error_failed({}, options);
}

/**
 * 🔴 D-W61-4K: a tax office «Συμπλήρωση από το μητρώο» brought that the server does not keep yet — a change of its own
 * («Αποθήκευση» lights up for it, the note tells the doctor to press it), sent with the issuer.
 */
export function isTillRegistryTaxOfficeNew(
	issuer: TillIssuerFacts | null,
	registryTaxOffice: string | null
): registryTaxOffice is string {
	return registryTaxOffice !== null && registryTaxOffice !== (issuer?.registryTaxOffice ?? null);
}

/**
 * 🔴 D-W61-4K · U-214: what «Συμπλήρωση από το μητρώο της ΑΑΔΕ» did to the form — the business's declared name and activity
 * in their fields (each only when the registry gave one; the rest as typed), and the tax office kept for «Αποθήκευση»
 * (`null` none came). Nothing is written by it.
 */
export function tillRegistryFill(
	values: TillBusinessValues,
	found: Extract<TillRegistryLookup, { kind: 'found' }>
): { values: TillBusinessValues; taxOffice: string | null } {
	return {
		values: {
			...values,
			businessName: (found.businessName ?? values.businessName).slice(
				0,
				TILL_BUSINESS_NAME_MAX_LENGTH
			),
			activity: (found.activity ?? values.activity).slice(0, TILL_ACTIVITY_MAX_LENGTH)
		},
		taxOffice: found.taxOffice
	};
}

/** The refusals of «Συμπλήρωση από το μητρώο» that the page says under the tax number (`missing` is the line instead). */
export type TillRegistryLookupProblem = 'not-found' | 'refused' | 'unavailable';

/**
 * 🔴 D-W61-4K · D-W61-41: «Το μητρώο δεν βρήκε ενεργή επιχείρηση με αυτό το ΑΦΜ.», the stored codes no longer accepted
 * («… Αλλάξτε τους στο «Σύνδεση με τον πάροχο».»), and anything else «Το μητρώο της ΑΑΔΕ δεν απαντά αυτή τη στιγμή…».
 */
export function tillRegistryLookupText(problem: TillRegistryLookupProblem, locale: Locale): string {
	const options = { locale };
	switch (problem) {
		case 'not-found':
			return m.till_business_lookup_not_found({}, options);
		case 'refused':
			return m.till_business_lookup_refused({}, options);
		case 'unavailable':
			return m.till_business_lookup_down({}, options);
	}
}
