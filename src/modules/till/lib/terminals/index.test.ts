import { describe, expect, it } from 'vitest';
import type {
	TillCardStation,
	TillCardTerminalsFacts,
	TillWebEcrTerminal
} from '$modules/till/api/terminals';
import {
	isTillOfficeTakingCards,
	showsTillWorldline,
	TILL_IRIS_NONE,
	tillCardStationLine,
	tillIrisChoices,
	tillIrisChosen,
	tillIrisPicked,
	tillIrisRow,
	tillIrisSavedText,
	tillPayDevices,
	tillRemoveCardWords,
	tillStationPlatformName,
	tillTerminalsLead,
	tillWebEcrAcquirerName,
	tillWebEcrLine,
	tillWebEcrName,
	tillWorldlineLine,
	tillWorldlinePlan,
	tillWorldlineTyped
} from './index';

/*
 * 🔴 Wave 6.2 · screen 121 «Τερματικά καρτών» (card w62-w2; U-291, D-W62-28, 2C, 2D; `review/wave6/sale.js`
 * `terminalsBody`, `tmSheet`, `tmAct`, `q21=…`): the page's words and rules — made-up devices and terminals.
 */

const device = (
	id: string,
	name: string,
	card: TillCardStation['card'],
	extra: Partial<TillCardStation> = {}
): TillCardStation => ({
	id,
	name,
	platform: 'android',
	card,
	cardWorks: card !== null,
	stopsIris: false,
	prints: false,
	...extra
});
const IPHONE = device(
	'a1',
	'iPhone 15',
	{ provider: 'viva', tid: '16004533' },
	{ platform: 'ios' }
);
const SUNMI = device('a2', 'Sunmi V3H ρεσεψιόν', { provider: 'viva', tid: '16004521' });
const SAMSUNG = device('a3', 'Samsung Galaxy A54 · γραφείο', null);
/** `q21` without a state: the seat of the prototype. */
const SEAT = (extra: Partial<TillCardTerminalsFacts> = {}): TillCardTerminalsFacts => ({
	stations: [IPHONE, SUNMI, SAMSUNG],
	iris: { provider: 'viva', configured: true, options: ['viva', 'webecr'] },
	worldline: { required: false, missing: false, account: null },
	...extra
});
const RECEPTION: TillWebEcrTerminal = {
	id: 'e1',
	name: 'Ρεσεψιόν',
	acquirer: 'worldline',
	tid: '87654321',
	state: 'active'
};
const WAITING: TillWebEcrTerminal = {
	id: 'e2',
	name: 'Γραφείο γιατρού',
	acquirer: 'nexi',
	tid: '55018822',
	state: 'waiting'
};

