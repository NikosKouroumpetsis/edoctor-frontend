import { describe, expect, it } from 'vitest';
import { TILL_SALE_RECEIPT_DEFAULT_LAYOUT } from '$modules/till/api/receipt-print';
import { tillReceiptTaxOfficeName, tillSaleReceiptSheet } from './index';
import {
	PRINT_CODE,
	PRINT_LOGO,
	PRINT_MARK,
	PRINT_MESSAGE,
	PRINT_PROVIDER_SIGNATURE,
	PRINT_QR,
	PRINT_SAMPLES,
	PRINT_TRANSACTION_ID,
	PRINT_UID,
	sampleReceipt,
	type PrintSample
} from './print.sample';

const sheetOf = (sample: PrintSample, locale: 'el' | 'en' = 'el') =>
	tillSaleReceiptSheet(PRINT_SAMPLES[sample], locale);
// An amount as the locale writes it: the space before «€» is a no-break one.
const eur = (words: string) => words.replace(/ €/gu, ' €');

describe('🔴 the receipt the browser prints, in words (wave 6.2, card w62-w14p; D-W62-E9)', () => {
	it('D-W62-E9 (retail): the kind’s one name, the number, the date; the issuer; the lines; 107’s totals; the payment; UID, MARK, code and the QR', () => {
		const sheet = sheetOf('retail');
		expect(sheet.parts).toEqual(['title', 'issuer', 'lines', 'totals', 'signing']);
		expect(sheet.title).toEqual({
			name: 'Απόδειξη παροχής υπηρεσιών',
			number: 'ΑΠΥ-Α 129',
			date: '6 Δεκ 2026 15:08'
		});
		expect(sheet.issuer).toEqual({
			name: 'Ιατρείο Δρ. Ελένη Παππά',
			lines: ['Ιατρός παθολόγος', 'Λεωφόρος Αλεξάνδρας 12, 11473 Αθήνα'],
			facts: [
				{ label: 'ΑΦΜ', value: '000000001' },
				{ label: 'ΔΟΥ', value: 'Α΄ Αθηνών' }
			]
		});
		expect(sheet.lines.columns).toEqual(['Περιγραφή', 'Ποσότητα', 'ΦΠΑ', 'Καθαρή αξία', 'Σύνολο']);
		expect(sheet.lines.rows[0]).toEqual({
			key: 'line-1',
			description: 'Επίσκεψη',
			cells: ['1', '0 %', eur('60,00 €'), eur('60,00 €')]
		});
		expect(sheet.vat).toBeNull();
		expect(sheet.totals.map((row) => [row.label, row.value])).toEqual([
			['Καθαρή αξία', eur('90,00 €')],
			['ΦΠΑ', eur('0,00 €')]
		]);
		expect(sheet.payable).toEqual({ label: 'Πληρωτέο', value: eur('90,00 €') });
		expect(sheet.payment).toEqual({ label: 'Τρόπος πληρωμής', value: eur('Μετρητά · 90,00 €') });
		expect(sheet.signing).toEqual({
			lines: [`UID ${PRINT_UID}`, `MARK ${PRINT_MARK}`, `Κωδικός αυθεντικοποίησης ${PRINT_CODE}`],
			qr: PRINT_QR,
			qrLabel: 'QR της απόδειξης',
			deferred: null
		});
		expect(sheet.palette).toEqual(TILL_SALE_RECEIPT_DEFAULT_LAYOUT.palette);
	});

	it('D-W62-E9 (with VAT): «ΦΠΑ {σ} %» for each rate, as 107 writes them; the card’s word', () => {
		const sheet = sheetOf('vat');
		expect(sheet.title.name).toBe('Απόδειξη λιανικής πώλησης');
		expect(sheet.lines.rows[0].cells).toEqual(['2', '24 %', eur('20,00 €'), eur('24,80 €')]);
		expect(sheet.totals.map((row) => [row.label, row.value])).toEqual([
			['Καθαρή αξία', eur('35,00 €')],
			['ΦΠΑ 24 %', eur('4,80 €')],
			['ΦΠΑ 6 %', eur('0,90 €')]
		]);
		expect(sheet.payable.value).toBe(eur('40,70 €'));
		expect(sheet.payment.value).toBe(eur('Κάρτα · 40,70 €'));
	});

	it('D-W62-E9 (invoice): the customer under «Πελάτης» with its tax number, the note, «Ανάλυση ΦΠΑ», the withholding «−»; the template’s parts and colours', () => {
		const sheet = sheetOf('invoice');
		expect(sheet.style).toBe('modern');
		expect(sheet.palette).toEqual({ accent: '#1d3557', background: '#f8fafc', text: '#101828' });
		expect(sheet.parts).toEqual(['title', 'issuer', 'customer', 'lines', 'totals', 'signing']);
		expect(sheet.title.name).toBe('Τιμολόγιο παροχής υπηρεσιών');
		expect(sheet.customer).toEqual({
			heading: 'Πελάτης',
			name: 'Φαρμακευτική Αττικής Α.Ε.',
			lines: ['Χονδρικό εμπόριο φαρμάκων', 'Πατησίων 100, 10434 Αθήνα'],
			facts: [
				{ label: 'ΑΦΜ', value: '094014201' },
				{ label: 'ΔΟΥ', value: 'ΦΑΕ Αθηνών' }
			]
		});
		expect(sheet.note).toEqual({ label: 'Σημείωση', value: 'Εξετάσεις Νοεμβρίου.' });
		expect(sheet.vat?.columns).toEqual(['ΦΠΑ', 'Καθαρή αξία', 'Αξία ΦΠΑ', 'Σύνολο']);
		expect(sheet.vat?.rows).toEqual([
			{
				key: 'vat-0',
				description: null,
				cells: ['0 %', eur('320,00 €'), eur('0,00 €'), eur('320,00 €')]
			}
		]);
		expect(sheet.totals.at(-1)).toEqual({
			key: 'tax-0',
			label: 'Παρακράτηση φόρου 20 %',
			value: eur('−64,00 €')
		});
		expect(sheet.payable.value).toBe(eur('256,00 €'));
	});

	it('🔴 D-W62-E9 (deferred): the loss-of-connection note ALONE — no MARK, no QR', () => {
		const sheet = sheetOf('deferred');
		expect(sheet.signing).toEqual({
			lines: [],
			qr: null,
			qrLabel: 'QR της απόδειξης',
			deferred: ['Απώλεια Διασύνδεσης', 'Οντότητα - Παρόχου', 'Transmission Failure_1']
		});
	});

	it('D-W62-E9: in English the same parts in English words; another country is written, a branch too', () => {
		const { receipt, layout } = PRINT_SAMPLES.invoice;
		const customer = receipt.customer ? { ...receipt.customer, country: 'CY' } : null;
		const sheet = tillSaleReceiptSheet(
			{
				receipt: { ...receipt, customer, issuer: { ...receipt.issuer, branch: 2 } },
				layout
			},
			'en'
		);
		expect(sheet.title.name).toBe('Service invoice');
		expect(sheet.customer?.heading).toBe('Customer');
		expect(sheet.customer?.facts.at(-1)).toEqual({ label: 'Country', value: 'CY' });
		expect(sheet.issuer.lines.at(-1)).toBe('Branch 2');
		expect(sheet.payable.label).toBe('Payable');
	});

	it('🔴 D-W62-E9 (negative): a part with nothing to write is not printed; a QR that fits no symbol is none; an unknown kind is «Παραστατικό»', () => {
		const sheet = tillSaleReceiptSheet(
			{
				receipt: sampleReceipt({
					kind: '99.9',
					signing: null,
					qr: `https://example.test/${'q'.repeat(3000)}`
				}),
				layout: { ...TILL_SALE_RECEIPT_DEFAULT_LAYOUT, parts: ['signing', 'title', 'customer'] }
			},
			'el'
		);
		expect(sheet.parts).toEqual(['title']);
		expect(sheet.signing.qr).toBeNull();
		expect(sheet.title.name).toBe('Παραστατικό');
	});
});

