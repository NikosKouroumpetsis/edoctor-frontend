import { describe, expect, it } from 'vitest';
import { TILL_SALE_PRINT_PALETTE } from '$modules/till/config';
import {
	mapTillSaleReceipt,
	mapTillSaleReceiptLayout,
	TILL_SALE_RECEIPT_DEFAULT_LAYOUT,
	tillReceiptBrandingOf,
	tillReceiptLogoOf,
	tillSaleReceiptTemplateIdOf
} from './index';

const TEMPLATE = '0199a0d0-0000-7000-8000-0000000000c1';
const QR = 'https://example.test/receipt/q1?SIG=3A18F6D4B2907E5C';

/** A print model as the server answers it (`w62-b14` §5), with fields the paper never reads beside it. */
function modelView(change: Record<string, unknown> = {}) {
	return {
		documentId: '0199a0d0-0000-7000-8000-0000000000dd',
		version: 1,
		kind: '2.1',
		series: { abbreviation: 'ΤΠΥ-Α', series: 'Α', number: 15 },
		issueDate: '2026-12-06T13:08:00.000Z',
		issuer: {
			taxNumber: '000000001',
			businessName: 'Ιατρείο Δρ. Ελένη Παππά',
			vatCategory: 'standard',
			branch: {
				branchCode: 0,
				address: 'Λεωφόρος Αλεξάνδρας 12',
				jobTitle: 'Ιατρός παθολόγος',
				postalCode: '11473',
				city: 'Αθήνα',
				taxOffice: 'Α΄ Αθηνών'
			},
			sourceErpIssuerId: 'never-read'
		},
		counterpart: {
			taxNumber: '094014201',
			name: 'Φαρμακευτική Αττικής Α.Ε.',
			branch: null,
			vatCategory: 'standard',
			address: 'Πατησίων 100',
			jobTitle: null,
			postalCode: '10434',
			city: 'Αθήνα',
			taxOffice: 'ΦΑΕ Αθηνών',
			country: 'GR',
			phoneNumber: '6971000001'
		},
		lines: [
			{
				lineNumber: 1,
				description: '  Ιατρική εξέταση  ',
				measurementUnit: 'piece',
				type: 'service',
				productType: 1,
				quantity: 4,
				selectedPriceInCents: 8000,
				netAmountInCents: 32000,
				vatAmountInCents: 0,
				totalAmountInCents: 32000,
				vatRate: 0,
				sourceErpItemId: 'never-read'
			},
			{ lineNumber: 2, description: 'χωρίς ποσά' }
		],
		vatTable: [
			{ vatRate: 0, netAmountInCents: 32000, vatAmountInCents: 0, totalAmountInCents: 32000 }
		],
		taxes: [
			{
				taxType: '1',
				taxCategory: 2,
				taxPercent: 20,
				taxAmountInCents: 6400,
				underlyingAmountInCents: 32000,
				feeAmountInCents: 0,
				willBePaid: true
			},
			{
				taxType: '4',
				taxCategory: 1,
				taxPercent: 1.2,
				taxAmountInCents: 0,
				underlyingAmountInCents: 0,
				feeAmountInCents: 384,
				willBePaid: false
			},
			{
				taxType: '9',
				taxCategory: 1,
				taxPercent: 3,
				taxAmountInCents: 100,
				underlyingAmountInCents: 0,
				feeAmountInCents: 0,
				willBePaid: true
			}
		],
		totals: {
			netAmountInCents: 32000,
			vatAmountInCents: 0,
			taxAmountInCents: 6400,
			feeAmountInCents: 0,
			totalAmountInCents: 25600
		},
		payment: { method: 'web-banking', amountInCents: 25600 },
		signing: { uid: 'UID-1', mark: '400001924190841', authenticationCode: 'CODE-1' },
		cardSigning: null,
		qr: { value: QR },
		delayedProcessCode: null,
		transmissionState: 'confirmed',
		transmissionNotice: null,
		notes: 'Εξετάσεις Νοεμβρίου.',
		printedAt: null,
		smsRecipient: '6971000001',
		...change
	};
}

const templateView = (layoutSchemaJson: unknown, change: Record<string, unknown> = {}) => ({
	id: TEMPLATE,
	channel: 'COLOR_BROWSER_PRINT',
	templateKey: 'color-receipt-modern-v2',
	version: 2,
	label: 'Έγχρωμη εκτύπωση modern',
	isSystem: true,
	isLocked: true,
	contentType: 'LAYOUT_JSON',
	subjectTemplate: null,
	textTemplate: null,
	htmlTemplate: '<script>never drawn</script>',
	layoutSchemaJson,
	createdAt: '2026-12-01T00:00:00.000Z',
	updatedAt: '2026-12-01T00:00:00.000Z',
	...change
});

