import { describe, expect, it } from 'vitest';
import type { TillProviderFacts } from '$modules/till/api/provider';
import {
	isTillConnectionReady,
	isTillRegistryReady,
	TILL_REGISTRY_START,
	tillAccountTyped,
	tillConnectionPlan,
	tillConnectionRowLine,
	tillConnectionStart,
	tillLiveFailureText,
	tillProviderState,
	tillProviderStatus,
	tillRegistryPlan,
	tillRegistryRowLine,
	tillWhen,
	type TillConnectionValues
} from './index';

// A pinned clock (S-22's lesson): Saturday 28/11/2026 12:00 in Athens (UTC+2). Made-up, masked names only.
const NOW = Date.parse('2026-11-28T10:00:00.000Z');
const CONNECTED: TillProviderFacts = {
	account: 'e***a@example.gr',
	apiAccount: null,
	hasApiCode: false,
	verified: true,
	checkedAt: '2026-11-28T07:12:00.000Z',
	refusedAt: null,
	changedAt: '2026-11-20T09:00:00.000Z'
};
const DROPPED: TillProviderFacts = {
	...CONNECTED,
	apiAccount: 'a***r',
	hasApiCode: true,
	verified: false,
	checkedAt: null,
	refusedAt: '2026-11-14T06:40:00.000Z'
};
const typed = (next: Partial<TillConnectionValues>, saved: TillProviderFacts | null = null) => ({
	...tillConnectionStart(saved),
	...next
});

describe('{πότε} (wave 6.1, screen 101, D-W61-4M)', () => {
	it('🔴 D-W61-4M ×4: «σήμερα, 09:12» · «χθες, 18:05» · «14 Νοεμβρίου, 08:40» · another year «14 Νοεμβρίου 2025, 08:40» — the platform’s clock', () => {
		expect(tillWhen('2026-11-28T07:12:00.000Z', NOW, 'el')).toBe('σήμερα, 09:12');
		expect(tillWhen('2026-11-27T16:05:00.000Z', NOW, 'el')).toBe('χθες, 18:05');
		expect(tillWhen('2026-11-14T06:40:00.000Z', NOW, 'el')).toBe('14 Νοεμβρίου, 08:40');
		expect(tillWhen('2025-11-14T06:40:00.000Z', NOW, 'el')).toBe('14 Νοεμβρίου 2025, 08:40');
		expect(tillWhen('2026-11-28T07:12:00.000Z', NOW, 'en')).toBe('today, 09:12');
		expect(tillWhen('2026-11-27T16:05:00.000Z', NOW, 'en')).toBe('yesterday, 18:05');
		expect(tillWhen('2025-11-14T06:40:00.000Z', NOW, 'en')).toMatch(/2025.*, 08:40$/u);
	});

	it('(negative) the day is Athens’ — 23:30 UTC of the 27th is already the 28th there; an instant a wrong clock puts ahead reads as today; no instant, nothing', () => {
		expect(tillWhen('2026-11-27T22:30:00.000Z', NOW, 'el')).toBe('σήμερα, 00:30');
		expect(tillWhen('2026-11-29T08:00:00.000Z', NOW, 'el')).toBe('σήμερα, 10:00');
		expect(tillWhen('not a date', NOW, 'el')).toBe('');
	});
});

