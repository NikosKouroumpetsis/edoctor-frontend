import { isUuid } from '$shared/lib/ids';
import type {
	NotificationInboxIcon,
	NotificationInboxItemFacts,
	NotificationInboxPageFacts,
	NotificationInboxTargetFacts,
	NotificationInboxTargetKind
} from './types';

// The contract's words, every one of them (🔴 D-W51-90, screen 75: the doctor's glyphs and what his lines are about too;
// 🔴 D-W52-88 / 91: a review of the doctor, `RATING`); a word the contract adds later reads as none (the calendar, no
// target) until it is named here.
const ICONS = {
	CALENDAR: true,
	CLOCK: true,
	STAR: true,
	QUESTION: true,
	CALENDAR_CANCELED: true,
	CHECK: true,
	SYNC: true,
	BADGE: true,
	// The contract of screen 85 (wave 5.2, card w52-b9a) names the article's glyph; its screen comes with its own card.
	DOCUMENT: true,
	// 🔴 D-W64-74 (screen 136, `w64-b7`): the cash register — every line of the till and the till's licence.
	TILL: true
} as const satisfies Record<NotificationInboxIcon, true>;
const TARGETS = {
	APPOINTMENT: true,
	RATING_INVITATION: true,
	QUESTION: true,
	CALENDAR_CONNECTION: true,
	DOCTOR: true,
	RATING: true,
	// Screen 85's word (card w52-b9a): kept, but no line about an article opens anything until its screen does.
	ARTICLE: true,
	// 🔴 D-W64-74 (screen 136): where a line of the till is fixed — the refused receipt (134), «Θέλουν προσοχή» (135), a
	// card or a refund nobody declared (114 / 133, by the payment's id), the provider (101), the export (138).
	TILL_DOCUMENT: true,
	TILL_ATTENTION: true,
	TILL_CARD_PAYMENT: true,
	TILL_REFUND: true,
	TILL_PROVIDER: true,
	TILL_EXPORT: true
} as const satisfies Record<NotificationInboxTargetKind, true>;

/**
 * 🔴 D-W53-108.8 (`w53-b9` §Β.5): the kinds of a line about the doctor's account that are about his insurance — the two
 * reminders of its end; any other kind of such a line is about the account (the licence).
 */
const INSURANCE_KINDS = new Set([
	'LIABILITY_INSURANCE_EXPIRING',
	'LIABILITY_INSURANCE_EXPIRES_TODAY'
]);

/** The most lines one page may bring (the server's own cap, D-W45-46) and the longest cursor it accepts back. */
const PAGE_CAP = 50;
const CURSOR_CAP = 512;

/** The word when it is one of the contract's, else none (a number, a list, another word, `toString`). */
function wordOf<Word extends string>(table: Record<Word, true>, value: unknown): Word | null {
	return typeof value === 'string' && Object.hasOwn(table, value) ? (value as Word) : null;
}

const recordOf = (value: unknown): Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: {};

function mapTarget(view: unknown, lineKind: unknown): NotificationInboxTargetFacts | null {
	const entry = recordOf(view);
	const kind = wordOf(TARGETS, entry.kind);
	if (!kind || typeof entry.id !== 'string' || !isUuid(entry.id)) return null;
	if (kind === 'DOCTOR' && typeof lineKind === 'string' && INSURANCE_KINDS.has(lineKind)) {
		return { kind, id: entry.id, topic: 'insurance' };
	}
	// 🔴 D-W64-94 (`w64-b9` §1): the monthly export held back names the doctor, not a send — its month is the line's own.
	return kind === 'TILL_EXPORT' && lineKind === 'TILL_EXPORT_HELD'
		? { kind, id: entry.id, topic: 'held' }
		: { kind, id: entry.id };
}

function mapInstant(value: unknown): number | null {
	if (typeof value !== 'string') return null;
	const instant = Date.parse(value);
	return Number.isFinite(instant) ? instant : null;
}

function mapItem(view: unknown): NotificationInboxItemFacts | null {
	const entry = recordOf(view);
	// 🔴 U-65.6: the id goes into a request's path, so only the server's own shape of one is ever kept.
	if (typeof entry.id !== 'string' || !isUuid(entry.id)) return null;
	const title = typeof entry.title === 'string' ? entry.title.trim() : '';
	if (!title) return null;
	return {
		id: entry.id,
		icon: wordOf(ICONS, entry.icon),
		title,
		body: typeof entry.body === 'string' ? entry.body.trim() : '',
		occurredAt: mapInstant(entry.occurredAt),
		// Only the server's `true` is «read»: a line it does not vouch for stays new.
		read: entry.read === true,
		target: mapTarget(entry.target, entry.kind)
	};
}

/** How many are still new: a whole number of zero or more, else none. */
export function mapUnreadCount(value: unknown): number {
	return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0;
}

/**
 * W-4 / 🔴 U-65.6: one page of the list as facts — a line without the server's id or without a title is left out, a
 * glyph or a target the contract does not name reads as none, a line told twice is kept once, and an answer that is no
 * page at all reads as an empty last one; never a throw, never a word of the answer used as it came.
 */
export function mapNotificationInboxPage(view: unknown): NotificationInboxPageFacts {
	const page = recordOf(view);
	const seen = new Set<string>();
	const items = (Array.isArray(page.items) ? page.items : []).slice(0, PAGE_CAP).flatMap((item) => {
		const facts = mapItem(item);
		if (!facts || seen.has(facts.id)) return [];
		seen.add(facts.id);
		return [facts];
	});
	const cursor = page.nextCursor;
	return {
		items,
		nextCursor:
			typeof cursor === 'string' && cursor.length > 0 && cursor.length <= CURSOR_CAP
				? cursor
				: null,
		unreadCount: mapUnreadCount(page.unreadCount)
	};
}
