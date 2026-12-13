import { TILL_ACCOUNT_FIELD_MAX_LENGTH } from '$modules/till/config';
import type {
	TillCardProvider,
	TillCardStation,
	TillCardTerminalsFacts,
	TillCardTerminalsView,
	TillIrisBody,
	TillIrisProvider,
	TillStationCardWriteView,
	TillStationPlatform,
	TillWebEcrAcquirer,
	TillWebEcrTerminal,
	TillWebEcrTerminalsView,
	TillWorldlineCreateBody,
	TillWorldlinePlan,
	TillWorldlineUpdateBody
} from './types';

// 🔴 D-W62-22 (`w62-b2` §3): the providers of a station's card, in the server's order; with `webecr` the IRIS's.
const CARD_PROVIDERS: readonly TillCardProvider[] = ['viva', 'worldline', 'nexi', 'nbg', 'epay'];
const IRIS_PROVIDERS: readonly TillIrisProvider[] = [...CARD_PROVIDERS, 'webecr'];
const ACQUIRERS: readonly TillWebEcrAcquirer[] = [
	'mellon',
	'euronet',
	'nexi',
	'worldline',
	'nbg',
	'cosmote',
	'jcc',
	'attica',
	'pancreta',
	'tora',
	'pbt',
	'mypos',
	'procredit'
];
// An office has a few devices and terminals; a longer list is broken, cut here. A name the doctor's device gave itself
// has no bound on the server, so the page keeps its first 120 characters; a TID a few (16 on a write, 32 stored before
// D-W62-23; a bank's 64).
const MAX_STATIONS = 50;
const MAX_TERMINALS = 20;
const MAX_NAME = 120;
const MAX_CARD_TID = 32;
const MAX_BANK_TID = 64;
const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/iu;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

const idOf = (value: unknown) => (typeof value === 'string' && UUID.test(value) ? value : null);

/** A text of the server trimmed, within `max` (a name past it keeps its first part when `cut`), else none. */
function textOf(value: unknown, max: number, cut = false): string | null {
	if (typeof value !== 'string') return null;
	const text = value.trim();
	if (!text) return null;
	if (text.length <= max) return text;
	return cut ? text.slice(0, max).trim() : null;
}

const cardProviderOf = (value: unknown) =>
	CARD_PROVIDERS.find((provider) => provider === value) ?? null;
const irisProviderOf = (value: unknown) =>
	IRIS_PROVIDERS.find((provider) => provider === value) ?? null;

function platformOf(value: unknown): TillStationPlatform {
	return value === 'android' || value === 'ios' ? value : null;
}

/** A station's card field by field: a known provider and a TID of letters or digits, else none. */
function cardOf(value: unknown): TillCardStation['card'] {
	const card = record(value);
	const provider = cardProviderOf(card?.provider);
	const tid = textOf(card?.tid, MAX_CARD_TID);
	return provider && tid ? { provider, tid } : null;
}

/**
 * 🔴 D-W62-28 · U-65.6 (screen 121): one office's devices, its IRIS and the doctor's Worldline account field by field — a
 * station without an id or a name is none; an unknown provider or option is none; the booleans only as booleans; the
 * Worldline name only as the server masked it (U-169), within its bound. A broken answer is an office without devices.
 */
export function mapTillCardTerminals(
	view: TillCardTerminalsView | null | undefined
): TillCardTerminalsFacts {
	const row = record(view);
	const entries = Array.isArray(row?.stations) ? row.stations.slice(0, MAX_STATIONS) : [];
	const stations: TillCardStation[] = [];
	for (const entry of entries) {
		const station = record(entry);
		const id = idOf(station?.id);
		const name = textOf(station?.name, MAX_NAME, true);
		if (!id || !name || stations.some((known) => known.id === id)) continue;
		const card = cardOf(station?.card);
		stations.push({
			id,
			name,
			platform: platformOf(station?.platform),
			card,
			cardWorks: card !== null && station?.cardWorks === true,
			stopsIris: card !== null && station?.stopsIris === true,
			prints: station?.prints === true
		});
	}
	const iris = record(row?.iris);
	const options: TillIrisProvider[] = [];
	for (const entry of Array.isArray(iris?.options) ? iris.options : []) {
		const option = irisProviderOf(entry);
		if (option && !options.includes(option)) options.push(option);
	}
	const provider = irisProviderOf(iris?.provider);
	const worldline = record(row?.worldline);
	const account = record(worldline?.account);
	const login = textOf(account?.login, TILL_ACCOUNT_FIELD_MAX_LENGTH);
	const required = worldline?.required === true;
	return {
		stations,
		iris: {
			provider,
			configured: provider !== null && iris?.configured === true && options.includes(provider),
			options
		},
		worldline: {
			required,
			missing: required && worldline?.missing === true,
			account: login ? { login, dcc: account?.dccSupport === true } : null
		}
	};
}

