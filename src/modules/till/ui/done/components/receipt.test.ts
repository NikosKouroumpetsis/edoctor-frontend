import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import { tillSaleReceiptSheet } from '$modules/till/lib/sale-print';
import {
	PRINT_MARK,
	PRINT_PROVIDER_SIGNATURE,
	PRINT_SAMPLES,
	PRINT_TRANSACTION_ID,
	sampleReceipt,
	type PrintSample
} from '$modules/till/lib/sale-print/print.sample';
import Receipt from './receipt.svelte';

const draw = (sample: PrintSample, locale: 'el' | 'en' = 'el') =>
	render(Receipt, { props: { sheet: tillSaleReceiptSheet(PRINT_SAMPLES[sample], locale) } });
const text = (testId: string) =>
	screen.getByTestId(testId).textContent?.replace(/\s+/gu, ' ').trim();
const order = () =>
	[...screen.getByTestId('till-sale-receipt').children].map((part) =>
		part.getAttribute('data-testid')
	);

afterEach(() => cleanup());

describe('🔴 the receipt the browser prints (wave 6.2, card w62-w14p; D-W62-E9)', () => {
	it('D-W62-E9 (story `Retail`): the parts in the template’s order, the issuer, the lines, the totals, the payment, UID / MARK / code and the QR', () => {
		draw('retail');
		expect(order()).toEqual([
			'till-sale-receipt-title',
			'till-sale-receipt-issuer',
			'till-sale-receipt-lines',
			'till-sale-receipt-totals',
			'till-sale-receipt-signing'
		]);
		expect(text('till-sale-receipt-title')).toBe(
			'Απόδειξη παροχής υπηρεσιών ΑΠΥ-Α 129 6 Δεκ 2026 15:08'
		);
		expect(screen.getByText('ΑΠΥ-Α 129').tagName).toBe('B');
		expect(text('till-sale-receipt-issuer')).toContain('ΑΦΜ 000000001');
		expect(text('till-sale-receipt-lines')).toContain('Ηλεκτροκαρδιογράφημα');
		expect(text('till-sale-receipt-payable')).toBe('Πληρωτέο');
		expect(text('till-sale-receipt-payment')).toBe('Τρόπος πληρωμής Μετρητά · 90,00 €');
		expect(text('till-sale-receipt-signing')).toContain(`MARK ${PRINT_MARK}`);
		expect(screen.getByRole('img', { name: 'QR της απόδειξης' })).toBeInTheDocument();
		expect(screen.queryByTestId('till-sale-receipt-customer')).toBeNull();
	});

	it('D-W62-E9 (story `With VAT`): a VAT row for each rate', () => {
		draw('vat');
		expect(text('till-sale-receipt-totals')).toContain('ΦΠΑ 24 % 4,80 €');
		expect(text('till-sale-receipt-totals')).toContain('ΦΠΑ 6 % 0,90 €');
	});

	it('D-W62-E9 (story `Invoice Withholding`): the customer with its tax number and the note, «Ανάλυση ΦΠΑ», the withholding; the template’s colours', () => {
		draw('invoice');
		expect(screen.getByTestId('till-sale-receipt')).toHaveAttribute('data-style', 'modern');
		expect(screen.getByTestId('till-sale-receipt')).toHaveStyle({
			color: 'rgb(16, 24, 40)',
			backgroundColor: 'rgb(248, 250, 252)'
		});
		expect(text('till-sale-receipt-customer')).toContain(
			'Πελάτης Φαρμακευτική Αττικής Α.Ε. Χονδρικό εμπόριο φαρμάκων'
		);
		expect(text('till-sale-receipt-customer')).toContain('ΑΦΜ 094014201');
		expect(text('till-sale-receipt-note')).toBe('Σημείωση Εξετάσεις Νοεμβρίου.');
		expect(text('till-sale-receipt-vat')).toContain('Ανάλυση ΦΠΑ');
		expect(text('till-sale-receipt-totals')).toContain('Παρακράτηση φόρου 20 % −64,00 €');
	});

	it('🔴 D-W62-E9 (story `Deferred`): the loss-of-connection note, no MARK and no QR', () => {
		draw('deferred');
		const lines = screen.getByTestId('till-sale-receipt-deferred').querySelectorAll('p');
		expect([...lines].map((line) => line.textContent)).toEqual([
			'Απώλεια Διασύνδεσης',
			'Οντότητα - Παρόχου',
			'Transmission Failure_1'
		]);
		expect(screen.queryByRole('img')).toBeNull();
		expect(text('till-sale-receipt-signing')).not.toContain('MARK');
	});

	it('D-W62-E9 (story `Invoice English`): the English words', () => {
		draw('invoice', 'en');
		expect(text('till-sale-receipt-title')).toContain('Service invoice');
		expect(text('till-sale-receipt-customer')).toContain('Customer');
	});

	it('🔴 D-W62-E9 · U-65.6 (negative): the server’s words are text, never HTML — no element of theirs, no frame, no picture but the QR', () => {
		const planted = '<img src=x onerror="alert(1)"><iframe src="https://example.test"></iframe>';
		render(Receipt, {
			props: {
				sheet: tillSaleReceiptSheet(
					{
						receipt: sampleReceipt({
							notes: planted,
							lines: [{ ...PRINT_SAMPLES.retail.receipt.lines[0], description: planted }]
						}),
						layout: PRINT_SAMPLES.retail.layout
					},
					'el'
				)
			}
		});
		const receipt = screen.getByTestId('till-sale-receipt');
		expect(receipt.querySelector('iframe, img, script, a')).toBeNull();
		expect(receipt.textContent).toContain(planted);
		expect(receipt.querySelectorAll('svg')).toHaveLength(1);
	});
});

describe('🔴 a card payment’s two lines on the paper (wave 6.2, card w62-w14q; D-W62-EJ)', () => {
	const signing = () => screen.getByTestId('till-sale-receipt-signing');
	const lines = () => [...signing().querySelectorAll('p')].map((line) => line.textContent);
	const follows = (before: Node, after: Node) =>
		Boolean(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING);

	it('🔴 D-W62-EJ (story `With VAT`, a card): «ProviderSignature» and «TransactionId» after MARK, before the QR — whole, broken into lines, never cut', () => {
		draw('vat');
		const signature = `ProviderSignature ${PRINT_PROVIDER_SIGNATURE}`;
		const transaction = `TransactionId ${PRINT_TRANSACTION_ID}`;
		expect(lines().slice(-2)).toEqual([signature, transaction]);
		const mark = screen.getByText(`MARK ${PRINT_MARK}`);
		const row = screen.getByText(signature);
		const id = screen.getByText(transaction);
		const qr = screen.getByRole('img', { name: 'QR της απόδειξης' });
		expect([follows(mark, row), follows(row, id), follows(id, qr)]).toEqual([true, true, true]);
		expect(row.parentElement).toHaveClass('wrap-anywhere');
		expect(row.parentElement?.outerHTML).not.toMatch(/truncate|line-clamp|overflow-/u);
		expect(signing().className).toMatch(/minmax\(0,1fr\)/u);
	});

	it('D-W62-EJ (story `Retail`, cash): no card’s lines', () => {
		draw('retail');
		expect(lines().join(' ')).not.toMatch(/ProviderSignature|TransactionId/u);
		expect(lines()).toHaveLength(3);
	});
});
