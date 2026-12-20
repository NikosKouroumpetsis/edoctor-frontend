import { describe, expect, it } from 'vitest';
import { buildDoctorMenuGroups } from './index';

const rowsOf = (locale: 'el' | 'en') => buildDoctorMenuGroups(locale).flat();

describe('the doctor menu on the web (D-W51-04, D-W51-16; since wave 5.2 D-W52-22)', () => {
	// Rewrites the four groups of card w51-w1: 🔴 D-W51-04 «Οι ασθενείς μου (από το βήμα 9)» · D-W51-73 (card w51-w9).
	// Rewritten by D-W52-22 (wave 5.2, card w52-w1; task doc §6): «Το προφίλ μου» is the first row of the first group
	// of the page — in the ☰ the group after the bell's own row.
	// Widened by D-W52-91 (wave 5.2, card w52-w8; task doc §1.3, «Κριτικές» comes with screen 84): its row after «Οι
	// ασθενείς μου» (`64-switch/sw.js:192`).
	// Widened by D-W52-102 (wave 5.2, card w52-w9; the card «Από τη γραμμή του Μενού (76)»): «Τα άρθρα μου» after
	// «Κριτικές» (`sw.js:192`).
	// Rewritten by D-W53-02 · D-W53-21 (wave 5.3, card w53-w1; card §3): «Ρυθμίσεις ιατρείου» the FIRST row of the
	// settings' group, before «Ρυθμίσεις λογαριασμού» (`sw.js` `DOC_MENU`, the application's group `settings`).
	// Rewritten by D-W62-44 (wave 6.2, card w62-w4, screen 118; U-287.1, U-173): «Οι ασθενείς μου» is «Πελατολόγιο», the
	// same row in the same place.
	it('D-W53-02 · D-W53-21 · D-W62-44: Ειδοποιήσεις · Το προφίλ μου · Πελατολόγιο · Κριτικές · Τα άρθρα μου · Ρυθμίσεις ιατρείου · Ρυθμίσεις λογαριασμού · Κέντρο βοήθειας · Όροι γιατρών · Αποσύνδεση, in five groups', () => {
		expect(buildDoctorMenuGroups('el').map((group) => group.map((row) => row.label))).toEqual([
			['Ειδοποιήσεις'],
			['Το προφίλ μου', 'Πελατολόγιο', 'Κριτικές', 'Τα άρθρα μου'],
			['Ρυθμίσεις ιατρείου', 'Ρυθμίσεις λογαριασμού'],
			['Κέντρο βοήθειας', 'Όροι γιατρών'],
			['Αποσύνδεση']
		]);
	});

	// Rewrites «U-186.2: πλαίσιο γιατρού χωρίς Προφίλ / Συγγενείς …» by D-W52-22 (task doc §6, U-186.2 word for word): the
	// frame has no TAB «Προφίλ» and no «Οι συγγενείς μου», ever (the bar and the capsule: `ui/frame/page/index.test.ts`);
	// «Το προφίλ μου» IS a row of the «Μενού» — the one row with the word, and exactly that row.
	// Rewritten by D-W53-02 · D-W53-21 (card w53-w1, card §3): «Ρυθμίσεις ιατρείου» is a row now — the ONE row of the
	// settings of the practice, the house with a cross; «Ταμείο» stays out (wave 6), «Οι συγγενείς μου» never comes.
	it('🔴 U-186.2 · D-W52-22 · D-W53-02 · D-W53-21: «Το προφίλ μου» is a ROW of the Μενού and the only one that says «προφίλ» — never the patient’s «Προφίλ», never «Οι συγγενείς μου»; «Ρυθμίσεις ιατρείου» a row, «Ταμείο» not on the web yet', () => {
		for (const locale of ['el', 'en'] as const) {
			for (const place of ['menu', 'page'] as const) {
				const rows = buildDoctorMenuGroups(locale, place).flat();
				const words = rows.map((row) => row.label).join(' | ');
				// Rewrites «no «Οι ασθενείς μου» until step 9» of card w51-w1 (D-W51-04, D-W51-73): the row is there since step 9.
				expect(words, locale).not.toMatch(/συγγενείς|Ταμείο/iu);
				expect(words, locale).not.toMatch(/relatives|Till/iu);
				expect(
					rows.filter((row) => /Ρυθμίσεις ιατρείου|Practice settings/u.test(row.label)),
					`${locale} ${place}`
				).toEqual([
					{
						id: 'practice-settings',
						label: locale === 'el' ? 'Ρυθμίσεις ιατρείου' : 'Practice settings',
						icon: 'house-cross'
					}
				]);
				const profile = rows.filter((row) => /προφίλ|profile/iu.test(row.label));
				expect(
					profile.map((row) => [row.id, row.label]),
					`${locale} ${place}`
				).toEqual([['profile', locale === 'el' ? 'Το προφίλ μου' : 'My profile']]);
				// The patient's tab is the bare word; the doctor's row never is.
				expect(rows.map((row) => row.label)).not.toContain(locale === 'el' ? 'Προφίλ' : 'Profile');
			}
		}
		// Widened by D-W52-91 (card w52-w8): the row «Κριτικές» of screen 84 after «Οι ασθενείς μου».
		// Widened by D-W52-102 (card w52-w9): the row «Τα άρθρα μου» of screen 85 after «Κριτικές».
		expect(rowsOf('el').map((row) => row.id)).toEqual([
			'notifications',
			'profile',
			'patients',
			'reviews',
			'articles',
			'practice-settings',
			'account-settings',
			'help',
			'terms',
			'sign-out'
		]);
	});

	// Widened by D-W52-91 (card w52-w8): «Κριτικές» after «Οι ασθενείς μου» in the same group.
	// Widened by D-W52-102 (card w52-w9): «Τα άρθρα μου» after «Κριτικές» in the same group (`create-outline`, the pen).
	it('🔴 D-W52-22 · D-W52-91 · D-W52-102: «Το προφίλ μου» is the FIRST row of the first group of the page «Μενού», before «Οι ασθενείς μου» and «Κριτικές» — and of the same group in the ☰', () => {
		const [first] = buildDoctorMenuGroups('el', 'page');
		expect(first.map((row) => row.id)).toEqual(['profile', 'patients', 'reviews', 'articles']);
		expect(first[0]).toEqual({ id: 'profile', label: 'Το προφίλ μου', icon: 'person-outline' });
		expect(first[2]).toEqual({ id: 'reviews', label: 'Κριτικές', icon: 'star-outline' });
		expect(first[3]).toEqual({ id: 'articles', label: 'Τα άρθρα μου', icon: 'create-outline' });
		expect(buildDoctorMenuGroups('el', 'menu')[1].map((row) => row.id)).toEqual([
			'profile',
			'patients',
			'reviews',
			'articles'
		]);
		// Rewritten by D-W62-44 (card w62-w4): «Customers».
		expect(buildDoctorMenuGroups('en', 'menu')[1].map((row) => row.label)).toEqual([
			'My profile',
			'Customers',
			'Reviews',
			'My articles'
		]);
	});

	// Rewritten by D-W53-02 · D-W53-21 (card w53-w1, card §3): «Ρυθμίσεις ιατρείου» first in the settings' group of the
	// page too, the same place as in the ☰ and in the application.
	it('round 2 (U-81.2, `76-menu` m-51) · D-W53-02: the page «Μενού» — no row «Ειδοποιήσεις» (its bell is at the title), «Βρείτε βοήθεια» as the «Προφίλ» says it, «Ρυθμίσεις ιατρείου» before «Ρυθμίσεις λογαριασμού»; the ☰ keeps both', () => {
		expect(
			buildDoctorMenuGroups('el', 'page').map((group) => group.map((row) => row.label))
		).toEqual([
			// D-W52-22 (wave 5.2): «Το προφίλ μου» first; D-W52-91: «Κριτικές» after «Οι ασθενείς μου»; D-W52-102 «Τα άρθρα μου».
			// Rewritten by D-W62-44 (card w62-w4): «Οι ασθενείς μου» is «Πελατολόγιο».
			['Το προφίλ μου', 'Πελατολόγιο', 'Κριτικές', 'Τα άρθρα μου'],
			['Ρυθμίσεις ιατρείου', 'Ρυθμίσεις λογαριασμού'],
			['Βρείτε βοήθεια', 'Όροι γιατρών'],
			['Αποσύνδεση']
		]);
		expect(buildDoctorMenuGroups('en', 'page')[0]?.map((row) => row.label)).toEqual([
			'My profile',
			'Customers',
			'Reviews',
			'My articles'
		]);
		expect(
			buildDoctorMenuGroups('el', 'menu')
				.flat()
				.map((row) => row.label)
		).toContain('Ειδοποιήσεις');
		expect(
			buildDoctorMenuGroups('el', 'menu')
				.flat()
				.map((row) => row.label)
		).toContain('Κέντρο βοήθειας');
	});
});

