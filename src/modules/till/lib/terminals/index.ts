import { m } from '$paraglide/messages.js';
import type {
	TillCardStation,
	TillCardTerminalsFacts,
	TillIrisProvider,
	TillStationPlatform,
	TillWebEcrAcquirer,
	TillWebEcrTerminal,
	TillWorldlinePlan
} from '$modules/till/api/terminals';
import { TILL_ACCOUNT_FIELD_MAX_LENGTH } from '$modules/till/config';
import { tillPaymentProviderName, type TillPayMethodDevice } from '$modules/till/lib/pay-methods';

/*
 * Wave 6.2 · screen 121 «Τερματικά καρτών» (U-291; D-W62-28, 2C, 2D, 2E; `review/wave6/sale.js` `terminalsBody`, `tmSheet`,
 * `tmAct`): the page's words and rules — pure, no runes. A card belongs to a DEVICE and is set on that device (123, the
 * application's); the web shows each device, takes a card OFF another device, chooses the office's IRIS and keeps the
 * doctor's one Worldline account.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W62-2C: the banks of a WebECR terminal as they write themselves (`sale.js` `WB`; a Greek name by its key). */
const ACQUIRER_NAMES: Record<Exclude<TillWebEcrAcquirer, 'nbg' | 'pancreta'>, string> = {
	mellon: 'Mellon',
	euronet: 'Euronet',
	nexi: 'Nexi',
	worldline: 'Worldline',
	cosmote: 'Cosmote Payments',
	jcc: 'JCC',
	attica: 'Attica Bank',
	tora: 'Tora',
	pbt: 'PBT',
	mypos: 'myPOS',
	procredit: 'ProCredit'
};

/** A WebECR terminal's bank, in the page's language; an unknown one is «WebECR». */
export function tillWebEcrAcquirerName(
	acquirer: TillWebEcrAcquirer | null,
	locale: Locale
): string {
	if (acquirer === 'nbg') return m.till_webecr_bank_nbg({}, { locale });
	if (acquirer === 'pancreta') return m.till_webecr_bank_pancreta({}, { locale });
	return acquirer ? ACQUIRER_NAMES[acquirer] : tillPaymentProviderName('webecr');
}

/** 🔴 D-W62-28: the lead under the title — with two offices or more «Κάθε ιατρείο έχει τα δικά του.» too. */
export function tillTerminalsLead(many: boolean, locale: Locale): string {
	return many ? m.till_terminals_lead_many({}, { locale }) : m.till_terminals_lead({}, { locale });
}

/**
 * 🔴 D-W62-28 (`sale.js` `live`): the office takes cards — a device holds a card, or a WebECR terminal is there (any state);
 * else «Το ιατρείο δεν δέχεται ακόμη κάρτα».
 */
export function isTillOfficeTakingCards(
	facts: TillCardTerminalsFacts,
	webEcr: readonly TillWebEcrTerminal[]
): boolean {
	return facts.stations.some((station) => station.card !== null) || webEcr.length > 0;
}

/**
 * 🔴 D-W62-28 (`sale.js` `tmDevSub`): a device's line — «{πάροχος} · TID {TID}», or «Χωρίς κάρτα»; a Worldline card while
 * the doctor's account is missing «… · λείπει ο λογαριασμός Worldline» (`warned`: the line in the error's colour).
 */
export function tillCardStationLine(
	station: TillCardStation,
	facts: TillCardTerminalsFacts,
	locale: Locale
): { text: string; warned: boolean } {
	const options = { locale };
	if (!station.card) return { text: m.till_terminals_no_card({}, options), warned: false };
	const text = m.till_terminals_card_line(
		{ provider: tillPaymentProviderName(station.card.provider), tid: station.card.tid },
		options
	);
	const warned = station.card.provider === 'worldline' && facts.worldline.account === null;
	return {
		text: warned ? `${text} ${m.till_terminals_worldline_missing_tail({}, options)}` : text,
		warned
	};
}

/** «Λειτουργικό»: a device's system as its maker writes it; one the page does not name is none. */
export function tillStationPlatformName(platform: TillStationPlatform): string | null {
	if (platform === 'ios') return 'iOS';
	return platform === 'android' ? 'Android' : null;
}

