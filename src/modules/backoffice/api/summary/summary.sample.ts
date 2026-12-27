/** Tests only: a doctor of the summary as the server writes one (`api-contract.md` §Δ `StaffDoctorRow`). */
function doctorSample(index: number, facts: Record<string, unknown>) {
	const id = (kind: string) =>
		`0193d000-0000-7000-8000-0000000${kind}${String(index).padStart(4, '0')}`;
	return {
		doctorId: id('d'),
		tenantUserId: id('a'),
		name: null as string | null,
		specialty: null as string | null,
		city: 'Αθήνα' as string | null,
		avatarUrl: null as string | null,
		approval: 'waiting',
		marketplace: null as unknown,
		payments: null as unknown,
		banned: false,
		registeredAt: '2026-12-01T08:00:00.000Z',
		completedAt: '2026-12-23T08:00:00.000Z' as string | null,
		...facts
	};
}

/** Tests only: `GET /doctor/backoffice/summary` on 26/12/2026 — four doctors wait, one licence is about to end. */
export function staffSummarySample() {
	return {
		waiting: {
			count: 4,
			items: [
				doctorSample(1, { name: 'Δήμητρα Κόκκινου', specialty: 'Δερματολόγος' }),
				doctorSample(2, { name: 'Γιώργος Σαρρής', specialty: 'Καρδιολόγος' }),
				doctorSample(3, { name: 'Ιωάννα Μελά', specialty: 'Παιδίατρος' })
			]
		},
		expiring: {
			count: 1,
			items: [
				doctorSample(4, {
					name: 'Στέλλα Βέργου',
					specialty: 'Οφθαλμίατρος',
					approval: 'approved',
					marketplace: {
						state: 'expiring',
						startsAt: '2026-01-02T00:00:00.000Z',
						endsAt: '2027-01-02T10:00:00.000Z'
					}
				})
			]
		}
	};
}