describe('«Τερματικά καρτών» — the page’s words (wave 6.2, screen 121)', () => {
	it('🔴 D-W62-28: the lead — one office, or «Κάθε ιατρείο έχει τα δικά του.» with two or more', () => {
		expect(tillTerminalsLead(false, 'el')).toBe('Από πού περνούν η κάρτα και το IRIS.');
		expect(tillTerminalsLead(true, 'el')).toBe(
			'Από πού περνούν η κάρτα και το IRIS. Κάθε ιατρείο έχει τα δικά του.'
		);
		expect(tillTerminalsLead(true, 'en')).toBe(
			'Where card and IRIS payments go through. Each office has its own.'
		);
	});

	it('🔴 D-W62-28 (`tmDevSub`): a device — «{πάροχος} · TID {TID}» or «Χωρίς κάρτα»; a Worldline card without the account «… · λείπει ο λογαριασμός Worldline», in the error’s colour', () => {
		expect(tillCardStationLine(SUNMI, SEAT(), 'el')).toEqual({
			text: 'Viva · TID 16004521',
			warned: false
		});
		expect(tillCardStationLine(SAMSUNG, SEAT(), 'el')).toEqual({
			text: 'Χωρίς κάρτα',
			warned: false
		});
		const wl = device(
			'a3',
			'Samsung',
			{ provider: 'worldline', tid: '30551207' },
			{ cardWorks: false }
		);
		const missing = SEAT({ worldline: { required: true, missing: true, account: null } });
		expect(tillCardStationLine(wl, missing, 'el')).toEqual({
			text: 'Worldline · TID 30551207 · λείπει ο λογαριασμός Worldline',
			warned: true
		});
		expect(tillCardStationLine(wl, missing, 'en')).toEqual({
			text: 'Worldline · TID 30551207 · Worldline account missing',
			warned: true
		});
		const ok = SEAT({
			worldline: { required: true, missing: false, account: { login: 'd***s', dcc: false } }
		});
		expect(tillCardStationLine(wl, ok, 'el')).toEqual({
			text: 'Worldline · TID 30551207',
			warned: false
		});
		expect(
			tillCardStationLine(device('n', 'N', { provider: 'nbg', tid: 'AB12' }), SEAT(), 'el').text
		).toBe('NBG Pay · TID AB12');
	});

	it('«Λειτουργικό»: iOS / Android as their makers write them; anything else none', () => {
		expect(tillStationPlatformName('ios')).toBe('iOS');
		expect(tillStationPlatformName('android')).toBe('Android');
		expect(tillStationPlatformName(null)).toBeNull();
	});

	it('🔴 D-W62-2C (`tmLabel`, `tmEcrSub`): a WebECR terminal — its name or «Τερματικό {TID}», «{εκκαθαριστής} · TID {TID} · ενεργό / περιμένει κωδικό ενεργοποίησης / κλειστό»', () => {
		expect(tillWebEcrName(RECEPTION, 'el')).toBe('Ρεσεψιόν');
		expect(tillWebEcrName({ ...RECEPTION, name: null }, 'el')).toBe('Τερματικό 87654321');
		expect(tillWebEcrName({ ...RECEPTION, name: null }, 'en')).toBe('Terminal 87654321');
		expect(tillWebEcrLine(RECEPTION, 'el')).toBe('Worldline · TID 87654321 · ενεργό');
		expect(tillWebEcrLine(WAITING, 'el')).toBe(
			'Nexi · TID 55018822 · περιμένει κωδικό ενεργοποίησης'
		);
		expect(tillWebEcrLine({ ...RECEPTION, state: 'off' }, 'el')).toBe(
			'Worldline · TID 87654321 · κλειστό'
		);
		expect(tillWebEcrLine(WAITING, 'en')).toBe('Nexi · TID 55018822 · waiting for activation code');
		expect(tillWebEcrAcquirerName('nbg', 'el')).toBe('Εθνική Τράπεζα');
		expect(tillWebEcrAcquirerName('pancreta', 'el')).toBe('Παγκρήτια Τράπεζα');
		expect(tillWebEcrAcquirerName('cosmote', 'en')).toBe('Cosmote Payments');
		expect(tillWebEcrAcquirerName(null, 'el')).toBe('WebECR');
	});

	it('🔴 D-W62-28 (`live`): the office takes cards with a device that holds one or a WebECR terminal (any state); else «Το ιατρείο δεν δέχεται ακόμη κάρτα»', () => {
		expect(isTillOfficeTakingCards(SEAT(), [])).toBe(true);
		const none = SEAT({
			stations: [SAMSUNG],
			iris: { provider: null, configured: false, options: [] }
		});
		expect(isTillOfficeTakingCards(none, [])).toBe(false);
		expect(isTillOfficeTakingCards(none, [WAITING])).toBe(true);
		expect(isTillOfficeTakingCards(SEAT({ stations: [] }), [])).toBe(false);
	});
});

