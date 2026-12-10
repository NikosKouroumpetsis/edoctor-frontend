import { describe, expect, it } from 'vitest';
import type { TillWebEcrTerminalFacts } from '$modules/till/api/webecr';
import type { TillOffice } from '$modules/till/lib/offices';
import {
	tillWebEcrActivateEyebrow,
	tillWebEcrActivationNote,
	tillWebEcrBankChoices,
	tillWebEcrBankLine,
	tillWebEcrCodeTyped,
	tillWebEcrCorrection,
	tillWebEcrDuplicate,
	tillWebEcrExistsText,
	tillWebEcrNameOf,
	tillWebEcrNameTyped,
	tillWebEcrOfficeChoices,
	tillWebEcrOfficeToggle,
	tillWebEcrOpenLine,
	tillWebEcrRemoveWords,
	tillWebEcrRouteOf,
	tillWebEcrShownPage,
	tillWebEcrTidProblem,
	tillWebEcrTidProblemText,
	tillWebEcrTidTyped,
	tillWebEcrTitle
} from './index';

/*
 * 🔴 Wave 6.2 · screen 122 «Τερματικό WebECR» (card w62-w3; D-W62-30 … 3A; `review/wave6/sale.js` `tmTidErr`, `tmEcrPage`,
 * `tmSheet`): the page's words and rules, el / en (`w62-texts-s3.md`). Made-up terminals, TIDs and offices.
 */

const SEAT = '0199c000-0000-7000-8000-000000000101';
const SECOND = '0199c000-0000-7000-8000-000000000102';
const GLYFADA = '0199c000-0000-7000-8000-000000000103';

const terminal = (extra: Partial<TillWebEcrTerminalFacts> = {}): TillWebEcrTerminalFacts => ({
	id: '0199c000-0000-7000-8000-0000000000e3',
	name: 'Γραφείο',
	nsp: 'mellon',
	acquirer: 'nbg',
	tid: 'SEEDBANK0003',
	state: 'active',
	activatedAt: '2026-12-01T10:00:00.000Z',
	merchant: 'SEED-MERCHANT',
	officeIds: [SEAT, GLYFADA],
	hasUndecidedPayment: false,
	stopsIrisOfficeIds: [GLYFADA],
	...extra
});
const office = (id: string, title: string, till: boolean): TillOffice => ({
	id,
	title,
	town: '115 26 Αθήνα',
	address: title,
	branch: till
		? {
				officeId: id,
				number: 0,
				taxOffice: 'Α΄ Πειραιά',
				seat: false,
				phone: null,
				officeOpen: true
			}
		: null
});

describe('🔴 D-W62-30 · the TID as written (`sale.js` `tmTidErr`)', () => {
	it('🔴 D-W62-30: the first problem in the server’s order — none, a space or a tab, not a Latin letter or digit, under 4; 4 and 64 pass', () => {
		expect(tillWebEcrTidProblem('')).toBe('required');
		expect(tillWebEcrTidProblem('   ')).toBe('required');
		expect(tillWebEcrTidProblem('5501 8822')).toBe('spaces');
		expect(tillWebEcrTidProblem('5501\t8822')).toBe('spaces');
		expect(tillWebEcrTidProblem('5501-8822')).toBe('characters');
		expect(tillWebEcrTidProblem('ΑΒ12')).toBe('characters');
		expect(tillWebEcrTidProblem('<b>1</b>')).toBe('characters');
		expect(tillWebEcrTidProblem('AB1')).toBe('length');
		expect(tillWebEcrTidProblem('A'.repeat(65))).toBe('length');
		expect(tillWebEcrTidProblem('AB12')).toBeNull();
		expect(tillWebEcrTidProblem(' AB12 ')).toBeNull();
		expect(tillWebEcrTidProblem('a'.repeat(64))).toBeNull();
	});

	it('🔴 D-W62-30: the four words, el / en (`w62-texts-s3.md`)', () => {
		expect(
			(['required', 'spaces', 'characters', 'length'] as const).map((problem) =>
				tillWebEcrTidProblemText(problem, 'el')
			)
		).toEqual([
			'Γράψτε το TID του τερματικού.',
			'Το TID γράφεται χωρίς κενά.',
			'Μόνο γράμματα και ψηφία.',
			'Το TID έχει τουλάχιστον 4 χαρακτήρες.'
		]);
		expect(
			(['required', 'spaces', 'characters', 'length'] as const).map((problem) =>
				tillWebEcrTidProblemText(problem, 'en')
			)
		).toEqual([
			"Enter the terminal's TID.",
			'The TID has no spaces.',
			'Letters and digits only.',
			'The TID has at least 4 characters.'
		]);
	});

	it('U-65.6: the fields keep only what they hold — the TID 64 (a space stays, to be told), the name 120 without a character of control, the code 128 without one', () => {
		expect(tillWebEcrTidTyped('A'.repeat(70))).toHaveLength(64);
		expect(tillWebEcrTidTyped('AB 12')).toBe('AB 12');
		expect(tillWebEcrNameTyped('Ρεσε\u0000ψ\u0085ι\nό\tν')).toBe('Ρεσεψιόν');
		expect(tillWebEcrNameTyped('Ν'.repeat(130))).toHaveLength(120);
		expect(tillWebEcrNameTyped('<script>x</script>')).toBe('<script>x</script>');
		expect(tillWebEcrCodeTyped('K7Q2\r\n-9XPM\u009f')).toBe('K7Q2-9XPM');
		expect(tillWebEcrCodeTyped('1'.repeat(200))).toHaveLength(128);
	});

	it('🔴 D-W62-32: a name sent trimmed; empty or only spaces is none (`null`: «Τερματικό {TID}»)', () => {
		expect(tillWebEcrNameOf('  Ρεσεψιόν ')).toBe('Ρεσεψιόν');
		expect(tillWebEcrNameOf('')).toBeNull();
		expect(tillWebEcrNameOf('   ')).toBeNull();
		expect(tillWebEcrNameOf('\u0000')).toBeNull();
	});
});