/** 🔴 D-W62-2C (`sale.js` `tmLabel`): a WebECR terminal's name — its own, else «Τερματικό {TID}». */
export function tillWebEcrName(terminal: TillWebEcrTerminal, locale: Locale): string {
	return terminal.name ?? m.till_terminals_webecr_unnamed({ tid: terminal.tid }, { locale });
}

/** 🔴 D-W62-2C (`sale.js` `tmEcrSub`): «{εκκαθαριστής} · TID {TID} · ενεργό / περιμένει κωδικό ενεργοποίησης / κλειστό». */
export function tillWebEcrLine(terminal: TillWebEcrTerminal, locale: Locale): string {
	const values = { acquirer: tillWebEcrAcquirerName(terminal.acquirer, locale), tid: terminal.tid };
	const options = { locale };
	if (terminal.state === 'active') return m.till_terminals_webecr_active(values, options);
	if (terminal.state === 'waiting') return m.till_terminals_webecr_waiting(values, options);
	return m.till_terminals_webecr_off(values, options);
}

/** Through whom, as a sentence says it: a device's app by its name, the WebECR terminals «τερματικού WebECR». */
function viaOf(provider: TillIrisProvider, locale: Locale): string {
	return provider === 'webecr'
		? m.till_terminals_via_webecr({}, { locale })
		: tillPaymentProviderName(provider);
}

/**
 * 🔴 D-W62-28 (`sale.js` `terminalsBody` `iris`): the IRIS's row — «IRIS μέσω {πάροχος}» / «IRIS μέσω τερματικού WebECR»
 * while its provider works, else «IRIS: κανένας πάροχος»; under it what it means, or «Χρειάζεται πρώτα συσκευή με κάρτα ή
 * τερματικό WebECR.» while the office has nothing to go through (the row then takes no press).
 */
export function tillIrisRow(
	facts: TillCardTerminalsFacts,
	locale: Locale
): { title: string; line: string } {
	const options = { locale };
	const provider = facts.iris.configured ? facts.iris.provider : null;
	const title =
		provider === null
			? m.till_terminals_iris_none({}, options)
			: provider === 'webecr'
				? m.till_terminals_iris_via_webecr({}, options)
				: m.till_terminals_iris_via({ provider: tillPaymentProviderName(provider) }, options);
	if (facts.iris.options.length === 0) {
		return { title, line: m.till_terminals_iris_needs({}, options) };
	}
	return {
		title,
		line:
			provider === null
				? m.till_terminals_iris_off_line({}, options)
				: m.till_terminals_iris_line({}, options)
	};
}

/** «Κανένας» of the IRIS's choice: the value the window gives it (a provider never is empty). */
export const TILL_IRIS_NONE = '';

/**
 * 🔴 D-W62-28 (`sale.js` `tmSheet` `iris`): the choices of «Το IRIS γίνεται μέσω» — each provider the office has (the
 * server's `options`, its order) with who carries it (a device's app: the devices that hold its card; the WebECR
 * terminals: the active ones, each «{όνομα}»), then «Κανένας» («Το IRIS δεν φαίνεται στην «Πληρωμή».»).
 */
export function tillIrisChoices(
	facts: TillCardTerminalsFacts,
	webEcr: readonly TillWebEcrTerminal[],
	locale: Locale
): { value: string; label: string; detail: string }[] {
	const options = { locale };
	const choices = facts.iris.options.map((provider) => {
		if (provider === 'webecr') {
			return {
				value: provider,
				label: m.till_terminals_webecr_option({}, options),
				detail: webEcr
					.filter((terminal) => terminal.state === 'active')
					.map((terminal) =>
						m.till_terminals_quoted({ name: tillWebEcrName(terminal, locale) }, options)
					)
					.join(', ')
			};
		}
		return {
			value: provider,
			label: tillPaymentProviderName(provider),
			detail: facts.stations
				.filter((station) => station.card?.provider === provider)
				.map((station) => station.name)
				.join(', ')
		};
	});
	return [
		...choices,
		{
			value: TILL_IRIS_NONE,
			label: m.till_terminals_none_option({}, options),
			detail: m.till_terminals_iris_none_detail({}, options)
		}
	];
}

/** 🔴 D-W62-28: the chosen one of the window — the provider that works, else «Κανένας». */
export function tillIrisChosen(facts: TillCardTerminalsFacts): string {
	return facts.iris.configured && facts.iris.provider ? facts.iris.provider : TILL_IRIS_NONE;
}