describe('«Τερματικά καρτών» — the IRIS (wave 6.2, screen 121, D-W62-28)', () => {
	it('🔴 D-W62-28 (`q21=iris`, `irisnone`, `o2`): the row — «IRIS μέσω Viva» / «… τερματικού WebECR» / «IRIS: κανένας πάροχος», with what it means', () => {
		expect(tillIrisRow(SEAT(), 'el')).toEqual({
			title: 'IRIS μέσω Viva',
			line: 'Ο ασθενής σκανάρει το QR στη συσκευή ή στο τερματικό αυτού του παρόχου.'
		});
		expect(
			tillIrisRow(
				SEAT({ iris: { provider: 'webecr', configured: true, options: ['webecr'] } }),
				'el'
			).title
		).toBe('IRIS μέσω τερματικού WebECR');
		expect(
			tillIrisRow(SEAT({ iris: { provider: null, configured: false, options: ['viva'] } }), 'el')
		).toEqual({
			title: 'IRIS: κανένας πάροχος',
			line: 'Κανένας· το IRIS δεν φαίνεται στην «Πληρωμή».'
		});
		expect(
			tillIrisRow(SEAT({ iris: { provider: null, configured: false, options: [] } }), 'el')
		).toEqual({
			title: 'IRIS: κανένας πάροχος',
			line: 'Χρειάζεται πρώτα συσκευή με κάρτα ή τερματικό WebECR.'
		});
		// A stored provider that no longer works (its last device went) is none.
		expect(
			tillIrisRow(SEAT({ iris: { provider: 'nexi', configured: false, options: ['viva'] } }), 'el')
				.title
		).toBe('IRIS: κανένας πάροχος');
		expect(tillIrisRow(SEAT(), 'en').title).toBe('IRIS via Viva');
	});

	it('🔴 D-W62-28 (`tmSheet` `iris`, `w-iris-1440.png`): the choices — each option with who carries it (the devices with its card; the ACTIVE WebECR terminals «…»), then «Κανένας»; the chosen one the provider that works', () => {
		expect(tillIrisChoices(SEAT(), [RECEPTION, WAITING], 'el')).toEqual([
			{ value: 'viva', label: 'Viva', detail: 'iPhone 15, Sunmi V3H ρεσεψιόν' },
			{ value: 'webecr', label: 'Τερματικό WebECR', detail: '«Ρεσεψιόν»' },
			{ value: TILL_IRIS_NONE, label: 'Κανένας', detail: 'Το IRIS δεν φαίνεται στην «Πληρωμή».' }
		]);
		expect(tillIrisChoices(SEAT(), [RECEPTION], 'en')[1]).toEqual({
			value: 'webecr',
			label: 'WebECR terminal',
			detail: '“Ρεσεψιόν”'
		});
		expect(tillIrisChosen(SEAT())).toBe('viva');
		expect(
			tillIrisChosen(SEAT({ iris: { provider: 'nexi', configured: false, options: ['viva'] } }))
		).toBe(TILL_IRIS_NONE);
	});

	it('(negative) D-W62-28: a pick the office does not offer is «Κανένας» — never a provider the server would refuse', () => {
		expect(tillIrisPicked(SEAT(), 'viva')).toBe('viva');
		expect(tillIrisPicked(SEAT(), 'webecr')).toBe('webecr');
		expect(tillIrisPicked(SEAT(), TILL_IRIS_NONE)).toBeNull();
		expect(tillIrisPicked(SEAT(), 'nexi')).toBeNull();
		expect(tillIrisPicked(SEAT(), '<script>')).toBeNull();
	});

	it('🔴 D-W62-28 (`q-tmirisset`): the toasts — «Αποθηκεύτηκε. Το IRIS γίνεται μέσω Viva.» / «… τερματικού WebECR.» / «… δεν φαίνεται στην «Πληρωμή».»', () => {
		expect(tillIrisSavedText('viva', 'el')).toBe('Αποθηκεύτηκε. Το IRIS γίνεται μέσω Viva.');
		expect(tillIrisSavedText('webecr', 'el')).toBe(
			'Αποθηκεύτηκε. Το IRIS γίνεται μέσω τερματικού WebECR.'
		);
		expect(tillIrisSavedText(null, 'el')).toBe(
			'Αποθηκεύτηκε. Το IRIS δεν φαίνεται στην «Πληρωμή».'
		);
		expect(tillIrisSavedText('webecr', 'en')).toBe('Saved. IRIS goes through WebECR terminal.');
	});
});

describe('«Τερματικά καρτών» — a card off another device (wave 6.2, screen 121, D-W62-27, U-255)', () => {
	it('🔴 U-255 (`q21=rm`, `m-rm.png`): «Αφαίρεση της κάρτας από το «{συσκευή}»;», what stops and what stays', () => {
		expect(tillRemoveCardWords(SUNMI, 'el')).toEqual({
			title: 'Αφαίρεση της κάρτας από το «Sunmi V3H ρεσεψιόν»;',
			body: 'Η συσκευή δεν θα παίρνει πια κάρτα μέσω Viva. Μένει στο ιατρείο και κόβει αποδείξεις με τους άλλους τρόπους.'
		});
		expect(tillRemoveCardWords(SUNMI, 'en')?.title).toBe(
			'Remove the card from “Sunmi V3H ρεσεψιόν”?'
		);
	});

	it('🔴 D-W62-27 (`q21=rmiris`, `m-rmiris.png`): the last device of the IRIS’s provider — «Το IRIS γίνεται μέσω Viva· σταματά κι αυτό.»', () => {
		expect(tillRemoveCardWords({ ...SUNMI, stopsIris: true }, 'el')?.body).toBe(
			'Η συσκευή δεν θα παίρνει πια κάρτα μέσω Viva. Μένει στο ιατρείο και κόβει αποδείξεις με τους άλλους τρόπους. Το IRIS γίνεται μέσω Viva· σταματά κι αυτό.'
		);
	});

	it('(negative) a device without a card has nothing to remove', () => {
		expect(tillRemoveCardWords(SAMSUNG, 'el')).toBeNull();
	});
});

