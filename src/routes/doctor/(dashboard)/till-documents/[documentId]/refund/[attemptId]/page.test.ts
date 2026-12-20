import { describe, expect, it } from 'vitest';
import { load } from './+page';

const run = (documentId: string, attemptId: string) =>
	load({ params: { documentId, attemptId } } as never);

function thrown(call: () => unknown): { status?: number } {
	try {
		call();
	} catch (error) {
		return error as { status?: number };
	}
	return {};
}

const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000dd';
const ATTEMPT = '0199a0d0-0000-7000-8000-0000000000a4';

describe('routes/doctor/(dashboard)/till-documents/[documentId]/refund/[attemptId] load (wave 6.4, card w64-w4, screen 133)', () => {
	it('🔴 D-W64-4C: «Επιστροφή σε εξέλιξη» — `till-documents/<documentId>/refund/<attemptId>`, two server ids, nothing read here', () => {
		expect(run(DOCUMENT, ATTEMPT)).toEqual({ documentId: DOCUMENT, attemptId: ATTEMPT });
	});

	it('🔴 D-W64-4C · U-65.6 (negative): anything else is a 404 — a word, a number, a look-alike, a script, in either place', () => {
		for (const [documentId, attemptId] of [
			['', ATTEMPT],
			[DOCUMENT, ''],
			['x', ATTEMPT],
			[DOCUMENT, '128'],
			[`${DOCUMENT}x`, ATTEMPT],
			[DOCUMENT, '0199a0d0-0000-7000-8000-0000000000a'],
			['<script>alert(1)</script>', ATTEMPT],
			[DOCUMENT, '<script>alert(1)</script>']
		]) {
			expect(thrown(() => run(documentId, attemptId)).status, `${documentId} ${attemptId}`).toBe(
				404
			);
		}
	});
});
