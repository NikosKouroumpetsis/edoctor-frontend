import { TILL_WEBECR_NAME_MAX_LENGTH, TILL_WEBECR_TID_MAX_LENGTH } from '$modules/till/config';
import type { TillWebEcrAcquirer, TillWebEcrState } from '$modules/till/api/terminals';
import type {
	TillWebEcrChange,
	TillWebEcrCreateBody,
	TillWebEcrDetailView,
	TillWebEcrListView,
	TillWebEcrNsp,
	TillWebEcrRegistration,
	TillWebEcrRoute,
	TillWebEcrRoutesView,
	TillWebEcrTerminalFacts,
	TillWebEcrUpdateBody
} from './types';

// The contract's networks and banks (`WebEcrNspType`, `WebEcrAcquirerType`), in its order.
const NSPS: readonly TillWebEcrNsp[] = ['mellon', 'euronet'];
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
// A doctor has a few terminals and offices; longer lists are broken answers, cut here.
const MAX_TERMINALS = 50;
const MAX_OFFICES = 50;
const MAX_MERCHANT = 120;
const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/iu;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

const idOf = (value: unknown) => (typeof value === 'string' && UUID.test(value) ? value : null);

/** A text of the server trimmed, within `max` (a name past it keeps its first part), else none. */
function textOf(value: unknown, max: number): string | null {
	if (typeof value !== 'string') return null;
	const text = value.trim();
	if (!text) return null;
	return text.length <= max ? text : text.slice(0, max).trim();
}

/** The bank's TID as stored (1 … 64, read as it is: one written before D-W62-30 still pays), never cut. */
function tidOf(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const tid = value.trim();
	return tid && tid.length <= TILL_WEBECR_TID_MAX_LENGTH ? tid : null;
}

const nspOf = (value: unknown) => NSPS.find((nsp) => nsp === value) ?? null;
const acquirerOf = (value: unknown) => ACQUIRERS.find((acquirer) => acquirer === value) ?? null;

/** An instant of the server (`provisionedAt`) as it wrote it, when it is one. */
function instantOf(value: unknown): string | null {
	return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : null;
}

/** Distinct server ids of a list, at most `MAX_OFFICES`; anything else is dropped. */
function idsOf(value: unknown): string[] {
	const ids: string[] = [];
	for (const entry of Array.isArray(value) ? value.slice(0, MAX_OFFICES) : []) {
		const id = idOf(entry);
		if (id && !ids.includes(id)) ids.push(id);
	}
	return ids;
}

/**
 * 🔴 D-W62-3A · U-65.6 (screen 122): the banks the environment routes — each a known network with a known bank, in the
 * server's order; a bank twice (two networks) is the first one's. Anything else is dropped.
 */
export function mapTillWebEcrRoutes(
	view: TillWebEcrRoutesView | null | undefined
): TillWebEcrRoute[] {
	const routes: TillWebEcrRoute[] = [];
	for (const entry of Array.isArray(view) ? view.slice(0, ACQUIRERS.length * NSPS.length) : []) {
		const row = record(entry);
		const nsp = nspOf(row?.nspType);
		const acquirer = acquirerOf(row?.acquirerType);
		if (nsp && acquirer && !routes.some((route) => route.acquirer === acquirer)) {
			routes.push({ nsp, acquirer });
		}
	}
	return routes;
}

/**
 * 🔴 D-W62-38 · D-W62-3C · U-169 · U-65.6 (screen 122): one terminal field by field — none without an id or the bank's TID;
 * its name ONLY the doctor's own (`label`, within 120; none: «Τερματικό {TID}»; the bank's `friendlyName` never); its
 * state from the server's own facts (activated ⇔ `provisionedAt`; active ⇔ also switched on); its offices the links to an
 * office as a whole (`stationId: null`); the booleans only as booleans. The key's mask, the internal id, the batch and the
 * terms are dropped here.
 */
export function mapTillWebEcrTerminal(
	view: TillWebEcrDetailView | null | undefined
): TillWebEcrTerminalFacts | null {
	const row = record(view);
	const id = idOf(row?.id);
	const tid = tidOf(row?.bankTerminalId);
	if (!row || !id || !tid) return null;
	const activatedAt = instantOf(row.provisionedAt);
	const state: TillWebEcrState =
		activatedAt === null ? 'waiting' : row.isEnabled === true ? 'active' : 'off';
	const officeIds: string[] = [];
	for (const entry of Array.isArray(row.links) ? row.links.slice(0, MAX_OFFICES) : []) {
		const link = record(entry);
		const officeId = idOf(link?.officeId);
		if (officeId && (link?.stationId ?? null) === null && !officeIds.includes(officeId)) {
			officeIds.push(officeId);
		}
	}
	return {
		id,
		name: textOf(row.label, TILL_WEBECR_NAME_MAX_LENGTH),
		nsp: nspOf(row.nspType),
		acquirer: acquirerOf(row.acquirerType),
		tid,
		state,
		activatedAt,
		merchant: textOf(row.merchant, MAX_MERCHANT),
		officeIds,
		hasUndecidedPayment: row.hasUndecidedPayment === true,
		stopsIrisOfficeIds: idsOf(row.stopsIrisOfficeIds)
	};
}

/** 🔴 D-W62-38: the doctor's every terminal (its list without an office), each as its page reads it; a broken answer none. */
export function mapTillWebEcrTerminalList(
	view: TillWebEcrListView | null | undefined
): TillWebEcrTerminalFacts[] {
	const terminals: TillWebEcrTerminalFacts[] = [];
	for (const entry of Array.isArray(view) ? view.slice(0, MAX_TERMINALS) : []) {
		const terminal = mapTillWebEcrTerminal(entry as TillWebEcrDetailView);
		if (terminal && !terminals.some((known) => known.id === terminal.id)) terminals.push(terminal);
	}
	return terminals;
}

/** 🔴 D-W62-30 / 32: a new terminal's body — its office, the bank's pair, the TID as written, its name or `null`. */
export function toTillWebEcrCreateBody(registration: TillWebEcrRegistration): TillWebEcrCreateBody {
	return {
		officeId: registration.officeId,
		nspType: registration.route.nsp,
		acquirerType: registration.route.acquirer,
		bankTerminalId: registration.tid,
		label: registration.name
	};
}

/**
 * 🔴 D-W62-31 / 32: a change's body — only what changed; the bank's pair always together (the contract's `dependencies`).
 * Nothing that changed is an empty body: the caller never sends one.
 */
export function toTillWebEcrUpdateBody(change: TillWebEcrChange): TillWebEcrUpdateBody {
	return {
		...(change.name !== undefined ? { label: change.name } : {}),
		...(change.isEnabled !== undefined ? { isEnabled: change.isEnabled } : {}),
		...(change.route ? { nspType: change.route.nsp, acquirerType: change.route.acquirer } : {}),
		...(change.tid !== undefined ? { bankTerminalId: change.tid } : {})
	};
}
