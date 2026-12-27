import { isUuid } from '$shared/lib/ids';
import { readInstant } from '$shared/lib/instant';
import { staffRoles, type StaffRole } from '$shared/state/session';
import type {
	StaffHistoryAction,
	StaffHistoryChange,
	StaffHistoryEntry,
	StaffHistoryField,
	StaffHistoryKind,
	StaffHistoryPageFacts,
	StaffHistorySubjectType
} from './types';

// The contract's words, every one of them; a word the server adds later reads as none until it is named here.
const KINDS = {
	DOCTOR: true,
	LICENSE: true,
	PACKAGE: true,
	APPOINTMENT: true,
	PAYMENT: true,
	TEAM: true,
	ACCOUNT: true
} as const satisfies Record<StaffHistoryKind, true>;
const ACTIONS = {
	TEAM_INVITED: true,
	TEAM_INVITATION_RESENT: true,
	TEAM_INVITATION_CANCELLED: true,
	TEAM_JOINED: true,
	TEAM_ROLE_CHANGED: true,
	TEAM_SECOND_STEP_RESET: true,
	TEAM_SIGNED_OUT: true,
	TEAM_MEMBER_REMOVED: true,
	DOCTOR_APPROVED: true,
	DOCTOR_APPROVAL_WITHDRAWN: true,
	DOCTOR_REGISTRATION_STARTED: true,
	DOCTOR_REGISTRATION_COMPLETED: true,
	DOCTOR_DETAILS_CHANGED: true,
	LICENSE_GRANTED: true,
	LICENSE_RENEWED: true,
	LICENSE_CHANGED: true,
	LICENSE_REVOKED: true,
	SMS_PACKAGE_GRANTED: true,
	SMS_PACKAGE_REVOKED: true,
	ACCOUNT_BANNED: true,
	ACCOUNT_UNBANNED: true,
	ACCOUNT_DELETED: true
} as const satisfies Record<StaffHistoryAction, true>;
const FIELDS = {
	role: true,
	approval: true,
	marketplaceEndsAt: true,
	paymentsEndsAt: true,
	marketplaceState: true,
	paymentsState: true,
	marketplaceCost: true,
	paymentsCost: true,
	smsUnits: true,
	smsExpiresAt: true,
	accountState: true,
	registration: true,
	name: true,
	contact: true,
	specialty: true,
	'practice-licence': true,
	description: true,
	photos: true,
	cv: true,
	languages: true,
	networks: true,
	services: true,
	prices: true,
	offices: true,
	hours: true,
	vacations: true,
	insurers: true,
	liability: true,
	booking: true,
	intent: true,
	articles: true,
	notifications: true
} as const satisfies Record<StaffHistoryField, true>;
const SUBJECTS = {
	DOCTOR: true,
	STAFF: true,
	INVITATION: true,
	ACCOUNT: true
} as const satisfies Record<StaffHistorySubjectType, true>;
const ROLES = Object.fromEntries(staffRoles.map((role) => [role, true])) as Record<StaffRole, true>;

/** The most a page may bring (the server's own cap), the changes of one action, a coded value, a cursor. */
const PAGE_CAP = 50;
const CHANGES_CAP = 40;
const VALUE_CAP = 64;
const CURSOR_CAP = 512;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);
const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** The word when it is one of the contract's, else none (a number, a list, another word, `toString`). */
function wordOf<Word extends string>(table: Record<Word, true>, value: unknown): Word | null {
	return typeof value === 'string' && Object.hasOwn(table, value) ? (value as Word) : null;
}

/** A text of the server, trimmed; empty or not a text is none. */
function textOf(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	return trimmed ? trimmed : null;
}

const idOf = (value: unknown): string | null =>
	typeof value === 'string' && isUuid(value) ? value : null;

/** A coded value of a change: a short text or a number written as one; anything else is none. */
function valueOf(value: unknown): string | null {
	if (typeof value === 'number' && Number.isFinite(value)) return String(value);
	return textOf(value)?.slice(0, VALUE_CAP) ?? null;
}

/** One change with a field this page knows, else none. */
function mapChange(view: unknown): StaffHistoryChange | null {
	if (!isRecord(view)) return null;
	const field = wordOf(FIELDS, view.field);
	return field ? { field, before: valueOf(view.before), after: valueOf(view.after) } : null;
}

/**
 * 🔴 U-65.6 · screen 143: one action field by field — its ids only in the server's shape (they go into an address), its
 * moment only a whole instant, every coded word only when the contract names it; names and the reason as text. An answer
 * without an id or a moment is no action (`null`).
 */
export function mapStaffHistoryEntry(view: unknown): StaffHistoryEntry | null {
	if (!isRecord(view)) return null;
	const id = idOf(view.id);
	const at = readInstant(view.at);
	if (id === null || at === null) return null;
	const actor = isRecord(view.actor) ? view.actor : {};
	const subject = isRecord(view.subject) ? view.subject : {};
	const told = listOf(view.changes).slice(0, CHANGES_CAP);
	const changes = told.flatMap((change) => mapChange(change) ?? []);
	return {
		id,
		at,
		kind: wordOf(KINDS, view.kind),
		action: wordOf(ACTIONS, view.action),
		actor: {
			tenantUserId: idOf(actor.tenantUserId),
			name: textOf(actor.name),
			role: wordOf(ROLES, actor.role)
		},
		subject: { type: wordOf(SUBJECTS, subject.type), label: textOf(subject.label) },
		doctorId: idOf(view.doctorId),
		reason: textOf(view.reason),
		changes,
		unnamedChanges: changes.length < told.length
	};
}

/**
 * One page of the history in the server's order: what is no action stays out (the rest of the page stands), each id
 * once, the cursor only as the short text it is. `null` for an answer that is no page (a failed read, never «none»).
 */
export function mapStaffHistoryPage(view: unknown): StaffHistoryPageFacts | null {
	if (!isRecord(view) || !Array.isArray(view.items)) return null;
	const seen = new Set<string>();
	const items = view.items.slice(0, PAGE_CAP).flatMap((item) => {
		const entry = mapStaffHistoryEntry(item);
		if (!entry || seen.has(entry.id)) return [];
		seen.add(entry.id);
		return [entry];
	});
	const cursor = textOf(view.nextCursor);
	return { items, nextCursor: cursor && cursor.length <= CURSOR_CAP ? cursor : null };
}
