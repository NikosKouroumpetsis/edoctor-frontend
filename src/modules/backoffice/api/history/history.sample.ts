/** Tests only: server ids of the made-up actions, `…0c01`, `…0c02`, … */
export const sampleHistoryId = (index: number) =>
	`0193f000-0000-7000-8000-000000000c${String(index).padStart(2, '0')}`;
export const SAMPLE_HISTORY_DOCTOR_ID = '0193f000-0000-7000-8000-0000000000d1';
export const SAMPLE_HISTORY_STAFF_ID = '0193f000-0000-7000-8000-0000000000a1';
/** «Now» of the samples: Saturday 26 December 2026, 15:00 Athens. */
export const SAMPLE_HISTORY_NOW = Date.parse('2026-12-26T13:00:00.000Z');

type SampleEntry = Record<string, unknown> & { id: string };

/** One action as the wire writes it (`StaffHistoryItem`): both licences renewed today at 14:32. Made-up people. */
export function sampleHistoryEntry(
	index: number,
	patch: Record<string, unknown> = {}
): SampleEntry {
	return {
		id: sampleHistoryId(index),
		at: '2026-12-26T12:32:00.000Z',
		kind: 'LICENSE',
		action: 'LICENSE_RENEWED',
		actor: { tenantUserId: SAMPLE_HISTORY_STAFF_ID, name: 'Μαρία Κωστή', role: 'SUPPORT' },
		subject: { type: 'DOCTOR', id: SAMPLE_HISTORY_DOCTOR_ID, label: 'Δρ Νίκος Αλεξίου' },
		doctorId: SAMPLE_HISTORY_DOCTOR_ID,
		reason: 'Πλήρωσε με κατάθεση στην τράπεζα.',
		changes: [
			{
				field: 'marketplaceEndsAt',
				before: '2027-01-10T21:59:59.000Z',
				after: '2028-01-10T21:59:59.000Z'
			},
			{
				field: 'paymentsEndsAt',
				before: '2027-01-25T21:59:59.000Z',
				after: '2028-01-25T21:59:59.000Z'
			}
		],
		...patch
	};
}

/** The prototype's lines (`bo.js` `log`) that 7.1 and 7.2 write: today two, yesterday two, one on 23 December. */
export function sampleHistoryEntries(): SampleEntry[] {
	const team = { doctorId: null, kind: 'TEAM', reason: null };
	return [
		sampleHistoryEntry(1),
		sampleHistoryEntry(2, {
			at: '2026-12-26T11:05:00.000Z',
			action: 'LICENSE_REVOKED',
			actor: { tenantUserId: SAMPLE_HISTORY_STAFF_ID, name: 'Μάνος Ρήγας', role: 'SEMI_ADMIN' },
			subject: { type: 'DOCTOR', id: SAMPLE_HISTORY_DOCTOR_ID, label: 'Δρ Άννα Σταύρου' },
			reason: 'Ζήτησε να σταματήσει προσωρινά.',
			changes: [{ field: 'marketplaceState', before: 'active', after: 'revoked' }]
		}),
		sampleHistoryEntry(3, {
			...team,
			at: '2026-12-25T14:20:00.000Z',
			action: 'TEAM_INVITED',
			actor: { tenantUserId: SAMPLE_HISTORY_STAFF_ID, name: 'Ελένη Παππά', role: 'ADMIN' },
			subject: { type: 'INVITATION', id: sampleHistoryId(90), label: 'Θάνος Βλάχος' },
			changes: [{ field: 'role', before: null, after: 'SUPPORT' }]
		}),
		sampleHistoryEntry(4, {
			at: '2026-12-25T10:10:00.000Z',
			kind: 'DOCTOR',
			action: 'DOCTOR_APPROVED',
			actor: { tenantUserId: SAMPLE_HISTORY_STAFF_ID, name: 'Άρης Λάμπρου', role: 'SUPPORT' },
			subject: { type: 'DOCTOR', id: SAMPLE_HISTORY_DOCTOR_ID, label: 'Δρ Κατερίνα Μίχου' },
			reason: null,
			changes: [{ field: 'approval', before: 'waiting', after: 'approved' }]
		}),
		sampleHistoryEntry(5, {
			...team,
			at: '2026-12-23T08:02:00.000Z',
			action: 'TEAM_ROLE_CHANGED',
			actor: { tenantUserId: SAMPLE_HISTORY_STAFF_ID, name: 'Ελένη Παππά', role: 'ADMIN' },
			subject: { type: 'STAFF', id: sampleHistoryId(91), label: 'Μάνος Ρήγας' },
			reason: 'Αναλαμβάνει και τις ανακλήσεις.',
			changes: [{ field: 'role', before: 'SUPPORT', after: 'SEMI_ADMIN' }]
		})
	];
}