describe('🔴 a card payment’s two lines in words (wave 6.2, card w62-w14q; D-W62-EJ)', () => {
	const card = PRINT_SAMPLES.vat.receipt.cardSigning;
	const cardLines = [
		`ProviderSignature ${PRINT_PROVIDER_SIGNATURE}`,
		`TransactionId ${PRINT_TRANSACTION_ID}`
	];

	it('D-W62-EJ (card): «ProviderSignature» and «TransactionId», the keys of `ics-vcr` word for word, after UID / MARK / code, whole', () => {
		const sheet = sheetOf('vat');
		expect(PRINT_PROVIDER_SIGNATURE).toHaveLength(88);
		expect(sheet.signing.lines).toEqual([
			`UID ${PRINT_UID}`,
			`MARK ${PRINT_MARK}`,
			`Κωδικός αυθεντικοποίησης ${PRINT_CODE}`,
			...cardLines
		]);
		expect(sheet.signing.qr).toBe(PRINT_QR);
		expect(sheetOf('vat', 'en').signing.lines.slice(-2)).toEqual(cardLines);
	});

	it('D-W62-EJ (cash): no card’s lines', () => {
		const lines = sheetOf('retail').signing.lines;
		expect(lines).toHaveLength(3);
		expect(lines.join(' ')).not.toMatch(/ProviderSignature|TransactionId/u);
	});

	it('🔴 D-W62-EJ (negative, `ics-vcr` `ReceiptTransmissionSection`): with the signature alone — a deferred transmission prints its note, none without a signature', () => {
		const layout = TILL_SALE_RECEIPT_DEFAULT_LAYOUT;
		const late = { ...PRINT_SAMPLES.deferred.receipt, cardSigning: card };
		const deferred = tillSaleReceiptSheet({ receipt: late, layout }, 'el');
		expect(deferred.signing.lines).toEqual([]);
		expect(deferred.signing.deferred).not.toBeNull();
		const unsigned = sampleReceipt({ signing: null, cardSigning: card });
		expect(tillSaleReceiptSheet({ receipt: unsigned, layout }, 'el').signing.lines).toEqual([]);
	});
});

