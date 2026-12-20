import { describe, expect, it } from 'vitest';
import { load } from './+page';

const run = (documentId: string) => load({ params: { documentId } } as never);

function thrown(call: () => unknown): { status?: number } {
	try {
		call();
	} catch (error) {
		return error as { status?: number };
	}
	return {};
}

const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000dd';

describe('routes/doctor/(dashboard)/till-documents/[documentId] load (wave 6.4, card w64-w2, screen 131)', () => {
	it('🔴 D-W64-2E: «Το παραστατικό» — `till-documents/<documentId>`, the document by its server id, nothing read here', () => {
		expect(run(DOCUMENT)).toEqual({ documentId: DOCUMENT });
		expect(run(DOCUMENT.toUpperCase())).toEqual({ documentId: DOCUMENT.toUpperCase() });
	});

	it('🔴 D-W64-2E · U-65.6 (negative): anything else is a 404 — a word, a number, a look-alike, a slash more, a script', () => {
		for (const documentId of [
			'',
			'x',
			'128',
			'ΑΠΥ-Α 128',
			`${DOCUMENT}/`,
			`${DOCUMENT}x`,
			'0199a0d0-0000-7000-8000-0000000000d',
			'<script>alert(1)</script>'
		]) {
			expect(thrown(() => run(documentId)).status, documentId).toBe(404);
		}
	});
});
