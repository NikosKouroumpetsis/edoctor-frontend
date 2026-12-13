import { describe, expect, it } from 'vitest';
import {
	isTillSettingsLink,
	tillDevicesAttention,
	tillPayAttention,
	tillSectionNeedsAttention,
	tillSettingsGroups,
	tillSettingsLinkLabel,
	tillSettingsRowKey,
	tillSettingsSectionLabel,
	tillSettingsSections
} from './index';

describe('the register of «Ρυθμίσεις ταμείου» (wave 6.1, screen 98, D-W61-2I, D-W61-08)', () => {
	// Widened by D-W61-39 (card w61-w3, screen 100): «Έδρα και ιατρεία» joins with its screen, second in the first group.
	// Widened by D-W61-4D (card w61-w4, screen 101): «Σύνδεση με τον πάροχο» joins with its screen, third (the plug).
	// Widened by D-W61-59 (card w61-w5, screen 102): a SECOND group, «Σειρές παραστατικών» alone in it (the list).
	// Widened by D-W61-77 (card w61-w7, screen 104): «Είδη και τιμές» joins the second group, under it (the price tag).
	// Widened by D-W62-14 (card w62-w1, screen 120): a THIRD group, «Τρόποι πληρωμής» alone in it (the wallet).
	// Widened by D-W62-2D (card w62-w2, screen 121): «Τερματικά καρτών» under it in the third group (the terminal).
	// Widened by D-W62-46 (card w62-w4, screen 118): the door «Πελατολόγιο» after «Είδη και τιμές» (the people) — a link out,
	// never a section (the sections stay seven).
	// Widened by D-W63-11 (card w63-w1, screen 124): a FOURTH group, «Συσκευές και εκτυπωτές» alone in it (the printer);
	// «Εμφάνιση απόδειξης» and «Αποστολή με email και SMS» join it with their screens (127, 128; D-W63-0P).
	// Widened by D-W63-40 (card w63-w4, screen 127): «Εμφάνιση απόδειξης» under it in the fourth group (the receipt).
	// Widened by D-W63-58 (card w63-w5, screen 128): «Αποστολή με email και SMS» third in the fourth group (the paper plane);
	// the prototype's ten rows are all here.
	it('🔴 D-W61-08 · D-W61-2I · D-W61-39 · D-W61-4D · D-W61-59 · D-W61-77: in groups — «Στοιχεία επιχείρησης» (the building), «Έδρα και ιατρεία» (the pin) and «Σύνδεση με τον πάροχο» (the plug); since screen 102 a second group with «Σειρές παραστατικών» (the list), since screen 104 «Είδη και τιμές» under it (the price tag); every other row joins with its screen', () => {
		expect(tillSettingsGroups).toEqual([
			[
				{ id: 'business', icon: 'business-outline' },
				{ id: 'offices', icon: 'location-outline' },
				{ id: 'provider', icon: 'power-plug-outline' }
			],
			[
				{ id: 'series', icon: 'list-outline' },
				{ id: 'items', icon: 'pricetag-outline' },
				{ link: 'customers', icon: 'people-outline' }
			],
			[
				{ id: 'pay', icon: 'wallet-outline' },
				{ id: 'terminals', icon: 'calculator-outline' }
			],
			[
				{ id: 'devices', icon: 'print-outline' },
				{ id: 'look', icon: 'receipt-outline' },
				{ id: 'delivery', icon: 'send-outline' }
			]
		]);
		expect(tillSettingsSections.map((section) => section.id)).toEqual([
			'business',
			'offices',
			'provider',
			'series',
			'items',
			'pay',
			'terminals',
			'devices',
			'look',
			'delivery'
		]);
		expect(tillSettingsSectionLabel('delivery', 'el')).toBe('Αποστολή με email και SMS');
		expect(tillSettingsSectionLabel('delivery', 'en')).toBe('Sending by email and SMS');
		expect(tillSettingsSectionLabel('look', 'el')).toBe('Εμφάνιση απόδειξης');
		expect(tillSettingsSectionLabel('look', 'en')).toBe('Receipt appearance');
		expect(tillSettingsSectionLabel('devices', 'el')).toBe('Συσκευές και εκτυπωτές');
		expect(tillSettingsSectionLabel('devices', 'en')).toBe('Devices and printers');
		expect(tillSettingsSectionLabel('pay', 'el')).toBe('Τρόποι πληρωμής');
		expect(tillSettingsSectionLabel('terminals', 'el')).toBe('Τερματικά καρτών');
		expect(tillSettingsSectionLabel('terminals', 'en')).toBe('Card terminals');
		expect(tillSettingsSectionLabel('pay', 'en')).toBe('Payment methods');
		expect(tillSettingsSectionLabel('series', 'el')).toBe('Σειρές παραστατικών');
		expect(tillSettingsSectionLabel('series', 'en')).toBe('Document series');
		expect(tillSettingsSectionLabel('items', 'el')).toBe('Είδη και τιμές');
		expect(tillSettingsSectionLabel('items', 'en')).toBe('Items and prices');
		expect(tillSettingsSectionLabel('provider', 'el')).toBe('Σύνδεση με τον πάροχο');
		expect(tillSettingsSectionLabel('provider', 'en')).toBe('Provider connection');
		expect(tillSettingsSectionLabel('business', 'el')).toBe('Στοιχεία επιχείρησης');
		expect(tillSettingsSectionLabel('business', 'en')).toBe('Business details');
		expect(tillSettingsSectionLabel('offices', 'el')).toBe('Έδρα και ιατρεία');
		expect(tillSettingsSectionLabel('offices', 'en')).toBe('Seat and offices');
	});

	it('🔴 D-W61-39: «Έδρα και ιατρεία» wears the dot while the readiness says `ERP_ISSUER_HQ_MISSING` (no seat yet, or one that waits); another step missing is not its own', () => {
		expect(tillSectionNeedsAttention('offices', ['ERP_ISSUER_HQ_MISSING'])).toBe(true);
		expect(tillSectionNeedsAttention('offices', ['ERP_ISSUER_MISSING', 'ESP_MISSING'])).toBe(false);
		expect(tillSectionNeedsAttention('business', ['ERP_ISSUER_HQ_MISSING'])).toBe(false);
	});

	it('🔴 D-W61-4D: «Σύνδεση με τον πάροχο» wears the dot while the readiness says `ESP_MISSING` (none) or `ESP_UNVERIFIED` (dropped); another step missing is not its own', () => {
		expect(tillSectionNeedsAttention('provider', ['ESP_MISSING'])).toBe(true);
		expect(tillSectionNeedsAttention('provider', ['ESP_UNVERIFIED'])).toBe(true);
		expect(
			tillSectionNeedsAttention('provider', ['ERP_ISSUER_MISSING', 'ERP_SERIES_MISSING'])
		).toBe(false);
		expect(tillSectionNeedsAttention('business', ['ESP_MISSING', 'ESP_UNVERIFIED'])).toBe(false);
	});

	it('🔴 D-W61-2I (`till.js` `tsWarn`): «Στοιχεία επιχείρησης» wears the dot while the readiness says `ERP_ISSUER_MISSING`; another step missing is not its own', () => {
		expect(tillSectionNeedsAttention('business', ['ERP_ISSUER_MISSING', 'ESP_MISSING'])).toBe(true);
		expect(tillSectionNeedsAttention('business', ['ESP_MISSING', 'ERP_SERIES_MISSING'])).toBe(
			false
		);
		expect(tillSectionNeedsAttention('business', [])).toBe(false);
	});

	it('🔴 D-W61-59 · U-250: «Σειρές παραστατικών» — never «Σειρές» alone; no blocker of the readiness is its own (the readiness counts the doctor’s series, its dot is an office’s, `tillSeriesGapsQuery`)', () => {
		expect(tillSettingsSectionLabel('series', 'el')).not.toBe('Σειρές');
		expect(
			tillSectionNeedsAttention('series', [
				'ERP_SERIES_MISSING',
				'ERP_ISSUER_MISSING',
				'ERP_ISSUER_HQ_MISSING',
				'ESP_MISSING'
			])
		).toBe(false);
	});

	it('🔴 D-W61-77: «Είδη και τιμές» never wears a dot — no blocker of the readiness is its own', () => {
		expect(
			tillSectionNeedsAttention('items', [
				'ERP_SERIES_MISSING',
				'ERP_ISSUER_MISSING',
				'ERP_ISSUER_HQ_MISSING',
				'ESP_MISSING',
				'ESP_UNVERIFIED',
				'PAYMENTS_SETUP_MISSING'
			])
		).toBe(false);
	});

	it('🔴 D-W62-18: «Τρόποι πληρωμής» wears the dot while an office of a till has no way that works — no blocker of the readiness is its own (`ERP_PAYMENT_METHOD_MISSING` is every office at once)', () => {
		expect(
			tillPayAttention([
				{ till: true, payWorks: true },
				{ till: true, payWorks: false }
			])
		).toBe(true);
		expect(
			tillPayAttention([
				{ till: true, payWorks: true },
				{ till: false, payWorks: false }
			])
		).toBe(false);
		expect(tillPayAttention([])).toBe(false);
		expect(tillSectionNeedsAttention('pay', ['ERP_PAYMENT_METHOD_MISSING'])).toBe(false);
	});
});