describe('🔴 D-W62-38 · D-W62-3A · the bank and the terminal’s words', () => {
	it('🔴 D-W62-32: a terminal’s name — its own, else «Τερματικό {TID}»; its line «{τράπεζα} · TID {TID}»', () => {
		expect(tillWebEcrTitle(terminal(), 'el')).toBe('Γραφείο');
		expect(tillWebEcrTitle(terminal({ name: null }), 'el')).toBe('Τερματικό SEEDBANK0003');
		expect(tillWebEcrTitle(terminal({ name: null }), 'en')).toBe('Terminal SEEDBANK0003');
		expect(tillWebEcrBankLine('nbg', 'SEEDBANK0003', 'el')).toBe(
			'Εθνική Τράπεζα · TID SEEDBANK0003'
		);
		expect(tillWebEcrBankLine('worldline', '87654321', 'en')).toBe('Worldline · TID 87654321');
	});

	it('🔴 D-W62-38 (`sale.js` `E.step2`): «Βήμα 2 από 2 · {όνομα} · {τράπεζα} · TID {TID}» right after Step 1, else without the step', () => {
		const waiting = terminal({ name: 'Ιατρείο 2', acquirer: 'nexi', tid: '55018822' });
		expect(tillWebEcrActivateEyebrow(waiting, true, 'el')).toBe(
			'Βήμα 2 από 2 · Ιατρείο 2 · Nexi · TID 55018822'
		);
		expect(tillWebEcrActivateEyebrow(waiting, false, 'el')).toBe('Ιατρείο 2 · Nexi · TID 55018822');
		expect(tillWebEcrActivateEyebrow(waiting, true, 'en')).toBe(
			'Step 2 of 2 · Ιατρείο 2 · Nexi · TID 55018822'
		);
	});

	it('🔴 D-W62-3A (`sale.js` `WB`): the routed banks by the prototype’s names, in the server’s order; a bank the window gives is its pair, else none', () => {
		const routes = [
			{ nsp: 'mellon', acquirer: 'mellon' },
			{ nsp: 'mellon', acquirer: 'nbg' },
			{ nsp: 'mellon', acquirer: 'pancreta' }
		] as const;
		expect(tillWebEcrBankChoices(routes, 'el')).toEqual([
			{ value: 'mellon', label: 'Mellon' },
			{ value: 'nbg', label: 'Εθνική Τράπεζα' },
			{ value: 'pancreta', label: 'Παγκρήτια Τράπεζα' }
		]);
		expect(tillWebEcrBankChoices(routes, 'en')[1].label).toBe('National Bank of Greece');
		expect(tillWebEcrRouteOf(routes, 'nbg')).toEqual({ nsp: 'mellon', acquirer: 'nbg' });
		expect(tillWebEcrRouteOf(routes, 'revolut')).toBeNull();
		expect(tillWebEcrRouteOf(routes, null)).toBeNull();
	});

	it('🔴 D-W62-30 (`sale.js` `dup`): the doctor’s OTHER terminal with the same network, bank and TID as written — «Αυτό το τερματικό υπάρχει ήδη: «…»», by its name or «Τερματικό {TID}»', () => {
		const list = [terminal(), terminal({ id: 'other', name: null, tid: '87654321' })];
		const route = { nsp: 'mellon', acquirer: 'nbg' } as const;
		expect(tillWebEcrDuplicate(list, route, ' SEEDBANK0003 ')?.name).toBe('Γραφείο');
		expect(tillWebEcrDuplicate(list, route, 'SEEDBANK0003', terminal().id)).toBeNull();
		expect(tillWebEcrDuplicate(list, route, 'seedbank0003')).toBeNull();
		expect(
			tillWebEcrDuplicate(list, { nsp: 'mellon', acquirer: 'nexi' }, 'SEEDBANK0003')
		).toBeNull();
		expect(tillWebEcrDuplicate(list, null, 'SEEDBANK0003')).toBeNull();
		expect(tillWebEcrExistsText(list[0], 'SEEDBANK0003', 'el')).toBe(
			'Αυτό το τερματικό υπάρχει ήδη: «Γραφείο».'
		);
		expect(tillWebEcrExistsText(list[1], '87654321', 'el')).toBe(
			'Αυτό το τερματικό υπάρχει ήδη: «Τερματικό 87654321».'
		);
		expect(tillWebEcrExistsText(null, ' 87654321 ', 'en')).toBe(
			'This terminal already exists: “Terminal 87654321”.'
		);
	});

	it('🔴 D-W62-31: a correction sends only what changed — the bank’s pair together, the TID; nothing changed is none', () => {
		const waiting = terminal({ state: 'waiting', activatedAt: null });
		expect(tillWebEcrCorrection(waiting, null, 'SEEDBANK0003')).toBeNull();
		expect(
			tillWebEcrCorrection(waiting, { nsp: 'mellon', acquirer: 'nbg' }, 'SEEDBANK0003')
		).toBeNull();
		expect(tillWebEcrCorrection(waiting, null, ' SEEDBANK0004 ')).toEqual({ tid: 'SEEDBANK0004' });
		expect(
			tillWebEcrCorrection(waiting, { nsp: 'euronet', acquirer: 'euronet' }, 'SEEDBANK0003')
		).toEqual({ route: { nsp: 'euronet', acquirer: 'euronet' } });
	});

	it('🔴 D-W62-38 (`sale.js` `state`): «Ενεργοποιήθηκε {ημερομηνία}. Φαίνεται στην «Πληρωμή».» while open, «Κλειστό· …» while closed', () => {
		expect(tillWebEcrOpenLine(terminal(), 'el')).toBe(
			'Ενεργοποιήθηκε 1 Δεκεμβρίου 2026. Φαίνεται στην «Πληρωμή».'
		);
		expect(tillWebEcrOpenLine(terminal(), 'en')).toBe(
			'Activated December 1, 2026. It shows in “Payment”.'
		);
		expect(tillWebEcrOpenLine(terminal({ state: 'off' }), 'el')).toBe(
			'Κλειστό· δεν φαίνεται στην «Πληρωμή».'
		);
	});
});

