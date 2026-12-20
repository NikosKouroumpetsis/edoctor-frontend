import { describe, expect, it } from 'vitest';
import type { TillReport } from '$modules/till/api/reports';
import {
	TILL_REPORT_PERIODS,
	tillReportAddressOfDocuments,
	tillReportAppointments,
	tillReportAxisStep,
	tillReportBars,
	tillReportBest,
	tillReportChart,
	tillReportCompareSpan,
	tillReportCompareWords,
	tillReportIsEmpty,
	tillReportItems,
	tillReportLabel,
	tillReportMonthChoices,
	tillReportMonthsSpan,
	tillReportOffices,
	tillReportQueryOf,
	tillReportRangeSpan,
	tillReportShowsUnbilled,
	tillReportSpanOf,
	tillReportStart,
	tillReportStep,
	tillReportTotal,
	tillReportUnitOf,
	tillReportVat,
	tillReportWays,
	type TillReportSpan
} from './index';

/*
 * 🔴 Wave 6.4 · screen 137 «Αναφορές» (card w64-w8; D-W64-81 … 89): the page's rules on the prototype's day, Saturday 14
 * November 2026 (`docs.js` `TODAY`), every day passed in — no clock. Made-up amounts only.
 */

const TODAY = '2026-11-14';
const A = '0199a0d0-0000-7000-8000-0000000000b1';
const B = '0199a0d0-0000-7000-8000-0000000000b2';
const span = (period: TillReportSpan['period'], from: string, to: string): TillReportSpan => ({
	period,
	from,
	to
});
const words = (text: string | null | undefined) => (text ?? '').replace(/\s+/gu, ' ').trim();

/** November 2026 as `w64-b8` §2 answers it (by day, compared with October). */
function report(extra: Partial<TillReport> = {}): TillReport {
	return {
		from: '2026-11-01',
		to: '2026-11-30',
		unit: 'day',
		sales: { documents: 61, receipts: 61, invoices: 0, totalInCents: 412000 },
		credits: { documents: 1, totalInCents: 6000 },
		series: Array.from({ length: 30 }, (_, index) => {
			const day = `2026-11-${String(index + 1).padStart(2, '0')}`;
			const amounts: Record<number, number> = { 5: 60000, 13: 34000, 14: 34000 };
			return {
				unit: day,
				documents: amounts[index + 1] ? 7 : 0,
				salesInCents: amounts[index + 1] ?? 0,
				creditsInCents: index === 12 ? 6000 : 0
			};
		}),
		ways: [
			{ method: 'pos', documents: 34, totalInCents: 228000 },
			{ method: 'cash', documents: 19, totalInCents: 118000 },
			{ method: 'iris', documents: 4, totalInCents: 30000 },
			{ method: 'deposit', documents: 2, totalInCents: 24000 },
			{ method: 'iris-remote', documents: 2, totalInCents: 12000 }
		],
		vat: [
			{
				rate: 0,
				exemption: 7,
				exemptionLabel: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ',
				documents: 56,
				netInCents: 392000,
				vatInCents: 0,
				totalInCents: 392000,
				items: ['Επίσκεψη', 'Επανέλεγχος']
			},
			{
				rate: 24,
				exemption: null,
				exemptionLabel: null,
				documents: 5,
				netInCents: 16129,
				vatInCents: 3871,
				totalInCents: 20000,
				items: ['Ιατρική βεβαίωση']
			},
			{
				rate: 0,
				exemption: 3,
				exemptionLabel: 'Χωρίς ΦΠΑ - άρθρο 3 του Κώδικα ΦΠΑ',
				documents: 1,
				netInCents: 1000,
				vatInCents: 0,
				totalInCents: 1000,
				items: []
			}
		],
		items: [
			['Επίσκεψη', 30, 180000],
			['Επανέλεγχος', 20, 80000],
			['Triplex καρδιάς', 8, 64000],
			['Ηλεκτροκαρδιογράφημα', 16, 48000],
			['Holter ρυθμού', 2, 20000],
			['Ιατρική βεβαίωση', 1, 20000]
		].map(([description, quantity, totalInCents], index) => ({
			itemId: `0199a0d0-0000-7000-8000-00000000010${index}`,
			description: description as string,
			documents: quantity as number,
			quantity: quantity as number,
			totalInCents: totalInCents as number
		})),
		offices: [
			{ officeId: A, documents: 44, totalInCents: 296000 },
			{ officeId: B, documents: 17, totalInCents: 116000 }
		],
		appointments: {
			withAppointment: { documents: 48, totalInCents: 321000 },
			withoutAppointment: { documents: 13, totalInCents: 91000 }
		},
		comparison: { from: '2026-10-01', to: '2026-10-14', documents: 64, salesInCents: 413000 },
		...extra
	};
}

