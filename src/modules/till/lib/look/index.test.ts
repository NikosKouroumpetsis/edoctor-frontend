import { describe, expect, it } from 'vitest';
import {
	isTillLookPaper,
	TILL_LOOK_LOGO_ACCEPT,
	TILL_LOOK_LOGO_RULES,
	tillLookCopyLabel,
	tillLookCopyTargets,
	tillLookDesignChoices,
	tillLookLogoProblemWords,
	tillLookMessageCounter,
	tillLookMessageTyped,
	tillLookPaperLabel,
	tillLookPaperTabs,
	tillLookSuggestions
} from './index';

const LOGO = { dataUri: 'data:image/png;base64,AAAA', width: 120, height: 40 };
const OTHER_LOGO = { dataUri: 'data:image/png;base64,BBBB', width: 120, height: 40 };

describe('🔴 «Εμφάνιση απόδειξης» in words (wave 6.3, screen 127, card w63-w4; D-W63-40 … 46)', () => {
	it('D-W63-43: the logo’s rules — PNG, JPEG or WebP, 2 MB at most, 200 pixels across at least — and the chooser’s types', () => {
		expect(TILL_LOOK_LOGO_RULES).toEqual({
			types: ['image/png', 'image/jpeg', 'image/webp'],
			maxBytes: 2_097_152,
			minWidth: 200,
			minHeight: 1
		});
		expect(TILL_LOOK_LOGO_ACCEPT).toBe('image/png,image/jpeg,image/webp');
	});

	it('D-W63-43 (`127-look.html` «Λάθη»): a logo too small says why and its width; too heavy, no picture — one sentence each', () => {
		expect(tillLookLogoProblemWords({ kind: 'small', width: 120 }, 'el')).toEqual({
			title: 'Το λογότυπο είναι πολύ μικρό',
			lines: [
				'Χρειάζεται πλάτος τουλάχιστον 200 pixel για να διαβάζεται στο χαρτί. Αυτό έχει 120. Διαλέξτε μεγαλύτερη εικόνα.'
			]
		});
		expect(tillLookLogoProblemWords({ kind: 'small', width: null }, 'el').lines).toEqual([
			'Χρειάζεται πλάτος τουλάχιστον 200 pixel για να διαβάζεται στο χαρτί. Διαλέξτε μεγαλύτερη εικόνα.'
		]);
		expect(tillLookLogoProblemWords({ kind: 'size' }, 'el')).toEqual({
			title: 'Η εικόνα είναι μεγαλύτερη από 2 MB.',
			lines: []
		});
		expect(tillLookLogoProblemWords({ kind: 'type' }, 'el').title).toBe(
			'Διαλέξτε εικόνα PNG, JPEG ή WebP.'
		);
		expect(tillLookLogoProblemWords({ kind: 'small', width: 120 }, 'en').title).toBe(
			'The logo is too small'
		);
	});

	it('🔴 D-W63-45 · U-65.6: the message keeps its line breaks, never a control character, 255 characters at most (by code point); its counter', () => {
		expect(tillLookMessageTyped('Ευχαριστούμε!\r\nΚαλή ανάρρωση!')).toBe(
			'Ευχαριστούμε!\nΚαλή ανάρρωση!'
		);
		expect(tillLookMessageTyped('a\u0000b\u0007c\td\u001be\u007ff\u0085g')).toBe('abcdefg');
		expect(tillLookMessageTyped('x'.repeat(300))).toHaveLength(255);
		expect([...tillLookMessageTyped('😀'.repeat(300))]).toHaveLength(255);
		expect(tillLookMessageCounter('Ευχαριστούμε για την προτίμηση!', 'el')).toBe(
			'31 / 255 χαρακτήρες. Κενό = χωρίς μήνυμα.'
		);
		expect(tillLookMessageCounter('', 'en')).toBe('0 / 255 characters. Empty = no message.');
	});

	it('🔴 U-214 (`print.js` `LK_CHIPS`): three suggestions, the third with the office’s phone as the prototype writes it; without a phone two', () => {
		expect(tillLookSuggestions('2106924410', 'el')).toEqual([
			'Ευχαριστούμε για την προτίμηση!',
			'Καλή ανάρρωση!',
			'Για ραντεβού: 210 692 4410'
		]);
		expect(tillLookSuggestions(null, 'el')).toEqual([
			'Ευχαριστούμε για την προτίμηση!',
			'Καλή ανάρρωση!'
		]);
		expect(tillLookSuggestions('', 'en')).toEqual([
			'Thank you for your preference!',
			'Get well soon!'
		]);
	});

	it('🔴 D-W63-44 (`print.js` `copy`): «Ίδιο … και στο ιατρείο …» for each other till that differs, while this office has one', () => {
		const others = [
			{ id: 'o2', title: 'Πατησίων 45', look: { message: null, logo: null } },
			{ id: 'o3', title: 'Ερμού 2', look: { message: 'Καλή ανάρρωση!', logo: LOGO } },
			{ id: 'o4', title: 'Σόλωνος 9', look: { message: 'Άλλο', logo: OTHER_LOGO } }
		];
		const current = { message: 'Καλή ανάρρωση!', logo: LOGO };
		expect(tillLookCopyTargets('logo', current, others)).toEqual([
			{ id: 'o2', title: 'Πατησίων 45' },
			{ id: 'o4', title: 'Σόλωνος 9' }
		]);
		expect(tillLookCopyTargets('message', current, others).map((office) => office.id)).toEqual([
			'o2',
			'o4'
		]);
		expect(tillLookCopyTargets('logo', { message: null, logo: null }, others)).toEqual([]);
		expect(tillLookCopyTargets('message', { message: null, logo: LOGO }, others)).toEqual([]);
		expect(tillLookCopyTargets('logo', current, [])).toEqual([]);
		expect(tillLookCopyLabel('logo', 'Πατησίων 45', 'el')).toBe(
			'Ίδιο λογότυπο και στο ιατρείο Πατησίων 45'
		);
		expect(tillLookCopyLabel('message', 'Πατησίων 45', 'el')).toBe(
			'Ίδιο μήνυμα και στο ιατρείο Πατησίων 45'
		);
	});

	it('D-W63-46 (`print.js` `tpl`): «Κλασική» / «Μοντέρνα» with their lines — only a design the server offers', () => {
		expect(tillLookDesignChoices({ classic: 'c', modern: 'm', chosen: 'modern' }, 'el')).toEqual([
			{
				value: 'classic',
				label: 'Κλασική',
				note: 'Λευκό χαρτί, τίτλος και γραμμές σε σκούρο μπλε.'
			},
			{ value: 'modern', label: 'Μοντέρνα', note: 'Χρωματιστή ταινία στην κορυφή, απαλό φόντο.' }
		]);
		expect(
			tillLookDesignChoices({ classic: 'c', modern: null, chosen: null }, 'el').map(
				(row) => row.value
			)
		).toEqual(['classic']);
		expect(tillLookDesignChoices({ classic: null, modern: null, chosen: null }, 'el')).toEqual([]);
	});

	it('D-W63-41 · U-298.4: the papers «57 mm» (the server’s `58`), «80 mm», «A4», and their names for a reader; a paper of no other word', () => {
		expect(tillLookPaperTabs('el')).toEqual([
			{ value: '58', label: '57 mm' },
			{ value: '80', label: '80 mm' },
			{ value: 'A4', label: 'A4' }
		]);
		expect(tillLookPaperLabel('58', 'el')).toBe('Η απόδειξη σε θερμικό χαρτί 57 mm');
		expect(tillLookPaperLabel('80', 'el')).toBe('Η απόδειξη σε θερμικό χαρτί 80 mm');
		expect(tillLookPaperLabel('A4', 'el')).toBe('Η απόδειξη σε A4');
		for (const word of ['58', '80', 'A4']) expect(isTillLookPaper(word)).toBe(true);
		for (const word of ['57', 'a4', 'pdf', '']) expect(isTillLookPaper(word)).toBe(false);
	});
});
