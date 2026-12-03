import { describe, expect, it } from 'vitest';
import type { TillIssuerFacts } from '$modules/till/api/issuer';
import {
	isTillBusinessComplete,
	isTillRegistryTaxOfficeNew,
	isTillServicesApplyBarred,
	isTillTaxNumberChanging,
	isTillTaxNumberValid,
	readTillVatRegime,
	tillBusinessChanged,
	tillBusinessPrefill,
	tillBusinessProblems,
	tillBusinessSaved,
	tillBusinessSavedText,
	tillBusinessSavePlan,
	tillPhoneOfOffice,
	tillPhoneTyped,
	tillRegistryFill,
	tillRegistryLookupText,
	tillServicesApplyLabel,
	tillServicesHelp,
	tillTaxNumberProblemText,
	tillTaxNumberTyped,
	tillWriteFailureText,
	TILL_VAT_REGIMES,
	type TillBusinessValues
} from './index';

// Synthetic tax numbers computed by the rule (`server-rules` test data: tied to no name, never leaving localhost).
const SAVED_AFM = '800000014';
const OTHER_AFM = '800000026';
const WRONG_AFM = '800000015';

const ISSUER: TillIssuerFacts = {
	businessName: 'Ελένη Παππά',
	taxNumber: SAVED_AFM,
	activity: 'Καρδιολόγος',
	regime: 'standard',
	phone: '210 692 4410'
};
const PREFILL = { businessName: 'Ελένη Παππά', activity: 'Καρδιολόγος', phone: '2106924410' };

const savedOf = (issuer: TillIssuerFacts | null = ISSUER, exempt = true) =>
	tillBusinessSaved(issuer, exempt, PREFILL);
const edit = (values: TillBusinessValues, change: Partial<TillBusinessValues>) => ({
	...values,
	...change
});

