import { describe, expect, it } from 'vitest';
import type { TillExportPreview, TillExportSend } from '$modules/till/api/accountant-export';
import type { TillReport } from '$modules/till/api/reports';
import {
	TILL_EXPORT_KINDS,
	tillExportAddressOfMonth,
	tillExportAddressOfReport,
	tillExportAddressOfSend,
	tillExportConfirmLead,
	tillExportDefault,
	tillExportDoneLine,
	tillExportEmailLead,
	tillExportEmailProblem,
	tillExportFailure,
	tillExportFailureNote,
	tillExportHeading,
	tillExportIsEmpty,
	tillExportKindOf,
	tillExportNoteOf,
	tillExportNotePlaceholder,
	tillExportPdfName,
	tillExportPending,
	tillExportPeriodOf,
	tillExportPeriods,
	tillExportRows,
	tillExportSalesCount,
	tillExportSendRows,
	tillExportStart,
	tillExportSummaryLine,
	tillExportSummarySpan
} from './index';

/*
 * 🔴 Wave 6.4 · screen 138 «Εξαγωγή για τον λογιστή» (card w64-w9; D-W64-91 … 97): the page's rules, pure. Today is the
 * prototype's day, Saturday 14 November 2026 (Athens); every amount, id and address is made up (`example.test`).
 */

const TODAY = '2026-11-14';
const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
const flat = (text: string) => text.replace(/\s+/gu, ' ');
const none = { period: null, from: null, to: null, officeId: null };

/** 137's summary by month: the months that took something (documents, sales in cents). */
function report(months: Record<string, [number, number]>): TillReport {
	return {
		from: '2025-01-01',
		to: TODAY,
		unit: 'month',
		sales: { documents: 0, receipts: 0, invoices: 0, totalInCents: 0 },
		credits: { documents: 0, totalInCents: 0 },
		series: Object.entries(months).map(([unit, [documents, salesInCents]]) => ({
			unit,
			documents,
			salesInCents,
			creditsInCents: 0
		})),
		ways: [],
		vat: [],
		items: [],
		offices: [],
		appointments: null,
		comparison: null
	};
}

const send = (change: Partial<TillExportSend> = {}): TillExportSend => ({
	id: '0199a0d0-0000-7000-8000-000000000501',
	from: '2026-10-01',
	to: '2026-10-31',
	officeId: null,
	trigger: 'AUTO',
	status: 'SENT',
	recipientMasked: 'g***s@logistirio-p.example.test',
	documents: 147,
	sentAt: '2026-11-02T06:00:00.000Z',
	settledAt: '2026-11-02T06:01:00.000Z',
	...change
});

const preview = (change: Partial<TillExportPreview> = {}): TillExportPreview => ({
	from: '2026-10-01',
	to: '2026-10-31',
	officeId: null,
	receipts: 147,
	invoices: 3,
	credits: 2,
	takingsInCents: 931000,
	pending: { rejected: 0, awaitingTransmission: 0 },
	sentAt: null,
	...change
});

