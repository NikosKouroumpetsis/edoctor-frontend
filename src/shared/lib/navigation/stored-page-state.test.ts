import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { projectRoot, readSourceFiles } from '../../../../tests/architecture/source-scan';
import { readHistoryDepth, type HistoryDepthFlow } from './stored-page-state';

describe('shared/lib/navigation · readHistoryDepth (review w3-w3 R1 MINOR-5)', () => {
	it('the page state says how many steps lie behind', () => {
		expect(readHistoryDepth('booking', { booking: { depth: 2 } })).toBe(2);
		expect(readHistoryDepth('onboarding', { onboarding: { depth: 3 } })).toBe(3);
	});

	it('(negative) nothing, another flow’s, or no whole number of steps is 0 — never a step out of the site', () => {
		expect(readHistoryDepth('booking', {})).toBe(0);
		expect(readHistoryDepth('booking', { onboarding: { depth: 2 } })).toBe(0);
		for (const depth of [-1, 1.5, '1', Number.NaN, 1000, null]) {
			const state = { booking: { depth } } as unknown as App.PageState;
			expect(readHistoryDepth('booking', state), String(depth)).toBe(0);
		}
	});

	// SvelteKit 3 starts a reloaded page with an empty `page.state` unless the entry was made with `persistState: true`;
	// until 2 the steps were read from its private history key, which 3 renamed (the «‹» after a reload lost its steps).
	it('🔴 U-112.2: every `goto` that counts steps, or passes the page’s state on, asks SvelteKit to keep it across a reload', () => {
		const moves = readSourceFiles().flatMap(({ path, text }) =>
			[
				...text.matchAll(/state: (?:page\.state|\{ \[?\w+\]?: \{ depth\b)|goto\([^;]*?\{ state,/gu)
			].map((match) => ({
				path,
				kept: text.slice(match.index, match.index + 200).includes('persistState: true')
			}))
		);
		expect(moves.length).toBeGreaterThanOrEqual(7);
		expect(moves.filter((move) => !move.kept)).toEqual([]);
	});

	it('review w3-w4 R1 NIT-1: the flows are the page state’s own keys that count a depth — the shared code names none of them', () => {
		// D-W51-46 (screen 69, card w51-w5): the doctor's appointment counts its step screens too (`doctorAppointment`);
		// D-W51-73 (screen 73, card w51-w9): so does a patient's card and what it opens (`doctorPatient`).
		// D-W51-90 (screen 75, card w51-w11): so does the 68 opened from the doctor's notifications (`doctorNotification`).
		// D-W52-91 / 92 (screen 84, card w52-w8): so do a reply, a report and the 68 opened from «Κριτικές» (`doctorReview`).
		// D-W64-2E (screen 131, card w64-w2): so does a document's page opened from the list of 130 (`tillDocument`).
		// D-W64-38 (screen 132, card w64-w3): and «Πιστωτικό» opened from its document (`tillCredit`); the issued credit
		// note's memory (`tillCreditIssued`) counts no depth.
		// Widened by D-W64-5A (screen 134, card w64-w5): and «Διόρθωση» with its pages (`tillFix`); the correction's memory
		// (`tillFixed`) counts no depth.
		// Widened by D-W64-6A (screen 135, card w64-w6): and «Θέλουν προσοχή» opened from 96 (`tillAttention`).
		// Widened by D-W64-86 (screen 137, card w64-w8): and «Αναφορές» opened from 96 or 130 (`tillReports`).
		// Widened by D-W64-96 (screen 138, card w64-w9): and «Εξαγωγή για τον λογιστή» opened from 137 or 75 (`tillExport`).
		// Widened by D-W64-A8 (screen 139, card w64-w10): and the documents of one person opened from its card (`tillPerson`).
		// Widened by wave 7.1 (screens 142, 144): and the pages of «Ομάδα» and of «Ο λογαριασμός μου».
		// Widened by wave 7.1 (screen 143): and an action of «Ιστορικό» opened from its list or from a card.
		// Widened by wave 7.2 (screens 145–148): and a doctor's card opened from its list, and its licences and packages.
		expectTypeOf<HistoryDepthFlow>().toEqualTypeOf<
			| 'booking'
			| 'onboarding'
			| 'appointment'
			| 'relatives'
			| 'doctorAppointment'
			| 'doctorPatient'
			| 'doctorNotification'
			| 'doctorReview'
			| 'tillDocument'
			| 'tillCredit'
			| 'tillFix'
			| 'tillAttention'
			| 'tillReports'
			| 'tillExport'
			| 'tillPerson'
			| 'backofficeTeam'
			| 'backofficeHistory'
			| 'backofficeAccount'
			| 'backofficeDoctor'
			| 'backofficeDoctorPart'
		>();
		const source = readFileSync(
			join(projectRoot, 'src/shared/lib/navigation/stored-page-state.ts'),
			'utf8'
		)
			.replace(/\/\*[\s\S]*?\*\//gu, '')
			.replace(/\/\/.*$/gmu, '');
		expect(source).not.toMatch(/'booking'|'onboarding'|'appointment'|'relatives'/u);
	});

	it('wave 4 (U-136, U-139): an appointment’s change and a relative’s form count their steps the same way', () => {
		expect(readHistoryDepth('appointment', { appointment: { depth: 2 } })).toBe(2);
		expect(readHistoryDepth('relatives', { relatives: { depth: 1 } })).toBe(1);
		// (negative) another flow's steps are not this one's: a link to the form goes on in place.
		expect(readHistoryDepth('relatives', { appointment: { depth: 1 } })).toBe(0);
	});
});