describe('«Στοιχεία επιχείρησης» — the form’s rules (wave 6.1, screen 99, D-W61-2J, D-W61-22)', () => {
	it('🔴 U-121.3: the tax number keeps its digits alone, nine at most; its check digit is the server’s rule', () => {
		expect(tillTaxNumberTyped('EL 800-000-014 x')).toBe(SAVED_AFM);
		expect(tillTaxNumberTyped('8000000149999')).toBe(SAVED_AFM);
		expect(isTillTaxNumberValid(SAVED_AFM)).toBe(true);
		expect(isTillTaxNumberValid(OTHER_AFM)).toBe(true);
		expect(isTillTaxNumberValid(WRONG_AFM)).toBe(false);
		expect(isTillTaxNumberValid('80000001')).toBe(false);
		expect(isTillTaxNumberValid('80000001a')).toBe(false);
	});

	it('🔴 D-W61-23 · U-65.6: the phone keeps only digits, spaces, `+`, `-` and parentheses, 32 at most — markup never reaches the field', () => {
		expect(tillPhoneTyped('+30 (210) 692-4410')).toBe('+30 (210) 692-4410');
		expect(tillPhoneTyped('<script>210</script>')).toBe('210');
		expect(tillPhoneTyped('210.692.4410 εσωτ. 3')).toBe('2106924410  3');
		expect(tillPhoneTyped('1'.repeat(40))).toHaveLength(32);
	});

	it('🔴 D-W61-4W: an office’s phone offered into the field as the receipt writes it — groups in plain spaces; none ⇒ empty', () => {
		expect(tillPhoneOfOffice('2101022300')).toBe('210 102 2300');
		expect(tillPhoneOfOffice('+30 210 325 6640')).toBe('210 325 6640');
		expect(tillPhoneOfOffice('+447911123456')).toBe('+447911123456');
		expect(tillPhoneOfOffice(null)).toBe('');
		expect(tillPhoneOfOffice(' - ')).toBe('');
	});

	it('🔴 U-250.2: the profile’s values the first time — the name of the registration, the specialty, the main office’s phone; the parts it lacks empty', () => {
		expect(
			tillBusinessPrefill({
				firstName: ' Ελένη ',
				lastName: 'Παππά',
				specialty: 'Καρδιολόγος',
				phone: '2106924410'
			})
		).toEqual({ ...PREFILL, phone: '210 692 4410' });
		expect(
			tillBusinessPrefill({ firstName: null, lastName: 'Παππά', specialty: null, phone: null })
		).toEqual({ businessName: 'Παππά', activity: '', phone: '' });
	});

	it('🔴 U-250.2 / U-250.3: saved values — the issuer’s, or the first time the profile’s with no tax number and «Κανένα»; for the till’s licence alone all empty', () => {
		expect(savedOf()).toEqual({
			taxNumber: SAVED_AFM,
			businessName: 'Ελένη Παππά',
			activity: 'Καρδιολόγος',
			phone: '210 692 4410',
			exempt: true,
			regime: 'standard'
		});
		expect(savedOf(null, false)).toEqual({
			taxNumber: '',
			businessName: 'Ελένη Παππά',
			activity: 'Καρδιολόγος',
			phone: '2106924410',
			exempt: false,
			regime: 'standard'
		});
		expect(tillBusinessSaved(null, true, null)).toEqual({
			taxNumber: '',
			businessName: '',
			activity: '',
			phone: '',
			exempt: true,
			regime: 'standard'
		});
	});

	it('«Άκυρο · Αποθήκευση» wait for a change — spaces around a word are no change', () => {
		const saved = savedOf();
		expect(tillBusinessChanged(saved, saved)).toBe(false);
		expect(tillBusinessChanged(saved, edit(saved, { businessName: ' Ελένη Παππά ' }))).toBe(false);
		for (const change of [
			{ taxNumber: OTHER_AFM },
			{ businessName: 'Άλλη' },
			{ activity: 'Παθολόγος' },
			{ phone: '' },
			{ exempt: false },
			{ regime: 'zero' as const }
		]) {
			expect(tillBusinessChanged(saved, edit(saved, change)), JSON.stringify(change)).toBe(true);
		}
	});

	it('🔴 D-W61-2J (`till.js` `bzErr`): a wrong check digit shows at the ninth digit; fewer than nine and empty words only after «Αποθήκευση»; the server’s lock until the number changes', () => {
		const saved = savedOf(null);
		expect(
			tillBusinessProblems(edit(saved, { taxNumber: WRONG_AFM }), { tried: false, locked: false })
		).toEqual({ taxNumber: 'invalid', businessName: false, activity: false });
		expect(
			tillBusinessProblems(edit(saved, { taxNumber: '8000' }), { tried: false, locked: false })
		).toEqual({ taxNumber: null, businessName: false, activity: false });
		expect(
			tillBusinessProblems(edit(saved, { taxNumber: '8000', businessName: ' ', activity: '' }), {
				tried: true,
				locked: false
			})
		).toEqual({ taxNumber: 'short', businessName: true, activity: true });
		expect(
			tillBusinessProblems(edit(saved, { taxNumber: OTHER_AFM }), { tried: true, locked: true })
				.taxNumber
		).toBe('locked');
		expect(isTillBusinessComplete(edit(saved, { taxNumber: OTHER_AFM }))).toBe(true);
		expect(isTillBusinessComplete(edit(saved, { taxNumber: WRONG_AFM }))).toBe(false);
		expect(isTillBusinessComplete(edit(saved, { taxNumber: OTHER_AFM, activity: ' ' }))).toBe(
			false
		);
	});

	it('the words of each problem of the tax number, as the closed page says them', () => {
		expect(tillTaxNumberProblemText('invalid', 'el')).toBe(
			'Το ΑΦΜ δεν είναι σωστό. Ελέγξτε τα 9 ψηφία.'
		);
		expect(tillTaxNumberProblemText('short', 'el')).toBe('Γράψτε τα 9 ψηφία του ΑΦΜ.');
		expect(tillTaxNumberProblemText('locked', 'el')).toBe(
			'Αυτό το ΑΦΜ δεν μπορεί να χρησιμοποιηθεί στο eDoctor. Επικοινωνήστε με την υποστήριξη.'
		);
		expect(tillTaxNumberProblemText('locked', 'en')).toBe(
			'This tax number cannot be used on eDoctor. Contact support.'
		);
	});

	it('🔴 D-W61-2J: «Αλλάζετε το ΑΦΜ της επιχείρησης» — only over a saved number, for another valid one, not refused as locked', () => {
		const saved = savedOf();
		expect(isTillTaxNumberChanging(saved, edit(saved, { taxNumber: OTHER_AFM }), false)).toBe(true);
		expect(isTillTaxNumberChanging(saved, edit(saved, { taxNumber: WRONG_AFM }), false)).toBe(
			false
		);
		expect(isTillTaxNumberChanging(saved, edit(saved, { taxNumber: '8000' }), false)).toBe(false);
		expect(isTillTaxNumberChanging(saved, edit(saved, { taxNumber: OTHER_AFM }), true)).toBe(false);
		expect(isTillTaxNumberChanging(saved, saved, false)).toBe(false);
		const first = savedOf(null);
		expect(isTillTaxNumberChanging(first, edit(first, { taxNumber: OTHER_AFM }), false)).toBe(
			false
		);
	});

	it('🔴 D-W61-22: the first save is the issuer WHOLE (`POST`, the words trimmed, an empty phone none), and the VAT only when it changed', () => {
		const saved = savedOf(null, true);
		expect(
			tillBusinessSavePlan(
				null,
				saved,
				edit(saved, { taxNumber: OTHER_AFM, businessName: ' Ελένη Παππά ', phone: ' ' }),
				false
			)
		).toEqual({
			issuer: {
				kind: 'create',
				input: {
					businessName: 'Ελένη Παππά',
					taxNumber: OTHER_AFM,
					activity: 'Καρδιολόγος',
					regime: 'standard',
					phone: null
				}
			},
			services: null
		});
		expect(
			tillBusinessSavePlan(null, saved, edit(saved, { taxNumber: OTHER_AFM, exempt: false }), true)
				.services
		).toEqual({ exempt: false, applyToExistingServices: true });
	});

	it('🔴 D-W61-22: a later save — only the issuer’s fields that changed (`PATCH`), only the VAT (`PUT`), or both, the issuer first; nothing of either that did not change', () => {
		const saved = savedOf();
		expect(
			tillBusinessSavePlan(ISSUER, saved, edit(saved, { activity: ' Παθολόγος ' }), false)
		).toEqual({
			issuer: { kind: 'update', change: { activity: 'Παθολόγος' } },
			services: null
		});
		expect(tillBusinessSavePlan(ISSUER, saved, edit(saved, { exempt: false }), false)).toEqual({
			issuer: null,
			services: { exempt: false, applyToExistingServices: false }
		});
		// Rewrites the both-writes example (D-W61-22 ⇒ D-W61-8D, card w61-w8): under «Απαλλαγή από ΦΠΑ σε όλα» «Κανονικός ΦΠΑ
		// σε όλα» never moves the services there are, so the example of both writes with the box takes «Μειωμένοι
		// συντελεστές»; the scheme `zero` is its own case below.
		expect(
			tillBusinessSavePlan(
				ISSUER,
				saved,
				edit(saved, { taxNumber: OTHER_AFM, phone: '', regime: 'reduced', exempt: false }),
				true
			)
		).toEqual({
			issuer: { kind: 'update', change: { taxNumber: OTHER_AFM, regime: 'reduced', phone: null } },
			services: { exempt: false, applyToExistingServices: true }
		});
		expect(
			tillBusinessSavePlan(
				ISSUER,
				saved,
				edit(saved, { taxNumber: OTHER_AFM, phone: '', regime: 'zero', exempt: false }),
				true
			)
		).toEqual({
			issuer: { kind: 'update', change: { taxNumber: OTHER_AFM, regime: 'zero', phone: null } },
			services: { exempt: false, applyToExistingServices: false }
		});
		expect(tillBusinessSavePlan(ISSUER, saved, saved, true)).toEqual({
			issuer: null,
			services: null
		});
	});

	it('U-253.1: «Ειδικό καθεστώς ΦΠΑ» in the page’s order; a choice out of the list is none', () => {
		expect(TILL_VAT_REGIMES).toEqual(['standard', 'reduced', 'zero']);
		expect(readTillVatRegime('reduced')).toBe('reduced');
		expect(readTillVatRegime('exempt')).toBeNull();
		expect(readTillVatRegime('<b>zero</b>')).toBeNull();
	});

	it('🔴 U-253.3 · D-W61-2J (`till.js` `svcHelp`): under «ΦΠΑ στις υπηρεσίες σας» — the box only for a changed choice with services on the VAT that goes; else the line of the first time or of every new item; nothing when it reads only', () => {
		const base = {
			readOnly: false,
			changed: false,
			servicesOnDefault: 5,
			firstTime: false,
			chosenByDoctor: false,
			specialty: 'Καρδιολόγος'
		};
		expect(tillServicesHelp({ ...base, changed: true }, 'el')).toEqual({ kind: 'apply', count: 5 });
		expect(tillServicesHelp({ ...base, changed: true, servicesOnDefault: 0 }, 'el')).toEqual({
			kind: 'line',
			text: 'Ισχύει για κάθε νέο είδος. Το αλλάζετε και ανά είδος, στα «Είδη και τιμές».'
		});
		expect(tillServicesHelp({ ...base, firstTime: true }, 'el')).toEqual({
			kind: 'line',
			text: 'Το διαλέξαμε από την ειδικότητά σας (Καρδιολόγος). Το αλλάζετε και ανά είδος, στα «Είδη και τιμές».'
		});
		expect(tillServicesHelp({ ...base, firstTime: true, specialty: null }, 'el')).toEqual({
			kind: 'line',
			text: 'Διαλέξτε ό,τι ισχύει για το επάγγελμά σας. Το αλλάζετε και ανά είδος, στα «Είδη και τιμές».'
		});
		expect(
			tillServicesHelp({ ...base, firstTime: true, chosenByDoctor: true }, 'el')
		).toMatchObject({
			text: 'Ισχύει για κάθε νέο είδος. Το αλλάζετε και ανά είδος, στα «Είδη και τιμές».'
		});
		expect(tillServicesHelp({ ...base, readOnly: true, changed: true }, 'el')).toBeNull();
	});

	it('the box’s words and the saved message: one service and one item in their own words (the orchestrator’s singular lines)', () => {
		expect(tillServicesApplyLabel(5, 'el')).toBe('Αλλαγή και στις 5 υπηρεσίες που έχω ήδη');
		expect(tillServicesApplyLabel(1, 'el')).toBe('Αλλαγή και στη 1 υπηρεσία που έχω ήδη');
		expect(tillServicesApplyLabel(5, 'en')).toBe('Also change the 5 services I already have');
		expect(tillBusinessSavedText(0, 'el')).toBe('Αποθηκεύτηκε.');
		expect(tillBusinessSavedText(1, 'el')).toBe('Αποθηκεύτηκε · άλλαξε 1 είδος');
		expect(tillBusinessSavedText(5, 'el')).toBe('Αποθηκεύτηκε · άλλαξαν 5 είδη');
		expect(tillBusinessSavedText(5, 'en')).toBe('Saved · 5 items changed');
	});

	it('a refused save in the 5.3 forms’ words — too many writes, else «Η αλλαγή δεν αποθηκεύτηκε…»', () => {
		expect(tillWriteFailureText('rate-limited', 'el')).toBe(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		for (const failure of ['invalid', 'forbidden', 'unknown'] as const) {
			expect(tillWriteFailureText(failure, 'el'), failure).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			);
		}
	});
});