describe('🔴 D-W62-46 · the door «Πελατολόγιο» of «Ρυθμίσεις ταμείου» (wave 6.2, screen 118, U-287.1)', () => {
	// Widened by D-W63-11 (card w63-w1, screen 124): «Συσκευές και εκτυπωτές» after «Τερματικά καρτών», a section.
	// Widened by D-W63-40 (card w63-w4, screen 127): «Εμφάνιση απόδειξης» after it, a section.
	// Widened by D-W63-58 (card w63-w5, screen 128): «Αποστολή με email και SMS» after it, a section.
	it('🔴 D-W62-46 · D-W62-44: one row leads out — «Πελατολόγιο» (the menu’s word, U-173), after «Είδη και τιμές»; a link is never a section', () => {
		const rows = tillSettingsGroups.flat();
		expect(rows.filter(isTillSettingsLink)).toEqual([
			{ link: 'customers', icon: 'people-outline' }
		]);
		expect(rows.map(tillSettingsRowKey)).toEqual([
			'business',
			'offices',
			'provider',
			'series',
			'items',
			'customers',
			'pay',
			'terminals',
			'devices',
			'look',
			'delivery'
		]);
		expect(tillSettingsSections.some((section) => (section.id as string) === 'customers')).toBe(
			false
		);
		expect(tillSettingsLinkLabel('customers', 'el')).toBe('Πελατολόγιο');
		expect(tillSettingsLinkLabel('customers', 'en')).toBe('Customers');
	});
});