describe('🔴 the print model as the paper writes it (wave 6.2, card w62-w14p; D-W62-E2 · E9)', () => {
	// Widened by D-W63-40 (card w63-w4, screen 127): the office's logo and message beside the model (`branding`), none here.
	it('D-W62-E9: ONE closed form — the kind, number, time, issuer, the invoice’s customer, the lines, VAT, the taxes that go on, totals, payment, signature, QR', () => {
		const receipt = mapTillSaleReceipt(modelView() as never);
		expect(receipt).toEqual({
			kind: '2.1',
			series: { code: 'ΤΠΥ-Α', number: 15 },
			issuedAt: Date.parse('2026-12-06T13:08:00.000Z'),
			issuer: {
				name: 'Ιατρείο Δρ. Ελένη Παππά',
				jobTitle: 'Ιατρός παθολόγος',
				address: 'Λεωφόρος Αλεξάνδρας 12',
				postalCode: '11473',
				city: 'Αθήνα',
				taxNumber: '000000001',
				taxOffice: 'Α΄ Αθηνών',
				branch: null
			},
			customer: {
				name: 'Φαρμακευτική Αττικής Α.Ε.',
				jobTitle: null,
				address: 'Πατησίων 100',
				postalCode: '10434',
				city: 'Αθήνα',
				taxNumber: '094014201',
				taxOffice: 'ΦΑΕ Αθηνών',
				country: 'GR'
			},
			lines: [
				{
					number: 1,
					description: 'Ιατρική εξέταση',
					quantity: 4,
					vatRate: 0,
					netInCents: 32000,
					totalInCents: 32000
				}
			],
			vat: [{ rate: 0, netInCents: 32000, vatInCents: 0, totalInCents: 32000 }],
			taxes: [{ kind: 'withholding', percent: 20, amountInCents: 6400 }],
			totals: { netInCents: 32000, vatInCents: 0, totalInCents: 25600 },
			payment: { method: 'web-banking', amountInCents: 25600 },
			signing: { uid: 'UID-1', mark: '400001924190841', code: 'CODE-1' },
			// D-W62-EJ (card w62-w14q): a payment by bank transfer has no card's lines.
			cardSigning: null,
			qr: QR,
			deferred: false,
			notes: 'Εξετάσεις Νοεμβρίου.',
			branding: { message: null, logo: null }
		});
	});

	it('🔴 D-W62-E9 · U-65.6 (negative): what is not on the list is dropped — the phone, the ids, an unknown tax or way, a QR that is not `https:`', () => {
		const receipt = mapTillSaleReceipt(
			modelView({
				qr: { value: 'javascript:alert(1)' },
				payment: { method: 'bitcoin', amountInCents: 25600 }
			}) as never
		);
		const text = JSON.stringify(receipt);
		for (const word of ['6971000001', 'never-read', 'smsRecipient', 'sourceErp', 'javascript']) {
			expect(text).not.toContain(word);
		}
		expect(receipt?.qr).toBeNull();
		expect(receipt?.payment.method).toBeNull();
		expect(receipt?.taxes.map((tax) => tax.kind)).toEqual(['withholding']);
		expect(
			mapTillSaleReceipt(modelView({ qr: { value: 'https://user:pass@example.test/q' } }) as never)
				?.qr
		).toBeNull();
	});

	it('D-W62-E9: a deferred transmission says so; a branch of the issuer is its code', () => {
		const deferred = mapTillSaleReceipt(
			modelView({
				transmissionState: 'deferred',
				signing: { uid: 'UID-1', mark: null, authenticationCode: null },
				qr: null,
				issuer: { ...modelView().issuer, branch: { ...modelView().issuer.branch, branchCode: 3 } }
			}) as never
		);
		expect(deferred?.deferred).toBe(true);
		expect(deferred?.signing).toEqual({ uid: 'UID-1', mark: null, code: null });
		expect(deferred?.issuer.branch).toBe(3);
	});

	it('🔴 D-W62-E9 (negative): an answer without a series, a number, an issuer or a total is no receipt', () => {
		expect(mapTillSaleReceipt(null)).toBeNull();
		expect(mapTillSaleReceipt(modelView({ series: null }) as never)).toBeNull();
		expect(
			mapTillSaleReceipt(modelView({ series: { abbreviation: 'ΑΠΥ', number: 0 } }) as never)
		).toBeNull();
		expect(mapTillSaleReceipt(modelView({ issuer: { taxNumber: '1' } }) as never)).toBeNull();
		expect(mapTillSaleReceipt(modelView({ totals: {} }) as never)).toBeNull();
	});
});

