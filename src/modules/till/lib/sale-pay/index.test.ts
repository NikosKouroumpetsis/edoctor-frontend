import { describe, expect, it } from 'vitest';
import type { TillSaleCart, TillSalePayRow } from '$modules/till/api/cart';
import type { TillCardStation, TillWebEcrTerminal } from '$modules/till/api/terminals';
import * as tillConfig from '$modules/till/config';
import {
	TILL_SALE_PAY_EMPTY_DRAFT,
	tillSalePayBarReason,
	tillSalePayEntry,
	tillSalePayGivenCents,
	tillSalePayKey,
	tillSalePayMobile,
	tillSalePayPlan,
	tillSalePayReason,
	tillSalePayReference,
	tillSalePayView,
	type TillSalePayDraft,
	type TillSalePayOffice
} from '.';

const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const pair = (
	method: TillSalePayRow['method'],
	priority: number,
	extra: Partial<TillSalePayRow> = {}
): TillSalePayRow => ({
	method,
	provider: null,
	priority,
	enabled: true,
	configured: true,
	available: true,
	down: false,
	...extra
});
const MENU: TillSalePayRow[] = [
	pair('deposit', 4),
	pair('cash', 1),
	pair('pos', 2, { provider: 'viva' }),
	pair('pos', 3, { provider: 'webecr' }),
	pair('iris', 5, { provider: 'viva' }),
	pair('iris-remote', 6),
	pair('check', -1, { enabled: false }),
	pair('credit', 7, { configured: false }),
	pair('free', 8)
];

const cart = (extra: Partial<TillSaleCart> = {}): TillSaleCart => ({
	id: id(0xd1),
	version: 4,
	officeId: id(0xb1),
	series: {
		id: id(0xc1),
		code: 'ΑΠΥ-Α',
		name: 'Απόδειξη παροχής υπηρεσιών',
		isInvoice: false,
		nextNumber: 129,
		serviceOnly: true,
		goodsSeries: null,
		businessSeries: null,
		privateSeries: null
	},
	customer: null,
	patient: null,
	appointment: null,
	lines: [
		{
			id: id(0x101),
			number: 1,
			itemId: null,
			description: 'Ιατρική επίσκεψη',
			unit: 'piece',
			type: 'service',
			quantity: 2,
			unitInCents: 4500,
			totalInCents: 9000,
			vatRate: 0,
			exempt: true,
			maxLineInCents: null,
			maxQuantity: null,
			itemUnitInCents: null,
			ownPrice: false,
			warnings: []
		}
	],
	vatTable: [],
	totals: { netInCents: 9000, vatInCents: 0, feeInCents: 0, taxInCents: 0, totalInCents: 9000 },
	taxes: [],
	notes: null,
	blockers: [],
	accountBlocked: false,
	payment: {
		methods: MENU,
		smsMasked: null,
		smsSource: null,
		emailMasked: null,
		emailSource: null,
		sms: { available: true, refusal: null, unitsLeft: 240 }
	},
	...extra
});

const station = (n: number, extra: Partial<TillCardStation> = {}): TillCardStation => ({
	id: id(n),
	name: 'Sunmi V3H ρεσεψιόν',
	platform: 'android',
	card: { provider: 'viva', tid: 'SEEDVIVA0001' },
	cardWorks: true,
	stopsIris: false,
	prints: true,
	...extra
});
const terminal = (n: number, extra: Partial<TillWebEcrTerminal> = {}): TillWebEcrTerminal => ({
	id: id(n),
	name: 'Τερματικό ρεσεψιόν',
	acquirer: 'nbg',
	tid: '12345678',
	state: 'active',
	...extra
});
const OFFICE: TillSalePayOffice = {
	stations: [
		station(0xe1),
		station(0xe2, { name: 'iPhone 15', platform: 'ios', prints: false }),
		station(0xe3, { name: 'Samsung Galaxy A54', card: null, cardWorks: false }),
		station(0xe4, {
			name: 'Worldline χωρίς λογαριασμό',
			card: { provider: 'worldline', tid: 'WL01' },
			cardWorks: false
		})
	],
	terminals: [terminal(0xf1), terminal(0xf2, { name: null, tid: '87654321', state: 'waiting' })]
};
const draft = (extra: Partial<TillSalePayDraft> = {}): TillSalePayDraft => ({
	...TILL_SALE_PAY_EMPTY_DRAFT,
	...extra
});
const nb = (text: string) => text.replace(/\u00a0/gu, ' ');
const shown = (rows: { name: string; line: string | null; chosen: boolean; off: boolean }[]) =>
	rows.map((row) =>
		nb(
			`${row.chosen ? '●' : '○'}${row.off ? '✕' : ''} ${row.name}${row.line ? ` | ${row.line}` : ''}`
		)
	);

