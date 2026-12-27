/** Tests only: server ids of the made-up doctors and of their accounts, `…0d01` / `…0a01`, `…0d02` / `…0a02`, … */
export const sampleDoctorId = (index: number) =>
	`0193f000-0000-7000-8000-000000000d${String(index).padStart(2, '0')}`;
export const sampleAccountId = (index: number) =>
	`0193f000-0000-7000-8000-000000000a${String(index).padStart(2, '0')}`;
/** «Now» of the samples: Saturday 26 December 2026, 15:00 Athens. */
export const SAMPLE_DOCTORS_NOW = Date.parse('2026-12-26T13:00:00.000Z');

type Wire = Record<string, unknown>;

/** A licence as the wire writes it; the state is the server's word, the days the last minute of a day in Athens. */
export const sampleLicense = (state: string, endsAt = '2027-10-10T20:59:59.000Z') => ({
	state,
	startsAt: '2026-10-10T21:00:00.000Z',
	endsAt
});

/** One row of the list as the wire writes it: approved, the marketplace alone, in force. Made-up people. */
export function sampleDoctorRow(index: number, patch: Wire = {}): Wire {
	return {
		doctorId: sampleDoctorId(index),
		tenantUserId: sampleAccountId(index),
		name: 'Νίκος Αλεξίου',
		specialty: 'Καρδιολόγος',
		city: 'Αθήνα',
		avatarUrl: null,
		approval: 'approved',
		marketplace: sampleLicense('active'),
		payments: null,
		banned: false,
		registeredAt: '2026-12-03T09:00:00.000Z',
		completedAt: '2026-12-23T09:00:00.000Z',
		...patch
	};
}

/** The readiness as `/activation/readiness` writes it, with the blockers of a test. */
export function sampleReadiness(
	blockers: Wire[] = [],
	{ intent = {}, capabilities = {} }: { intent?: Wire; capabilities?: Wire } = {}
): Wire {
	return {
		facts: {
			intent: {
				wantsMarketplace: true,
				wantsPayments: false,
				wantsAppointments: true,
				marketplacePaymentsInterest: null,
				paymentParochosInterest: null,
				...intent
			}
		},
		capabilities: {
			onboardingComplete: true,
			adminVerified: true,
			marketplaceLicensed: true,
			publicVisible: true,
			schedulingReady: true,
			paymentsLicensed: false,
			paymentsReady: false,
			...capabilities
		},
		blockers,
		suggestions: []
	};
}

/** One blocker as the wire writes it. */
export const sampleBlocker = (code: string, capability: string, missing?: string): Wire => ({
	code,
	capability,
	severity: 'BLOCKING',
	...(missing ? { metadata: { missing } } : {})
});

/** The card as the wire writes it: the first row, with its contact and a profile every visitor can open. */
export function sampleDoctorCard(index: number, patch: Wire = {}): Wire {
	return {
		...sampleDoctorRow(index),
		email: 'nikos.alexiou@example.gr',
		phone: '306977654321',
		notificationEmail: 'iatreio@example.gr',
		taxNumber: '098765432',
		publicSlug: 'nikos-alexiou',
		approvalInfo: { at: '2026-12-24T10:00:00.000Z', byName: 'Μαρία Κωστή', note: null },
		readiness: sampleReadiness(),
		ban: null,
		...patch
	};
}