describe('the page of the provider’s state (wave 6.1, screen 101, D-W61-42)', () => {
	it('🔴 D-W61-42: three states from one read — none, connected, dropped', () => {
		expect(tillProviderState(null)).toBe('none');
		expect(tillProviderState(CONNECTED)).toBe('connected');
		expect(tillProviderState(DROPPED)).toBe('dropped');
	});

	it('🔴 D-W61-42 · D-W61-4M: the card’s words — the last check; the refusal’s time, else the row’s last change (an old refusal); none', () => {
		expect(tillProviderStatus(CONNECTED, NOW, 'el')).toEqual({
			state: 'connected',
			title: 'Ο πάροχος είναι συνδεδεμένος',
			line: 'Τελευταίος έλεγχος: σήμερα, 09:12.'
		});
		expect(tillProviderStatus(DROPPED, NOW, 'el')).toEqual({
			state: 'dropped',
			title: 'Η σύνδεση με τον πάροχο έπεσε',
			line: 'Στον έλεγχο της 14 Νοεμβρίου, 08:40 ο πάροχος δεν δέχτηκε τα αποθηκευμένα στοιχεία. Συνήθως άλλαξε ο κωδικός. Μέχρι να διορθωθεί, οι αποδείξεις δεν διαβιβάζονται.'
		});
		expect(tillProviderStatus({ ...DROPPED, refusedAt: null }, NOW, 'el').line).toMatch(
			/^Στον έλεγχο της 20 Νοεμβρίου, 11:00 /u
		);
		const lineOf = (refusedAt: string) =>
			tillProviderStatus({ ...DROPPED, refusedAt }, NOW, 'el').line;
		const today = lineOf('2026-11-28T07:12:00.000Z');
		const yesterday = lineOf('2026-11-27T16:05:00.000Z');
		expect(today).toMatch(/^Στον έλεγχο της 28 Νοεμβρίου, 09:12 /u);
		expect(yesterday).toMatch(/^Στον έλεγχο της 27 Νοεμβρίου, 18:05 /u);
		expect(today + yesterday).not.toMatch(/σήμερα|χθες/u);
		expect(tillProviderStatus(null, NOW, 'el')).toEqual({
			state: 'none',
			title: 'Δεν έχετε συνδέσει πάροχο',
			line: 'Χωρίς πάροχο δεν κόβονται αποδείξεις: κάθε απόδειξη διαβιβάζεται στην ΑΑΔΕ μέσα από αυτόν.'
		});
		expect(tillProviderStatus(CONNECTED, NOW, 'en').line).toBe('Last check: today, 09:12.');
	});

	it('🔴 D-W61-40 · D-W61-4E: the rows’ second lines — the masked email (and «· χρήστης API …»), «Δεν έχουν οριστεί»; the masked user name of the registry, «… · προαιρετικοί»', () => {
		expect(tillConnectionRowLine(CONNECTED, 'el')).toBe('e***a@example.gr');
		expect(tillConnectionRowLine(DROPPED, 'el')).toBe('e***a@example.gr · χρήστης API a***r');
		expect(tillConnectionRowLine(null, 'el')).toBe('Δεν έχουν οριστεί');
		expect(tillRegistryRowLine({ account: 'r***r' }, 'el')).toBe(
			'r***r · βρίσκουν τα στοιχεία μιας επιχείρησης από το ΑΦΜ της'
		);
		expect(tillRegistryRowLine(null, 'el')).toBe('Δεν έχουν οριστεί · προαιρετικοί');
		expect(tillConnectionRowLine(DROPPED, 'en')).toBe('e***a@example.gr · API user a***r');
	});
});

