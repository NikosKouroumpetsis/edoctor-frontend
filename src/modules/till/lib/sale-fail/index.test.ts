import { describe, expect, it } from 'vitest';
import type { TillSaleRun } from '$modules/till/api/attempts';
import type { TillSaleCart } from '$modules/till/api/cart';
import type { TillCardStation, TillWebEcrTerminal } from '$modules/till/api/terminals';
import { RUN_CART, RUN_SUNMI, RUN_TERMINAL, runId } from '$modules/till/lib/sale-run/run.sample';
import { FAIL_CONTEXT, FAIL_SAMPLES, sampleFail, type FailSample } from './fail.sample';
import {
	tillSaleFailAgainPlan,
	tillSaleFailPage,
	tillSaleFailWhen,
	tillSaleLostPage,
	tillSaleRunRoute,
	type TillSaleFailPage
} from './index';

const nb = (text: string | null | undefined) => (text ?? '').replace(/\u00a0/gu, ' ');
const pageOf = (sample: FailSample, locale: 'el' | 'en' = 'el') =>
	tillSaleFailPage(FAIL_SAMPLES[sample].run, FAIL_SAMPLES[sample].context, locale);
const buttons = (page: TillSaleFailPage) => [
	...page.primary.map((button) => `${button.tone}:${button.label}`),
	...(page.back ? [`back:${page.back.label}`] : [])
];

describe('🔴 D-W62-DD · ONE rule sends a payment’s page (screen 114, card w62-w13)', () => {
	it('D-W62-DD: an outcome first — the doctor’s own cancel ⇒ 112, stated «Δεν πληρώθηκε» ⇒ 112, any other ⇒ 114; else the receipt issued ⇒ 115; else 113', () => {
		const run = (change: Partial<TillSaleRun>) => sampleFail(change);
		expect(tillSaleRunRoute(run({ outcome: 'cancelled-before-start' }))).toBe('pay-cancelled');
		expect(tillSaleRunRoute(run({ outcome: 'declared-not-paid' }))).toBe('pay-freed');
		for (const outcome of [
			'declined',
			'cancelled-at-terminal',
			'cancelled-in-provider-app',
			'cancelled-on-device',
			'timed-out',
			'closed-without-answer',
			'failed',
			'uncertain',
			'manual-review',
			'awaiting-target-answer'
		] as const) {
			expect(tillSaleRunRoute(run({ outcome, documentId: RUN_CART })), outcome).toBe('fail');
		}
		expect(tillSaleRunRoute(run({ outcome: null, documentId: RUN_CART }))).toBe('done');
		expect(tillSaleRunRoute(run({ outcome: null, phase: 'at-provider' }))).toBe('run');
	});
});

