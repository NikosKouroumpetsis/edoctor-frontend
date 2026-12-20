import { isUuid } from '$shared/lib/ids';
import type {
	TillExportPreview,
	TillExportSend,
	TillExportSendStatus,
	TillExportSettings,
	TillExportTrigger
} from './types';

// A masked address past this is none (an address is 254, RFC 5321; the server's mask is shorter).
const MAX_MASKED = 320;
// 🔴 U-169: what stands for an address the server answered WITHOUT its mask — never the address itself.
const UNSHOWN = '•••';
// The server keeps the last twenty sends (`w64-b9` §2); an answer of more is cut.
const MAX_SENDS = 20;
const DAY = /^\d{4}-\d{2}-\d{2}$/u;
const TRIGGERS: readonly TillExportTrigger[] = ['AUTO', 'MANUAL'];
const STATUSES: readonly TillExportSendStatus[] = ['SENT', 'FAILED'];

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A count or an amount of cents: a whole number from 0, else none. */
function whole(value: unknown): number | null {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

const dayOf = (value: unknown): string | null =>
	typeof value === 'string' && DAY.test(value) ? value : null;

/** An instant of the answer (ISO), else none. */
const instantOf = (value: unknown): string | null =>
	typeof value === 'string' && value.length <= 40 && Number.isFinite(Date.parse(value))
		? value
		: null;

const officeOf = (value: unknown): string | null =>
	typeof value === 'string' && isUuid(value) ? value : null;

/**
 * 🔴 U-169 · U-65.6: an address ONLY as the server masked it — a word with its `*` (or `•`) of at most 320, no character of
 * control; a word without its mask is never shown (`•••` in its place); none is `null`.
 */
function maskedOf(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	if (!read) return null;
	return read.length <= MAX_MASKED && /[*•]/u.test(read) && !/\p{Cc}/u.test(read) ? read : UNSHOWN;
}

/** A part of an answer the page cannot do without: its absence is an answer we do not know. */
class TillExportBroken extends Error {
	constructor(part: string) {
		super(`till export: ${part} unreadable`);
		this.name = 'TillExportBroken';
	}
}

/**
 * 🔴 D-W64-95 · U-65.6 (screen 138 «Τι θα πάρει»): the server's preview of one period — every count and amount a whole
 * number, the period two days, what waits in it and when it was last sent; an answer without them is no answer (it fails:
 * never «0 αποδείξεις» for what we do not know).
 */
export function mapTillExportPreview(view: unknown): TillExportPreview {
	const read = record(view);
	const from = dayOf(read?.from);
	const to = dayOf(read?.to);
	const receipts = whole(read?.receipts);
	const invoices = whole(read?.invoices);
	const credits = whole(read?.credits);
	const takingsInCents = whole(read?.takingsInCents);
	const pending = record(read?.pending);
	const rejected = whole(pending?.rejected);
	const awaitingTransmission = whole(pending?.awaitingTransmission);
	if (!from || !to) throw new TillExportBroken('period');
	if (receipts === null || invoices === null || credits === null || takingsInCents === null)
		throw new TillExportBroken('counts');
	if (rejected === null || awaitingTransmission === null) throw new TillExportBroken('pending');
	return {
		from,
		to,
		officeId: officeOf(read?.officeId),
		receipts,
		invoices,
		credits,
		takingsInCents,
		pending: { rejected, awaitingTransmission },
		sentAt: instantOf(read?.sentAt)
	};
}

/** 🔴 D-W64-92 · U-169: the accountant ONLY masked and «Κάθε μήνα αυτόματα» (none of them read is an answer we lack). */
export function mapTillExportSettings(view: unknown): TillExportSettings {
	const read = record(view);
	if (!read || typeof read.autoMonthly !== 'boolean') throw new TillExportBroken('settings');
	return { emailMasked: maskedOf(read.emailMasked), autoMonthly: read.autoMonthly };
}

/** 🔴 D-W64-93 · U-65.6: one send of the history; a row of no known trigger / status, no id or no period is dropped. */
export function mapTillExportSend(view: unknown): TillExportSend | null {
	const read = record(view);
	const id = typeof read?.id === 'string' && isUuid(read.id) ? read.id : null;
	const from = dayOf(read?.from);
	const to = dayOf(read?.to);
	const trigger = TRIGGERS.find((entry) => entry === read?.trigger) ?? null;
	const status = STATUSES.find((entry) => entry === read?.status) ?? null;
	const documents = whole(read?.documents);
	const sentAt = instantOf(read?.sentAt);
	if (!id || !from || !to || !trigger || !status || documents === null || !sentAt) return null;
	return {
		id,
		from,
		to,
		officeId: officeOf(read?.officeId),
		trigger,
		status,
		recipientMasked: maskedOf(read?.recipientMasked) ?? UNSHOWN,
		documents,
		sentAt,
		settledAt: instantOf(read?.settledAt)
	};
}

/**
 * 🔴 D-W64-93 · U-65.6: the history, the newest first as the server orders it (at most twenty), each send once (a send told
 * twice keeps its first place); an answer of no list fails.
 */
export function mapTillExportSends(view: unknown): TillExportSend[] {
	const items = record(view)?.items;
	if (!Array.isArray(items)) throw new TillExportBroken('sends');
	const seen = new Set<string>();
	return items
		.slice(0, MAX_SENDS)
		.map(mapTillExportSend)
		.filter((send): send is TillExportSend => {
			if (send === null || seen.has(send.id)) return false;
			seen.add(send.id);
			return true;
		});
}
