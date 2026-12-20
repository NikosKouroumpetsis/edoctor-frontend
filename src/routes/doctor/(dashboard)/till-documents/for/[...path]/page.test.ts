import { describe, expect, it } from 'vitest';
import { load } from './+page';

const run = (path: string) => load({ params: { path } } as never);

function thrown(call: () => unknown): { status?: number } {
	try {
		call();
	} catch (error) {
		return error as { status?: number };
	}
	return {};
}

const PERSON = '0199a0d0-0000-7000-8000-0000000000aa';
const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000dd';

describe('routes/doctor/(dashboard)/till-documents/for/[...path] load (wave 6.4, card w64-w10, screen 139)', () => {
	it('🔴 D-W64-A8: the documents of ONE person — a kind of 73 or a business, its server id, a document under it; nothing read here', () => {
		for (const kind of ['account', 'relative', 'record', 'business'] as const) {
			expect(run(`${kind}/${PERSON}`)).toEqual({ person: { kind, id: PERSON }, documentId: null });
			expect(run(`${kind}/${PERSON}/${DOCUMENT}`)).toEqual({
				person: { kind, id: PERSON },
				documentId: DOCUMENT
			});
		}
	});

	it('🔴 D-W64-A8 · U-65.6 (negative): anything else is a 404 — no kind, a name, a word, a look-alike, a slash more, a script', () => {
		for (const path of [
			'',
			PERSON,
			`patient/${PERSON}`,
			`Account/${PERSON}`,
			'account/Ιωάννα Καρρά',
			`account/${PERSON}/Ιωάννα Καρρά`,
			`account/${PERSON}/`,
			`account/${PERSON}/${DOCUMENT}/x`,
			`business/${PERSON}x`,
			'account/<script>alert(1)</script>'
		]) {
			expect(thrown(() => run(path)).status, path).toBe(404);
		}
	});
});