describe('🔴 the office’s logo and message in words (wave 6.3, card w63-w4; D-W63-40 · D-W63-4A)', () => {
	it('D-W63-40: the logo and the message of the model reach the sheet as they are; none without them', () => {
		const sheet = sheetOf('branded');
		expect(sheet.logo).toEqual(PRINT_LOGO);
		expect(sheet.message).toBe(PRINT_MESSAGE);
		expect(sheetOf('brandedModern').style).toBe('modern');
		expect(sheetOf('retail').logo).toBeNull();
		expect(sheetOf('retail').message).toBeNull();
	});

	it('🔴 D-W63-4A (the server’s `taxOfficeNameOf`): a tax office stored with its own «ΔΟΥ» / «Δ.Ο.Υ.» is said once; «ΔΟΥΚΑΣ» is a name', () => {
		expect(tillReceiptTaxOfficeName('ΔΟΥ Α ΑΘΗΝΩΝ')).toBe('Α ΑΘΗΝΩΝ');
		expect(tillReceiptTaxOfficeName('Δ.Ο.Υ. Κηφισιάς')).toBe('Κηφισιάς');
		expect(tillReceiptTaxOfficeName('ΔΟΥΚΑΣ')).toBe('ΔΟΥΚΑΣ');
		const issuer = { ...PRINT_SAMPLES.retail.receipt.issuer, taxOffice: 'ΔΟΥ Α ΑΘΗΝΩΝ' };
		const receipt = sampleReceipt({ issuer });
		const layout = TILL_SALE_RECEIPT_DEFAULT_LAYOUT;
		expect(tillSaleReceiptSheet({ receipt, layout }, 'el').issuer.facts).toContainEqual({
			label: 'ΔΟΥ',
			value: 'Α ΑΘΗΝΩΝ'
		});
	});
});

describe('🔴 «Αντίγραφο» on the browser’s reprint (wave 6.3, card w63-w6c, screen 129; D-W63-64 · D-W63-6S)', () => {
	it('🔴 D-W63-64 · D-W63-6S: a reprint (its job’s time) says «Αντίγραφο · {ώρα}» on the paper’s day and clock; a first print and 127’s preview say none', () => {
		const reprintAt = Date.parse('2026-12-06T13:12:00.000Z');
		expect(tillSaleReceiptSheet(PRINT_SAMPLES.retail, 'el', reprintAt).copy).toBe(
			'Αντίγραφο · 6 Δεκ 2026 15:12'
		);
		expect(tillSaleReceiptSheet(PRINT_SAMPLES.retail, 'en', reprintAt).copy).toBe(
			'Copy · Dec 6, 2026 15:12'
		);
		expect(sheetOf('retail').copy).toBeNull();
		expect(tillSaleReceiptSheet(PRINT_SAMPLES.retail, 'el', null).copy).toBeNull();
	});
});
