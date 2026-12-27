/** What a licence opens (`LICENSE_CATEGORIES`): the search with the online appointments, or the till with its receipts. */
export type StaffLicenseCategory = 'MARKETPLACE' | 'PAYMENTS';

/** How a licence stands on the server's clock; `expiring`: ends within 30 days and nothing follows it. */
export type StaffLicenseState = 'active' | 'expiring' | 'expired' | 'scheduled' | 'revoked';

/**
 * FACTS of one licence (screen 147): its days as instants, what was charged in euros (`null` nothing written), the team's
 * note, who gave it, and when and why it was taken back — or, `replaced`, changed: another one stands in its place. A state
 * this build cannot name is `null`, never a guess.
 */
export type StaffLicenseFacts = {
	id: string;
	category: StaffLicenseCategory;
	state: StaffLicenseState | null;
	startsAt: string;
	endsAt: string;
	cost: number | null;
	comment: string | null;
	grantedByName: string | null;
	createdAt: string | null;
	revokedAt: string | null;
	revokedReason: string | null;
	replaced: boolean;
};

/**
 * One of the two categories of a doctor: the licence in force (of two, the one that ends later), the first that starts
 * after now, every other one, the newest first (one that waits after the next is among them) — and the id a write names as
 * `basedOnLicenseId`, so two people never renew the same one.
 */
export type StaffLicenseCategoryFacts = {
	category: StaffLicenseCategory;
	current: StaffLicenseFacts | null;
	next: StaffLicenseFacts | null;
	history: StaffLicenseFacts[];
	latestLicenseId: string | null;
};

/** The doctor's licences, always both categories. */
export type StaffLicensesFacts = Record<StaffLicenseCategory, StaffLicenseCategoryFacts>;

/** How long a new licence lasts: whole months, or «μέχρι» the end of a day (`YYYY-MM-DD`, Greece). */
export type StaffLicenseTerm = { months: 6 | 12 | 24 } | { until: string };

/** One licence asked for: a category, how long, what was charged, and the newest one the member saw. */
export type StaffLicenseItem = {
	category: StaffLicenseCategory;
	term: StaffLicenseTerm;
	cost: number | null;
	basedOnLicenseId: string | null;
};

/** One line of the quote: from when to when the SERVER would write it, new or following the last one. */
export type StaffLicenseQuoteItem = {
	category: StaffLicenseCategory;
	action: 'new' | 'renew';
	startsAt: string;
	endsAt: string;
};

/** What a press of «Αποθήκευση» would write, one line for each licence asked for. */
export type StaffLicenseQuoteFacts = { items: StaffLicenseQuoteItem[] };

/**
 * Why the licences refused: the session ended, refused with no reason told, my own doctor account (`own-account`), the doctor or the licence is gone, somebody else changed it first
 * (`conflict`, 409); a day (422 with its facts) not after the one it already ends (`ends-later`), before today (`past`), too
 * far (`too-far`) or into the next licence (`past-next`); a field the server will not take, too many writes, or nobody
 * decided.
 */
export type StaffLicensesFailure =
	| { kind: 'ends-later'; category: StaffLicenseCategory; currentEndsAt: string }
	| { kind: 'too-far'; latestUntil: string }
	| { kind: 'past-next'; nextStartsAt: string }
	| {
			kind:
				| 'session'
				| 'forbidden'
				| 'own-account'
				| 'gone'
				| 'conflict'
				| 'invalid'
				| 'past'
				| 'rate-limited'
				| 'unknown';
	  };