describe('🔴 D-W64-96 · the periods of 138 (card w64-w9)', () => {
	it('🔴 D-W64-96 (`docs.js` `expRows`): «Μήνας» the current month and the five before it, fourteen with «Παλαιότεροι μήνες»; «Τρίμηνο» the current and four; «Έτος» the current and one — the current one up to today', () => {
		expect(TILL_EXPORT_KINDS).toEqual(['month', 'quarter', 'year']);
		const months = tillExportPeriods('month', TODAY);
		expect(months.map((period) => period.key)).toEqual([
			'2026-11',
			'2026-10',
			'2026-09',
			'2026-08',
			'2026-07',
			'2026-06'
		]);
		expect(months[0]).toEqual({
			kind: 'month',
			key: '2026-11',
			from: '2026-11-01',
			to: '2026-11-14',
			current: true
		});
		expect(months[1]).toEqual({
			kind: 'month',
			key: '2026-10',
			from: '2026-10-01',
			to: '2026-10-31',
			current: false
		});
		const more = tillExportPeriods('month', TODAY, true);
		expect(more).toHaveLength(14);
		expect(more.at(-1)?.key).toBe('2025-10');
		expect(
			tillExportPeriods('quarter', TODAY).map((period) => [period.key, period.from, period.to])
		).toEqual([
			['2026-Q4', '2026-10-01', '2026-11-14'],
			['2026-Q3', '2026-07-01', '2026-09-30'],
			['2026-Q2', '2026-04-01', '2026-06-30'],
			['2026-Q1', '2026-01-01', '2026-03-31'],
			['2025-Q4', '2025-10-01', '2025-12-31']
		]);
		expect(
			tillExportPeriods('year', TODAY).map((period) => [period.key, period.from, period.to])
		).toEqual([
			['2026', '2026-01-01', '2026-11-14'],
			['2025', '2025-01-01', '2025-12-31']
		]);
		// January: the months reach into the year before (February has its 28 days).
		expect(tillExportPeriods('month', '2027-01-05').map((period) => period.key)).toEqual([
			'2027-01',
			'2026-12',
			'2026-11',
			'2026-10',
			'2026-09',
			'2026-08'
		]);
		expect(tillExportPeriodOf('month', '2027-02', '2027-03-10').to).toBe('2027-02-28');
	});

	it('🔴 D-W64-96 (`docs.js` `expNew`, `z-xt`): each kind opens on the previous whole one — October, the third quarter, 2025; a key none of the rows is the kind’s own', () => {
		expect(tillExportDefault('month', TODAY).key).toBe('2026-10');
		expect(tillExportDefault('quarter', TODAY).key).toBe('2026-Q3');
		expect(tillExportDefault('year', TODAY).key).toBe('2025');
		expect(tillExportPeriodOf('month', '2026-02', TODAY).key).toBe('2026-02');
		expect(tillExportPeriodOf('month', '2024-01', TODAY).key).toBe('2026-10');
		expect(tillExportPeriodOf('quarter', '2026-Q9', TODAY).key).toBe('2026-Q3');
	});

	it('🔴 D-W64-91 · D-W64-96 (the server’s `readErpAccountantExportPeriodKind`): a month, a quarter or a year from its first day up to its last day or an earlier one; any other run of days is none', () => {
		expect(
			[
				['2026-10-01', '2026-10-31'],
				['2026-11-01', '2026-11-14'],
				['2026-07-01', '2026-09-30'],
				['2026-10-01', '2026-11-14'],
				['2026-01-01', '2026-12-31'],
				['2026-01-01', '2026-11-14'],
				['2026-01-01', '2026-02-16'],
				['2026-02-01', '2026-04-30'],
				['2026-10-02', '2026-10-31'],
				['2025-12-01', '2026-01-31'],
				['2026-10-31', '2026-10-01'],
				['2026-02-30', '2026-03-31'],
				['2026-10', '2026-10-31']
			].map(([from, to]) => tillExportKindOf(from, to))
		).toEqual([
			'month',
			'month',
			'quarter',
			'quarter',
			'year',
			'year',
			'quarter',
			null,
			null,
			null,
			null,
			null,
			null
		]);
	});

	it('🔴 D-W64-96 · D-W64-93: the address opens its period — 137’s month, 136’s month / quarter / year, a whole period written as `range`, an older month with the fourteen', () => {
		expect(
			tillExportStart({ ...none, period: 'month', from: '2026-10-01', to: '2026-10-31' }, TODAY)
		).toEqual({ kind: 'month', key: '2026-10', more: false });
		expect(tillExportStart({ ...none, period: 'month', from: '2026-11-01' }, TODAY)).toEqual({
			kind: 'month',
			key: '2026-11',
			more: false
		});
		expect(tillExportStart({ ...none, period: 'month', from: '2026-02-01' }, TODAY)).toEqual({
			kind: 'month',
			key: '2026-02',
			more: true
		});
		expect(
			tillExportStart({ ...none, period: 'quarter', from: '2026-07-01', to: '2026-09-30' }, TODAY)
		).toEqual({ kind: 'quarter', key: '2026-Q3', more: false });
		expect(tillExportStart({ ...none, period: 'year', from: '2025-01-01' }, TODAY)).toEqual({
			kind: 'year',
			key: '2025',
			more: false
		});
		expect(
			tillExportStart({ ...none, period: 'range', from: '2026-07-01', to: '2026-09-30' }, TODAY)
		).toEqual({ kind: 'quarter', key: '2026-Q3', more: false });
		expect(tillExportStart({ ...none, from: '2026-11-01', to: '2026-11-14' }, TODAY)).toEqual({
			kind: 'month',
			key: '2026-11',
			more: false
		});
	});

	it('🔴 D-W64-96 · U-65.6 (negative): an address of nothing the page offers opens the previous whole month — no day, a day after today, a run of days, a month or a year past the rows, a word of another shape', () => {
		const fallback = { kind: 'month', key: '2026-10', more: false };
		for (const address of [
			none,
			{ ...none, period: 'month' },
			{ ...none, period: 'month', from: '2026-12-01' },
			{ ...none, period: 'range', from: '2026-10-03', to: '2026-10-20' },
			{ ...none, period: 'month', from: '2025-09-01' },
			{ ...none, period: 'year', from: '2024-01-01' },
			{ ...none, period: 'week', from: '2026-11-09', to: '2026-11-15' },
			{ ...none, period: 'month', from: '2026-02-30' }
		]) {
			expect(tillExportStart(address, TODAY), JSON.stringify(address)).toEqual(fallback);
		}
	});

	it('🔴 D-W64-95 (ONE summary of 137 for every row): by month, from the earliest month a row may show (the year before, the fourteen months) up to today', () => {
		expect(tillExportSummarySpan(TODAY)).toEqual({ from: '2025-01-01', to: TODAY });
		// In January the fourteen months reach past the year before.
		expect(tillExportSummarySpan('2027-01-05')).toEqual({ from: '2025-12-01', to: '2027-01-05' });
	});
});