/** 🔴 D-W63-09 (`w63-b2` §6): the stations that hide a terminal — server ids alone, each once, an office's few at most. */
function hiddenStationsOf(value: unknown): string[] {
	const ids: string[] = [];
	for (const entry of Array.isArray(value) ? value.slice(0, MAX_STATIONS) : []) {
		const id = idOf(entry);
		if (id && !ids.includes(id)) ids.push(id);
	}
	return ids;
}

/**
 * 🔴 D-W62-2C · D-W62-3C · U-65.6 · U-169 (screen 121): the office's WebECR terminals field by field, in the server's
 * order — a terminal without an id or the bank's TID is none; its name ONLY the doctor's (`label`, 122's «Όνομα»; none:
 * «Τερματικό {TID}»; the bank's `friendlyName` never); its state from the server's own facts (activated ⇔
 * `provisionedAt`; active ⇔ also switched on, the server's «usable»); 🔴 D-W63-09 the stations that hide it (125, 112).
 * The key's mask, the merchant, the internal id and the links are dropped here.
 */
export function mapTillWebEcrTerminals(
	view: TillWebEcrTerminalsView | null | undefined
): TillWebEcrTerminal[] {
	const entries = Array.isArray(view) ? view.slice(0, MAX_TERMINALS) : [];
	const terminals: TillWebEcrTerminal[] = [];
	for (const entry of entries) {
		const terminal = record(entry);
		const id = idOf(terminal?.id);
		const tid = textOf(terminal?.bankTerminalId, MAX_BANK_TID);
		if (!id || !tid || terminals.some((known) => known.id === id)) continue;
		const activated = typeof terminal?.provisionedAt === 'string';
		const hiddenStations = hiddenStationsOf(terminal?.hiddenStationIds);
		terminals.push({
			id,
			name: textOf(terminal?.label, MAX_NAME),
			acquirer: ACQUIRERS.find((acquirer) => acquirer === terminal?.acquirerType) ?? null,
			tid,
			state: !activated ? 'waiting' : terminal?.isEnabled === true ? 'active' : 'off',
			// Only when a station hides it (the 6.2 shape stays for every other terminal).
			...(hiddenStations.length > 0 ? { hiddenStations } : {})
		});
	}
	return terminals;
}

/** 🔴 D-W62-27: what a removed card answers — only whether the office's IRIS stopped with it (`true` only as `true`). */
export function mapTillStationCardRemoved(view: TillStationCardWriteView | null | undefined): {
	irisStopped: boolean;
} {
	return { irisStopped: record(view)?.irisStopped === true };
}

/**
 * 🔴 D-W62-28: the IRIS of one office as its writes take it — a known provider, or «Κανένας» (`null`); never a
 * `tenantUserId`.
 */
export function toTillIrisBody(officeId: string, provider: TillIrisProvider | null): TillIrisBody {
	return { officeId, paymentServiceProvider: irisProviderOf(provider) };
}

/** 🔴 D-W62-28: the first Worldline account — the name typed and the switch. */
export function toTillWorldlineCreateBody(
	plan: Extract<TillWorldlinePlan, { kind: 'create' }>
): TillWorldlineCreateBody {
	return { login: plan.login, dccSupport: plan.dcc };
}

/** 🔴 D-W62-28 · U-169: a change — the switch always (never an empty body), the name only when a new one was typed. */
export function toTillWorldlineUpdateBody(
	plan: Extract<TillWorldlinePlan, { kind: 'update' }>
): TillWorldlineUpdateBody {
	return { ...(plan.login !== null ? { login: plan.login } : {}), dccSupport: plan.dcc };
}
