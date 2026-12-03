import { describe, expect, it } from 'vitest';
import {
	tillSectionNeedsAttention,
	tillSettingsGroups,
	tillSettingsSectionLabel,
	tillSettingsSections
} from './index';

describe('the register of «Ρυθμίσεις ταμείου» (wave 6.1, screen 98, D-W61-2I, D-W61-08)', () => {
	// Widened by D-W61-39 (card w61-w3, screen 100): «Έδρα και ιατρεία» joins with its screen, second in the first group.
	// Widened by D-W61-4D (card w61-w4, screen 101): «Σύνδεση με τον πάροχο» joins with its screen, third (the plug).
	// Widened by D-W61-59 (card w61-w5, screen 102): a SECOND group, «Σειρές παραστατικών» alone in it (the list).
	// Widened by D-W61-77 (card w61-w7, screen 104): «Είδη και τιμές» joins the second group, under it (the price tag).
	it('🔴 D-W61-08 · D-W61-2I · D-W61-39 · D-W61-4D · D-W61-59 · D-W61-77: in groups — «Στοιχεία επιχείρησης» (the building), «Έδρα και ιατρεία» (the pin) and «Σύνδεση με τον πάροχο» (the plug); since screen 102 a second group with «Σειρές παραστατικών» (the list), since screen 104 «Είδη και τιμές» under it (the price tag); every other row joins with its screen', () => {
		expect(tillSettingsGroups).toEqual([
			[
				{ id: 'business', icon: 'business-outline' },
				{ id: 'offices', icon: 'location-outline' },
				{ id: 'provider', icon: 'power-plug-outline' }
			],
			[
				{ id: 'series', icon: 'list-outline' },
				{ id: 'items', icon: 'pricetag-outline' }
			]
		]);
		expect(tillSettingsSections.map((section) => section.id)).toEqual([
			'business',
			'offices',
			'provider',
			'series',
			'items'
		]);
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
});