describe('🔴 D-W64-95 · D-W64-96 · the words of 138 (card w64-w9)', () => {
	it('🔴 D-W64-95 · D-W64-96 (`docs.js` `row`): the rows from the summary by month, summed here — «{ν} αποδείξεις · {ποσό}», «· έως σήμερα», «· Στάλθηκε στις 2 Νοεμβρίου» from the history (a SENT of this period and office alone), «Καμία απόδειξη»', () => {
		const months = report({
			'2026-11': [61, 412000],
			'2026-10': [147, 931000],
			'2026-09': [125, 814000],
			'2026-07': [86, 562000],
			'2026-06': [1, 4000]
		});
		const sends = [
			send(),
			send({
				id: '0199a0d0-0000-7000-8000-000000000502',
				from: '2026-09-01',
				to: '2026-09-30',
				officeId: OFFICE
			}),
			send({
				id: '0199a0d0-0000-7000-8000-000000000503',
				from: '2026-07-01',
				to: '2026-07-31',
				status: 'FAILED'
			})
		];
		const rows = tillExportRows(
			tillExportPeriods('month', TODAY),
			months,
			sends,
			null,
			TODAY,
			'el'
		);
		expect(rows.map((row) => [row.key, row.label, flat(row.note)])).toEqual([
			['2026-11', 'Νοέμβριος 2026', '61 αποδείξεις · 4.120,00 € · έως σήμερα'],
			['2026-10', 'Οκτώβριος 2026', '147 αποδείξεις · 9.310,00 € · Στάλθηκε στις 2 Νοεμβρίου'],
			['2026-09', 'Σεπτέμβριος 2026', '125 αποδείξεις · 8.140,00 €'],
			['2026-08', 'Αύγουστος 2026', 'Καμία απόδειξη'],
			['2026-07', 'Ιούλιος 2026', '86 αποδείξεις · 5.620,00 €'],
			['2026-06', 'Ιούνιος 2026', '1 απόδειξη · 40,00 €']
		]);
		// The office of the send: its own office’s row says it.
		expect(
			flat(
				tillExportRows(tillExportPeriods('month', TODAY), months, sends, OFFICE, TODAY, 'el')[2]
					.note
			)
		).toBe('125 αποδείξεις · 8.140,00 € · Στάλθηκε στις 2 Νοεμβρίου');
		const quarters = tillExportRows(
			tillExportPeriods('quarter', TODAY),
			months,
			[],
			null,
			TODAY,
			'el'
		);
		expect(quarters.slice(0, 2).map((row) => [row.label, flat(row.note)])).toEqual([
			['Δ΄ τρίμηνο 2026', '208 αποδείξεις · 13.430,00 € · έως σήμερα'],
			['Γ΄ τρίμηνο 2026', '211 αποδείξεις · 13.760,00 €']
		]);
		expect(
			tillExportRows(tillExportPeriods('year', TODAY), months, [], null, TODAY, 'en').map((row) => [
				row.label,
				flat(row.note)
			])
		).toEqual([
			['2026', '420 receipts · €27,230.00 · up to today'],
			['2025', 'No receipt']
		]);
	});

	it('🔴 D-W64-95 · D-W64-96 (`docs.js` `.z-xhd`, `.z-xsum`): «Τι θα πάρει» — the period with its days (the current «(έως σήμερα)»), its three counts each in its own number and the takings; «Καμία απόδειξη» with none of them', () => {
		const [current, october] = tillExportPeriods('month', TODAY);
		expect(tillExportHeading(october, 'el')).toBe('Οκτώβριος 2026 · 1–31 Οκτωβρίου');
		expect(tillExportHeading(current, 'el')).toBe('Νοέμβριος 2026 · 1–14 Νοεμβρίου (έως σήμερα)');
		expect(tillExportHeading(tillExportDefault('quarter', TODAY), 'el')).toBe(
			'Γ΄ τρίμηνο 2026 · Ιουλ – Σεπ'
		);
		expect(tillExportHeading(tillExportDefault('year', TODAY), 'el')).toBe(
			'2025 · Ιανουάριος – Δεκέμβριος'
		);
		expect(tillExportHeading(tillExportPeriods('year', TODAY)[0], 'el')).toBe(
			'2026 · Ιανουάριος – Δεκέμβριος (έως σήμερα)'
		);
		expect(flat(tillExportSummaryLine(preview(), 'el'))).toBe(
			'147 αποδείξεις · 3 τιμολόγια · 2 πιστωτικά · εισπράξεις 9.310,00 €'
		);
		expect(
			flat(
				tillExportSummaryLine(
					preview({ receipts: 1, invoices: 1, credits: 1, takingsInCents: 6000 }),
					'el'
				)
			)
		).toBe('1 απόδειξη · 1 τιμολόγιο · 1 πιστωτικό · εισπράξεις 60,00 €');
		// Rewritten by D-W64-9B (w64-w9b Ε2): no «0 τιμολόγια · 0 πιστωτικά» — those two only when there are some.
		expect(
			flat(tillExportSummaryLine(preview({ receipts: 1234, invoices: 0, credits: 0 }), 'el'))
		).toBe('1.234 αποδείξεις · εισπράξεις 9.310,00 €');
		expect(tillExportIsEmpty(preview({ receipts: 0, invoices: 0, credits: 0 }))).toBe(true);
		expect(tillExportIsEmpty(preview({ receipts: 0, invoices: 0, credits: 1 }))).toBe(false);
	});

	it('🔴 D-W64-96 (`docs.js` `expPage` `pend`): «3 αποδείξεις περιμένουν» — «2 δεν τις δέχτηκε η ΑΑΔΕ και 1 περιμένει διαβίβαση. Μπαίνουν στο PDF…», one alone in its own number, none when nothing waits', () => {
		expect(
			tillExportPending(preview({ pending: { rejected: 2, awaitingTransmission: 1 } }), 'el')
		).toEqual({
			title: '3 αποδείξεις περιμένουν',
			line: '2 δεν τις δέχτηκε η ΑΑΔΕ και 1 περιμένει διαβίβαση. Μπαίνουν στο PDF με την κατάστασή τους· καλύτερα να τις διορθώσετε πριν το στείλετε.'
		});
		expect(
			tillExportPending(preview({ pending: { rejected: 1, awaitingTransmission: 0 } }), 'el')
		).toEqual({
			title: '1 απόδειξη περιμένει',
			line: '1 δεν τη δέχτηκε η ΑΑΔΕ. Μπαίνει στο PDF με την κατάστασή της· καλύτερα να τη διορθώσετε πριν το στείλετε.'
		});
		expect(
			tillExportPending(preview({ pending: { rejected: 0, awaitingTransmission: 4 } }), 'el')?.line
		).toBe(
			'4 περιμένουν διαβίβαση. Μπαίνουν στο PDF με την κατάστασή τους· καλύτερα να τις διορθώσετε πριν το στείλετε.'
		);
		expect(tillExportPending(preview(), 'el')).toBeNull();
	});

	it('🔴 D-W64-93 (`docs.js` `expPage` `hist`): «Αποστολές» — the period, «2 Νοεμβρίου, 08:00 · αυτόματα», «σήμερα 15:10 · από εσάς», another year’s day with its year, a run of days by its days; «Δεν παραδόθηκε» for a FAILED one', () => {
		const rows = tillExportSendRows(
			[
				send({ sentAt: '2026-11-14T13:10:00.000Z', trigger: 'MANUAL' }),
				send({
					from: '2026-07-01',
					to: '2026-09-30',
					trigger: 'MANUAL',
					sentAt: '2026-10-05T08:42:00.000Z'
				}),
				send({
					from: '2026-08-01',
					to: '2026-08-31',
					status: 'FAILED',
					sentAt: '2026-09-02T05:00:00.000Z'
				}),
				send({ from: '2025-11-01', to: '2025-11-30', sentAt: '2025-12-02T06:00:00.000Z' }),
				send({
					from: '2026-11-12',
					to: '2026-11-13',
					trigger: 'MANUAL',
					sentAt: '2026-11-13T09:00:00.000Z'
				})
			],
			TODAY,
			'el'
		);
		expect(rows.map((row) => [row.title, row.line, row.failed])).toEqual([
			['Οκτώβριος 2026', 'σήμερα 15:10 · από εσάς', false],
			['Γ΄ τρίμηνο 2026', '5 Οκτωβρίου, 11:42 · από εσάς', false],
			['Αύγουστος 2026', '2 Σεπτεμβρίου, 08:00 · αυτόματα', true],
			['Νοέμβριος 2025', '2 Δεκεμβρίου 2025, 08:00 · αυτόματα', false],
			['12–13 Νοεμβρίου', '13 Νοεμβρίου, 11:00 · από εσάς', false]
		]);
	});

	it('🔴 D-W64-93 · D-W64-96 (`docs.js` `expPage` `failed`): «Δεν παραδόθηκε: Αύγουστος 2026» — the newest FAILED that was not sent again since (of the same period and office); none once it was', () => {
		const failed = send({
			id: '0199a0d0-0000-7000-8000-000000000503',
			from: '2026-08-01',
			to: '2026-08-31',
			status: 'FAILED',
			recipientMasked: 'd***s@palios-logistis.example.test'
		});
		const sends = [send(), send({ from: '2026-09-01', to: '2026-09-30' }), failed];
		expect(tillExportFailure(sends)).toBe(failed);
		expect(tillExportFailureNote(failed, 'el')).toEqual({
			title: 'Δεν παραδόθηκε: Αύγουστος 2026',
			line: 'Η διεύθυνση d***s@palios-logistis.example.test δεν υπάρχει πια. Αλλάξτε το email του λογιστή και στείλτε ξανά.'
		});
		// Sent again afterwards (newer, first): the note goes; another office’s send does not count.
		expect(
			tillExportFailure([send({ from: '2026-08-01', to: '2026-08-31' }), ...sends])
		).toBeNull();
		expect(
			tillExportFailure([
				send({ from: '2026-08-01', to: '2026-08-31', officeId: OFFICE }),
				...sends
			])
		).toBe(failed);
		expect(tillExportFailure([send()])).toBeNull();
	});

	it('🔴 D-W64-96 (`docs.js` `done`, `expSheet`): «Στάλθηκε στον λογιστή»’s line; the question’s lead; the accountant’s window — none yet, one, one with the automatic send', () => {
		expect(
			tillExportDoneLine(
				{
					from: '2026-10-01',
					to: '2026-10-31',
					sentAt: '2026-11-14T13:10:00.000Z',
					recipientMasked: 'g***s@logistirio-p.example.test'
				},
				TODAY,
				'el'
			)
		).toBe(
			'Οκτώβριος 2026 · σήμερα 15:10 · g***s@logistirio-p.example.test. Αν δεν παραδοθεί, θα το δείτε εδώ και θα σας ειδοποιήσουμε.'
		);
		// Rewritten by D-W64-9B (w64-w9b Ε1): the question counts the period's sales documents (144 receipts + 3 invoices).
		expect(
			tillExportConfirmLead(
				tillExportDefault('month', TODAY),
				preview({ receipts: 144, invoices: 3 }),
				'g***s@logistirio-p.example.test',
				'el'
			)
		).toBe(
			'Το PDF «Οκτώβριος 2026» (147 αποδείξεις) πηγαίνει στο g***s@logistirio-p.example.test.'
		);
		expect(tillExportEmailLead(null, false, 'el')).toBe(
			'Το δίνετε μία φορά· τα PDF πηγαίνουν εκεί, και το αλλάζετε όποτε θέλετε.'
		);
		expect(tillExportEmailLead('g***s@logistirio-p.example.test', true, 'el')).toBe(
			'Τώρα: g***s@logistirio-p.example.test. Τα επόμενα PDF πηγαίνουν στη νέα διεύθυνση, και η αυτόματη αποστολή συνεχίζει εκεί.'
		);
		expect(tillExportEmailLead('g***s@logistirio-p.example.test', false, 'el')).toBe(
			'Τώρα: g***s@logistirio-p.example.test. Τα επόμενα PDF πηγαίνουν στη νέα διεύθυνση.'
		);
		expect(tillExportPdfName(tillExportDefault('month', TODAY), 'el')).toBe(
			'Εξαγωγή Οκτώβριος 2026.pdf'
		);
		expect(tillExportPdfName(tillExportDefault('quarter', TODAY), 'en')).toBe('Export Q3 2026.pdf');
		// The note's example (the application's rule): a month in the accusative, a quarter or a year by its name.
		expect(tillExportNotePlaceholder(tillExportDefault('month', TODAY), 'el')).toBe(
			'π.χ. Καλημέρα, σας στέλνω τον Οκτώβριο.'
		);
		expect(tillExportNotePlaceholder(tillExportDefault('quarter', TODAY), 'el')).toBe(
			'π.χ. Καλημέρα, σας στέλνω το Γ΄ τρίμηνο 2026.'
		);
		expect(tillExportNotePlaceholder(tillExportDefault('year', TODAY), 'el')).toBe(
			'π.χ. Καλημέρα, σας στέλνω το 2025.'
		);
	});

	it('🔴 D-W64-92 · U-65.6: the email the window sends — spaces around it trimmed (the server’s way); empty, no form of an email, a space inside, a local part of no ASCII or past 254 is «Γράψτε ένα σωστό email…»', () => {
		expect(tillExportEmailProblem('accountant@example.test')).toBe(false);
		expect(tillExportEmailProblem('  Grafeio@Logistis-P.example.test ')).toBe(false);
		for (const wrong of [
			'',
			'   ',
			'grafeio',
			'grafeio@',
			'@example.test',
			'graf eio@example.test',
			'γραφείο@example.test',
			`${'x'.repeat(250)}@a.gr`
		]) {
			expect(tillExportEmailProblem(wrong), wrong).toBe(true);
		}
	});

	it('🔴 D-W64-93 · U-65.6: the note sent — trimmed, `null` when nothing is left; markup stays the words it is', () => {
		expect(tillExportNoteOf('  ')).toBeNull();
		expect(tillExportNoteOf(' Καλημέρα ')).toBe('Καλημέρα');
		expect(tillExportNoteOf('<b>x</b>')).toBe('<b>x</b>');
	});
});

