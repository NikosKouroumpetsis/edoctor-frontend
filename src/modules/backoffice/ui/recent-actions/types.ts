import type { StaffHistoryEntry } from '$modules/backoffice/api/history';

/**
 * «Τελευταίες ενέργειες»: of one doctor (screen 146, for every role) or of one member of the team (screen 142). The page's
 * language, the role and every address are its own to read; `limit` is a page of it (5 without one).
 */
export type RecentActionsProps = { doctorId?: string; actorId?: string; limit?: number };

/** «Τι άλλαξε» of one action: its changes, and whether a newer server said more than this page can name. */
export type ActionChangesProps = {
	entry: Pick<StaffHistoryEntry, 'action' | 'changes' | 'unnamedChanges'>;
	locale: 'el' | 'en';
	testId?: string;
};

export type RecentActionsView = 'loading' | 'failed' | 'denied' | 'empty' | 'ready';