describe('🔴 screen 114 «Η πληρωμή δεν ολοκληρώθηκε» in words (card w62-w13; D-W62-D5 … DA, `sale.js` `q14`)', () => {
	it('D-W62-D5 (`q14=declined`, web: on «Sunmi V3H ρεσεψιόν»): the series with its number, the title and its sentence, the card with the time, NO line; «Δοκιμάστε ξανά», «Άλλος τρόπος πληρωμής», «Πίσω στην απόδειξη»', () => {
		const page = pageOf('declined');
		expect(page.kind).toBe('declined');
		expect(page.eyebrow).toBe('Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α');
		expect(page.number).toBe('129');
		expect(page.title).toBe('Η κάρτα δεν πέρασε');
		expect(page.lead).toBe(
			'Η τράπεζα του ασθενή την απέρριψε. Δεν χρεώθηκε τίποτα και η απόδειξη δεν κόπηκε.'
		);
		expect(nb(page.amount)).toBe('90,00 €');
		expect(page.where).toBe(`${RUN_SUNMI} · Viva`);
		expect(page.summary).toBe('2 είδη · Ιδιώτης · 15:08');
		expect(page.line).toBe(false);
		expect(page.choice).toBeNull();
		expect(page.notice).toBeNull();
		expect(buttons(page)).toEqual([
			'contrast:Δοκιμάστε ξανά',
			'outline:Άλλος τρόπος πληρωμής',
			'back:Πίσω στην απόδειξη'
		]);
		expect(page.back?.tone).toBe('outline');
	});

	it('🔴 D-W62-DD (`FAILED`): «Η κάρτα δεν πέρασε» WITHOUT «Η τράπεζα του ασθενή την απέρριψε.», the same buttons', () => {
		const page = pageOf('failed');
		expect(page.title).toBe('Η κάρτα δεν πέρασε');
		expect(page.lead).toBe('Δεν χρεώθηκε τίποτα και η απόδειξη δεν κόπηκε.');
		expect(buttons(page)).toEqual(buttons(pageOf('declined')));
	});

	it('D-W62-D6 · 🔴 D-W62-CD (`q14=cancelled` · `timeout` · `noanswer`): «Άκυρο» where it was pressed; a device in a sentence is «η συσκευή «{όνομα}»», the application’s own device its provider', () => {
		expect(pageOf('cancelled').title).toBe('Η πληρωμή ακυρώθηκε στο τερματικό');
		expect(pageOf('cancelled').lead).toBe(
			'Πατήθηκε «Άκυρο» στο τερματικό. Δεν χρεώθηκε τίποτα και η απόδειξη δεν κόπηκε.'
		);
		const onDevice = tillSaleFailPage(
			sampleFail({ phase: 'cancelled', outcome: 'cancelled-on-device' }),
			FAIL_CONTEXT,
			'el'
		);
		expect(onDevice.lead).toBe(
			`Πατήθηκε «Άκυρο» στη συσκευή «${RUN_SUNMI}». Δεν χρεώθηκε τίποτα και η απόδειξη δεν κόπηκε.`
		);
		const inApp = sampleFail({
			phase: 'cancelled',
			outcome: 'cancelled-in-provider-app',
			place: { kind: 'this-device', id: null, name: null, provider: 'viva' }
		});
		expect(tillSaleFailPage(inApp, FAIL_CONTEXT, 'el').lead).toBe(
			'Πατήθηκε «Άκυρο» στη Viva. Δεν χρεώθηκε τίποτα και η απόδειξη δεν κόπηκε.'
		);
		expect(tillSaleFailPage(inApp, FAIL_CONTEXT, 'el').where).toBe('Στην εφαρμογή · Viva');
		expect(pageOf('timeout').title).toBe('Ο χρόνος τελείωσε χωρίς πληρωμή');
		expect(pageOf('timeout').lead).toBe(
			`Η συσκευή «${RUN_SUNMI}» δεν ολοκλήρωσε την πληρωμή εγκαίρως. Δεν χρεώθηκε τίποτα και η απόδειξη δεν κόπηκε.`
		);
		expect(
			tillSaleFailPage({ ...inApp, phase: 'failed', outcome: 'timed-out' }, FAIL_CONTEXT, 'el').lead
		).toBe(
			'Η Viva δεν ολοκλήρωσε την πληρωμή εγκαίρως. Δεν χρεώθηκε τίποτα και η απόδειξη δεν κόπηκε.'
		);
	});

	it('D-W62-DE: a WebECR terminal that timed out is no «συσκευή» — only the line every refusal ends with, as the application', () => {
		const terminal = sampleFail({
			phase: 'failed',
			outcome: 'timed-out',
			place: { kind: 'webecr', id: null, name: 'Τερματικό ρεσεψιόν', provider: 'webecr' }
		});
		expect(tillSaleFailPage(terminal, FAIL_CONTEXT, 'el').lead).toBe(
			'Δεν χρεώθηκε τίποτα και η απόδειξη δεν κόπηκε.'
		);
	});

	it('D-W62-D6 (`q14=noanswer`): «Η πληρωμή έκλεισε χωρίς απάντηση» and, ABOVE the buttons, «Αν η συσκευή έδειξε έγκριση, μη χρεώσετε ξανά.»', () => {
		const page = pageOf('noanswer');
		expect(page.title).toBe('Η πληρωμή έκλεισε χωρίς απάντηση');
		expect(page.lead).toBe(
			`Η συσκευή «${RUN_SUNMI}» δεν απάντησε σε 10 λεπτά και ο server έκλεισε την πληρωμή. Η απόδειξη δεν κόπηκε.`
		);
		expect(page.notice).toEqual({
			title: 'Αν η συσκευή έδειξε έγκριση, μη χρεώσετε ξανά.',
			line: 'Η απάντηση φτάνει μόλις η συσκευή βρει σύνδεση και τη βλέπει η υποστήριξη.',
			at: 'before'
		});
		expect(buttons(page)).toEqual(buttons(pageOf('declined')));
		const inApp = sampleFail({
			phase: 'failed',
			outcome: 'closed-without-answer',
			place: { kind: 'this-device', id: null, name: null, provider: 'viva' }
		});
		expect(tillSaleFailPage(inApp, FAIL_CONTEXT, 'el').notice?.title).toBe(
			'Αν η Viva έδειξε έγκριση, μη χρεώσετε ξανά.'
		);
	});

	it('🔴 D-W62-D7 (`q14=uncertain`): «Τι έδειξε το τερματικό;» with two rows, «Δήλωση», «Ρωτήστε ξανά τον πάροχο», the last check, «Μη χρεώσετε ξανά.» AFTER them and «Δήλωση αργότερα»', () => {
		const page = pageOf('uncertain');
		expect(page.kind).toBe('uncertain');
		expect(page.title).toBe('Δεν ξέρουμε αν πέρασε η κάρτα');
		expect(page.lead).toBe(
			'Το τερματικό δεν απάντησε εγκαίρως και ο πάροχος δεν έχει πει ακόμη. Η κάρτα μπορεί να χρεώθηκε.'
		);
		expect(page.where).toBe(`${RUN_TERMINAL} · WebECR`);
		expect(page.summary).toBe('2 είδη · Σοφία Ρήγα · 15:08');
		expect(page.choice).toEqual({
			title: 'Τι έδειξε το τερματικό;',
			options: [
				{
					value: 'paid',
					label: 'Πληρώθηκε',
					note: 'Έγραψε «Εγκρίθηκε» ή τύπωσε απόδειξη πληρωμής.'
				},
				{ value: 'not', label: 'Δεν πληρώθηκε', note: 'Έγραψε «Απορρίφθηκε» ή «Ακυρώθηκε».' }
			],
			value: null,
			error: null
		});
		expect(buttons(page)).toEqual([
			'contrast:Δήλωση',
			'outline:Ρωτήστε ξανά τον πάροχο',
			'back:Δήλωση αργότερα'
		]);
		expect(page.status).toBe('Τελευταίος έλεγχος 15:12 · ο πάροχος δεν απαντά ακόμη');
		expect(page.notice).toEqual({
			title: 'Μη χρεώσετε ξανά.',
			line: `Το τερματικό «${RUN_TERMINAL}» δεν δέχεται νέα χρέωση μέχρι τη δήλωση. Η δήλωση ελέγχεται μετά με τον πάροχο.`,
			at: 'after'
		});
	});

	it('D-W62-D7 (`q14=uncpaid` · `uncnot`): the picked row’s second line says what will happen, and «Δήλωση» says the pick', () => {
		const paid = pageOf('uncpaid');
		expect(paid.choice?.value).toBe('paid');
		expect(paid.choice?.options[0].note).toBe(
			'Κόβεται η απόδειξη ΑΠΥ-Α 129· φεύγει στην ΑΑΔΕ μόλις το επιβεβαιώσει ο πάροχος.'
		);
		expect(paid.primary[0].label).toBe('Δήλωση: πληρώθηκε');
		const not = pageOf('uncnot');
		expect(not.choice?.options[1].note).toBe(
			'Η απόδειξη μένει ανοιχτή για άλλη πληρωμή και το τερματικό ελευθερώνεται.'
		);
		expect(not.choice?.options[0].note).toBe('Έγραψε «Εγκρίθηκε» ή τύπωσε απόδειξη πληρωμής.');
		expect(not.primary[0].label).toBe('Δήλωση: δεν πληρώθηκε');
	});

	it('🔴 D-W62-D7 (negative): «Δήλωση» with no pick says «Διαλέξτε τι έδειξε το τερματικό.»', () => {
		expect(pageOf('choose').choice?.error).toBe('Διαλέξτε τι έδειξε το τερματικό.');
		expect(pageOf('uncpaid').choice?.error).toBeNull();
	});

	it('D-W62-D7 (`q14=uncsaid`): the provider’s word — in the title’s sentence and in the check’s line, with the time of the server', () => {
		const page = pageOf('uncsaid');
		expect(page.lead).toBe(
			'Το τερματικό δεν απάντησε εγκαίρως. Ο πάροχος λέει τώρα «Εγκρίθηκε»· δηλώστε τι έδειξε το τερματικό.'
		);
		expect(page.status).toBe(
			'Έλεγχος 15:14 · ο πάροχος λέει «Εγκρίθηκε». Η πληρωμή κλείνει με τη δήλωσή σας.'
		);
		expect(pageOf('asking').status).toBe('Ρωτάμε τον πάροχο…');
	});

	it('🔴 D-W62-D4 · D7 (`q14=held`): the earlier payment — «Πρώτα μια προηγούμενη πληρωμή», the receipt of `?from` that waits, «σήμερα 12:40», «Η απόδειξη ακυρώνεται…» and «Πίσω στην πληρωμή»', () => {
		const page = pageOf('held');
		expect(page.kind).toBe('held');
		expect(page.title).toBe('Πρώτα μια προηγούμενη πληρωμή');
		expect(nb(page.lead)).toBe(
			`Το τερματικό «${RUN_TERMINAL}» δεν δέχεται νέα χρέωση μέχρι να δηλώσετε τι έδειξε για αυτή την πληρωμή. Η απόδειξη των 90,00 € περιμένει ανοιχτή.`
		);
		expect(page.number).toBe('128');
		expect(nb(page.amount)).toBe('40,00 €');
		expect(page.summary).toBe('1 είδος · Νίκος Αλεξίου · σήμερα 12:40');
		expect(
			tillSaleFailPage(FAIL_SAMPLES.held.run, { ...FAIL_SAMPLES.held.context, pick: 'not' }, 'el')
				.choice?.options[1].note
		).toBe('Η απόδειξη ακυρώνεται και το τερματικό ελευθερώνεται.');
		expect(page.back?.label).toBe('Πίσω στην πληρωμή');
		expect(page.back?.action).toBe('to-pay');
	});

	it('D-W62-D9 (`q14=devwait`, web): the device has not answered yet — the line runs, «Περιμένουμε την απάντηση έως 15:18…», «Πίσω στο ταμείο»', () => {
		const page = pageOf('devwait');
		expect(page.title).toBe(`Η συσκευή «${RUN_SUNMI}» δεν απάντησε ακόμη`);
		expect(page.lead).toBe(
			`Ο χρόνος της Viva τελείωσε. Αν ο ασθενής πλήρωσε εκεί, η απάντηση έρχεται μόλις η συσκευή «${RUN_SUNMI}» βρει σύνδεση. Μη χρεώσετε ξανά.`
		);
		expect(page.line).toBe(true);
		expect(page.status).toBe(
			'Περιμένουμε την απάντηση έως 15:18· μετά ο server κλείνει την πληρωμή.'
		);
		expect(buttons(page)).toEqual(['back:Πίσω στο ταμείο']);
	});

	it('D-W62-D9 (`q14=review`): support’s — «Μη χρεώσετε ξανά.» with the number it keeps, «Πίσω στο ταμείο»', () => {
		const page = pageOf('review');
		expect(page.title).toBe('Η πληρωμή πέρασε στην υποστήριξη');
		expect(page.lead).toBe(
			'Ο πάροχος έδειξε έγκριση χωρίς κωδικό συναλλαγής, άρα η κάρτα μάλλον χρεώθηκε. Η υποστήριξη την ολοκληρώνει· εσείς δεν χρειάζεται να κάνετε τίποτα.'
		);
		expect(page.notice).toEqual({
			title: 'Μη χρεώσετε ξανά.',
			line: 'Η απόδειξη κρατά τον αριθμό ΑΠΥ-Α 129. Θα δείτε εδώ και στο Ταμείο όταν κλείσει.',
			at: 'before'
		});
		expect(buttons(page)).toEqual(['back:Πίσω στο ταμείο']);
	});

	it('D-W62-D9 (`q14=lost`): «Η σύνδεση χάθηκε τη στιγμή της χρέωσης» with ONE «Συνέχεια» — no time (no answer of the server gave one)', () => {
		const page = pageOf('lost');
		expect(page.title).toBe('Η σύνδεση χάθηκε τη στιγμή της χρέωσης');
		expect(page.lead).toBe(
			'Δεν ξέρουμε αν ξεκίνησε. Με «Συνέχεια», αν ξεκίνησε συνεχίζει από εκεί που ήταν· αν όχι, ξεκινά τώρα, μία φορά.'
		);
		expect(page.summary).toBe('2 είδη · Ιδιώτης');
		expect(buttons(page)).toEqual(['contrast:Συνέχεια']);
		const of112 = tillSaleLostPage(
			{
				eyebrow: 'Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α',
				number: '129',
				amount: '90,00 €',
				where: `${RUN_TERMINAL} · WebECR`,
				summary: '2 είδη · Ιδιώτης'
			},
			'el'
		);
		expect({ ...of112, kind: 'lost' }).toEqual({ ...page, amount: '90,00 €' });
	});

	it('D-W62-DA: the times of the server on the platform’s clock — its time on the server’s day, its date on another', () => {
		const at = Date.parse('2026-12-06T13:08:00.000Z');
		expect(tillSaleFailWhen(at, at, false, 'el')).toBe('15:08');
		expect(tillSaleFailWhen(at, at, true, 'en')).toBe('today 15:08');
		expect(tillSaleFailWhen(at, at + 86_400_000, true, 'el')).not.toMatch(/σήμερα|15:08/u);
		expect(tillSaleFailWhen(null, at, false, 'el')).toBe('');
	});

	it('U-140 · en-parity: in English — the table’s words', () => {
		const page = pageOf('uncertain', 'en');
		expect(page.title).toBe('We do not know whether the card went through');
		expect(page.choice?.title).toBe('What did the terminal show?');
		expect(buttons(page)).toEqual([
			'contrast:State it',
			'outline:Ask the provider again',
			'back:State it later'
		]);
		expect(pageOf('devwait', 'en').title).toBe(`The device “${RUN_SUNMI}” has not answered yet`);
	});

	it('🔴 D-W62-D5 (negative): NO word of 114 says a provider’s own text — only the table’s', () => {
		const said = tillSaleFailPage(
			{ ...FAIL_SAMPLES.uncertain.run, providerSays: null },
			FAIL_CONTEXT,
			'el'
		);
		expect(said.lead).toBe(pageOf('uncertain').lead);
	});
});