describe('🔴 D-W64-87 · the periods and their names (card w64-w8, screen 137)', () => {
	it('🔴 D-W64-87: the six periods in the prototype’s order, each as it opens on today — the week Monday–Sunday, the whole month and year, «Μήνα-μήνα» the four months before this one, «Από-έως» this month to today', () => {
		expect(TILL_REPORT_PERIODS).toEqual(['today', 'week', 'month', 'months', 'year', 'range']);
		expect(TILL_REPORT_PERIODS.map((period) => tillReportSpanOf(period, TODAY))).toEqual([
			span('today', TODAY, TODAY),
			span('week', '2026-11-09', '2026-11-15'),
			span('month', '2026-11-01', '2026-11-30'),
			span('months', '2026-07-01', '2026-11-30'),
			span('year', '2026-01-01', '2026-12-31'),
			span('range', '2026-11-01', TODAY)
		]);
		// A Sunday is the week's last day; a Monday its first.
		expect(tillReportSpanOf('week', '2026-11-15')).toEqual(
			span('week', '2026-11-09', '2026-11-15')
		);
		expect(tillReportSpanOf('week', '2026-11-16')).toEqual(
			span('week', '2026-11-16', '2026-11-22')
		);
	});

	it('🔴 D-W64-87 (`docs.js` `rp`): «Σήμερα · Σάββατο 14 Νοεμβρίου», «Χθες · …», «Αυτή η εβδομάδα · 9–15 Νοεμβρίου», «Αυτός ο μήνας · Νοέμβριος 2026», «Φέτος · 2026», «Ιούλιος – Νοέμβριος 2026», «12–13 Νοεμβρίου»; the past ones without the lead', () => {
		const label = (value: TillReportSpan) => tillReportLabel(value, TODAY, 'el').text;
		expect(
			[
				span('today', TODAY, TODAY),
				span('today', '2026-11-13', '2026-11-13'),
				span('today', '2026-11-12', '2026-11-12'),
				tillReportSpanOf('week', TODAY),
				tillReportSpanOf('week', '2026-11-02'),
				tillReportSpanOf('week', '2026-10-30'),
				tillReportSpanOf('month', TODAY),
				tillReportSpanOf('month', '2026-10-01'),
				tillReportSpanOf('year', TODAY),
				tillReportSpanOf('year', '2025-03-01'),
				tillReportSpanOf('months', TODAY),
				span('months', '2026-11-01', '2026-11-30'),
				span('months', '2025-11-01', '2026-02-28'),
				span('range', '2026-11-12', '2026-11-13'),
				span('range', '2026-11-13', '2026-11-13'),
				span('range', '2025-12-12', '2026-01-03')
			].map(label)
		).toEqual([
			'Σήμερα · Σάββατο 14 Νοεμβρίου',
			'Χθες · Παρασκευή 13 Νοεμβρίου',
			'Πέμπτη 12 Νοεμβρίου',
			'Αυτή η εβδομάδα · 9–15 Νοεμβρίου',
			'2–8 Νοεμβρίου',
			'26 Οκτωβρίου – 1 Νοεμβρίου',
			'Αυτός ο μήνας · Νοέμβριος 2026',
			'Οκτώβριος 2026',
			'Φέτος · 2026',
			'2025',
			'Ιούλιος – Νοέμβριος 2026',
			'Νοέμβριος 2026',
			'Νοέμβριος 2025 – Φεβρουάριος 2026',
			'12–13 Νοεμβρίου',
			'13 Νοεμβρίου',
			'12 Δεκεμβρίου 2025 – 3 Ιανουαρίου 2026'
		]);
		expect(tillReportLabel(span('today', TODAY, TODAY), TODAY, 'el')).toEqual({
			lead: 'Σήμερα',
			span: 'Σάββατο 14 Νοεμβρίου',
			text: 'Σήμερα · Σάββατο 14 Νοεμβρίου'
		});
	});

	it('🔴 D-W64-87: «‹ ›» on Σήμερα / Εβδομάδα / Μήνας / Έτος, «›» never past today’s; none on «Μήνα-μήνα» and «Από-έως»', () => {
		const today = span('today', TODAY, TODAY);
		expect(tillReportStep(today, -1, TODAY)).toEqual(span('today', '2026-11-13', '2026-11-13'));
		expect(tillReportStep(today, 1, TODAY)).toBeNull();
		const week = tillReportSpanOf('week', TODAY);
		expect(tillReportStep(week, -1, TODAY)).toEqual(span('week', '2026-11-02', '2026-11-08'));
		expect(tillReportStep(week, 1, TODAY)).toBeNull();
		expect(tillReportStep(tillReportSpanOf('month', TODAY), -1, TODAY)).toEqual(
			span('month', '2026-10-01', '2026-10-31')
		);
		expect(tillReportStep(tillReportSpanOf('month', '2026-10-01'), 1, TODAY)).toEqual(
			span('month', '2026-11-01', '2026-11-30')
		);
		expect(tillReportStep(tillReportSpanOf('year', TODAY), -1, TODAY)).toEqual(
			span('year', '2025-01-01', '2025-12-31')
		);
		expect(tillReportStep(tillReportSpanOf('year', TODAY), 1, TODAY)).toBeNull();
		expect(tillReportStep(tillReportSpanOf('months', TODAY), -1, TODAY)).toBeNull();
		expect(tillReportStep(tillReportSpanOf('range', TODAY), -1, TODAY)).toBeNull();
	});

	it('🔴 D-W64-87: by day for Εβδομάδα / Μήνας / Από-έως up to 92 days, by month for Έτος / Μήνα-μήνα / Από-έως past them', () => {
		expect(tillReportUnitOf(tillReportSpanOf('week', TODAY))).toBe('day');
		expect(tillReportUnitOf(tillReportSpanOf('month', TODAY))).toBe('day');
		expect(tillReportUnitOf(tillReportSpanOf('year', TODAY))).toBe('month');
		expect(tillReportUnitOf(tillReportSpanOf('months', TODAY))).toBe('month');
		expect(tillReportUnitOf(span('range', '2026-08-15', TODAY))).toBe('day');
		expect(tillReportUnitOf(span('range', '2026-08-14', TODAY))).toBe('month');
	});
});

