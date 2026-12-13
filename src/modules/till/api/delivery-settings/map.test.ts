import { describe, expect, it } from 'vitest';
import {
	mapTillDeliveryPreview,
	mapTillDeliverySettings,
	mapTillDeliveryTestSentTo,
	toTillDeliveryWaysBody
} from './map';

/*
 * Wave 6.3 · screen 128 «Αποστολή με email και SMS» (card w63-w5; D-W63-50 … 56, U-169, U-65.6): the page's facts against the
 * contract (`w63-b5` «Διαδρομές»). Synthetic values only.
 */

const LOGO =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const email = (extra: Record<string, unknown> = {}) => ({
	subject: 'Η απόδειξή σας ΑΠΥ-Α 128 · Ιατρείο Δοκιμών',
	fromName: 'Ιατρείο Δοκιμών μέσω eDoctor',
	logo: { dataUri: LOGO, width: 600, height: 151 },
	documentNumber: 'ΑΠΥ-Α 128',
	issuerLine: 'Ιατρείο Δοκιμών, Καρδιολόγος · 11/12/2026 10:42',
	amount: '90,00 €',
	paymentMethod: 'Κάρτα',
	documentUrl: 'https://provider.example.test/receipt/7KQ2M9XA',
	mark: '400001924190841',
	uid: '9C1E7A44D2B03F58E61A0B7C3D9E2F41',
	authenticationCode: 'SEED128AUTHCODE',
	message: '  Ευχαριστούμε!  ',
	address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα',
	phone: '210 692 4410',
	attachmentName: 'ΑΠΥ-Α 128.pdf',
	...extra
});