/** 🔴 D-W62-28: a choice of the window as the write takes it — one of the office's providers, or «Κανένας» (`null`). */
export function tillIrisPicked(
	facts: TillCardTerminalsFacts,
	value: string
): TillIrisProvider | null {
	return facts.iris.options.find((provider) => provider === value) ?? null;
}

/** 🔴 D-W62-28 (`sale.js` `q-tmirisset`): the toast of a saved IRIS. */
export function tillIrisSavedText(provider: TillIrisProvider | null, locale: Locale): string {
	return provider === null
		? m.till_terminals_iris_saved_none({}, { locale })
		: m.till_terminals_iris_saved({ provider: viaOf(provider, locale) }, { locale });
}

/**
 * 🔴 D-W62-27 · U-255 (`sale.js` `tmSheet` `rm`): the window of «Αφαίρεση κάρτας από τη συσκευή» — «Αφαίρεση της κάρτας
 * από το «{συσκευή}»;», what stops and what stays, and when it is the last device of the IRIS's provider «Το IRIS γίνεται
 * μέσω {πάροχος}· σταματά κι αυτό.».
 */
export function tillRemoveCardWords(
	station: TillCardStation,
	locale: Locale
): { title: string; body: string } | null {
	if (!station.card) return null;
	const options = { locale };
	const provider = tillPaymentProviderName(station.card.provider);
	const body = m.till_terminals_remove_body({ provider }, options);
	return {
		title: m.till_terminals_remove_question({ device: station.name }, options),
		body: station.stopsIris
			? `${body} ${m.till_terminals_remove_iris({ provider }, options)}`
			: body
	};
}

/**
 * 🔴 D-W62-28 (`sale.js` `tmUsed`): «Λογαριασμός Worldline» shows once a device of the office holds a Worldline card, or
 * while the doctor has an account (one for all offices: it is seen and changed from any of them).
 */
export function showsTillWorldline(facts: TillCardTerminalsFacts): boolean {
	return facts.worldline.required || facts.worldline.account !== null;
}

/**
 * 🔴 D-W62-28 · U-169: the row's line — «{κρυμμένο} · μετατροπή νομίσματος ανοιχτή / κλειστή» (the server's mask), or
 * «Λείπει. Η κάρτα μέσω Worldline δεν δουλεύει χωρίς αυτόν.» (`missing`: the error's colour).
 */
export function tillWorldlineLine(
	facts: TillCardTerminalsFacts,
	locale: Locale
): { text: string; missing: boolean } {
	const account = facts.worldline.account;
	if (!account) return { text: m.till_terminals_worldline_missing({}, { locale }), missing: true };
	const values = { login: account.login };
	return {
		text: account.dcc
			? m.till_terminals_worldline_dcc_on(values, { locale })
			: m.till_terminals_worldline_dcc_off(values, { locale }),
		missing: false
	};
}

// The server's rule of the name (`w62-b2` §4): no character of control, C0 or C1, at most 255.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001F\u007F-\u009F]/gu;

/** 🔴 D-W62-28 · U-65.6: the Worldline name as typed — no character of control, 255 at most (the field keeps only these). */
export function tillWorldlineTyped(raw: string): string {
	return raw.replace(CONTROL, '').slice(0, TILL_ACCOUNT_FIELD_MAX_LENGTH);
}

/**
 * 🔴 D-W62-28 · U-169 (`sale.js` `q-tmwlsave`): what «Αποθήκευση» writes — without an account, the name typed (none typed:
 * `null`, «Γράψτε το όνομα χρήστη του λογαριασμού Worldline.»); with one, the switch and the name only when a new one was
 * typed (the stored one is never sent back: the server answers it masked).
 */
export function tillWorldlinePlan(
	hasAccount: boolean,
	typed: string,
	dcc: boolean
): TillWorldlinePlan | null {
	const login = tillWorldlineTyped(typed).trim();
	if (!hasAccount) return login ? { kind: 'create', login, dcc } : null;
	return { kind: 'update', login: login || null, dcc };
}

/**
 * 🔴 D-W62-2D (screen 120's line of «Κάρτα»): the office's devices whose card takes payment, each with its provider and its
 * name, in their order.
 */
export function tillPayDevices(facts: TillCardTerminalsFacts): TillPayMethodDevice[] {
	return facts.stations.flatMap((station) =>
		station.card && station.cardWorks
			? [{ provider: station.card.provider, name: station.name }]
			: []
	);
}
