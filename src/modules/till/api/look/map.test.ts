import { describe, expect, it } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { readTillLookFailure, readTillLookSmallWidth } from '$modules/till/api/failure';
import {
	mapTillLookDesign,
	mapTillLookOffice,
	TILL_LOOK_NONE,
	toTillLookCopyBody,
	toTillLookMessageBody
} from './index';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const CLASSIC = '55555555-5555-4555-8555-555555555555';
const MODERN = '66666666-6666-4666-8666-666666666666';

/** A colour template as the server lists it, with the bodies the page never reads. */
const template = (id: string, layout: string, change: Record<string, unknown> = {}) => ({
	id,
	channel: 'COLOR_BROWSER_PRINT',
	contentType: 'LAYOUT_JSON',
	htmlTemplate: '<script>never drawn</script>',
	layoutSchemaJson: { layout, palette: {}, sections: [] },
	...change
});

describe('🔴 the receipt’s look of one office as FACTS (wave 6.3, screen 127, card w63-w4; D-W63-43 · U-169)', () => {
	it('D-W63-43: the message and the logo’s `data:` image with its size — nothing else of the answer', () => {
		const look = mapTillLookOffice({
			id: 'never-read',
			officeId: 'never-read',
			receiptFooter: '  Ευχαριστούμε για την προτίμηση!  ',
			width: '58',
			hasReceiptLogo: true,
			logo: { dataUri: PNG, width: 600, height: 151 },
			createdAt: '2026-12-11T10:00:00.000Z',
			updatedAt: '2026-12-11T10:00:00.000Z'
		});
		expect(look).toEqual({
			message: 'Ευχαριστούμε για την προτίμηση!',
			logo: { dataUri: PNG, width: 600, height: 151 }
		});
		expect(JSON.stringify(look)).not.toMatch(/never-read|2026-12-11|hasReceiptLogo/u);
	});

	it('🔴 U-169 · U-65.6 (negative): no settings yet is neither; a stored file, a link or SVG is no logo; a message past 255 is none', () => {
		expect(mapTillLookOffice(null)).toEqual(TILL_LOOK_NONE);
		expect(mapTillLookOffice('x')).toEqual(TILL_LOOK_NONE);
		expect(
			mapTillLookOffice({
				receiptFooter: 'x'.repeat(256),
				logo: { storageKey: 'print-logo/o/a4.png', url: 'https://example.test/a4.png' }
			})
		).toEqual(TILL_LOOK_NONE);
		expect(
			mapTillLookOffice({
				receiptFooter: null,
				logo: { dataUri: 'data:image/svg+xml;base64,PHN2Zy8+', width: 10, height: 10 }
			})
		).toEqual(TILL_LOOK_NONE);
	});
});

describe('🔴 «Κλασική» / «Μοντέρνα» (wave 6.3, screen 127, card w63-w4; D-W63-46)', () => {
	it('D-W63-46: the first colour template of each layout, and the doctor’s choice among them', () => {
		const list = [template(CLASSIC, 'classic'), template(MODERN, 'modern')];
		expect(
			mapTillLookDesign(list as never, { defaultColorPrintTemplateId: MODERN } as never)
		).toEqual({
			classic: CLASSIC,
			modern: MODERN,
			chosen: 'modern'
		});
		expect(
			mapTillLookDesign(list as never, { defaultColorPrintTemplateId: CLASSIC } as never).chosen
		).toBe('classic');
	});

	it('🔴 D-W63-46 · U-65.6 (negative): another channel, an HTML body, another layout or an id that is no uuid is no design; a choice that is neither is none', () => {
		const list = [
			template(CLASSIC, 'classic', { channel: 'EMAIL' }),
			template(MODERN, 'modern', { contentType: 'HTML' }),
			template('x', 'classic'),
			template(MODERN, 'retro'),
			null
		];
		expect(
			mapTillLookDesign(list as never, { defaultColorPrintTemplateId: MODERN } as never)
		).toEqual({
			classic: null,
			modern: null,
			chosen: null
		});
		expect(mapTillLookDesign(null, null)).toEqual({ classic: null, modern: null, chosen: null });
		expect(
			mapTillLookDesign(
				[template(CLASSIC, 'classic')] as never,
				{
					defaultColorPrintTemplateId: MODERN
				} as never
			).chosen
		).toBeNull();
	});
});

describe('the bodies of the look’s writes, the contract’s own (card w63-w4; D-W63-44 · D-W63-45)', () => {
	it('D-W63-45: the message trimmed, an empty one none; D-W63-44: the copy names its two offices and what', () => {
		expect(toTillLookMessageBody('o-1', '  Καλή ανάρρωση!  ')).toEqual({
			officeId: 'o-1',
			receiptFooter: 'Καλή ανάρρωση!'
		});
		expect(toTillLookMessageBody('o-1', '   ')).toEqual({ officeId: 'o-1', receiptFooter: null });
		expect(toTillLookCopyBody('o-1', 'o-2', 'logo')).toEqual({
			fromOfficeId: 'o-1',
			toOfficeId: 'o-2',
			what: 'logo'
		});
	});
});

describe('🔴 a refused write of the look (card w63-w4; D-W63-43, `w63-b4` §6 «Σφάλματα λογοτύπου»)', () => {
	const refusal = (status: number, message: string, details?: Record<string, number>) =>
		new ApiError(message, status, '/x', 'EC422', details);

	it('D-W63-43: too small (its width from `details`), too heavy, no picture, not there — by the 422’s words; the rest the settings’ own', () => {
		const small = refusal(422, 'Validation error: IMAGE_TOO_SMALL', {
			minWidth: 200,
			minHeight: 1,
			width: 120,
			height: 40
		});
		expect(readTillLookFailure(small)).toBe('small');
		expect(readTillLookSmallWidth(small)).toBe(120);
		expect(readTillLookFailure(refusal(422, 'file size exceeds 2097152 bytes.'))).toBe('size');
		expect(readTillLookFailure(refusal(422, 'file mimeType image/gif is not allowed.'))).toBe(
			'type'
		);
		expect(readTillLookFailure(refusal(422, 'file content is not supported.'))).toBe('type');
		expect(readTillLookFailure(refusal(422, 'receiptFooter must be at most 255'))).toBe('invalid');
		expect(readTillLookFailure(refusal(404, 'Not found'))).toBe('gone');
		expect(readTillLookFailure(refusal(429, 'Too many'))).toBe('rate-limited');
		expect(readTillLookFailure(refusal(401, 'Unauthorized'))).toBe('session');
		expect(readTillLookFailure(new Error('offline'))).toBe('unknown');
	});

	it('(negative) a width that is no whole number, or a refusal that is not «too small», has no width', () => {
		expect(readTillLookSmallWidth(refusal(422, 'IMAGE_TOO_SMALL', { width: 1.5 }))).toBeNull();
		expect(readTillLookSmallWidth(refusal(422, 'IMAGE_TOO_SMALL'))).toBeNull();
		expect(
			readTillLookSmallWidth(refusal(422, 'NOT_IMAGE_TOO_SMALLER', { width: 120 }))
		).toBeNull();
		expect(readTillLookSmallWidth(refusal(404, 'IMAGE_TOO_SMALL', { width: 120 }))).toBeNull();
	});
});