describe('«Στοιχεία σύνδεσης» — when the button lights, what each write sends (D-W61-4F)', () => {
	it('🔴 D-W61-4F: no field starts with a value; the switch starts open only when an API user is stored', () => {
		expect(tillConnectionStart(null)).toEqual({
			account: '',
			password: '',
			key: '',
			api: false,
			apiAccount: '',
			apiCode: ''
		});
		expect(tillConnectionStart(CONNECTED).api).toBe(false);
		expect(tillConnectionStart(DROPPED)).toMatchObject({ api: true, apiAccount: '', apiCode: '' });
	});

	it('🔴 D-W61-4F (the first connection): a valid email, the password and the key — and with the switch open both of the API’s', () => {
		expect(isTillConnectionReady(null, typed({}))).toBe(false);
		expect(isTillConnectionReady(null, typed({ account: 'a@b.gr', password: 'p' }))).toBe(false);
		expect(
			isTillConnectionReady(null, typed({ account: 'not-an-email', password: 'p', key: 'k' }))
		).toBe(false);
		expect(isTillConnectionReady(null, typed({ account: 'a@b.gr', password: 'p', key: 'k' }))).toBe(
			true
		);
		const withApi = typed({ account: 'a@b.gr', password: 'p', key: 'k', api: true });
		expect(isTillConnectionReady(null, withApi)).toBe(false);
		expect(isTillConnectionReady(null, { ...withApi, apiAccount: 'api' })).toBe(false);
		expect(isTillConnectionReady(null, { ...withApi, apiAccount: 'api', apiCode: 'c' })).toBe(true);
	});

	it('🔴 D-W61-4F (a change): at least one change; the email valid when typed; a switch that just OPENED wants both of the API’s; closing it is a change', () => {
		expect(isTillConnectionReady(CONNECTED, typed({}, CONNECTED))).toBe(false);
		expect(isTillConnectionReady(CONNECTED, typed({ password: 'p' }, CONNECTED))).toBe(true);
		expect(isTillConnectionReady(CONNECTED, typed({ key: 'k' }, CONNECTED))).toBe(true);
		expect(isTillConnectionReady(CONNECTED, typed({ account: 'new@b.gr' }, CONNECTED))).toBe(true);
		expect(
			isTillConnectionReady(CONNECTED, typed({ account: 'new@', password: 'p' }, CONNECTED))
		).toBe(false);
		expect(isTillConnectionReady(CONNECTED, typed({ api: true }, CONNECTED))).toBe(false);
		expect(
			isTillConnectionReady(CONNECTED, typed({ api: true, apiAccount: 'api' }, CONNECTED))
		).toBe(false);
		expect(
			isTillConnectionReady(
				CONNECTED,
				typed({ api: true, apiAccount: 'api', apiCode: 'c' }, CONNECTED)
			)
		).toBe(true);
		expect(isTillConnectionReady(DROPPED, typed({ api: false }, DROPPED))).toBe(true);
		expect(isTillConnectionReady(DROPPED, typed({ apiCode: 'c2' }, DROPPED))).toBe(true);
	});

	it('🔴 D-W61-40 (negative): the masked form typed back is nothing typed — never a change, never sent', () => {
		expect(
			isTillConnectionReady(CONNECTED, typed({ account: 'e***a@example.gr' }, CONNECTED))
		).toBe(false);
		expect(
			tillConnectionPlan(CONNECTED, typed({ account: ' e***a@example.gr ', key: 'k' }, CONNECTED))
		).toEqual({ kind: 'update', change: { key: 'k' } });
		expect(
			tillConnectionPlan(DROPPED, typed({ apiAccount: 'a***r', apiCode: 'c' }, DROPPED))
		).toEqual({
			kind: 'update',
			change: { apiCode: 'c' }
		});
	});

	it('🔴 D-W61-4F «τι στέλνει κάθε εγγραφή»: the first time whole; a change ONLY what was typed; the switch turned off ⇒ two `null`', () => {
		expect(
			tillConnectionPlan(null, typed({ account: ' a@b.gr ', password: 'p', key: 'k' }))
		).toEqual({
			kind: 'create',
			input: { account: 'a@b.gr', password: 'p', key: 'k', api: null }
		});
		expect(
			tillConnectionPlan(
				null,
				typed({
					account: 'a@b.gr',
					password: 'p',
					key: 'k',
					api: true,
					apiAccount: 'api',
					apiCode: 'c'
				})
			)
		).toEqual({
			kind: 'create',
			input: { account: 'a@b.gr', password: 'p', key: 'k', api: { account: 'api', code: 'c' } }
		});
		expect(tillConnectionPlan(CONNECTED, typed({ password: 'p2' }, CONNECTED))).toEqual({
			kind: 'update',
			change: { password: 'p2' }
		});
		expect(tillConnectionPlan(DROPPED, typed({ api: false }, DROPPED))).toEqual({
			kind: 'update',
			change: { apiAccount: null, apiCode: null }
		});
		// A switch closed with its fields typed: they are not sent (closed is closed).
		expect(
			tillConnectionPlan(
				CONNECTED,
				typed({ password: 'p', apiAccount: 'x', apiCode: 'y' }, CONNECTED)
			)
		).toEqual({ kind: 'update', change: { password: 'p' } });
		expect(tillConnectionPlan(CONNECTED, typed({}, CONNECTED))).toBeNull();
	});

	it('🔴 U-65.6 · D-W61-49: a field as typed — no control character, 255 at most', () => {
		expect(tillAccountTyped('a\tb\u0000c\u007Fd\ne')).toBe('abcde');
		expect(tillAccountTyped('x'.repeat(300))).toHaveLength(255);
		expect(tillAccountTyped('<script>alert(1)</script>')).toBe('<script>alert(1)</script>');
	});
});