describe('🔴 «Αποστολή με email και SMS» against the contract (wave 6.3, card w63-w5, screen 128)', () => {
	it('🔴 D-W63-50 · D-W63-51: the doctor’s two ways (PRINT is the server’s), who sends the SMS and the units ONLY from eDoctor; ids, the design and the dates dropped', () => {
		const settings = mapTillDeliverySettings({
			id: '0199c000-0000-7000-8000-000000000301',
			enabledDeliveryMethods: ['PRINT', 'SMS'],
			defaultColorPrintTemplateId: '55555555-5555-4555-8555-555555555555',
			createdAt: null,
			updatedAt: null,
			receiptSms: { sender: 'PLATFORM', unitsLeft: 240 }
		});
		expect(settings).toEqual({ email: false, sms: true, smsSender: 'PLATFORM', unitsLeft: 240 });
		expect(
			mapTillDeliverySettings({
				enabledDeliveryMethods: ['PRINT', 'EMAIL'],
				receiptSms: { sender: 'PROVIDER', unitsLeft: 240 }
			})
		).toEqual({ email: true, sms: false, smsSender: 'PROVIDER', unitsLeft: null });
	});

	it('D-W63-50 (negative): a sender off the closed two is the provider (no count claimed); units that are no whole number ≥ 0 are none; no list is both off; an answer that is none is `null`', () => {
		expect(
			mapTillDeliverySettings({
				enabledDeliveryMethods: 'EMAIL',
				receiptSms: { sender: 'SOMEONE', unitsLeft: 5 }
			})
		).toEqual({ email: false, sms: false, smsSender: 'PROVIDER', unitsLeft: null });
		for (const wrong of [-1, 1.5, '240', null, Number.NaN]) {
			expect(
				mapTillDeliverySettings({
					enabledDeliveryMethods: [],
					receiptSms: { sender: 'PLATFORM', unitsLeft: wrong }
				})?.unitsLeft,
				String(wrong)
			).toBeNull();
		}
		expect(mapTillDeliverySettings(null)).toBeNull();
		expect(mapTillDeliverySettings([])).toBeNull();
	});

	it('🔴 D-W63-51: a switch writes the open ways alone — never PRINT; none open is «Μόνο τυπωμένη» (an empty list)', () => {
		expect(toTillDeliveryWaysBody({ email: true, sms: true })).toEqual({
			enabledDeliveryMethods: ['EMAIL', 'SMS']
		});
		expect(toTillDeliveryWaysBody({ email: false, sms: true })).toEqual({
			enabledDeliveryMethods: ['SMS']
		});
		expect(toTillDeliveryWaysBody({ email: false, sms: false })).toEqual({
			enabledDeliveryMethods: []
		});
	});

	it('🔴 D-W63-56 · D-W63-59: the email as FACTS — `authenticationCode` in the small line, the logo’s `data:` image, the button only as a yes (the link is never kept), the message trimmed; and the SMS with its units', () => {
		const preview = mapTillDeliveryPreview({
			email: email(),
			sms: { sender: 'PLATFORM', text: 'Ιατρείο Δοκιμών · ΑΠΥ-Α-128\nΠερισσότερα: x', units: 2 }
		});
		expect(preview).toEqual({
			email: {
				subject: 'Η απόδειξή σας ΑΠΥ-Α 128 · Ιατρείο Δοκιμών',
				fromName: 'Ιατρείο Δοκιμών μέσω eDoctor',
				logo: { dataUri: LOGO, width: 600, height: 151 },
				documentNumber: 'ΑΠΥ-Α 128',
				issuerLine: 'Ιατρείο Δοκιμών, Καρδιολόγος · 11/12/2026 10:42',
				amount: '90,00 €',
				paymentMethod: 'Κάρτα',
				button: true,
				signing: {
					mark: '400001924190841',
					uid: '9C1E7A44D2B03F58E61A0B7C3D9E2F41',
					authenticationCode: 'SEED128AUTHCODE'
				},
				message: 'Ευχαριστούμε!',
				address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα',
				phone: '210 692 4410',
				attachmentName: 'ΑΠΥ-Α 128.pdf'
			},
			sms: { text: 'Ιατρείο Δοκιμών · ΑΠΥ-Α-128\nΠερισσότερα: x', units: 2 }
		});
		expect(JSON.stringify(preview)).not.toContain('provider.example.test');
		expect(
			mapTillDeliveryPreview({
				email: email(),
				sms: { sender: 'PROVIDER', text: null, units: null }
			})?.sms
		).toEqual({ text: null, units: null });
	});

	it('🔴 U-65.6 · D-W63-40 (negative): a logo that is a link, an SVG, a script or broken is none; a document link that is not `https:` (or carries credentials) gives no button; an email without its sender, subject, number, amount, way or PDF is none', () => {
		const logos = [
			{ dataUri: 'https://attacker.example/logo.png', width: 600, height: 151 },
			{ dataUri: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', width: 600, height: 151 },
			{ dataUri: 'javascript:alert(1)', width: 600, height: 151 },
			{ dataUri: LOGO, width: 0, height: 151 },
			{ dataUri: LOGO, width: 601, height: 151 },
			'logo.png'
		];
		for (const logo of logos) {
			expect(mapTillDeliveryPreview({ email: email({ logo }), sms: {} })?.email?.logo).toBeNull();
		}
		for (const documentUrl of [
			'http://provider.example.test/r/1',
			'javascript:alert(1)',
			'https://user:pass@provider.example.test/r/1',
			'not a link',
			null
		]) {
			expect(
				mapTillDeliveryPreview({ email: email({ documentUrl }), sms: {} })?.email?.button,
				String(documentUrl)
			).toBe(false);
		}
		for (const field of [
			'subject',
			'fromName',
			'documentNumber',
			'amount',
			'paymentMethod',
			'attachmentName'
		]) {
			expect(
				mapTillDeliveryPreview({ email: email({ [field]: '   ' }), sms: {} })?.email,
				field
			).toBeNull();
		}
		expect(
			mapTillDeliveryPreview({ email: email({ subject: 'x'.repeat(301) }), sms: {} })?.email
		).toBeNull();
		expect(
			mapTillDeliveryPreview({ email: email({ message: 'μ'.repeat(256) }), sms: {} })?.email
				?.message
		).toBeNull();
		expect(mapTillDeliveryPreview({ email: email(), sms: { units: 0 } })?.sms.units).toBeNull();
		expect(mapTillDeliveryPreview(null)).toBeNull();
	});

	it('🔴 D-W63-55 · U-169: the test’s address ONLY as the server masked it — a whole address is never kept', () => {
		expect(mapTillDeliveryTestSentTo({ sentTo: 'd***s@seed.edoctor.test' })).toBe(
			'd***s@seed.edoctor.test'
		);
		expect(mapTillDeliveryTestSentTo({ sentTo: 'e•••@seed.edoctor.test' })).toBe(
			'e•••@seed.edoctor.test'
		);
		expect(mapTillDeliveryTestSentTo({ sentTo: 'doctor@seed.edoctor.test' })).toBeNull();
		expect(mapTillDeliveryTestSentTo({ sentTo: '' })).toBeNull();
		expect(mapTillDeliveryTestSentTo(null)).toBeNull();
	});
});