describe('🔴 a card payment’s two lines on the paper (wave 6.2, card w62-w14q; D-W62-EJ)', () => {
	const SIGNATURE = 'A1B2C3D4'.repeat(11);
	const TRANSACTION = '0f3c9a2e-5b7d-4e1f-8a6c-2d9b0e4f7a13';
	const POS = { method: 'pos', amountInCents: 25600 };
	const card = (cardSigning: unknown) =>
		mapTillSaleReceipt(modelView({ payment: POS, cardSigning }) as never)?.cardSigning;

	it('D-W62-EJ: a card’s provider signature and AADE transaction id are kept, whole, both — nothing else beside them', () => {
		const both = { providerSignature: SIGNATURE, transactionId: TRANSACTION };
		expect(card(both)).toEqual(both);
		expect(card({ ...both, providerSignature: ` ${SIGNATURE} `, uid: 'TOKEN-1' })).toEqual(both);
		const longest = { ...both, providerSignature: 'S'.repeat(255) };
		expect(card(longest)).toEqual(longest);
	});

	it('D-W62-EJ: without the card’s lines — `null` or none at all (a server before them) — there are none', () => {
		expect(card(null)).toBeNull();
		const before = modelView();
		delete (before as Record<string, unknown>).cardSigning;
		expect(mapTillSaleReceipt(before as never)?.cardSigning).toBeNull();
	});

	it('🔴 D-W62-EJ (negative): a half is none — one missing, empty, blank, past its bound or no word', () => {
		for (const half of [
			{ providerSignature: SIGNATURE },
			{ transactionId: TRANSACTION },
			{ providerSignature: '', transactionId: TRANSACTION },
			{ providerSignature: SIGNATURE, transactionId: '   ' },
			{ providerSignature: 'S'.repeat(256), transactionId: TRANSACTION },
			{ providerSignature: SIGNATURE, transactionId: 42 },
			[SIGNATURE, TRANSACTION],
			`${SIGNATURE} ${TRANSACTION}`
		]) {
			expect(card(half)).toBeNull();
		}
	});
});

describe('🔴 the colour template as the receipt’s layout (wave 6.2, card w62-w14p; D-W62-E9 · E2)', () => {
	it('D-W62-E9: the seeded `modern` — its style, its sections as parts in ITS order, its three colours', () => {
		expect(
			mapTillSaleReceiptLayout(
				templateView({
					layout: 'modern',
					palette: { accent: '#1d3557', background: '#f8fafc', text: '#101828' },
					sections: ['hero', 'issuer', 'meta', 'items', 'totals', 'qr']
				}) as never
			)
		).toEqual({
			style: 'modern',
			parts: ['title', 'issuer', 'customer', 'lines', 'totals', 'signing'],
			palette: { accent: '#1d3557', background: '#f8fafc', text: '#101828' }
		});
	});

	it('D-W62-E9: the seeded `classic` names no `meta` — the customer joins in its own place, after the issuer', () => {
		expect(
			mapTillSaleReceiptLayout(
				templateView({
					layout: 'classic',
					palette: TILL_SALE_PRINT_PALETTE,
					sections: ['header', 'issuer', 'items', 'totals', 'footer']
				}) as never
			).parts
		).toEqual(['title', 'issuer', 'customer', 'lines', 'totals', 'signing']);
		expect(
			mapTillSaleReceiptLayout(templateView({ sections: ['qr', 'items', 'qr', 'logo'] }) as never)
				.parts
		).toEqual(['title', 'issuer', 'customer', 'signing', 'lines', 'totals']);
	});

	it('🔴 D-W62-E9 · E2 (negative): a colour that is no `#rrggbb` is the default’s; another style is `classic`', () => {
		const layout = mapTillSaleReceiptLayout(
			templateView({
				layout: 'brutal',
				palette: { accent: 'red', background: '#fff', text: 'url(https://example.test/x)' },
				sections: ['header']
			}) as never
		);
		expect(layout.style).toBe('classic');
		expect(layout.palette).toEqual(TILL_SALE_PRINT_PALETTE);
		expect(
			mapTillSaleReceiptLayout(
				templateView({ palette: { accent: '#1D3557', text: '#101828;color:red' } }) as never
			).palette
		).toEqual({ ...TILL_SALE_PRINT_PALETTE, accent: '#1D3557' });
	});

	it('🔴 D-W62-E9 (negative): a template that is no colour layout, or none, is the default layout — never its HTML', () => {
		for (const view of [
			null,
			templateView({ layout: 'modern' }, { channel: 'EMAIL' }),
			templateView({ layout: 'modern' }, { contentType: 'HTML' }),
			templateView(null)
		]) {
			expect(mapTillSaleReceiptLayout(view as never)).toEqual(TILL_SALE_RECEIPT_DEFAULT_LAYOUT);
		}
		expect(JSON.stringify(TILL_SALE_RECEIPT_DEFAULT_LAYOUT)).not.toContain('script');
	});

	it('D-W62-E9: the doctor’s template only by a server id', () => {
		expect(tillSaleReceiptTemplateIdOf({ defaultColorPrintTemplateId: TEMPLATE } as never)).toBe(
			TEMPLATE
		);
		expect(
			tillSaleReceiptTemplateIdOf({ defaultColorPrintTemplateId: '../../admin' } as never)
		).toBeNull();
		expect(tillSaleReceiptTemplateIdOf(null)).toBeNull();
	});
});

