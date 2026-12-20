import { describe, expect, it } from 'vitest';
import type { TillSaleRun } from '$modules/till/api/attempts';
import { RUN_SAMPLES, runId, sampleRun, type RunSample } from './run.sample';
import {
	tillSaleRunClock,
	tillSaleRunLeft,
	tillSaleRunPage,
	tillSaleRunState,
	type TillSaleRunContext
} from './index';

const nb = (text: string | null) => (text ?? '').replace(/\u00a0/gu, ' ');
const at = (run: TillSaleRun, change: Partial<TillSaleRunContext> = {}) => ({
	leftMs: run.leftMs,
	keepWaiting: false,
	misses: 0,
	readOnly: false,
	...change
});
const pageOf = (
	sample: RunSample,
	change: Partial<TillSaleRunContext> = {},
	locale: 'el' | 'en' = 'el'
) => tillSaleRunPage(RUN_SAMPLES[sample], at(RUN_SAMPLES[sample], change), locale);
const stepsOf = (sample: RunSample) =>
	pageOf(sample).steps.map(
		(step) => `${step.status}:${step.label}${step.aside ? ` (${step.aside})` : ''}`
	);

describe('🔴 screen 113 «Κάρτα σε εξέλιξη» in words (wave 6.2, card w62-w12; D-W62-C6 … CC, `sale.js` `q13`)', () => {
	it('D-W62-C7 (`q13=send`): «Στέλνεται στο τερματικό», «{τερματικό} · WebECR» — and 🔴 D-W62-CC NO «Ακύρωση» at a WebECR terminal (the server says `cancellable: false`)', () => {
		const page = pageOf('send');
		expect(page.state).toBe('send');
		expect(page.title).toBe('Στέλνεται στο τερματικό');
		expect(page.lead).toBe('Τερματικό ρεσεψιόν · WebECR');
		expect(page.where).toBe('Τερματικό ρεσεψιόν · WebECR');
		expect(stepsOf('send')).toEqual([
			'current:Αποστολή στο τερματικό',
			'next:Ο ασθενής ακουμπά την κάρτα',
			'next:Έκδοση απόδειξης'
		]);
		expect(page.stop).toBeNull();
		expect(page.actions).toEqual([]);
		expect(page.line).toBe('running');
		expect(page.delivery).toBe('Η απόδειξη τυπώνεται από τον browser, μόλις πληρωθεί.');
	});

	it('D-W62-C6 (`q13=wait`): «έως 2:41» on the step that runs, «Άκυρο» at the terminal, the SMS to the masked mobile', () => {
		const page = pageOf('wait');
		expect(page.eyebrow).toBe('Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α');
		expect(page.number).toBe('129');
		expect(page.title).toBe('Ο ασθενής πληρώνει στο τερματικό');
		expect(page.lead).toBe(
			'Το ποσό φαίνεται στην οθόνη του τερματικού «Τερματικό ρεσεψιόν». Ο ασθενής ακουμπά ή βάζει την κάρτα.'
		);
		expect(nb(page.amount)).toBe('90,00 €');
		expect(page.summary).toBe('2 είδη · Σοφία Ρήγα');
		expect(stepsOf('wait')).toEqual([
			'done:Αποστολή στο τερματικό',
			'current:Ο ασθενής ακουμπά την κάρτα (έως 2:41)',
			'next:Έκδοση απόδειξης'
		]);
		expect(page.stop).toEqual({
			title: 'Για ακύρωση, πατήστε «Άκυρο» στο τερματικό.',
			after: 'Μετά από εδώ η χρέωση δεν ακυρώνεται από αυτή την οθόνη.'
		});
		expect(page.delivery).toBe('Η απόδειξη φεύγει με SMS στο +30 69•• ••• 001.');
		expect(page.actions).toEqual([]);
		expect(page.busy).toBe(true);
	});

	it('D-W62-C6 (`q13=ask`): «Ρωτάμε τον πάροχο», «ρωτάμε…» on the step, no count', () => {
		const page = pageOf('ask');
		expect(page.title).toBe('Ρωτάμε τον πάροχο');
		expect(page.lead).toBe(
			'Ο χρόνος του τερματικού τελείωσε χωρίς απάντηση. Ο server ρωτά τον πάροχο αν πέρασε η κάρτα — μη χρεώσετε ξανά.'
		);
		expect(stepsOf('ask')[1]).toBe('current:Ο ασθενής ακουμπά την κάρτα (ρωτάμε…)');
		expect(page.stop).toBeNull();
	});

	it('D-W62-CA (`q13=answer`): «Πληρώθηκε · Εκδίδεται η απόδειξη ΑΠΥ-Α 129…», the line full, every step passed but the issue; until 115 «Πίσω στο ταμείο»', () => {
		const page = pageOf('answer');
		expect(page.title).toBe('Πληρώθηκε');
		expect(page.lead).toBe('Εκδίδεται η απόδειξη ΑΠΥ-Α 129…');
		expect(page.line).toBe('done');
		expect(stepsOf('answer')).toEqual([
			'done:Αποστολή στο τερματικό',
			'done:Ο ασθενής ακουμπά την κάρτα',
			'current:Έκδοση απόδειξης'
		]);
		expect(page.actions).toEqual(['to-till']);
		expect(page.busy).toBe(false);
		expect(page.offline).toBeNull();
	});

	it('D-W62-C6 · B1 · CD (`q13=pick`): «Στάλθηκε στη συσκευή «Sunmi V3H ρεσεψιόν»», four steps, «Ακύρωση» while `cancellable`, the receipt printed on the device', () => {
		const page = pageOf('pick');
		expect(page.state).toBe('pick');
		expect(page.title).toBe('Στάλθηκε στη συσκευή «Sunmi V3H ρεσεψιόν»');
		expect(page.lead).toBe('Μόλις η συσκευή ανοίξει την πληρωμή, ο ασθενής πληρώνει εκεί.');
		expect(page.where).toBe('Sunmi V3H ρεσεψιόν · Viva');
		expect(page.summary).toBe('2 είδη · Ιδιώτης');
		expect(stepsOf('pick')).toEqual([
			'done:Αποστολή στη συσκευή «Sunmi V3H ρεσεψιόν»',
			'current:Η συσκευή ανοίγει τη Viva',
			'next:Ο ασθενής ακουμπά την κάρτα',
			'next:Έκδοση απόδειξης'
		]);
		expect(page.actions).toEqual(['cancel']);
		expect(page.delivery).toBe(
			'Η απόδειξη τυπώνεται στη συσκευή «Sunmi V3H ρεσεψιόν», μόλις πληρωθεί.'
		);
	});

	it('🔴 D-W62-CC: «δεν την άνοιξε ακόμη» at 30″ or less before the acceptance ends — the line still, «Άλλος τρόπος πληρωμής» and «Συνέχεια αναμονής»; at 31″ still «Στάλθηκε»', () => {
		const run = RUN_SAMPLES.pick;
		expect(tillSaleRunState(run, 31_000, false)).toBe('pick');
		expect(tillSaleRunState(run, 30_000, false)).toBe('nopick');
		expect(tillSaleRunState(run, -2_000, false)).toBe('nopick');
		const page = pageOf('nopick');
		expect(page.title).toBe('Η συσκευή «Sunmi V3H ρεσεψιόν» δεν την άνοιξε ακόμη');
		expect(page.lead).toBe('Ίσως είναι κλειστή ή χωρίς σύνδεση. Δεν χρεώθηκε τίποτα.');
		expect(page.line).toBe('still');
		expect(page.busy).toBe(false);
		expect(page.actions).toEqual(['other', 'keep-waiting']);
		expect(stepsOf('nopick')[1]).toBe('current:Η συσκευή ανοίγει τη Viva');
	});

	it('🔴 D-W62-C9 · CC: «Συνέχεια αναμονής» shows «Στάλθηκε» again until the server’s own end — whatever the count', () => {
		const run = RUN_SAMPLES.nopick;
		expect(tillSaleRunState(run, 20_000, true)).toBe('pick');
		expect(tillSaleRunState(run, 0, true)).toBe('pick');
		expect(tillSaleRunPage(run, at(run, { keepWaiting: true }), 'el').actions).toEqual(['cancel']);
		expect(tillSaleRunState({ ...run, phase: 'failed' }, 0, true)).toBe('ended');
	});

	it('D-W62-C6 (`q13=open` · `openprint` · `iphone`): «Ο ασθενής πληρώνει στη {συσκευή}», «έως 3:32», «Άκυρο» on the device; the receipt by SMS, on the device or from the browser', () => {
		const page = pageOf('open');
		expect(page.title).toBe('Ο ασθενής πληρώνει στη συσκευή «Sunmi V3H ρεσεψιόν»');
		expect(page.lead).toBe('Η Viva άνοιξε στη συσκευή. Το αποτέλεσμα έρχεται εδώ μόλις τελειώσει.');
		expect(stepsOf('open')).toEqual([
			'done:Αποστολή στη συσκευή «Sunmi V3H ρεσεψιόν»',
			'done:Η συσκευή ανοίγει τη Viva',
			'current:Ο ασθενής ακουμπά την κάρτα (έως 3:32)',
			'next:Έκδοση απόδειξης'
		]);
		expect(page.stop?.title).toBe('Για ακύρωση, πατήστε «Άκυρο» στη συσκευή «Sunmi V3H ρεσεψιόν».');
		expect(page.actions).toEqual([]);
		expect(page.delivery).toBe('Η απόδειξη φεύγει με SMS στο +30 69•• ••• 001.');
		expect(pageOf('openprint').delivery).toBe(
			'Η απόδειξη τυπώνεται στη συσκευή «Sunmi V3H ρεσεψιόν», μόλις πληρωθεί.'
		);
		const iphone = pageOf('iphone');
		expect(iphone.where).toBe('iPhone 15 · Viva');
		expect(iphone.delivery).toBe('Η απόδειξη τυπώνεται από τον browser, μόλις πληρωθεί.');
	});

	it('D-W62-C6 (IRIS): «{συσκευή} · {πάροχος} · IRIS» and «Ο ασθενής σκανάρει το QR»', () => {
		const page = pageOf('iris');
		expect(page.where).toBe('Sunmi V3H ρεσεψιόν · Viva · IRIS');
		expect(stepsOf('iris')[2]).toBe('current:Ο ασθενής σκανάρει το QR (έως 3:32)');
	});

	it('D-W62-CC · CF (a payment the application runs on its own device, read on the web): «Η πληρωμή περιμένει στη Viva», «Στην εφαρμογή · Viva», the browser’s sentence, NO button of the web', () => {
		const run = sampleRun({
			phase: 'started',
			place: { kind: 'this-device', id: null, name: null, provider: 'viva' },
			cancellable: true,
			leftMs: 240_000
		});
		const page = tillSaleRunPage(run, at(run), 'el');
		expect(page.state).toBe('away');
		expect(page.title).toBe('Η πληρωμή περιμένει στη Viva');
		expect(page.lead).toBe(
			'Η πληρωμή τρέχει στην εφαρμογή eDoctor. Το αποτέλεσμα έρχεται εδώ μόλις τελειώσει.'
		);
		expect(page.where).toBe('Στην εφαρμογή · Viva');
		expect(page.steps.map((step) => step.label)).toEqual([
			'Ανοίγει η Viva',
			'Ο ασθενής ακουμπά την κάρτα',
			'Έκδοση απόδειξης'
		]);
		expect(page.stop?.title).toBe('Για ακύρωση, πατήστε «Άκυρο» μέσα στη Viva.');
		expect(page.actions).toEqual([]);
		expect(page.delivery).toBeNull();
		const iris = tillSaleRunPage({ ...run, method: 'iris' }, at(run), 'el');
		expect(iris.lead).toBe(
			'Η πληρωμή τρέχει στην εφαρμογή eDoctor. Το αποτέλεσμα έρχεται εδώ μόλις τελειώσει.'
		);
		expect(iris.where).toBe('Στην εφαρμογή · Viva · IRIS');
	});

	it('D-W62-CA: any other end until 114 — «Η πληρωμή δεν ολοκληρώθηκε», no steps, no receipt’s line, «Πίσω στην απόδειξη»', () => {
		for (const phase of [
			'declined',
			'cancelled',
			'failed',
			'expired',
			'uncertain',
			'manual-review'
		] as const) {
			const run = sampleRun({ phase });
			const page = tillSaleRunPage(run, at(run, { misses: 5 }), 'el');
			expect(page.state, phase).toBe('ended');
			expect(page.title).toBe('Η πληρωμή δεν ολοκληρώθηκε');
			expect(page.lead).toBeNull();
			expect(page.steps).toEqual([]);
			expect(page.delivery).toBeNull();
			expect(page.line).toBe('still');
			expect(page.actions).toEqual(['to-cart']);
			expect(page.offline).toBeNull();
		}
	});

	it('🔴 D-W62-C9 (negative): «Ακύρωση» / «Άλλος τρόπος» never without `cancellable`, never with an ended licence (U-245.7) — «Συνέχεια αναμονής» stays', () => {
		const refused = { ...RUN_SAMPLES.pick, cancellable: false };
		expect(tillSaleRunPage(refused, at(refused), 'el').actions).toEqual([]);
		const nopick = { ...RUN_SAMPLES.nopick, cancellable: false };
		expect(tillSaleRunPage(nopick, at(nopick), 'el').actions).toEqual(['keep-waiting']);
		expect(pageOf('pick', { readOnly: true }).actions).toEqual([]);
		expect(pageOf('nopick', { readOnly: true }).actions).toEqual(['keep-waiting']);
	});

	it('🔴 D-W62-C8: three misses in a row say «Χωρίς σύνδεση· η πληρωμή συνεχίζει. Ξαναδοκιμάζουμε…» — two do not', () => {
		expect(pageOf('wait', { misses: 2 }).offline).toBeNull();
		expect(pageOf('wait', { misses: 3 }).offline).toBe(
			'Χωρίς σύνδεση· η πληρωμή συνεχίζει. Ξαναδοκιμάζουμε…'
		);
	});

	it.each([
		['started', 'webecr', 'send'],
		['at-provider', 'webecr', 'wait'],
		['asking-provider', 'webecr', 'ask'],
		['started', 'target-device', 'pick'],
		['awaiting-target', 'target-device', 'pick'],
		['at-provider', 'target-device', 'open'],
		['asking-provider', 'target-device', 'open'],
		['started', 'this-device', 'away'],
		['at-provider', 'this-device', 'away'],
		['approved', 'webecr', 'answer'],
		['approved', 'target-device', 'answer'],
		['approved', 'this-device', 'answer'],
		['declined', 'webecr', 'ended'],
		['cancelled', 'target-device', 'ended'],
		['failed', 'this-device', 'ended'],
		['expired', 'webecr', 'ended'],
		['uncertain', 'webecr', 'ended'],
		['manual-review', 'target-device', 'ended']
	] as const)('🔴 D-W62-C7: phase %s at %s ⇒ `%s` (card and IRIS alike)', (phase, kind, state) => {
		for (const method of ['card', 'iris'] as const) {
			const run = sampleRun({
				phase,
				method,
				place: { kind, id: null, name: 'Χ', provider: 'viva' },
				leftMs: 120_000
			});
			expect(tillSaleRunState(run, run.leftMs, false)).toBe(state);
			expect(tillSaleRunPage(run, at(run), 'el').state).toBe(state);
		}
	});

	it('🔴 D-W62-C7: the count is the server’s `expiresAt − serverNow` less the page’s monotonic time since the answer; «0:00» under 0', () => {
		const run = { ...RUN_SAMPLES.wait, readAt: 1_000 };
		expect(tillSaleRunLeft(run, 1_000)).toBe(161_000);
		expect(tillSaleRunLeft(run, 11_000)).toBe(151_000);
		expect(tillSaleRunLeft(run, 500)).toBe(161_000);
		expect(tillSaleRunLeft({ ...run, leftMs: null }, 9_000)).toBeNull();
		expect(tillSaleRunClock(161_000)).toBe('2:41');
		expect(tillSaleRunClock(160_100)).toBe('2:41');
		expect(tillSaleRunClock(212_000)).toBe('3:32');
		expect(tillSaleRunClock(9_000)).toBe('0:09');
		expect(tillSaleRunClock(0)).toBe('0:00');
		expect(tillSaleRunClock(-4_000)).toBe('0:00');
	});

	it('D-W62-C6 (the application’s `readPlace`): a WebECR terminal or a device without a name — its provider alone (« · IRIS» for the QR); a series without a name — its code', () => {
		const terminal = sampleRun({
			phase: 'at-provider',
			place: { kind: 'webecr', id: null, name: null, provider: 'webecr' }
		});
		expect(tillSaleRunPage(terminal, at(terminal), 'el').where).toBe('WebECR');
		const device = sampleRun({
			phase: 'awaiting-target',
			place: { kind: 'target-device', id: null, name: null, provider: 'viva' },
			leftMs: 50_000,
			series: { name: null, code: 'ΑΠΥ-Α', number: 7 }
		});
		const page = tillSaleRunPage(device, at(device), 'el');
		expect(page.title).toBe('Στάλθηκε στη συσκευή «Viva»');
		expect(page.where).toBe('Viva');
		expect(tillSaleRunPage({ ...device, method: 'iris' }, at(device), 'el').where).toBe(
			'Viva · IRIS'
		);
		expect(page.eyebrow).toBe('ΑΠΥ-Α');
	});

	it('U-140 · en-parity: the same states in English, the table’s words', () => {
		const wait = pageOf('wait', {}, 'en');
		expect(wait.title).toBe('The patient is paying at the terminal');
		expect(wait.steps[1].aside).toBe('up to 2:41');
		expect(wait.summary).toBe('2 items · Σοφία Ρήγα');
		expect(wait.delivery).toBe('The receipt goes by SMS to +30 69•• ••• 001.');
		expect(pageOf('nopick', {}, 'en').title).toBe(
			'The device “Sunmi V3H ρεσεψιόν” has not opened it yet'
		);
		expect(pageOf('ask', {}, 'en').steps[1].aside).toBe('asking…');
		expect(pageOf('answer', {}, 'en').lead).toBe('Issuing receipt ΑΠΥ-Α 129…');
		expect(pageOf('send', {}, 'en').summary).toBe('2 items · Private individual');
	});
});