describe('🔴 D-W62-33 / 34 / 35 · its offices and its removal', () => {
	const offices = [
		office(SEAT, 'Λεωφ. Κηφισίας 120', true),
		office(SECOND, 'Πατησίων 45', true),
		office(GLYFADA, 'Γλυφάδα 3', false)
	];

	it('🔴 D-W62-3A: the rows of «Ιατρεία» — every office with a till, and one without that it shows in (so it can leave it)', () => {
		expect(tillWebEcrOfficeChoices(offices, [SEAT, GLYFADA])).toEqual([
			{ value: SEAT, label: 'Λεωφ. Κηφισίας 120' },
			{ value: SECOND, label: 'Πατησίων 45' },
			{ value: GLYFADA, label: 'Γλυφάδα 3' }
		]);
		expect(tillWebEcrOfficeChoices(offices, [SEAT]).map((choice) => choice.value)).toEqual([
			SEAT,
			SECOND
		]);
	});

	it('🔴 D-W62-33 (`q-tmecroff`): a box shows it there, takes it away, or — its last office — does nothing', () => {
		expect(tillWebEcrOfficeToggle([SEAT], SECOND)).toBe('link');
		expect(tillWebEcrOfficeToggle([SEAT, SECOND], SECOND)).toBe('unlink');
		expect(tillWebEcrOfficeToggle([SEAT], SEAT)).toBe('last');
	});

	it('🔴 D-W62-34 / 35 · U-255 (`tmSheet` `erm`): the question, what stops and what stays, and «σταματά κι αυτό» for each office whose IRIS it alone carries; while a payment waits «Δεν αφαιρείται ακόμη»', () => {
		expect(tillWebEcrRemoveWords(terminal(), offices, 'el')).toEqual({
			blocked: false,
			title: 'Αφαίρεση του «Γραφείο»;',
			lines: [
				'Δεν θα φαίνεται πια στην «Πληρωμή», σε κανένα ιατρείο. Οι αποδείξεις που πληρώθηκαν σε αυτό μένουν όπως είναι. Για να ξαναμπεί, χρειάζεται νέος κωδικός από το τερματικό.',
				'Στο ιατρείο Γλυφάδα 3 το IRIS γίνεται μέσω τερματικού WebECR· σταματά κι αυτό.'
			]
		});
		expect(
			tillWebEcrRemoveWords(terminal({ stopsIrisOfficeIds: [], name: null }), offices, 'el').lines
		).toHaveLength(1);
		expect(
			tillWebEcrRemoveWords(terminal({ stopsIrisOfficeIds: ['unknown'] }), offices, 'el').lines
		).toHaveLength(1);
		expect(tillWebEcrRemoveWords(terminal({ hasUndecidedPayment: true }), offices, 'el')).toEqual({
			blocked: true,
			title: 'Δεν αφαιρείται ακόμη',
			lines: [
				'Μια πληρωμή σε αυτό το τερματικό περιμένει απόφαση («Δεν ολοκληρώθηκε»). Κλείστε την πρώτα, για να μη χαθεί αν πληρώθηκε.'
			]
		});
	});

	it('🔴 D-W62-39 (`tmEcrPage` code `note`): the bank’s three answers over the field; a code that is not valid (under the field) and anything else none', () => {
		expect(tillWebEcrActivationNote('not-found', '55018822', 'el')).toEqual({
			kind: 'not-found',
			title: 'Η τράπεζα δεν βρίσκει τερματικό με TID 55018822',
			body: 'Ελέγξτε την τράπεζα και το TID. Αν είναι σωστά, ρωτήστε την τράπεζα αν έχει ανοίξει το WebECR για αυτό το τερματικό.'
		});
		expect(tillWebEcrActivationNote('no-answer', 'x', 'el')).toMatchObject({
			title: 'Η τράπεζα δεν απάντησε',
			body: 'Δοκιμάστε ξανά σε λίγο, με τον ίδιο κωδικό.'
		});
		expect(tillWebEcrActivationNote('closed', 'x', 'en')).toMatchObject({
			title: 'The bank has this terminal disabled',
			body: 'Ask the bank; then try again with the same code.'
		});
		for (const failure of ['code', 'gone', 'unknown', null] as const) {
			expect(tillWebEcrActivationNote(failure, 'x', 'el')).toBeNull();
		}
	});

	it('🔴 D-W62-01: an ended licence never shows a step that writes — Step 1 is 121, a step its terminal’s page', () => {
		const id = terminal().id;
		expect(tillWebEcrShownPage({ kind: 'new' }, true)).toBeNull();
		expect(tillWebEcrShownPage({ kind: 'activate', terminalId: id }, true)).toEqual({
			kind: 'terminal',
			terminalId: id
		});
		expect(tillWebEcrShownPage({ kind: 'correct', terminalId: id }, true)).toEqual({
			kind: 'terminal',
			terminalId: id
		});
		expect(tillWebEcrShownPage({ kind: 'terminal', terminalId: id }, true)).toEqual({
			kind: 'terminal',
			terminalId: id
		});
		expect(tillWebEcrShownPage({ kind: 'new' }, false)).toEqual({ kind: 'new' });
		expect(tillWebEcrShownPage(null, false)).toBeNull();
	});
});