describe('🔴 D-W64-87 · the comparison — ONE table, the application’s rows (card w64-w8)', () => {
	// The same rows as the application's (card w64-a8): today, yesterday, each weekday with its article, this week and an
	// old one, this month and a 31st against a month of 30, an old month, this year and an old one, «Μήνα-μήνα» reaching
	// this month or not, one month, and «Από-έως».
	// Rewritten by D-W64-87 «Διόρθωση 16/12» (w64-w8b Ε1, both platforms): the two weeks' days after a comma (before: in a
	// parenthesis, so the line read «… (2–7 Νοεμβρίου) (252,00 €)»).
	it.each([
		[
			'σήμερα (Σάββατο)',
			span('today', TODAY, TODAY),
			TODAY,
			['2026-11-07', '2026-11-07'],
			'το προηγούμενο Σάββατο'
		],
		[
			'χθες (Παρασκευή)',
			span('today', '2026-11-13', '2026-11-13'),
			TODAY,
			['2026-11-06', '2026-11-06'],
			'την προηγούμενη Παρασκευή'
		],
		[
			'Δευτέρα',
			span('today', '2026-11-09', '2026-11-09'),
			TODAY,
			['2026-11-02', '2026-11-02'],
			'την προηγούμενη Δευτέρα'
		],
		[
			'Τρίτη',
			span('today', '2026-11-10', '2026-11-10'),
			TODAY,
			['2026-11-03', '2026-11-03'],
			'την προηγούμενη Τρίτη'
		],
		[
			'Τετάρτη',
			span('today', '2026-11-11', '2026-11-11'),
			TODAY,
			['2026-11-04', '2026-11-04'],
			'την προηγούμενη Τετάρτη'
		],
		[
			'Πέμπτη',
			span('today', '2026-11-12', '2026-11-12'),
			TODAY,
			['2026-11-05', '2026-11-05'],
			'την προηγούμενη Πέμπτη'
		],
		[
			'Κυριακή',
			span('today', '2026-11-08', '2026-11-08'),
			TODAY,
			['2026-11-01', '2026-11-01'],
			'την προηγούμενη Κυριακή'
		],
		[
			'αυτή η εβδομάδα',
			tillReportSpanOf('week', TODAY),
			TODAY,
			['2026-11-02', '2026-11-07'],
			'τις ίδιες ημέρες της προηγούμενης εβδομάδας, 2–7 Νοεμβρίου'
		],
		[
			'παλιά εβδομάδα',
			tillReportSpanOf('week', '2026-11-02'),
			TODAY,
			['2026-10-26', '2026-11-01'],
			'την προηγούμενη εβδομάδα, 26 Οκτωβρίου – 1 Νοεμβρίου'
		],
		[
			'αυτός ο μήνας',
			tillReportSpanOf('month', TODAY),
			TODAY,
			['2026-10-01', '2026-10-14'],
			'1–14 Οκτωβρίου'
		],
		[
			'μήνας με 31 ⇒ μήνας 30',
			tillReportSpanOf('month', '2026-12-31'),
			'2026-12-31',
			['2026-11-01', '2026-11-30'],
			'1–30 Νοεμβρίου'
		],
		[
			'παλιός μήνας',
			tillReportSpanOf('month', '2026-10-01'),
			TODAY,
			['2026-09-01', '2026-09-30'],
			'τον Σεπτέμβριο'
		],
		[
			'Ιανουάριος ⇒ ο Δεκέμβριος του έτους πριν',
			tillReportSpanOf('month', '2026-01-01'),
			TODAY,
			['2025-12-01', '2025-12-31'],
			'τον Δεκέμβριο 2025'
		],
		[
			'αυτό το έτος',
			tillReportSpanOf('year', TODAY),
			TODAY,
			['2025-01-01', '2025-11-14'],
			'το 2025 έως 14 Νοεμβρίου'
		],
		['παλιό έτος', tillReportSpanOf('year', '2025-01-01'), TODAY, null, null],
		[
			'μήνα-μήνα έως σήμερα',
			tillReportSpanOf('months', TODAY),
			TODAY,
			['2025-07-01', '2025-11-14'],
			'Ιούλιο – 14 Νοεμβρίου 2025'
		],
		[
			'μήνα-μήνα παλιοί',
			span('months', '2026-07-01', '2026-09-30'),
			TODAY,
			['2025-07-01', '2025-09-30'],
			'Ιούλιο – Σεπτέμβριο 2025'
		],
		[
			'ένας μήνας',
			span('months', '2026-07-01', '2026-07-31'),
			TODAY,
			['2025-07-01', '2025-07-31'],
			'τον Ιούλιο 2025'
		],
		['από-έως', span('range', '2026-11-12', '2026-11-13'), TODAY, null, null]
	] as const)('🔴 D-W64-87 · %s', (_row, value, today, compared, text) => {
		const compare = tillReportCompareSpan(value, today);
		expect(compare ? [compare.from, compare.to] : null).toEqual(compared);
		expect(tillReportCompareWords(value, today, 'el')).toBe(text);
		// The server is asked for the same period (D-W64-81: `compareFrom` / `compareTo`, both or none).
		expect(tillReportQueryOf(value, today, null).compare).toEqual(
			compared ? { from: compared[0], to: compared[1] } : null
		);
	});

	it('🔴 D-W64-87 (negative, the prototype corrected): a weekday is never «το προηγούμενο» but Saturday; the English says «last …»', () => {
		for (const day of [
			'2026-11-09',
			'2026-11-10',
			'2026-11-11',
			'2026-11-12',
			'2026-11-13',
			'2026-11-08'
		]) {
			expect(tillReportCompareWords(span('today', day, day), TODAY, 'el')).toMatch(
				/^την προηγούμενη /u
			);
		}
		expect(tillReportCompareWords(span('today', TODAY, TODAY), TODAY, 'en')).toBe('last Saturday');
	});

	it('🔴 D-W64-87 «Διόρθωση 16/12» (w64-w8b Ε1, negative): a week’s line holds ONE parenthesis, the amount’s — «…, 2–7 Νοεμβρίου (252,00 €)», never «(2–7 Νοεμβρίου) (252,00 €)»', () => {
		for (const [value, tail] of [
			[
				tillReportSpanOf('week', TODAY),
				'τις ίδιες ημέρες της προηγούμενης εβδομάδας, 2–7 Νοεμβρίου (252,00 €)'
			],
			[
				tillReportSpanOf('week', '2026-11-02'),
				'την προηγούμενη εβδομάδα, 26 Οκτωβρίου – 1 Νοεμβρίου (252,00 €)'
			]
		] as const) {
			const line = words(
				tillReportTotal(
					report({
						comparison: { from: '2026-11-02', to: '2026-11-07', documents: 3, salesInCents: 25200 }
					}),
					value,
					TODAY,
					'el'
				).compare
			);
			expect(line.endsWith(tail)).toBe(true);
			expect(line.match(/\(/gu)).toHaveLength(1);
		}
	});

	it('🔴 D-W64-87: the line only when the period compared took something — a rounded percentage, «+», «−» or none', () => {
		const month = tillReportSpanOf('month', TODAY);
		expect(words(tillReportTotal(report(), month, TODAY, 'el').compare)).toBe(
			'0 % σε σχέση με 1–14 Οκτωβρίου (4.130,00 €)'
		);
		const year = tillReportSpanOf('year', TODAY);
		const more = report({
			sales: { documents: 1132, receipts: 1132, invoices: 0, totalInCents: 7834000 },
			comparison: { from: '2025-01-01', to: '2025-11-14', documents: 1000, salesInCents: 7120000 }
		});
		expect(words(tillReportTotal(more, year, TODAY, 'el').compare)).toBe(
			'+10 % σε σχέση με το 2025 έως 14 Νοεμβρίου (71.200,00 €)'
		);
		const today = span('today', TODAY, TODAY);
		const less = report({
			sales: { documents: 7, receipts: 7, invoices: 0, totalInCents: 34000 },
			comparison: { from: '2026-11-07', to: '2026-11-07', documents: 5, salesInCents: 36000 }
		});
		expect(words(tillReportTotal(less, today, TODAY, 'el').compare)).toBe(
			'−6 % σε σχέση με το προηγούμενο Σάββατο (360,00 €)'
		);
		expect(
			tillReportTotal(
				report({
					comparison: { from: '2026-10-01', to: '2026-10-14', documents: 0, salesInCents: 0 }
				}),
				month,
				TODAY,
				'el'
			).compare
		).toBeNull();
		expect(tillReportTotal(report({ comparison: null }), month, TODAY, 'el').compare).toBeNull();
	});
});

describe('🔴 D-W64-88 · the total, the chart and the breakdowns (card w64-w8)', () => {
	it('🔴 D-W64-88: «Εισπράξεις», «61 αποδείξεις · 1 πιστωτικό −60,00 € · καθαρά 4.060,00 €», or «· κανένα πιστωτικό»; invoices with 138’s words', () => {
		const month = tillReportSpanOf('month', TODAY);
		const total = tillReportTotal(report(), month, TODAY, 'el');
		expect(words(total.amount)).toBe('4.120,00 €');
		// Rewritten by w64-w8b Ε4 (live check 16/12): the credit note with the minus sign (U+2212), the application's and the
		// prototype's (before: `Intl`'s hyphen).
		expect(words(total.line)).toBe('61 αποδείξεις · 1 πιστωτικό −60,00 € · καθαρά 4.060,00 €');
		expect(
			tillReportTotal(report({ credits: { documents: 0, totalInCents: 0 } }), month, TODAY, 'el')
				.line
		).toBe('61 αποδείξεις · κανένα πιστωτικό');
		expect(
			words(
				tillReportTotal(
					report({
						sales: { documents: 63, receipts: 61, invoices: 2, totalInCents: 412000 },
						credits: { documents: 2, totalInCents: 12000 }
					}),
					month,
					TODAY,
					'el'
				).line
			)
		).toBe('61 αποδείξεις · 2 τιμολόγια · 2 πιστωτικά −120,00 € · καθαρά 4.000,00 €');
		// A net below zero (credit notes past the sales) takes the same sign.
		expect(
			words(
				tillReportTotal(
					report({
						sales: { documents: 1, receipts: 1, invoices: 0, totalInCents: 4000 },
						credits: { documents: 1, totalInCents: 6000 }
					}),
					month,
					TODAY,
					'el'
				).line
			)
		).toBe('1 απόδειξη · 1 πιστωτικό −60,00 € · καθαρά −20,00 €');
		expect(tillReportIsEmpty(report())).toBe(false);
		expect(
			tillReportIsEmpty(
				report({
					sales: { documents: 0, receipts: 0, invoices: 0, totalInCents: 0 },
					credits: { documents: 0, totalInCents: 0 }
				})
			)
		).toBe(true);
		// A credit note alone is no «Καμία είσπραξη».
		expect(
			tillReportIsEmpty(
				report({
					sales: { documents: 0, receipts: 0, invoices: 0, totalInCents: 0 },
					credits: { documents: 1, totalInCents: 6000 }
				})
			)
		).toBe(false);
	});

	it('🔴 D-W64-88: a bar per day — today’s the current one with its figure, a day after today a word without a bar; «{ποσό} · {ημέρα} · {ν} αποδείξεις»; «Η καλύτερη ημέρα»', () => {
		const bars = tillReportBars(report(), tillReportSpanOf('month', TODAY), TODAY, 'el');
		expect(bars).toHaveLength(30);
		const current = bars.filter((bar) => bar.current);
		expect(current.map((bar) => [bar.key, words(bar.cap)])).toEqual([['2026-11-14', '340 €']]);
		expect(words(bars[13].label)).toBe('Σάββατο 14 Νοεμβρίου · 7 αποδείξεις: 340,00 €');
		expect(bars[4].tip).toBe('Πέμπτη 5 Νοεμβρίου · 7 αποδείξεις');
		expect(bars[14].amountInCents).toBeNull();
		expect(bars.slice(14).every((bar) => bar.amountInCents === null)).toBe(true);
		expect(bars.map((bar) => bar.axis).filter(Boolean)).toEqual([
			'1',
			'5',
			'10',
			'15',
			'20',
			'25',
			'30'
		]);
		expect(words(tillReportBest(bars, 'day', 'el'))).toBe(
			'Η καλύτερη ημέρα: Πέμπτη 5 Νοεμβρίου · 600,00 €'
		);
		const week = tillReportBars(
			report({ series: report().series.slice(8, 15) }),
			tillReportSpanOf('week', TODAY),
			TODAY,
			'el'
		);
		expect(week.map((bar) => bar.axis)).toEqual(['Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα', 'Κυ']);
		const year = tillReportBars(
			report({
				unit: 'month',
				series: Array.from({ length: 12 }, (_, index) => ({
					unit: `2026-${String(index + 1).padStart(2, '0')}`,
					documents: 100,
					salesInCents: index === 9 ? 931000 : 700000,
					creditsInCents: 0
				}))
			}),
			tillReportSpanOf('year', TODAY),
			TODAY,
			'el'
		);
		expect(year.map((bar) => bar.axis)).toEqual([
			'Ιαν',
			'Φεβ',
			'Μαρ',
			'Απρ',
			'Μαΐ',
			'Ιουν',
			'Ιουλ',
			'Αυγ',
			'Σεπ',
			'Οκτ',
			'Νοε',
			'Δεκ'
		]);
		expect(year[10].current).toBe(true);
		expect(year[11].amountInCents).toBeNull();
		expect(words(tillReportBest(year, 'month', 'el'))).toBe(
			'Ο καλύτερος μήνας: Οκτώβριος 2026 · 9.310,00 €'
		);
		expect(tillReportBest([], 'day', 'el')).toBeNull();
	});

	it('🔴 D-W64-88 (`docs.js` `chart`): four lines of 50, 100, 200, 250, 500, 1.000 … €; a bar’s top corners round, none for nothing; every unit its whole slot', () => {
		expect([0, 18000, 60000, 80001, 931000, 2_000_000].map(tillReportAxisStep)).toEqual([
			50, 50, 200, 250, 2500, 5000
		]);
		const bars = tillReportBars(report(), tillReportSpanOf('month', TODAY), TODAY, 'el');
		const chart = tillReportChart(bars, 672, 'el');
		expect(chart.grid.map((line) => line.label)).toEqual(['0', '200', '400', '600', '800']);
		expect(chart.shapes).toHaveLength(30);
		expect(chart.shapes[4].path).toMatch(/^M[\d.]+ [\d.]+V[\d.]+Q/u);
		expect(chart.shapes[0].path).toBeNull();
		expect(chart.shapes[20].path).toBeNull();
		const slots = chart.shapes.map((shape) => shape.slotWidth);
		expect(new Set(slots).size).toBe(1);
		expect(chart.shapes[29].slotX + slots[0]).toBeCloseTo(672);
	});

	it('🔴 D-W64-88 · D-W64-1H: «Τρόποι πληρωμής» — the four of 130’s «Πληρωμή» (IRIS one row with IRIS from afar), the largest first, «{ν} αποδείξεις»; any other way by its own name', () => {
		const rows = tillReportWays(report(), 'el');
		expect(rows.map((row) => [row.label, row.detail, words(row.amount)])).toEqual([
			['Κάρτα', '34 αποδείξεις', '2.280,00 €'],
			['Μετρητά', '19 αποδείξεις', '1.180,00 €'],
			['IRIS', '6 αποδείξεις', '420,00 €'],
			['Κατάθεση σε λογαριασμό', '2 αποδείξεις', '240,00 €']
		]);
		expect(rows[0].share).toBe(1);
		expect(
			tillReportWays(
				report({ ways: [{ method: 'web-banking', documents: 1, totalInCents: 5000 }] }),
				'el'
			).map((row) => row.label)
		).toEqual(['Web banking']);
	});

	it('🔴 D-W64-88: «ΦΠΑ» — exemption 7 «Απαλλαγή ΦΠΑ» / «Άρθρο 22 · ιατρικές υπηρεσίες», another its label, a rate «ΦΠΑ 24 %» / its items; «Καθαρό … · ΦΠΑ …» and the total', () => {
		expect(
			tillReportVat(report(), 'el').map((row) => [
				row.title,
				row.detail,
				words(row.numbers),
				words(row.total)
			])
		).toEqual([
			[
				'Απαλλαγή ΦΠΑ',
				'Άρθρο 22 · ιατρικές υπηρεσίες',
				'Καθαρό 3.920,00 € · ΦΠΑ 0,00 €',
				'3.920,00 €'
			],
			['ΦΠΑ 24 %', 'Ιατρική βεβαίωση', 'Καθαρό 161,29 € · ΦΠΑ 38,71 €', '200,00 €'],
			[
				'Απαλλαγή ΦΠΑ',
				'Χωρίς ΦΠΑ - άρθρο 3 του Κώδικα ΦΠΑ',
				'Καθαρό 10,00 € · ΦΠΑ 0,00 €',
				'10,00 €'
			]
		]);
	});

	it('🔴 D-W64-88: «Είδη και υπηρεσίες» — the largest four, «Όλα τα είδη (6)» / «Λιγότερα», «{ν} φορές»; four or fewer without a button', () => {
		const four = tillReportItems(report(), false, 'el');
		expect(four.rows.map((row) => [row.label, row.detail])).toEqual([
			['Επίσκεψη', '30 φορές'],
			['Επανέλεγχος', '20 φορές'],
			['Triplex καρδιάς', '8 φορές'],
			['Ηλεκτροκαρδιογράφημα', '16 φορές']
		]);
		expect(four.more).toBe('Όλα τα είδη (6)');
		const all = tillReportItems(report(), true, 'el');
		expect(all.rows).toHaveLength(6);
		expect(all.rows[5].detail).toBe('1 φορά');
		expect(all.more).toBe('Λιγότερα');
		expect(
			tillReportItems(report({ items: report().items.slice(0, 4) }), false, 'el').more
		).toBeNull();
	});

	it('🔴 D-W64-88 · D-W64-89: «Ιατρεία» by the doctor’s streets (an office he no longer has left out); «Από ραντεβού» only when the server gives it (Β: none)', () => {
		const places = [
			{ id: A, title: 'Κηφισιάς 120', town: 'Αθήνα', address: '' },
			{ id: B, title: 'Πατησίων 45', town: 'Αθήνα', address: '' }
		];
		expect(tillReportOffices(report(), places, 'el').map((row) => [row.label, row.detail])).toEqual(
			[
				['Κηφισιάς 120', '44 αποδείξεις'],
				['Πατησίων 45', '17 αποδείξεις']
			]
		);
		expect(tillReportOffices(report(), places.slice(0, 1), 'el')).toHaveLength(1);
		expect(
			tillReportAppointments(report(), 'el')?.map((row) => [
				row.label,
				row.detail,
				words(row.amount)
			])
		).toEqual([
			['Από ραντεβού', '48 αποδείξεις', '3.210,00 €'],
			['Χωρίς ραντεβού', '13 αποδείξεις', '910,00 €']
		]);
		expect(tillReportAppointments(report({ appointments: null }), 'el')).toBeNull();
	});
});

describe('🔴 D-W64-89 · D-W64-86 · the kinds and the address (card w64-w8)', () => {
	// 🔴 D-W64-89 (table, U-324): «Ραντεβού χωρίς απόδειξη» on today / this week / this month only, with a licence that has not
	// ended (Δ never), and only with something to show.
	it.each([
		['Γ σήμερα', tillReportSpanOf('today', TODAY), false, 3, true],
		['Γ αυτή η εβδομάδα', tillReportSpanOf('week', TODAY), false, 3, true],
		['Γ αυτός ο μήνας', tillReportSpanOf('month', TODAY), false, 3, true],
		['Γ χθες', span('today', '2026-11-13', '2026-11-13'), false, 3, false],
		['Γ έτος', tillReportSpanOf('year', TODAY), false, 3, false],
		['Γ μήνα-μήνα', tillReportSpanOf('months', TODAY), false, 3, false],
		['Γ από-έως', tillReportSpanOf('range', TODAY), false, 3, false],
		['Γ κανένα', tillReportSpanOf('month', TODAY), false, 0, false],
		['Δ αυτός ο μήνας', tillReportSpanOf('month', TODAY), true, 3, false]
	] as const)('🔴 D-W64-88 · D-W64-89 · %s', (_row, value, readOnly, count, shows) => {
		expect(tillReportShowsUnbilled(value, TODAY, readOnly, count)).toBe(shows);
	});

	it('🔴 D-W64-86 · D-W64-8A: the address opens its period — the weekly summary’s week, 130’s month / year / days; nothing named ⇒ «Μήνας» (96)', () => {
		const start = (period: string | null, from: string | null = null, to: string | null = null) =>
			tillReportStart({ period, from, to, officeId: null }, TODAY);
		expect(start(null)).toEqual(tillReportSpanOf('month', TODAY));
		expect(start('week', '2026-11-02', '2026-11-08')).toEqual(
			span('week', '2026-11-02', '2026-11-08')
		);
		// 130's «Αυτή την εβδομάδα» passes Monday to today: the whole week opens.
		expect(start('week', '2026-11-09', TODAY)).toEqual(span('week', '2026-11-09', '2026-11-15'));
		expect(start('month', '2026-10-01', '2026-10-31')).toEqual(
			span('month', '2026-10-01', '2026-10-31')
		);
		expect(start('year', '2025-01-01', '2025-12-31')).toEqual(
			span('year', '2025-01-01', '2025-12-31')
		);
		expect(start('range', '2026-11-13', '2026-11-12')).toEqual(
			span('range', '2026-11-12', '2026-11-13')
		);
		expect(start('months', '2026-07-01', '2026-09-30')).toEqual(
			span('months', '2026-07-01', '2026-09-30')
		);
		expect(start('today', '2026-11-10')).toEqual(span('today', '2026-11-10', '2026-11-10'));
	});

	it('🔴 D-W64-86 · U-65.6 (negative): an unknown word, a day the calendar lacks, a day after today, a range past ten years, months before the two years — each the page’s own choice', () => {
		const start = (period: string | null, from: string | null = null, to: string | null = null) =>
			tillReportStart({ period, from, to, officeId: null }, TODAY);
		expect(start('decade', '2026-11-01')).toEqual(span('month', '2026-11-01', '2026-11-30'));
		expect(start('week', '2026-02-31')).toEqual(tillReportSpanOf('week', TODAY));
		expect(start('week', '2026-12-01')).toEqual(tillReportSpanOf('week', TODAY));
		expect(start('range', '2010-01-01', '2026-12-31')).toEqual(span('range', '2016-11-07', TODAY));
		expect(start('months', '2020-01-01', '2026-12-31')).toEqual(
			span('months', '2024-01-01', '2026-11-30')
		);
	});

	it('🔴 D-W64-86 (`docs.js` `band`): 130’s «Αναφορές» passes its period, its days and its office; none for «Σήμερα» and «Όλες οι ημέρες»', () => {
		expect(tillReportAddressOfDocuments('week', { from: '2026-11-09', to: TODAY }, A)).toEqual({
			period: 'week',
			from: '2026-11-09',
			to: TODAY,
			officeId: A
		});
		expect(tillReportAddressOfDocuments('today', { from: TODAY, to: TODAY }, null)).toBeNull();
		expect(tillReportAddressOfDocuments('all', null, null)).toBeNull();
	});

	it('🔴 D-W64-87 (`docs.js` `repSheet`): «Μήνα-μήνα» offers this year and the two before it up to this month, the newest first; «έως» before «από» is no period', () => {
		const months = tillReportMonthChoices(TODAY, 'el');
		expect(months[0]).toEqual({ value: '2026-11', label: 'Νοέμβριος 2026' });
		expect(months.at(-1)).toEqual({ value: '2024-01', label: 'Ιανουάριος 2024' });
		expect(months).toHaveLength(35);
		expect(tillReportMonthsSpan('2026-07', '2026-11')).toEqual(
			span('months', '2026-07-01', '2026-11-30')
		);
		expect(tillReportMonthsSpan('2026-11', '2026-07')).toBeNull();
		expect(tillReportRangeSpan('2026-11-12', '2026-11-13')).toEqual(
			span('range', '2026-11-12', '2026-11-13')
		);
		expect(tillReportRangeSpan('2026-11-13', '2026-11-12')).toBeNull();
		expect(tillReportRangeSpan('2026-02-31', '2026-03-01')).toBeNull();
	});
});