describe('🔴 the office’s logo and message beside the model (wave 6.3, card w63-w4; D-W63-40)', () => {
	const PNG =
		'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

	it('D-W63-40: the message (trimmed, its line breaks kept) and the logo — a `data:` image of PNG / JPEG / WebP and its size', () => {
		const receipt = mapTillSaleReceipt(
			modelView({
				branding: {
					message: '  Ευχαριστούμε!\nΚαλή ανάρρωση!  ',
					logo: { dataUri: PNG, width: 600, height: 151, storageKey: 'never-read' }
				}
			}) as never
		);
		expect(receipt?.branding).toEqual({
			message: 'Ευχαριστούμε!\nΚαλή ανάρρωση!',
			logo: { dataUri: PNG, width: 600, height: 151 }
		});
		for (const type of ['jpeg', 'webp']) {
			const dataUri = PNG.replace('image/png', `image/${type}`);
			expect(tillReceiptLogoOf({ dataUri, width: 10, height: 10 })?.dataUri).toBe(dataUri);
		}
		expect(tillReceiptBrandingOf({ message: 'x'.repeat(255), logo: null }).message).toHaveLength(
			255
		);
		expect(tillReceiptBrandingOf({ message: '😀'.repeat(255), logo: null }).message).not.toBeNull();
	});

	it('🔴 D-W63-40 · U-65.6 (negative): a link, SVG, another type, a broken or huge text, a size of nothing or past 600 is no logo; a message past 255, empty or no word is none', () => {
		const logo = (change: Record<string, unknown>) =>
			tillReceiptLogoOf({ dataUri: PNG, width: 120, height: 40, ...change });
		for (const dataUri of [
			'https://example.test/logo.png',
			'javascript:alert(1)',
			'data:image/svg+xml;base64,PHN2Zy8+',
			'data:image/gif;base64,R0lGODlh',
			'data:text/html;base64,PGI+eDwvYj4=',
			'data:image/png,<svg onload=alert(1)>',
			'data:image/png;base64,AAAA"><script>',
			` ${PNG}`,
			`data:image/png;base64,${'A'.repeat(280_001)}`,
			42
		]) {
			expect(logo({ dataUri }), String(dataUri).slice(0, 40)).toBeNull();
		}
		for (const size of [0, -1, 1.5, 601, '120', null]) {
			expect(logo({ width: size }), String(size)).toBeNull();
			expect(logo({ height: size }), String(size)).toBeNull();
		}
		expect(tillReceiptLogoOf(null)).toBeNull();
		expect(tillReceiptLogoOf([PNG])).toBeNull();
		for (const message of ['x'.repeat(256), '   ', '', 42, null, ['a']]) {
			expect(tillReceiptBrandingOf({ message, logo: null }).message).toBeNull();
		}
		expect(tillReceiptBrandingOf('<b>x</b>')).toEqual({ message: null, logo: null });
		expect(mapTillSaleReceipt(modelView({ branding: null }) as never)?.branding).toEqual({
			message: null,
			logo: null
		});
	});
});