describe('«Συμπλήρωση από το μητρώο της ΑΑΔΕ» in «Στοιχεία επιχείρησης» (wave 6.1, screen 101 · 99, D-W61-4K)', () => {
	it('🔴 D-W61-4K · U-214: what came fills the name and the activity of the form (each only when given), the tax office held apart; nothing else moves', () => {
		const saved = savedOf();
		const filled = tillRegistryFill(edit(saved, { phone: '210 000 0000' }), {
			kind: 'found',
			businessName: 'ΠΑΠΠΑ ΕΛΕΝΗ',
			activity: null,
			taxOffice: 'Α΄ ΠΕΙΡΑΙΑ'
		});
		expect(filled.values).toEqual({
			...saved,
			phone: '210 000 0000',
			businessName: 'ΠΑΠΠΑ ΕΛΕΝΗ'
		});
		expect(filled.taxOffice).toBe('Α΄ ΠΕΙΡΑΙΑ');
	});

	it('🔴 D-W61-4K · D-W61-47: the held tax office goes with the issuer — whole the first time, alone in a `PATCH` when nothing else changed; not when the server keeps it already', () => {
		const first = tillBusinessSavePlan(
			null,
			savedOf(null),
			edit(savedOf(null), { taxNumber: OTHER_AFM }),
			false,
			'Α΄ ΠΕΙΡΑΙΑ'
		);
		expect(first.issuer).toMatchObject({
			kind: 'create',
			input: { taxNumber: OTHER_AFM, registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ' }
		});
		expect(tillBusinessSavePlan(ISSUER, savedOf(), savedOf(), false, 'Α΄ ΠΕΙΡΑΙΑ')).toEqual({
			issuer: { kind: 'update', change: { registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ' } },
			services: null
		});
		const kept = { ...ISSUER, registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ' };
		expect(tillBusinessSavePlan(kept, savedOf(kept), savedOf(kept), false, 'Α΄ ΠΕΙΡΑΙΑ')).toEqual({
			issuer: null,
			services: null
		});
		expect(isTillRegistryTaxOfficeNew(kept, 'Α΄ ΠΕΙΡΑΙΑ')).toBe(false);
		expect(isTillRegistryTaxOfficeNew(ISSUER, 'Α΄ ΠΕΙΡΑΙΑ')).toBe(true);
		expect(isTillRegistryTaxOfficeNew(ISSUER, null)).toBe(false);
		// Without one (as before screen 101): the plan is the same as it was.
		expect(tillBusinessSavePlan(ISSUER, savedOf(), savedOf(), false)).toEqual({
			issuer: null,
			services: null
		});
	});

	it('🔴 D-W61-4K · D-W61-41: the refusals in the page’s words', () => {
		expect(tillRegistryLookupText('not-found', 'el')).toBe(
			'Το μητρώο δεν βρήκε ενεργή επιχείρηση με αυτό το ΑΦΜ.'
		);
		expect(tillRegistryLookupText('refused', 'el')).toBe(
			'Το μητρώο της ΑΑΔΕ δεν δέχεται πια τους αποθηκευμένους κωδικούς. Αλλάξτε τους στο «Σύνδεση με τον πάροχο».'
		);
		expect(tillRegistryLookupText('unavailable', 'el')).toBe(
			'Το μητρώο της ΑΑΔΕ δεν απαντά αυτή τη στιγμή. Δοκιμάστε σε λίγο.'
		);
		expect(tillRegistryLookupText('unavailable', 'en')).toBe(
			'The AADE registry is not answering right now. Try again shortly.'
		);
	});
});

describe('🔴 D-W61-8D · «ΦΠΑ στις υπηρεσίες σας» under «Απαλλαγή από ΦΠΑ σε όλα» (wave 6.1, card w61-w8)', () => {
	const base = {
		readOnly: false,
		changed: true,
		servicesOnDefault: 5,
		firstTime: false,
		chosenByDoctor: false,
		specialty: 'Καρδιολόγος'
	};

	it('🔴 D-W61-8D: «Κανονικός ΦΠΑ σε όλα» under `zero` is barred from moving the services; any other pair is not', () => {
		expect(isTillServicesApplyBarred({ exempt: false, regime: 'zero' })).toBe(true);
		expect(isTillServicesApplyBarred({ exempt: true, regime: 'zero' })).toBe(false);
		expect(isTillServicesApplyBarred({ exempt: false, regime: 'standard' })).toBe(false);
		expect(isTillServicesApplyBarred({ exempt: false, regime: 'reduced' })).toBe(false);
	});

	it('🔴 D-W61-8D (negative): no box for «Κανονικός ΦΠΑ σε όλα» under `zero` — the line of every new item; the box stays for the article 22 and the other schemes', () => {
		expect(tillServicesHelp({ ...base, values: { exempt: false, regime: 'zero' } }, 'el')).toEqual({
			kind: 'line',
			text: 'Ισχύει για κάθε νέο είδος. Το αλλάζετε και ανά είδος, στα «Είδη και τιμές».'
		});
		expect(tillServicesHelp({ ...base, values: { exempt: true, regime: 'zero' } }, 'el')).toEqual({
			kind: 'apply',
			count: 5
		});
		expect(
			tillServicesHelp({ ...base, values: { exempt: false, regime: 'reduced' } }, 'el')
		).toEqual({ kind: 'apply', count: 5 });
	});
});
