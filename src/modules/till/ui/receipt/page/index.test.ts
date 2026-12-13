import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/svelte';
import { tillSaleReceiptSheet } from '$modules/till/lib/sale-print';
import {
	PRINT_LOGO,
	PRINT_MARK,
	PRINT_MESSAGE,
	PRINT_PROVIDER_SIGNATURE,
	PRINT_SAMPLES,
	PRINT_TRANSACTION_ID,
	sampleReceipt,
	type PrintSample
} from '$modules/till/lib/sale-print/print.sample';
import Receipt from './index.svelte';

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

describe('🔴 the office’s logo and message on the A4 paper (wave 6.3, card w63-w4; D-W63-40)', () => {
	it('D-W63-40 (story `With Logo And Message`): the logo at the top on the right — the ONE picture, its `data:` image — and the message last, in the template’s colour', () => {
		draw('branded');
		const title = screen.getByTestId('till-sale-receipt-title');
		const logo = screen.getByTestId('till-sale-receipt-logo');
		expect(logo.tagName).toBe('IMG');
		expect(logo.parentElement).toBe(title);
		expect(title.lastElementChild).toBe(logo);
		expect(logo).toHaveAttribute('data-place', 'right');
		expect(logo).toHaveAttribute('src', PRINT_LOGO.dataUri);
		expect(logo).toHaveAttribute('alt', '');
		expect(logo).toHaveAttribute('width', '120');
		expect(logo.className).toContain('max-h-receipt-logo');
		expect(screen.getByTestId('till-sale-receipt').querySelectorAll('img')).toHaveLength(1);
		expect(order().at(-1)).toBe('till-sale-receipt-message');
		const message = screen.getByTestId('till-sale-receipt-message');
		expect(message).toHaveTextContent(PRINT_MESSAGE);
		expect(message).toHaveStyle({ color: 'rgb(15, 76, 129)' });
		expect(message.className).toContain('mt-auto');
	});

	it('🔴 D-W63-4B (story `With Logo And Message Modern`, `127-look/shots/w-1440-modern.png`): in «Μοντέρνα» the logo under the band, on the LEFT, above the issuer — never in the title’s row; its colours', () => {
		draw('brandedModern');
		expect(screen.getByTestId('till-sale-receipt')).toHaveAttribute('data-style', 'modern');
		const logo = screen.getByTestId('till-sale-receipt-logo');
		expect(logo).toHaveAttribute('data-place', 'left');
		expect(logo.className).toContain('self-start');
		expect(screen.getByTestId('till-sale-receipt-title').contains(logo)).toBe(false);
		expect(order().slice(0, 3)).toEqual([
			'till-sale-receipt-title',
			'till-sale-receipt-logo',
			'till-sale-receipt-issuer'
		]);
		expect(screen.getByTestId('till-sale-receipt').querySelectorAll('img')).toHaveLength(1);
		expect(screen.getByTestId('till-sale-receipt-message')).toHaveStyle({
			color: 'rgb(29, 53, 87)'
		});
	});

	it('🔴 D-W63-4D (story `With Logo And Message Modern`, `127-look/shots/w-1440-modern.png`): «Μοντέρνα» a band in the template’s colour across the paper at its top — the title, the number and the date white on it, printed in its colour; the soft page under it', () => {
		draw('brandedModern');
		const receipt = screen.getByTestId('till-sale-receipt');
		expect(receipt).toHaveStyle({ backgroundColor: 'rgb(248, 250, 252)' });
		expect(receipt.className).toContain('p-receipt-a4-edge');
		expect(receipt.className).toContain('print:p-6');
		const band = screen.getByTestId('till-sale-receipt-title');
		expect(band).toHaveAttribute('data-band');
		expect(band).toHaveStyle({ backgroundColor: 'rgb(29, 53, 87)' });
		expect(band.className.split(' ')).toEqual(
			expect.arrayContaining([
				'-mx-receipt-a4-edge',
				'-mt-receipt-a4-edge',
				'px-receipt-a4-edge',
				'pt-receipt-a4-edge',
				'print:-mx-6',
				'print:-mt-6',
				'text-media-scrim',
				'[print-color-adjust:exact]',
				'[-webkit-print-color-adjust:exact]'
			])
		);
		expect(band.className).not.toMatch(/border-b/u);
		const heading = within(band).getByRole('heading', { level: 2 });
		expect(heading.style.color).toBe('');
		expect(within(band).getByText('ΑΠΥ-Α 129')).toBeInTheDocument();
		expect(band.nextElementSibling).toBe(screen.getByTestId('till-sale-receipt-logo'));
	});

	it('🔴 D-W63-4D (story `With Logo And Message`): «Κλασική» keeps no band — the title in the template’s colour over its line', () => {
		draw('branded');
		const title = screen.getByTestId('till-sale-receipt-title');
		expect(title).not.toHaveAttribute('data-band');
		expect(title.style.backgroundColor).toBe('');
		expect(title.className).toContain('border-b-2');
		expect(title.className).not.toMatch(/print-color-adjust|receipt-a4-edge|text-media-scrim/u);
		expect(within(title).getByRole('heading', { level: 2 })).toHaveStyle({
			color: 'rgb(15, 76, 129)'
		});
	});

	it('D-W63-4D: a «Μοντέρνα» template that does not lead with its title keeps the band across, never pulled to the top', () => {
		const sheet = tillSaleReceiptSheet(PRINT_SAMPLES.brandedModern, 'el');
		render(Receipt, {
			props: {
				sheet: { ...sheet, parts: ['issuer', ...sheet.parts.filter((part) => part !== 'issuer')] }
			}
		});
		const band = screen.getByTestId('till-sale-receipt-title');
		expect(band).toHaveAttribute('data-band');
		expect(band.className).toContain('-mx-receipt-a4-edge');
		expect(band.className).not.toContain('-mt-receipt-a4-edge');
		expect(band.className).toContain('pt-6');
	});

	it('🔴 D-W63-40 · U-65.6 (negative): without them no picture and no message; a message is text, never HTML', () => {
		draw('retail');
		expect(screen.queryByTestId('till-sale-receipt-logo')).toBeNull();
		expect(screen.queryByTestId('till-sale-receipt-message')).toBeNull();
		cleanup();
		const planted = '<img src=x onerror="alert(1)">';
		render(Receipt, {
			props: {
				sheet: tillSaleReceiptSheet(
					{
						receipt: sampleReceipt({ branding: { message: planted, logo: null } }),
						layout: PRINT_SAMPLES.retail.layout
					},
					'el'
				)
			}
		});
		const receipt = screen.getByTestId('till-sale-receipt');
		expect(receipt.querySelector('img')).toBeNull();
		expect(screen.getByTestId('till-sale-receipt-message').textContent?.trim()).toBe(planted);
	});
});

describe('🔴 «Αντίγραφο» on the paper (wave 6.3, card w63-w6c, screen 129; D-W63-64 · D-W63-6S)', () => {
	it('🔴 D-W63-64 · D-W63-6S: a reprint’s «Αντίγραφο · {ώρα}» right under the title, bold in the template’s colour — none on a first print', () => {
		const reprintAt = Date.parse('2026-12-06T13:12:00.000Z');
		const sheet = tillSaleReceiptSheet(PRINT_SAMPLES.retail, 'el', reprintAt);
		render(Receipt, { props: { sheet } });
		expect(order().slice(0, 3)).toEqual([
			'till-sale-receipt-title',
			'till-sale-receipt-copy',
			'till-sale-receipt-issuer'
		]);
		const copy = screen.getByTestId('till-sale-receipt-copy');
		expect(copy).toHaveTextContent('Αντίγραφο · 6 Δεκ 2026 15:12');
		expect(copy).toHaveClass('font-bold');
		expect(copy.style.color).not.toBe('');
		cleanup();
		draw('retail');
		expect(screen.queryByTestId('till-sale-receipt-copy')).toBeNull();
	});
});