/**
 * 🔴 w64-w4d D-W64-4H (`97` §4.4, `w64-b4c`): the server names the station of the application's own device
 * (`place.id` / `place.name` with `THIS_DEVICE`) — the web writes it as a device of the office («{συσκευή} · {πάροχος}»,
 * D-W64-2Q), «Στην εφαρμογή» only without a name; the title and the sentence stay the page's.
 */
describe('🔴 w64-w4d D-W64-4H · the application’s own device by its name (card w64-w4d)', () => {
	it('🔴 w64-w4d D-W64-4H: «Ταμείο ιατρείου · Viva» (« · IRIS» for the QR) for a payment the application runs on a named station; the title, the sentence and no button as before', () => {
		const run = sampleRun({
			phase: 'started',
			place: { kind: 'this-device', id: runId(0xe9), name: 'Ταμείο ιατρείου', provider: 'viva' },
			cancellable: true,
			leftMs: 240_000
		});
		const page = tillSaleRunPage(run, at(run), 'el');
		expect(page.where).toBe('Ταμείο ιατρείου · Viva');
		expect(tillSaleRunPage({ ...run, method: 'iris' }, at(run), 'el').where).toBe(
			'Ταμείο ιατρείου · Viva · IRIS'
		);
		expect([page.state, page.title, page.lead, page.actions]).toEqual([
			'away',
			'Η πληρωμή περιμένει στη Viva',
			'Η πληρωμή τρέχει στην εφαρμογή eDoctor. Το αποτέλεσμα έρχεται εδώ μόλις τελειώσει.',
			[]
		]);
		expect(page.where).not.toMatch(/Στην εφαρμογή/u);
		// Negative: no name ⇒ «Στην εφαρμογή · Viva»; a target device without a name ⇒ its provider alone.
		const nameless = { ...run, place: { ...run.place, name: null } };
		expect(tillSaleRunPage(nameless, at(run), 'el').where).toBe('Στην εφαρμογή · Viva');
		const target = sampleRun({
			place: { kind: 'target-device', id: runId(0xe1), name: null, provider: 'viva' }
		});
		expect(tillSaleRunPage(target, at(target), 'el').where).toBe('Viva');
	});
});