describe('🔴 D-W64-88 · D-W64-93 · D-W64-94 · the ways into 138 (card w64-w9)', () => {
	it('🔴 D-W64-88 · D-W64-96 (137’s «Εξαγωγή»): the month 137 shows, else the previous whole month; the office 137 keeps (a server id alone)', () => {
		expect(
			tillExportAddressOfReport(
				{ period: 'month', from: '2026-11-01', to: '2026-11-30' },
				TODAY,
				null
			)
		).toEqual({ period: 'month', from: '2026-11-01', to: '2026-11-30', officeId: null });
		expect(
			tillExportAddressOfReport(
				{ period: 'month', from: '2026-08-01', to: '2026-08-31' },
				TODAY,
				OFFICE
			)
		).toEqual({ period: 'month', from: '2026-08-01', to: '2026-08-31', officeId: OFFICE });
		for (const span of [
			{ period: 'today' as const, from: TODAY, to: TODAY },
			{ period: 'week' as const, from: '2026-11-09', to: '2026-11-15' },
			{ period: 'year' as const, from: '2026-01-01', to: '2026-12-31' },
			{ period: 'months' as const, from: '2026-07-01', to: '2026-11-30' },
			{ period: 'range' as const, from: '2026-11-01', to: TODAY }
		]) {
			expect(tillExportAddressOfReport(span, TODAY, 'x'), span.period).toEqual({
				period: 'month',
				from: '2026-10-01',
				to: '2026-10-31',
				officeId: null
			});
		}
	});

	it('🔴 D-W64-93 · D-W64-94 (136’s lines): a send’s period (a quarter with its office, the current month whole), a held month; (negative) a run of days and a month of another shape are none', () => {
		expect(
			tillExportAddressOfSend(send({ from: '2026-07-01', to: '2026-09-30', officeId: OFFICE }))
		).toEqual({
			period: 'quarter',
			from: '2026-07-01',
			to: '2026-09-30',
			officeId: OFFICE
		});
		expect(tillExportAddressOfSend(send({ from: '2026-11-01', to: '2026-11-10' }))).toEqual({
			period: 'month',
			from: '2026-11-01',
			to: '2026-11-30',
			officeId: null
		});
		expect(tillExportAddressOfSend(send({ from: '2026-01-01', to: '2026-11-14' }))).toEqual({
			period: 'year',
			from: '2026-01-01',
			to: '2026-12-31',
			officeId: null
		});
		expect(tillExportAddressOfSend(send({ from: '2026-11-12', to: '2026-11-13' }))).toBeNull();
		expect(tillExportAddressOfMonth('2026-11')).toEqual({
			period: 'month',
			from: '2026-11-01',
			to: '2026-11-30',
			officeId: null
		});
		for (const month of ['2026-13', '2026-1', 'x', '2026-11-01']) {
			expect(tillExportAddressOfMonth(month), month).toBeNull();
		}
	});
});

