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

describe('routes/doctor/(dashboard)/till-documents/[documentId]/credit load (wave 6.4, card w64-w3, screen 132)', () => {
	it('🔴 D-W64-38: «Πιστωτικό» — `till-documents/<documentId>/credit`, the document by its server id, nothing read here', () => {
		expect(run(DOCUMENT)).toEqual({ documentId: DOCUMENT });
	});

	it('🔴 D-W64-38 · U-65.6 (negative): anything else is a 404 — a word, a number, a look-alike, a script', () => {
		for (const documentId of [
			'',
			'x',
			'128',
			'ΑΠΥ-Α 128',
			`${DOCUMENT}x`,
			'0199a0d0-0000-7000-8000-0000000000d',
			'<script>alert(1)</script>'
		]) {
			expect(thrown(() => run(documentId)).status, documentId).toBe(404);
		}
	});
});