describe('«Τερματικά καρτών» — the Worldline account (wave 6.2, screen 121, D-W62-28, U-169)', () => {
	it('🔴 D-W62-28 (`tmUsed`): the section once a device of the office holds Worldline, or while an account is there', () => {
		expect(showsTillWorldline(SEAT())).toBe(false);
		expect(
			showsTillWorldline(SEAT({ worldline: { required: true, missing: true, account: null } }))
		).toBe(true);
		expect(
			showsTillWorldline(
				SEAT({
					worldline: { required: false, missing: false, account: { login: 'x***y', dcc: false } }
				})
			)
		).toBe(true);
	});

	it('🔴 U-169 (`q21=wl`, `wlok`): the row’s line — the server’s mask with the switch, or «Λείπει. …» in the error’s colour', () => {
		expect(
			tillWorldlineLine(SEAT({ worldline: { required: true, missing: true, account: null } }), 'el')
		).toEqual({ text: 'Λείπει. Η κάρτα μέσω Worldline δεν δουλεύει χωρίς αυτόν.', missing: true });
		expect(
			tillWorldlineLine(
				SEAT({
					worldline: {
						required: true,
						missing: false,
						account: { login: 'd***s@example.gr', dcc: false }
					}
				}),
				'el'
			)
		).toEqual({ text: 'd***s@example.gr · μετατροπή νομίσματος κλειστή', missing: false });
		expect(
			tillWorldlineLine(
				SEAT({
					worldline: { required: true, missing: false, account: { login: 'd***s', dcc: true } }
				}),
				'en'
			).text
		).toBe('d***s · currency conversion on');
	});

	it('🔴 D-W62-28 (`q-tmwlsave`, `wlerr`): what «Αποθήκευση» writes — the first time the name typed (none ⇒ nothing, «Γράψτε το όνομα…»); then the switch, the name only when typed', () => {
		expect(tillWorldlinePlan(false, '', true)).toBeNull();
		expect(tillWorldlinePlan(false, '   ', true)).toBeNull();
		expect(tillWorldlinePlan(false, '  synthetic.user ', true)).toEqual({
			kind: 'create',
			login: 'synthetic.user',
			dcc: true
		});
		expect(tillWorldlinePlan(true, '', false)).toEqual({ kind: 'update', login: null, dcc: false });
		expect(tillWorldlinePlan(true, 'new.user', true)).toEqual({
			kind: 'update',
			login: 'new.user',
			dcc: true
		});
	});

	it('U-65.6 (negative): the name keeps no character of control (C0 or C1, a pasted tab or newline) and at most 255', () => {
		expect(tillWorldlineTyped('a\tb\nc\u0000d\u007fe\u0085f\u009fg')).toBe('abcdefg');
		expect(tillWorldlineTyped('x'.repeat(300))).toHaveLength(255);
		expect(tillWorldlineTyped('<img src=x>')).toBe('<img src=x>');
		expect(tillWorldlinePlan(false, '\u0000\u0001', false)).toBeNull();
	});
});

describe('«Τρόποι πληρωμής» with the devices (wave 6.2, screen 120, D-W62-2D)', () => {
	it('🔴 D-W62-2D: the devices whose card works, each by its provider and name, in their order — none without a card or whose card does not work', () => {
		const wl = device(
			'a4',
			'Tablet ρεσεψιόν',
			{ provider: 'worldline', tid: 'WL0042' },
			{
				cardWorks: false
			}
		);
		expect(tillPayDevices(SEAT({ stations: [IPHONE, SAMSUNG, SUNMI, wl] }))).toEqual([
			{ provider: 'viva', name: 'iPhone 15' },
			{ provider: 'viva', name: 'Sunmi V3H ρεσεψιόν' }
		]);
	});
});
