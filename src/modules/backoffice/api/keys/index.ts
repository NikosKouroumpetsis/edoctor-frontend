/** One word of a list's choice in a key: nothing chosen is `null`, so an empty search and no search share one read. */
const chosen = (value: string | null | undefined) => value || null;

/**
 * The backoffice's reads in TanStack's cache, under ONE root (wave 7). Each list is its prefix plus what it was asked for:
 * a write invalidates the prefix (`doctors()`, `team()`, `history()`) and every choice of the list follows. Personal
 * (`staffQueryDefaults` of `api/client`): a sign-out leaves none of it in the tab.
 *
 * What one doctor has (`licenses`, `packages`, `ledger`) sits UNDER `doctor(id)`, so invalidating the doctor reads the
 * whole card again; the list, the counters and «Αρχική» are `doctors()` and `summary()`.
 */
export const backofficeQueryKeys = {
	all: ['backoffice'] as const,
	/** «Ποιο μέλος είμαι», with the second step and the recovery codes left (screen 144). */
	staffMe: () => [...backofficeQueryKeys.all, 'staff-me'] as const,
	/** «Αρχική» (screen 141): the doctors who wait and the licences about to end. */
	summary: () => [...backofficeQueryKeys.all, 'summary'] as const,
	/** The list of the doctors (screen 145); with no choice, the prefix of every choice of it. */
	doctors: (choice?: { filter: string; q: string }) =>
		choice
			? ([...backofficeQueryKeys.all, 'doctors', choice.filter, chosen(choice.q)] as const)
			: ([...backofficeQueryKeys.all, 'doctors'] as const),
	/** One doctor's card (screen 146), the prefix of everything the doctor has. */
	doctor: (doctorId: string) => [...backofficeQueryKeys.all, 'doctor', doctorId] as const,
	/** The licences of one doctor (screen 147). */
	licenses: (doctorId: string) => [...backofficeQueryKeys.doctor(doctorId), 'licenses'] as const,
	/** The SMS packages of one doctor with the balance (screen 148). */
	packages: (doctorId: string) => [...backofficeQueryKeys.doctor(doctorId), 'packages'] as const,
	/** Where the SMS of one doctor went (screen 148). */
	ledger: (doctorId: string) => [...backofficeQueryKeys.doctor(doctorId), 'ledger'] as const,
	/** The team and its invitations (screen 142), the prefix of each member too. */
	team: () => [...backofficeQueryKeys.all, 'team'] as const,
	/** One member of the team (screen 142). */
	member: (tenantUserId: string) => [...backofficeQueryKeys.team(), tenantUserId] as const,
	/**
	 * «Ιστορικό» (screen 143): the whole of it by its choice, or one doctor's (`doctorId`, screen 146); with no choice, the
	 * prefix of both.
	 */
	history: (choice?: { kind?: string | null; q?: string; doctorId?: string | null }) =>
		choice
			? ([
					...backofficeQueryKeys.all,
					'history',
					chosen(choice.doctorId),
					chosen(choice.kind),
					chosen(choice.q)
				] as const)
			: ([...backofficeQueryKeys.all, 'history'] as const),
	/** One line of the history (screen 143): written once and never changed, so no write invalidates it. */
	historyEntry: (entryId: string) =>
		[...backofficeQueryKeys.all, 'history-entry', entryId] as const,
	/** The devices this member is signed in on (screen 144). */
	sessions: () => [...backofficeQueryKeys.all, 'sessions'] as const
};