describe('🔴 D-W63-04 · the dot of «Συσκευές και εκτυπωτές» (wave 6.3, screen 124, card w63-w1)', () => {
	it('🔴 D-W63-04: an office with a device whose printer failed its last print (the readiness’ `printerAttention`) — never a blocker of the readiness', () => {
		expect(tillDevicesAttention([{}, { printerAttention: true }])).toBe(true);
		expect(tillDevicesAttention([{}, { printerAttention: false }])).toBe(false);
		expect(tillDevicesAttention([])).toBe(false);
		expect(
			tillSectionNeedsAttention('devices', [
				'ERP_SERIES_MISSING',
				'ERP_ISSUER_MISSING',
				'ERP_ISSUER_HQ_MISSING',
				'ESP_MISSING',
				'ESP_UNVERIFIED',
				'PAYMENTS_SETUP_MISSING',
				'ERP_PAYMENT_METHOD_MISSING'
			])
		).toBe(false);
	});
});

describe('🔴 D-W63-40 · «Εμφάνιση απόδειξης» of «Ρυθμίσεις ταμείου» (wave 6.3, screen 127, card w63-w4)', () => {
	it('D-W63-40: no dot of its own — no blocker of the readiness is its own (a logo or a message is never owed)', () => {
		expect(
			tillSectionNeedsAttention('look', [
				'ERP_SERIES_MISSING',
				'ERP_ISSUER_MISSING',
				'ERP_ISSUER_HQ_MISSING',
				'ESP_MISSING',
				'ESP_UNVERIFIED',
				'PAYMENTS_SETUP_MISSING',
				'ERP_PAYMENT_METHOD_MISSING'
			])
		).toBe(false);
	});
});

describe('🔴 D-W63-58 · «Αποστολή με email και SMS» of «Ρυθμίσεις ταμείου» (wave 6.3, screen 128, card w63-w5)', () => {
	it('D-W63-58: no dot of its own — no blocker of the readiness is its own («Μόνο τυπωμένη» and «Τελείωσαν τα SMS» are told on its page)', () => {
		expect(
			tillSectionNeedsAttention('delivery', [
				'ERP_SERIES_MISSING',
				'ERP_ISSUER_MISSING',
				'ERP_ISSUER_HQ_MISSING',
				'ESP_MISSING',
				'ESP_UNVERIFIED',
				'PAYMENTS_SETUP_MISSING',
				'ERP_PAYMENT_METHOD_MISSING'
			])
		).toBe(false);
	});
});
