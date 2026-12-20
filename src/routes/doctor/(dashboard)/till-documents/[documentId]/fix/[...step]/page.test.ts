import { describe, expect, it } from 'vitest';
import { load } from './+page';

const run = (documentId: string, step: string) => load({ params: { documentId, step } } as never);

function thrown(call: () => unknown): { status?: number } {
	try {
		call();
	} catch (error) {
		return error as { status?: number };
	}
	return {};
}

const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000dd';

describe('routes/doctor/(dashboard)/till-documents/[documentId]/fix/[...step] load (wave 6.4, card w64-w5, screen 134)', () => {
	it('🔴 D-W64-5A: «Διόρθωση» — `…/<documentId>/fix`, «Άλλος πελάτης» `…/fix/customer`, «Νέος πελάτης» `…/customer/new`; nothing read here', () => {
		expect(run(DOCUMENT, '')).toEqual({ documentId: DOCUMENT, step: 'fix' });
		expect(run(DOCUMENT, 'customer')).toEqual({ documentId: DOCUMENT, step: 'customer' });
		expect(run(DOCUMENT, 'customer/new')).toEqual({ documentId: DOCUMENT, step: 'new' });
	});

	it('🔴 D-W64-5A · U-65.6 (negative): anything else is a 404 — a word, a number, a look-alike, a page more, a script', () => {
		for (const [documentId, step] of [
			['', ''],
			['x', ''],
			['ΑΠΥ-Α 125', ''],
			[`${DOCUMENT}x`, ''],
			['0199a0d0-0000-7000-8000-0000000000d', ''],
			[DOCUMENT, 'date'],
			[DOCUMENT, 'customer/'],
			[DOCUMENT, 'customer/new/x'],
			[DOCUMENT, 'new'],
			[DOCUMENT, 'constructor'],
			[DOCUMENT, '<script>alert(1)</script>'],
			['<script>alert(1)</script>', '']
		]) {
			expect(thrown(() => run(documentId, step)).status, `${documentId} ${step}`).toBe(404);
		}
	});
});