describe('🔴 wave 6.1 · screen 95 — the menu by the licence (U-247.1, D-W61-1A, D-W61-16)', () => {
	// Rewritten by round 2 of card w61-w1 (`95-entry/shots/w-only-menu-1440.png`: the ☰ «Ειδοποιήσεις» first, as every
	// doctor's; `m-only-menu.png`: the page's bell at the title): «no «Ειδοποιήσεις»» of round 1 was the card's mistake.
	it('🔴 D-W61-1A · D-W61-16: the till’s licence alone — in the ☰ «Ειδοποιήσεις» | Λογαριασμός γιατρού · Ρυθμίσεις λογαριασμού | the help · Όροι γιατρών | Αποσύνδεση; on the page the same without «Ειδοποιήσεις» (its bell); no «Ρυθμίσεις ταμείου» before screen 98 (D-W61-08)', () => {
		expect(
			buildDoctorMenuGroups('el', 'menu', 'payments').map((group) => group.map((row) => row.label))
		).toEqual([
			['Ειδοποιήσεις'],
			['Λογαριασμός γιατρού', 'Ρυθμίσεις λογαριασμού'],
			['Κέντρο βοήθειας', 'Όροι γιατρών'],
			['Αποσύνδεση']
		]);
		expect(
			buildDoctorMenuGroups('el', 'page', 'payments').map((group) => group.map((row) => row.id))
		).toEqual([['account', 'account-settings'], ['help', 'terms'], ['sign-out']]);
		expect(buildDoctorMenuGroups('el', 'page', 'payments')[1]?.[0]?.label).toBe('Βρείτε βοήθεια');
		// «Ειδοποιήσεις» the doctor's own row of the ☰ — the same id, words and glyph as both licences'.
		expect(buildDoctorMenuGroups('el', 'menu', 'payments')[0]).toEqual(
			buildDoctorMenuGroups('el', 'menu', 'doctor')[0]
		);
		// The row of screen 94 as «Ρυθμίσεις ιατρείου» lists it: the same words, the case with a cross.
		expect(buildDoctorMenuGroups('en', 'menu', 'payments')[1]?.[0]).toEqual({
			id: 'account',
			label: 'Doctor account',
			icon: 'medkit-outline'
		});
		for (const place of ['menu', 'page'] as const) {
			const words = buildDoctorMenuGroups('el', place, 'payments')
				.flat()
				.map((row) => row.label)
				.join(' | ');
			expect(words, place).not.toMatch(/Ταμείο|ταμείου|Ρυθμίσεις ιατρείου|προφίλ/iu);
		}
	});

	it('(negative) two licences, and a kind not known yet, keep the doctor’s menu as it is (until screen 98)', () => {
		for (const place of ['menu', 'page'] as const) {
			expect(buildDoctorMenuGroups('el', place, 'doctor'), place).toEqual(
				buildDoctorMenuGroups('el', place)
			);
			expect(buildDoctorMenuGroups('el', place, 'none'), place).toEqual(
				buildDoctorMenuGroups('el', place)
			);
		}
	});
});