describe('🔴 D-W64-9B · the live check of 138 (card w64-w9b)', () => {
	it('🔴 D-W64-9B (w64-w9b Ε1, `w9-g-138-confirm-402.png`): the question counts what the period’s row counts — every sales document, receipts and invoices: «Νοέμβριος 2026» with 17 receipts and 4 invoices is «(21 αποδείξεις)», as its row; one alone in its own number', () => {
		const [november] = tillExportPeriods('month', TODAY);
		const shown = preview({ from: '2026-11-01', to: TODAY, receipts: 17, invoices: 4 });
		expect(tillExportSalesCount(shown)).toBe(21);
		expect(tillExportConfirmLead(november, shown, 'a***t@example.test', 'el')).toBe(
			'Το PDF «Νοέμβριος 2026» (21 αποδείξεις) πηγαίνει στο a***t@example.test.'
		);
		// The row of the same month, from 137's summary (its documents are every sales document).
		const row = tillExportRows(
			[november],
			report({ '2026-11': [21, 52400] }),
			[],
			null,
			TODAY,
			'el'
		)[0];
		expect(flat(row.note).startsWith('21 αποδείξεις')).toBe(true);
		expect(
			tillExportConfirmLead(
				november,
				preview({ receipts: 0, invoices: 1 }),
				'a***t@example.test',
				'el'
			)
		).toBe('Το PDF «Νοέμβριος 2026» (1 απόδειξη) πηγαίνει στο a***t@example.test.');
	});

	it('🔴 D-W64-9B (w64-w9b Ε2, `w9-b-138-send-402.png`): «Τι θα πάρει» — the receipts and the takings always; the invoices and the credit notes ONLY when there are some', () => {
		expect(
			flat(
				tillExportSummaryLine(
					preview({ receipts: 12, invoices: 0, credits: 0, takingsInCents: 52400 }),
					'el'
				)
			)
		).toBe('12 αποδείξεις · εισπράξεις 524,00 €');
		expect(
			flat(
				tillExportSummaryLine(
					preview({ receipts: 12, invoices: 2, credits: 0, takingsInCents: 52400 }),
					'el'
				)
			)
		).toBe('12 αποδείξεις · 2 τιμολόγια · εισπράξεις 524,00 €');
		expect(
			flat(
				tillExportSummaryLine(
					preview({ receipts: 0, invoices: 0, credits: 1, takingsInCents: 0 }),
					'el'
				)
			)
		).toBe('0 αποδείξεις · 1 πιστωτικό · εισπράξεις 0,00 €');
		expect(
			flat(
				tillExportSummaryLine(
					preview({ receipts: 12, invoices: 0, credits: 0, takingsInCents: 52400 }),
					'en'
				)
			)
		).toBe('12 receipts · takings €524.00');
	});
});