describe('🔴 screen 112 «Πληρωμή» · the page’s rules (wave 6.2, card w62-w11)', () => {
	// Rewritten by D-W62-EC (card w62-w14b, round B of 115): the gate opened and left as a notion — no constant any more.
	it('🔴 D-W62-EC: the gate is no notion any more — the till’s config holds no checkout gate', () => {
		expect(Object.keys(tillConfig).filter((name) => /CHECKOUT_OPEN|GATE/u.test(name))).toEqual([]);
	});

	it('🔴 D-W62-B9 · D-W62-17: only the ways that work (`enabled` + `configured`, at a place), in their order, ONE «Κάρτα» for every card pair, never `free`; it opens with the first; the line under the chosen one alone', () => {
		const view = tillSalePayView(cart(), OFFICE, draft(), false, 'el');
		expect(view.methods.map((row) => row.id)).toEqual([
			'cash',
			'pos',
			'deposit',
			'iris',
			'iris-remote'
		]);
		expect(view.method).toBe('cash');
		expect(shown(view.methods)).toEqual([
			'● Μετρητά',
			'○ Κάρτα',
			'○ Κατάθεση σε λογαριασμό',
			'○ IRIS',
			'○ IRIS από απόσταση'
		]);
		const iris = tillSalePayView(cart(), OFFICE, draft({ method: 'iris' }), false, 'el');
		expect(iris.methods.find((row) => row.chosen)?.line).toBe(
			'Ο ασθενής πληρώνει με QR από την εφαρμογή της τράπεζάς του.'
		);
	});

	it('🔴 D-W62-BA (web, U-246.3): «Πού πληρώνει η κάρτα» — the WebECR terminals that work, then every device of the office with its name and provider; never «Στο κινητό μου»; a device without a working card or one waiting is not there', () => {
		const view = tillSalePayView(cart(), OFFICE, draft({ method: 'pos' }), false, 'el');
		expect(view.where?.title).toBe('Πού πληρώνει η κάρτα');
		expect(shown(view.where?.rows ?? [])).toEqual([
			'● Τερματικό ρεσεψιόν · WebECR | Το ποσό εμφανίζεται στο τερματικό του ιατρείου.',
			'○ Sunmi V3H ρεσεψιόν · Viva | Η πληρωμή ανοίγει στη συσκευή· εδώ περιμένετε το αποτέλεσμα.',
			'○ iPhone 15 · Viva | Η πληρωμή ανοίγει στο κινητό· εδώ περιμένετε το αποτέλεσμα.'
		]);
		expect(JSON.stringify(view)).not.toMatch(/Στο κινητό μου|Σε αυτή τη συσκευή/u);
		const qr = tillSalePayView(cart(), OFFICE, draft({ method: 'iris' }), false, 'el');
		expect(qr.where?.title).toBe('Πού εμφανίζεται το QR');
		expect(qr.where?.rows.map((row) => row.name)).toEqual([
			'Sunmi V3H ρεσεψιόν · Viva',
			'iPhone 15 · Viva'
		]);
	});

	it('D-W62-BA (negative): a card with nowhere to be paid is not offered at all', () => {
		const view = tillSalePayView(
			cart(),
			{ ...OFFICE, stations: [], terminals: [] },
			draft(),
			false,
			'el'
		);
		expect(view.methods.map((row) => row.id)).toEqual(['cash', 'deposit', 'iris-remote']);
	});

	it('🔴 D-W62-BB: the receipt’s way by default — Print (from the browser) for a private one; SMS to a patient with a mobile; Email to a business with an email', () => {
		const plain = tillSalePayView(cart(), OFFICE, draft(), false, 'el');
		expect(shown(plain.deliveries)).toEqual([
			'● Εκτύπωση | Από τον browser, στον εκτυπωτή του υπολογιστή.',
			'○ SMS | Μένουν 240 SMS',
			'○ Email'
		]);
		expect(plain.field).toBeNull();
		const patient = cart({
			patient: {
				key: { kind: 'account', id: id(0x501) },
				name: 'Σοφία Ρήγα',
				record: false,
				todayAt: null
			},
			payment: { ...cart().payment, smsMasked: '+30 69•• ••• 001', smsSource: 'PATIENT' }
		});
		expect(shown(tillSalePayView(patient, OFFICE, draft(), false, 'el').deliveries)).toEqual([
			'○ Εκτύπωση | Από τον browser, στον εκτυπωτή του υπολογιστή.',
			'● SMS | Στο κινητό της/του Σοφία Ρήγα: +30 69•• ••• 001 · μένουν 240 SMS',
			'○ Email'
		]);
		const business = cart({
			customer: {
				kind: 'business',
				name: 'Φαρμακευτική Αττικής Α.Ε.',
				taxTail: '0152',
				country: 'GR',
				city: 'Αθήνα',
				traderId: id(0x701)
			},
			payment: { ...cart().payment, emailMasked: 'f***s@example.test', emailSource: 'TRADER' }
		});
		const invoice = tillSalePayView(business, OFFICE, draft(), false, 'el');
		expect(shown(invoice.deliveries)).toEqual([
			'○ Εκτύπωση | Από τον browser, στον εκτυπωτή του υπολογιστή.',
			'○ SMS | Μένουν 240 SMS',
			'● Email | Στο email του πελάτη: f***s@example.test'
		]);
		expect(invoice.summary).toBe('2 είδη · Φαρμακευτική Αττικής Α.Ε.');
	});

	// Rewrites «Στη {συσκευή}, μόλις πληρωθεί.» by D-W62-BJ.3 (card w62-w11b): «Στη Ταμείο ιατρείου» read wrong.
	it('🔴 D-W62-B1 · D-W62-BB · D-W62-BJ: paid on a device of the office that prints, «Εκτύπωση» says «Στη συσκευή «{όνομα}», μόλις πληρωθεί.»; one that does not, the browser', () => {
		const sunmi = tillSalePayView(
			cart(),
			OFFICE,
			draft({ method: 'pos', place: `device:${id(0xe1)}` }),
			false,
			'el'
		);
		expect(sunmi.deliveries[0].line).toBe('Στη συσκευή «Sunmi V3H ρεσεψιόν», μόλις πληρωθεί.');
		expect(
			tillSalePayView(
				cart(),
				OFFICE,
				draft({ method: 'pos', place: `device:${id(0xe1)}` }),
				false,
				'en'
			).deliveries[0].line
		).toBe('On the device “Sunmi V3H ρεσεψιόν”, as soon as it is paid.');
		const iphone = tillSalePayView(
			cart(),
			OFFICE,
			draft({ method: 'pos', place: `device:${id(0xe2)}` }),
			false,
			'el'
		);
		expect(iphone.deliveries[0].line).toBe('Από τον browser, στον εκτυπωτή του υπολογιστή.');
	});

	it('🔴 U-169 (negative): a mobile / an email stored are shown ONLY masked; without one the field, never a whole value', () => {
		const patient = cart({
			patient: {
				key: { kind: 'account', id: id(0x501) },
				name: 'Σοφία Ρήγα',
				record: false,
				todayAt: null
			},
			payment: { ...cart().payment, smsMasked: '+30 69•• ••• 001', smsSource: 'PATIENT' }
		});
		const text = JSON.stringify(tillSalePayView(patient, OFFICE, draft(), false, 'el'));
		expect(text).toContain('+30 69•• ••• 001');
		expect(text).not.toMatch(/69\d{8}/u);
		const field = tillSalePayView(cart(), OFFICE, draft({ delivery: 'SMS' }), false, 'el');
		expect(field.field).toEqual({ kind: 'sms', error: null });
	});

	it('D-W62-BB · BC: the fields’ errors only after the first «Έκδοση» — a mobile that is no Greek one, an email that is none', () => {
		const sms = tillSalePayView(
			cart(),
			OFFICE,
			draft({ delivery: 'SMS', sms: '2101234567', tried: true }),
			false,
			'el'
		);
		expect(sms.field).toEqual({ kind: 'sms', error: 'Γράψτε ένα ελληνικό κινητό, π.χ. 69…' });
		const email = tillSalePayView(
			cart(),
			OFFICE,
			draft({ delivery: 'EMAIL', email: 'όχι-email', tried: true }),
			false,
			'el'
		);
		expect(email.field).toEqual({ kind: 'email', error: 'Γράψτε ένα σωστό email.' });
		expect(tillSalePayMobile('697 000 0001')).toBe('6970000001');
		expect(tillSalePayMobile('+30 6970000001')).toBe('6970000001');
		expect(tillSalePayMobile('2101234567')).toBeNull();
	});

	it('D-W62-B9: «Δόθηκαν» shows the change or «Λιγότερα από το πληρωτέο»; nothing until an amount is typed', () => {
		const given = (typed: string) => {
			const change = tillSalePayView(cart(), OFFICE, draft({ given: typed }), false, 'el').given;
			return change && { ...change, text: nb(change.text) };
		};
		expect(given('')).toBeNull();
		expect(given('100')).toEqual({ short: false, text: 'Ρέστα 10,00 €' });
		expect(given('50,5')).toEqual({ short: true, text: 'Λιγότερα από το πληρωτέο (90,00 €).' });
	});

	it('🔴 D-W62-B7 · D-W62-BG: ONE reason in the server’s order — long under «Πληρωμή», short in the bar below 744; offline first; none when nothing locks', () => {
		const words = (blockers: TillSaleCart['blockers']) => [
			tillSalePayReason(cart({ blockers }), false, 'el'),
			tillSalePayBarReason(cart({ blockers }), false, 'el')
		];
		expect(words([])).toEqual([null, null]);
		expect(words(['CART_EMPTY'])).toEqual(['Προσθέστε ένα είδος ή ένα ποσό.', 'Άδεια απόδειξη']);
		expect(words(['COUNTERPART_REQUIRED'])).toEqual([
			'Το τιμολόγιο θέλει επιχείρηση με ΑΦΜ.',
			'Λείπει ο πελάτης'
		]);
		expect(words(['CART_RULES'])).toEqual([
			'Μια γραμμή ξεπερνά το όριο του είδους.',
			'Γραμμή πάνω από όριο'
		]);
		expect(words(['TAX_ANSWER_MISSING'])).toEqual([
			'Απαντήστε για την παρακράτηση φόρου.',
			'Λείπει απάντηση για φόρο'
		]);
		expect(words(['ACCOUNT_BLOCKED'])).toEqual([
			'Η σύνδεση με τον πάροχο θέλει έλεγχο',
			'Ο πάροχος θέλει έλεγχο'
		]);
		// Rewrites «SERIES_BUSY keeps its long words in the bar» by D-W62-BJ.2 (card w62-w11b): every lock has short ones.
		expect(words(['SERIES_BUSY'])).toEqual([
			'Ένα άλλο παραστατικό της σειράς δεν έχει ολοκληρωθεί ακόμη. Περιμένετε λίγο και δοκιμάστε ξανά.',
			'Η σειρά περιμένει'
		]);
		expect(words(['SERIES_MISSING'])).toEqual([
			'Επιλέξτε πρώτα σειρά παραστατικών.',
			'Λείπει η σειρά'
		]);
		expect(words(['CART_NOT_ACTIVE'])).toEqual([
			'Αυτή η πώληση έχει ήδη κλείσει. Ανοίξτε ξανά το ταμείο για νέα.',
			'Η απόδειξη έκλεισε'
		]);
		expect(words(['TAX_ANSWER_MISSING', 'CART_EMPTY'])).toEqual([
			'Απαντήστε για την παρακράτηση φόρου.',
			'Λείπει απάντηση για φόρο'
		]);
		expect(tillSalePayReason(cart({ blockers: ['CART_EMPTY'] }), true, 'el')).toBe(
			'Δεν υπάρχει σύνδεση στο διαδίκτυο'
		);
		expect(tillSalePayBarReason(cart(), true, 'en')).toBe('No connection');
	});

	it('🔴 D-W62-GA (card w62-w16, `sale.js:136-138`): a service of the appointment without an item is said before the receipt’s own rules, after the till’s — «Διαλέξτε είδος για την «{υπηρεσία}».» / «Λείπει είδος»', () => {
		const appointment: TillSaleCart['appointment'] = {
			id: '0199a0d0-0000-7000-8000-000000001101',
			startTime: '2026-11-14T07:30:00.000Z',
			services: [
				{
					serviceId: '0199a0d0-0000-7000-8000-000000001102',
					title: 'Υπέρηχος καρδιάς',
					amountInCents: 8000,
					itemId: null,
					missingItem: true
				}
			]
		};
		const words = (blockers: TillSaleCart['blockers']) => [
			tillSalePayReason(cart({ blockers, appointment }), false, 'el'),
			tillSalePayBarReason(cart({ blockers, appointment }), false, 'el')
		];
		expect(words(['CART_EMPTY', 'APPOINTMENT_ITEM_MISSING'])).toEqual([
			'Διαλέξτε είδος για την «Υπέρηχος καρδιάς».',
			'Λείπει είδος'
		]);
		expect(words(['COUNTERPART_REQUIRED', 'APPOINTMENT_ITEM_MISSING'])[0]).toBe(
			'Διαλέξτε είδος για την «Υπέρηχος καρδιάς».'
		);
		expect(words(['ACCOUNT_BLOCKED', 'CART_EMPTY', 'APPOINTMENT_ITEM_MISSING'])).toEqual([
			'Η σύνδεση με τον πάροχο θέλει έλεγχο',
			'Ο πάροχος θέλει έλεγχο'
		]);
		expect(
			tillSalePayBarReason(cart({ blockers: ['APPOINTMENT_ITEM_MISSING'] }), false, 'en')
		).toBe('An item is missing');
		// 🔴 U-65.6 (negative): the lock without its service read says the bar's words, never an empty name.
		expect(tillSalePayReason(cart({ blockers: ['APPOINTMENT_ITEM_MISSING'] }), false, 'el')).toBe(
			'Λείπει είδος'
		);
		expect(
			tillSalePayEntry(cart({ blockers: ['APPOINTMENT_ITEM_MISSING'], appointment }), false, 'el')
				.opens
		).toBe(false);
	});

	it('🔴 D-W62-BJ: the bar’s short words for the series waiting, missing and the receipt closed — in English too; the long ones stay for the card', () => {
		const bar = (blocker: TillSaleCart['blockers'][number]) =>
			tillSalePayBarReason(cart({ blockers: [blocker] }), false, 'en');
		expect(bar('SERIES_BUSY')).toBe('The series is waiting');
		expect(bar('SERIES_MISSING')).toBe('Series missing');
		expect(bar('CART_NOT_ACTIVE')).toBe('The receipt is closed');
		expect(tillSalePayEntry(cart({ blockers: ['SERIES_BUSY'] }), false, 'el')).toEqual({
			opens: false,
			reason:
				'Ένα άλλο παραστατικό της σειράς δεν έχει ολοκληρωθεί ακόμη. Περιμένετε λίγο και δοκιμάστε ξανά.',
			short: 'Η σειρά περιμένει'
		});
	});

	it('🔴 D-W62-BJ: «μένουν {ν} SMS» ONLY when the platform counts — a number ⇒ the count; `null` (the receipt provider) ⇒ the masked mobile alone, or no line; 0 with `available: false` ⇒ off with the server’s reason', () => {
		const patient = (sms: TillSaleCart['payment']['sms']) =>
			cart({
				patient: {
					key: { kind: 'account', id: id(0x501) },
					name: 'Σοφία Ρήγα',
					record: false,
					todayAt: null
				},
				payment: { ...cart().payment, smsMasked: '+30 69•• ••• 001', smsSource: 'PATIENT', sms }
			});
		const walkIn = (sms: TillSaleCart['payment']['sms']) =>
			cart({ payment: { ...cart().payment, sms } });
		const smsRow = (receipt: TillSaleCart, locale: 'el' | 'en' = 'el') =>
			shown(tillSalePayView(receipt, OFFICE, draft(), false, locale).deliveries)[1];
		const counted = { available: true, refusal: null, unitsLeft: 12345 };
		expect(smsRow(patient(counted))).toBe(
			'● SMS | Στο κινητό της/του Σοφία Ρήγα: +30 69•• ••• 001 · μένουν 12.345 SMS'
		);
		expect(smsRow(walkIn(counted))).toBe('○ SMS | Μένουν 12.345 SMS');
		const provider = { available: true, refusal: null, unitsLeft: null };
		expect(smsRow(patient(provider))).toBe(
			'● SMS | Στο κινητό της/του Σοφία Ρήγα: +30 69•• ••• 001'
		);
		expect(smsRow(patient(provider), 'en')).toBe(
			"● SMS | To Σοφία Ρήγα's mobile: +30 69•• ••• 001"
		);
		expect(smsRow(walkIn(provider))).toBe('○ SMS');
		const none = { available: false, refusal: 'NO_SMS_UNITS' as const, unitsLeft: 0 };
		expect(smsRow(patient(none))).toBe(
			'○✕ SMS | Δεν έχετε διαθέσιμα SMS. Μπορείτε να τη στείλετε με email.'
		);
		expect(tillSalePayView(patient(none), OFFICE, draft(), false, 'el').deliveries[0].chosen).toBe(
			true
		);
	});

	// Rewritten by D-W62-EC (card w62-w14b): «only with the gate open» — the gate is gone; nothing locking it opens 112.
	it('🔴 D-W62-B7 · D-W62-EC: 107’s «Πληρωμή» opens 112 when nothing locks it', () => {
		expect(tillSalePayEntry(cart(), false, 'el')).toEqual({
			opens: true,
			reason: null,
			short: null
		});
		expect(tillSalePayEntry(cart({ blockers: ['CART_EMPTY'] }), false, 'el').opens).toBe(false);
		expect(tillSalePayEntry(cart(), true, 'el').opens).toBe(false);
	});

	it('🔴 D-W62-BC · EC: «Έκδοση απόδειξης» / «Έκδοση» without a device, «Χρέωση {ποσό}» / «Χρέωση» for a card or IRIS; locked by a reason, a card down', () => {
		const cash = tillSalePayView(cart(), OFFICE, draft(), false, 'el');
		expect(cash.action).toEqual({ label: 'Έκδοση απόδειξης', short: 'Έκδοση', disabled: false });
		const card = tillSalePayView(cart(), OFFICE, draft({ method: 'pos' }), false, 'el');
		expect({ ...card.action, label: nb(card.action.label) }).toEqual({
			label: 'Χρέωση 90,00 €',
			short: 'Χρέωση',
			disabled: false
		});
		expect(tillSalePayView(cart(), OFFICE, draft(), true, 'el').action.disabled).toBe(true);
		expect(
			tillSalePayView(cart({ blockers: ['ACCOUNT_BLOCKED'] }), OFFICE, draft(), false, 'el')
		).toEqual(
			expect.objectContaining({
				blocked: true,
				action: expect.objectContaining({ disabled: true })
			})
		);
		const down = cart({
			payment: {
				...cart().payment,
				methods: MENU.map((row) =>
					row.method === 'pos' ? { ...row, available: false, down: true } : row
				)
			}
		});
		const view = tillSalePayView(down, OFFICE, draft({ method: 'pos' }), false, 'el');
		expect(view.cardDown).toBe(true);
		expect(view.methods.find((row) => row.id === 'pos')?.off).toBe(true);
		expect(view.action.disabled).toBe(true);
		expect(tillSalePayView(down, OFFICE, draft(), false, 'el').method).toBe('cash');
	});

	it('🔴 D-W62-BD · B0 · B2 · B3: the body of each way — WebECR with its terminal, a device as the target, IRIS on a device, «IRIS από απόσταση» with its clean reference, the station; «Δόθηκαν» never', () => {
		const station = id(0xe9);
		const plan = (extra: Partial<TillSalePayDraft>, receipt = cart()) =>
			tillSalePayPlan(receipt, OFFICE, draft(extra), station, 'el');
		expect(plan({ given: '100' })).toEqual({
			expectedVersion: 4,
			method: 'cash',
			delivery: 'PRINT',
			printStationId: station
		});
		expect(plan({ method: 'pos' })).toEqual({
			expectedVersion: 4,
			method: 'pos',
			delivery: 'PRINT',
			printStationId: station,
			provider: 'webecr',
			terminalId: id(0xf1)
		});
		expect(plan({ method: 'pos', place: `device:${id(0xe2)}` })).toEqual(
			expect.objectContaining({ method: 'pos', provider: 'viva', targetStationId: id(0xe2) })
		);
		expect(plan({ method: 'iris' })).toEqual(
			expect.objectContaining({ method: 'iris', provider: 'viva', targetStationId: id(0xe1) })
		);
		expect(plan({ method: 'iris-remote', reference: '  RF18\u200b 5390\u0007  ' })).toEqual(
			expect.objectContaining({ method: 'iris-remote', reference: 'RF18 5390' })
		);
		expect(plan({ method: 'deposit', reference: 'RF18' })).not.toHaveProperty('reference');
		expect(plan({ delivery: 'SMS', sms: '697 000 0001' })).toEqual(
			expect.objectContaining({ delivery: 'SMS', smsRecipient: '6970000001' })
		);
		expect(plan({ delivery: 'EMAIL', email: ' a@example.test ' })).toEqual(
			expect.objectContaining({ delivery: 'EMAIL', email: 'a@example.test' })
		);
		for (const each of [plan({ given: '100' }), plan({ method: 'pos' })]) {
			expect(JSON.stringify(each)).not.toMatch(/given|100/u);
		}
	});

	it('D-W62-BD (negative): no body while a field is wrong or nothing can be paid; a stored recipient is never sent again', () => {
		expect(
			tillSalePayPlan(cart(), OFFICE, draft({ delivery: 'SMS', sms: '21' }), null, 'el')
		).toBeNull();
		expect(
			tillSalePayPlan(cart(), OFFICE, draft({ delivery: 'EMAIL', email: 'x' }), null, 'el')
		).toBeNull();
		const patient = cart({
			patient: {
				key: { kind: 'account', id: id(0x501) },
				name: 'Σοφία Ρήγα',
				record: false,
				todayAt: null
			},
			payment: { ...cart().payment, smsMasked: '+30 69•• ••• 001', smsSource: 'PATIENT' }
		});
		const stored = tillSalePayPlan(patient, OFFICE, draft({ sms: '6970000001' }), null, 'el');
		expect(stored).toEqual({ expectedVersion: 4, method: 'cash', delivery: 'SMS' });
		expect(tillSalePayReference('\u200b\u0007  ')).toBeNull();
		expect(tillSalePayReference('x'.repeat(60))).toHaveLength(40);
	});

	// The browser station's names moved with D-W62-EI to the till's ONE place of the station (`api/stations`, its own test).
	it('🔴 D-W62-BD: the payment’s key — never a word of a person', () => {
		expect(tillSalePayKey(id(0xd1), id(0xaa))).toBe(`till-sale:${id(0xd1)}:${id(0xaa)}`);
		expect(tillSalePayKey(id(0xd1), id(0xaa))).toMatch(/^[A-Za-z0-9:._-]{8,128}$/u);
	});

	it('🔴 D-W62-B9 · EC: «Δόθηκαν» in cents for 115’s memory — a cash plan alone, something typed above 0', () => {
		const plan = tillSalePayPlan(cart(), OFFICE, draft(), null, 'el');
		expect(plan?.method).toBe('cash');
		if (!plan) return;
		expect(tillSalePayGivenCents(plan, draft({ given: '100' }))).toBe(10_000);
		expect(tillSalePayGivenCents(plan, draft({ given: '95,50' }))).toBe(9_550);
		expect(tillSalePayGivenCents(plan, draft({ given: '' }))).toBeNull();
		expect(tillSalePayGivenCents(plan, draft({ given: '0' }))).toBeNull();
		expect(tillSalePayGivenCents({ ...plan, method: 'pos' }, draft({ given: '100' }))).toBeNull();
	});
});