describe('«Κωδικοί μητρώου ΑΑΔΕ» — when the button lights, what each write sends (D-W61-4F, D-W61-44)', () => {
	it('🔴 D-W61-4F: the first time both; a change at least one; the masked name typed back is nothing', () => {
		expect(isTillRegistryReady(null, TILL_REGISTRY_START)).toBe(false);
		expect(isTillRegistryReady(null, { account: 'u', password: '' })).toBe(false);
		expect(isTillRegistryReady(null, { account: 'u', password: 'p' })).toBe(true);
		const saved = { account: 'r***r' };
		expect(isTillRegistryReady(saved, TILL_REGISTRY_START)).toBe(false);
		expect(isTillRegistryReady(saved, { account: '', password: 'p' })).toBe(true);
		expect(isTillRegistryReady(saved, { account: 'r***r', password: '' })).toBe(false);
		expect(tillRegistryPlan(null, { account: ' u ', password: 'p' })).toEqual({
			kind: 'create',
			input: { account: 'u', password: 'p' }
		});
		expect(tillRegistryPlan(saved, { account: 'r***r', password: 'p' })).toEqual({
			kind: 'update',
			change: { password: 'p' }
		});
		expect(tillRegistryPlan(saved, { account: 'new', password: '' })).toEqual({
			kind: 'update',
			change: { account: 'new' }
		});
	});
});

describe('the outcomes in the page’s words (D-W61-4G)', () => {
	it('🔴 D-W61-4G: refused — the second sentence by whether details were stored; «δεν απαντά»; the till’s common words for the rest', () => {
		expect(tillLiveFailureText('refused', 'provider', true, 'el')).toBe(
			'Ο πάροχος δεν δέχεται αυτά τα στοιχεία. Τα προηγούμενα μένουν όπως ήταν.'
		);
		expect(tillLiveFailureText('refused', 'provider', false, 'el')).toBe(
			'Ο πάροχος δεν δέχεται αυτά τα στοιχεία. Ελέγξτε τα και δοκιμάστε ξανά.'
		);
		expect(tillLiveFailureText('refused', 'registry', true, 'el')).toBe(
			'Το μητρώο της ΑΑΔΕ δεν δέχτηκε αυτούς τους κωδικούς. Τα προηγούμενα μένουν όπως ήταν.'
		);
		expect(tillLiveFailureText('refused', 'registry', false, 'el')).toBe(
			'Το μητρώο της ΑΑΔΕ δεν δέχτηκε αυτούς τους κωδικούς. Ελέγξτε τα και δοκιμάστε ξανά.'
		);
		expect(tillLiveFailureText('down', 'provider', true, 'el')).toBe(
			'Ο πάροχος δεν απαντά αυτή τη στιγμή. Δεν άλλαξε τίποτα· δοκιμάστε σε λίγο.'
		);
		expect(tillLiveFailureText('down', 'registry', false, 'el')).toBe(
			'Το μητρώο της ΑΑΔΕ δεν απαντά αυτή τη στιγμή. Δεν άλλαξε τίποτα· δοκιμάστε σε λίγο.'
		);
		const rateLimited = tillLiveFailureText('rate-limited', 'provider', true, 'el');
		const common = tillLiveFailureText('forbidden', 'provider', true, 'el');
		expect(rateLimited).not.toBe(common);
		for (const other of ['unknown', 'gone', 'exists', 'invalid', 'locked'] as const) {
			expect(tillLiveFailureText(other, 'registry', true, 'el'), other).toBe(common);
		}
	});
});
