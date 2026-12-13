import { isUuid } from '$shared/lib/ids';
import { tillReceiptLogoOf, tillReceiptMessageOf } from '$modules/till/api/receipt-print';
import type {
	TillLookCopyBody,
	TillLookCopyWhat,
	TillLookDesign,
	TillLookMessageBody,
	TillLookOffice,
	TillLookPreferencesView,
	TillLookStyle,
	TillLookTemplatesView
} from './types';

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** 🔴 D-W63-40 · D-W63-43: an office without print settings yet (the server's `null`) has neither. */
export const TILL_LOOK_NONE: TillLookOffice = { message: null, logo: null };

/**
 * 🔴 D-W63-43 · U-169 (screen 127): ONE office's print settings as FACTS — its message (trimmed, 255 at most) and its logo
 * (the colour rendition's `data:` image of PNG / JPEG / WebP and its size, checked as the paper's); everything else of the
 * answer (its ids, `width`, `hasReceiptLogo`, the dates) is dropped; no settings yet is neither.
 */
export function mapTillLookOffice(view: unknown): TillLookOffice {
	const settings = record(view);
	if (!settings) return TILL_LOOK_NONE;
	return {
		message: tillReceiptMessageOf(settings.receiptFooter),
		logo: tillReceiptLogoOf(settings.logo)
	};
}

/** A colour template's style, only a `COLOR_BROWSER_PRINT` of `LAYOUT_JSON` by a server id; else none. */
function styleOf(value: unknown): { id: string; style: TillLookStyle } | null {
	const template = record(value);
	const layout = record(template?.layoutSchemaJson)?.layout;
	const id = template?.id;
	if (template?.channel !== 'COLOR_BROWSER_PRINT' || template.contentType !== 'LAYOUT_JSON') {
		return null;
	}
	if (typeof id !== 'string' || !isUuid(id)) return null;
	return layout === 'classic' || layout === 'modern' ? { id, style: layout } : null;
}

/**
 * 🔴 D-W63-46 (screen 127 «A4 και PDF»): «Κλασική» and «Μοντέρνα» — the first colour template of each `layout` the server
 * lists — and the doctor's (`defaultColorPrintTemplateId`) when it is one of them; never a template's HTML or text.
 */
export function mapTillLookDesign(
	templates: TillLookTemplatesView | null | undefined,
	preferences: TillLookPreferencesView | null | undefined
): TillLookDesign {
	const styles = (Array.isArray(templates) ? templates : []).map(styleOf);
	const first = (style: TillLookStyle) =>
		styles.find((entry) => entry?.style === style)?.id ?? null;
	const classic = first('classic');
	const modern = first('modern');
	const chosenId = record(preferences)?.defaultColorPrintTemplateId;
	const chosen =
		chosenId === classic && classic ? 'classic' : chosenId === modern && modern ? 'modern' : null;
	return { classic, modern, chosen };
}

/** 🔴 D-W63-45: «Αποθήκευση» of the message — trimmed; empty is none (`null`). */
export function toTillLookMessageBody(officeId: string, message: string): TillLookMessageBody {
	return { officeId, receiptFooter: message.trim() || null };
}

/** 🔴 D-W63-44: «Ίδιο … και στο ιατρείο …» — from this office to the other, the logo or the message. */
export function toTillLookCopyBody(
	fromOfficeId: string,
	toOfficeId: string,
	what: TillLookCopyWhat
): TillLookCopyBody {
	return { fromOfficeId, toOfficeId, what };
}