// Rewritten by D-W62-EC · DE (card w62-w14b, round B of 115): no gate any more, and the place by its `place.id` (`w62-b14b`).
describe('🔴 D-W62-D6 · DE · «Δοκιμάστε ξανά»: the same way, place (by its id) and receipt’s way, else 112', () => {
	const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
	// D-W62-DE: the places of the samples, by the ids the payments name (`fail.sample`).
	const STATION = runId(0xe1);
	const BROWSER = '0199a0d0-0000-7000-8000-0000000000e2';
	const TERMINAL_ID = runId(0xf1);
	const cart = (change: Partial<TillSaleCart> = {}): TillSaleCart => ({
		id: RUN_CART,
		version: 4,
		officeId: OFFICE,
		series: null,
		customer: null,
		patient: null,
		appointment: null,
		lines: [],
		vatTable: [],
		totals: { netInCents: 9000, vatInCents: 0, feeInCents: 0, taxInCents: 0, totalInCents: 9000 },
		taxes: [],
		notes: null,
		blockers: [],
		accountBlocked: false,
		payment: {
			methods: [
				{
					method: 'pos',
					provider: 'viva',
					priority: 1,
					enabled: true,
					configured: true,
					available: true,
					down: false
				},
				{
					method: 'pos',
					provider: 'webecr',
					priority: 1,
					enabled: true,
					configured: true,
					available: true,
					down: false
				}
			],
			smsMasked: null,
			smsSource: null,
			emailMasked: null,
			emailSource: null,
			sms: { available: true, refusal: null, unitsLeft: null },
			enabled: { sms: true, email: true }
		},
		...change
	});
	const station: TillCardStation = {
		id: STATION,
		name: RUN_SUNMI,
		platform: 'android',
		card: { provider: 'viva', tid: '1234' },
		cardWorks: true,
		stopsIris: false,
		prints: true
	};
	const terminal: TillWebEcrTerminal = {
		id: TERMINAL_ID,
		name: RUN_TERMINAL,
		acquirer: null,
		tid: '5678',
		state: 'active'
	};
	const office = { stations: [station], terminals: [terminal] };

	it('D-W62-D6 · DE (the whole view): a device of the office by its id, the same card, the same print ⇒ ONE plan with a new version and this browser’s station', () => {
		expect(tillSaleFailAgainPlan(FAIL_SAMPLES.declined.run, cart(), office, BROWSER, 'el')).toEqual(
			{
				expectedVersion: 4,
				method: 'pos',
				delivery: 'PRINT',
				printStationId: BROWSER,
				provider: 'viva',
				targetStationId: STATION
			}
		);
		expect(
			tillSaleFailAgainPlan(FAIL_SAMPLES.cancelled.run, cart(), office, BROWSER, 'el')
		).toMatchObject({ provider: 'webecr', terminalId: TERMINAL_ID });
	});

	it('🔴 D-W62-D6 (negative, a view that lacks something): no station of this browser, a recipient typed by hand and not kept, a device or a terminal no longer there, another receipt — none (112 opens)', () => {
		const run = FAIL_SAMPLES.declined.run;
		expect(tillSaleFailAgainPlan(run, cart(), office, null, 'el')).toBeNull();
		const sms = {
			...run,
			delivery: { method: 'SMS', recipientMasked: null, printsOnTarget: false }
		} as const;
		expect(tillSaleFailAgainPlan(sms, cart(), office, BROWSER, 'el')).toBeNull();
		expect(
			tillSaleFailAgainPlan(run, cart(), { ...office, stations: [] }, BROWSER, 'el')
		).toBeNull();
		expect(
			tillSaleFailAgainPlan(
				FAIL_SAMPLES.cancelled.run,
				cart(),
				{ ...office, terminals: [{ ...terminal, state: 'off' }] },
				BROWSER,
				'el'
			)
		).toBeNull();
		expect(
			tillSaleFailAgainPlan({ ...run, cartId: STATION }, cart(), office, BROWSER, 'el')
		).toBeNull();
		const offCard = cart({
			payment: {
				...cart().payment,
				methods: cart().payment.methods.map((row) => ({ ...row, available: false }))
			}
		});
		expect(tillSaleFailAgainPlan(run, offCard, office, BROWSER, 'el')).toBeNull();
	});

	it('🔴 D-W62-DE (negative): the place is its id, never its name — another device or terminal of the same name, a payment without `place.id`, the device of another card: none (112 opens)', () => {
		const run = FAIL_SAMPLES.declined.run;
		const twin = { ...station, id: '0199a0d0-0000-7000-8000-0000000000e7' };
		expect(
			tillSaleFailAgainPlan(run, cart(), { ...office, stations: [twin] }, BROWSER, 'el')
		).toBeNull();
		expect(
			tillSaleFailAgainPlan(
				{ ...run, place: { ...run.place, id: null } },
				cart(),
				office,
				BROWSER,
				'el'
			)
		).toBeNull();
		const otherCard = { ...station, card: { provider: 'nexi' as const, tid: '1234' } };
		expect(
			tillSaleFailAgainPlan(run, cart(), { ...office, stations: [otherCard] }, BROWSER, 'el')
		).toBeNull();
		const ecr = FAIL_SAMPLES.cancelled.run;
		const renamed = { ...terminal, id: '0199a0d0-0000-7000-8000-0000000000f7' };
		expect(
			tillSaleFailAgainPlan(ecr, cart(), { ...office, terminals: [renamed] }, BROWSER, 'el')
		).toBeNull();
		// The same terminal renamed meanwhile is still the same place: its id.
		expect(
			tillSaleFailAgainPlan(
				ecr,
				cart(),
				{ ...office, terminals: [{ ...terminal, name: 'Ρεσεψιόν 2' }] },
				BROWSER,
				'el'
			)
		).toMatchObject({ provider: 'webecr', terminalId: TERMINAL_ID });
	});
});

describe('🔴 w64-w4d D-W64-4H · 114 names the application’s own device (card w64-w4d)', () => {
	it('🔴 w64-w4d D-W64-4H: the card of 114 «Ταμείο ιατρείου · Viva» for the application’s own named station; «Άκυρο» still in Viva', () => {
		const inApp = sampleFail({
			phase: 'cancelled',
			outcome: 'cancelled-in-provider-app',
			place: { kind: 'this-device', id: runId(0xe9), name: 'Ταμείο ιατρείου', provider: 'viva' }
		});
		const page = tillSaleFailPage(inApp, FAIL_CONTEXT, 'el');
		expect(page.where).toBe('Ταμείο ιατρείου · Viva');
		expect(page.lead).toBe(
			'Πατήθηκε «Άκυρο» στη Viva. Δεν χρεώθηκε τίποτα και η απόδειξη δεν κόπηκε.'
		);
	});
});
