import { describe, expect, it } from 'vitest';
import {
	isTillDeliveryPrintOnly,
	isTillDeliverySmsSpent,
	isTillDeliveryWay,
	tillDeliveryOfficeLine,
	tillDeliveryShownTab,
	tillDeliverySigningLine,
	tillDeliverySmsUnitsLine,
	tillDeliverySwitchLine,
	tillDeliveryTabs,
	tillDeliveryTestLine,
	tillDeliveryUnitsLine
} from '.';

/* Wave 6.3 · screen 128 «Αποστολή με email και SMS» (card w63-w5; D-W63-50 … 58): the page's words, word for word from
 * `128-send.html` «Νέα κείμενα» and `print.js` `sendBody` / `smsPreview` (U-140). */

describe('🔴 «Αποστολή με email και SMS» — the words (wave 6.3, card w63-w5, screen 128)', () => {
	it('🔴 D-W63-51 (`print.js` `sw`): each switch’s line, on and off; the SMS as its sender sends it', () => {
		expect(tillDeliverySwitchLine('email', true, 'PLATFORM', 'el')).toBe(
			'Η απόδειξη πάει με email, συνημμένη σε PDF.'
		);
		expect(tillDeliverySwitchLine('email', false, 'PLATFORM', 'el')).toBe(
			'Κλειστό· η «Πληρωμή» δεν δείχνει «Email».'
		);
		expect(tillDeliverySwitchLine('sms', true, 'PLATFORM', 'el')).toBe(
			'Ο ασθενής παίρνει SMS με τον σύνδεσμο του παραστατικού.'
		);
		expect(tillDeliverySwitchLine('sms', true, 'PROVIDER', 'el')).toBe(
			'Ο ασθενής παίρνει SMS από τον πάροχο, μαζί με τη διαβίβαση.'
		);
		expect(tillDeliverySwitchLine('sms', false, 'PROVIDER', 'el')).toBe(
			'Κλειστό· η «Πληρωμή» δεν δείχνει «SMS».'
		);
		expect(tillDeliverySwitchLine('email', true, 'PLATFORM', 'en')).toBe(
			'The receipt goes by email, attached as a PDF.'
		);
	});

	it('🔴 D-W63-51 · D-W63-50: «Μόνο τυπωμένη» with both off; «Τελείωσαν τα SMS» only for eDoctor’s SMS, on, with no unit', () => {
		expect(isTillDeliveryPrintOnly({ email: false, sms: false })).toBe(true);
		expect(isTillDeliveryPrintOnly({ email: false, sms: true })).toBe(false);
		const spent = { email: true, sms: true, smsSender: 'PLATFORM' as const, unitsLeft: 0 };
		expect(isTillDeliverySmsSpent(spent)).toBe(true);
		expect(isTillDeliverySmsSpent({ ...spent, unitsLeft: 1 })).toBe(false);
		expect(isTillDeliverySmsSpent({ ...spent, sms: false })).toBe(false);
		expect(isTillDeliverySmsSpent({ ...spent, smsSender: 'PROVIDER', unitsLeft: null })).toBe(
			false
		);
	});

	it('🔴 D-W63-57 · D-W63-56: «Υπόλοιπο: {ν} SMS · …» and «Περίπου {ν} μονάδες: …» (one «μονάδα»); none without a count', () => {
		expect(tillDeliveryUnitsLine(12400, 'el')).toBe(
			'Υπόλοιπο: 12.400 SMS · κάθε απόδειξη με SMS χρησιμοποιεί μονάδες'
		);
		expect(tillDeliveryUnitsLine(null, 'el')).toBe('');
		expect(tillDeliverySmsUnitsLine(2, 'el')).toBe(
			'Περίπου 2 μονάδες: με ελληνικά, μία μονάδα χωράει 70 χαρακτήρες.'
		);
		expect(tillDeliverySmsUnitsLine(1, 'el')).toBe(
			'Περίπου 1 μονάδα: με ελληνικά, μία μονάδα χωράει 70 χαρακτήρες.'
		);
		expect(tillDeliverySmsUnitsLine(null, 'el')).toBe('');
	});

	it('🔴 D-W63-58 (`print.js` `tabs`, `cur`): the preview’s tabs are the open ways, Email first; the chosen one while open, else the first open one; none open is none', () => {
		expect(tillDeliveryTabs({ email: true, sms: true }, 'el')).toEqual([
			{ value: 'email', label: 'Email' },
			{ value: 'sms', label: 'SMS' }
		]);
		expect(tillDeliveryTabs({ email: false, sms: true }, 'el')).toEqual([
			{ value: 'sms', label: 'SMS' }
		]);
		expect(tillDeliveryShownTab('sms', { email: true, sms: true })).toBe('sms');
		expect(tillDeliveryShownTab('email', { email: false, sms: true })).toBe('sms');
		expect(tillDeliveryShownTab('sms', { email: true, sms: false })).toBe('email');
		expect(tillDeliveryShownTab('email', { email: false, sms: false })).toBeNull();
		expect(isTillDeliveryWay('email')).toBe(true);
		expect(isTillDeliveryWay('print')).toBe(false);
		expect(isTillDeliveryWay('constructor')).toBe(false);
	});

	it('🔴 D-W63-53 · D-W63-59: the email’s small line — each part only when there, the code as «Κωδικός αυθεντικοποίησης»; the office’s line', () => {
		expect(
			tillDeliverySigningLine(
				{ mark: '400001924190841', uid: '9C1E', authenticationCode: 'SEED128AUTHCODE' },
				'el'
			)
		).toBe('MARK 400001924190841 · UID 9C1E · Κωδικός αυθεντικοποίησης SEED128AUTHCODE');
		expect(
			tillDeliverySigningLine(
				{ mark: '400001924190841', uid: null, authenticationCode: null },
				'el'
			)
		).toBe('MARK 400001924190841');
		expect(tillDeliverySigningLine({ mark: null, uid: null, authenticationCode: null }, 'el')).toBe(
			''
		);
		expect(tillDeliveryOfficeLine('Πατησίων 45, 106 81 Αθήνα', '210 692 4410')).toBe(
			'Πατησίων 45, 106 81 Αθήνα · 210 692 4410'
		);
		expect(tillDeliveryOfficeLine(null, '210 692 4410')).toBe('210 692 4410');
		expect(tillDeliveryOfficeLine(null, null)).toBe('');
	});

	it('🔴 D-W63-55: «Στάλθηκε δοκιμή στο {κρυμμένο}, σήμερα {ώρα}.» — the device’s own clock', () => {
		const at = (hour: number, minute: number) => new Date(2026, 11, 12, hour, minute).getTime();
		expect(tillDeliveryTestLine('d***s@seed.edoctor.test', at(9, 5), 'el')).toBe(
			'Στάλθηκε δοκιμή στο d***s@seed.edoctor.test, σήμερα 09:05.'
		);
		expect(tillDeliveryTestLine('d***s@seed.edoctor.test', at(18, 40), 'en')).toBe(
			'A test was sent to d***s@seed.edoctor.test, today 18:40.'
		);
	});
});