describe('🔴 wave 6.1 · screen 98 — «Ρυθμίσεις ταμείου» in the menu (D-W61-2H, D-W61-2B, D-W61-08)', () => {
	// Rewritten by D-W64-03 (U-323, card w64-w1): the row wears the till's cash register — the card glyph was its first.
	it('🔴 D-W61-2H · D-W61-2B · D-W64-03: both licences — «Ρυθμίσεις ταμείου» right after «Ρυθμίσεις ιατρείου», with the cash register glyph, in the ☰ and on the page', () => {
		for (const place of ['menu', 'page'] as const) {
			const groups = buildDoctorMenuGroups('el', place, 'doctor', true);
			const settings = groups.find((group) => group.some((row) => row.id === 'practice-settings'));
			expect(
				settings?.map((row) => row.label),
				place
			).toEqual(['Ρυθμίσεις ιατρείου', 'Ρυθμίσεις ταμείου', 'Ρυθμίσεις λογαριασμού']);
			expect(settings?.[1], place).toEqual({
				id: 'till-settings',
				label: 'Ρυθμίσεις ταμείου',
				icon: 'till-register-outline'
			});
			// Nothing else of the menu moves.
			expect(
				groups.map((group) => group.filter((row) => row.id !== 'till-settings')),
				place
			).toEqual(buildDoctorMenuGroups('el', place, 'doctor'));
		}
		expect(buildDoctorMenuGroups('en', 'menu', 'doctor', true)[2]?.[1]?.label).toBe(
			'Till settings'
		);
	});

	// Widened by D-W62-45 (wave 6.2, card w62-w4, screen 118; U-287.1, `118-customers/shots/m-onlymenu.png`): «Πελατολόγιο»
	// (his businesses) right after «Ρυθμίσεις ταμείου».
	it('🔴 D-W61-2H · D-W61-2B · D-W62-45: the till’s licence alone — «Ρυθμίσεις ταμείου» the FIRST row of his first group, «Πελατολόγιο» after it, before «Λογαριασμός γιατρού»', () => {
		expect(
			buildDoctorMenuGroups('el', 'menu', 'payments', true).map((group) =>
				group.map((row) => row.label)
			)
		).toEqual([
			['Ειδοποιήσεις'],
			['Ρυθμίσεις ταμείου', 'Πελατολόγιο', 'Λογαριασμός γιατρού', 'Ρυθμίσεις λογαριασμού'],
			['Κέντρο βοήθειας', 'Όροι γιατρών'],
			['Αποσύνδεση']
		]);
		expect(
			buildDoctorMenuGroups('el', 'page', 'payments', true).map((group) =>
				group.map((row) => row.id)
			)
		).toEqual([
			['till-settings', 'businesses', 'account', 'account-settings'],
			['help', 'terms'],
			['sign-out']
		]);
		expect(buildDoctorMenuGroups('en', 'page', 'payments', true)[0]?.[1]).toEqual({
			id: 'businesses',
			label: 'Customers',
			icon: 'people-outline'
		});
	});

	it('🔴 D-W62-45 (negative): «Πελατολόγιο» of the businesses is the till’s licence alone’s — both licences have «Πελατολόγιο» once (the patients’ row, its pill «Επιχειρήσεις»), without a licence of the till none of it', () => {
		for (const place of ['menu', 'page'] as const) {
			const both = buildDoctorMenuGroups('el', place, 'doctor', true).flat();
			expect(
				both.filter((row) => row.label === 'Πελατολόγιο').map((row) => row.id),
				place
			).toEqual(['patients']);
			for (const kind of ['doctor', 'payments', 'none'] as const) {
				const ids = buildDoctorMenuGroups('el', place, kind, false)
					.flat()
					.map((row) => row.id);
				expect(ids, `${kind} ${place}`).not.toContain('businesses');
			}
		}
	});

	it('🔴 D-W61-01 (negative): without a licence of the till no row of the till, whatever the kind; never the word «Ταμείο» alone', () => {
		for (const kind of ['doctor', 'payments', 'none'] as const) {
			for (const place of ['menu', 'page'] as const) {
				const ids = buildDoctorMenuGroups('el', place, kind, false)
					.flat()
					.map((row) => row.id);
				expect(ids, `${kind} ${place}`).not.toContain('till-settings');
			}
		}
		const words = buildDoctorMenuGroups('el', 'menu', 'doctor', true)
			.flat()
			.map((row) => row.label);
		expect(words).not.toContain('Ταμείο');
	});
});
