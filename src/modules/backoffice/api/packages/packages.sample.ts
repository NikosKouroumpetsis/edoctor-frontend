import type { SampleStaffCall } from '$modules/backoffice/api/licenses/licenses.sample';

/** Tests only: server ids of the made-up packages (`…b001`, …) and of the SMS lines (`…c001`, …). */
export const samplePackageId = (index: number) =>
	`0193d000-0000-7000-8000-00000000${(0xb000 + index).toString(16)}`;
export const sampleSmsId = (index: number) =>
	`0193d000-0000-7000-8000-00000000${(0xc000 + index).toString(16)}`;

/** Tests only: one package as the contract writes it (`BackofficeSmsPackageListItemView`, §ΣΤ). */
export function samplePackage(index: number, overrides: Record<string, unknown> = {}) {
	return {
		id: samplePackageId(index),
		doctorId: '0193d000-0000-7000-8000-0000000000d1',
		tenantId: '0193d000-0000-7000-8000-0000000000f1',
		units: 500,
		remainingUnits: 340,
		grantedAt: '2026-11-03T09:00:00.000Z',
		expiresAt: '2027-11-02T21:59:59.999Z',
		revokedAt: null,
		note: null,
		grantedByTenantUserId: '0193d000-0000-7000-8000-0000000000e1',
		revokedByTenantUserId: null,
		grantedByName: 'Ελένη Παππά',
		revokedByName: null,
		doctorAccountDeleted: false,
		...overrides
	};
}

/** Tests only: one that gives SMS until 2/11/2027, one without an end, one ended, one taken back, one used up. */
export function samplePackages(): Record<string, unknown>[] {
	return [
		samplePackage(1),
		samplePackage(2, {
			units: 1000,
			remainingUnits: 1000,
			grantedAt: '2026-12-01T09:00:00.000Z',
			expiresAt: null,
			note: 'Δώρο εγγραφής'
		}),
		samplePackage(3, {
			units: 100,
			remainingUnits: 20,
			grantedAt: '2025-01-05T09:00:00.000Z',
			expiresAt: '2026-01-04T21:59:59.999Z'
		}),
		samplePackage(4, {
			units: 50,
			remainingUnits: 50,
			grantedAt: '2025-02-05T09:00:00.000Z',
			revokedAt: '2025-02-06T09:00:00.000Z',
			revokedByName: 'Μάνος Ρήγας'
		}),
		samplePackage(5, { units: 1, remainingUnits: 0, grantedAt: '2025-01-04T09:00:00.000Z' })
	];
}

/** Tests only: one line of the ledger as the contract writes it (`BackofficeSmsLedgerEntryView`). */
export function sampleSmsLine(index: number, overrides: Record<string, unknown> = {}) {
	return {
		id: sampleSmsId(index),
		packageId: samplePackageId(1),
		subjectType: 'APPOINTMENT',
		subjectId: '0193d000-0000-7000-8000-0000000000aa',
		templateKey: 'APPOINTMENT_REMINDER_PATIENT',
		recipientMasked: '***78',
		segments: 1,
		unitsCharged: 1,
		status: 'SENT',
		sentAt: '2027-01-02T10:41:00.000Z',
		error: null,
		...overrides
	};
}

/**
 * Tests only: the answers of the packages for the team's API in memory (`sampleLicensesServer({ extra })`): the list, the
 * grant — refused without a reservation (`Idempotency-Key`), the same answer for the same one, as the server's own — the
 * revocation with its reason, and the ledger in two pages.
 */
export function samplePackagesAnswers(
	packages: Record<string, unknown>[] = samplePackages(),
	ledger: Record<string, unknown>[][] = [
		[
			sampleSmsLine(1),
			sampleSmsLine(2, {
				status: 'SKIPPED',
				error: 'NO_SMS_UNITS',
				unitsCharged: 0,
				packageId: null
			})
		],
		[sampleSmsLine(3, { status: 'FAILED', error: 'yuboto: 21', templateKey: 'SOMETHING_NEW' })]
	]
) {
	const LIST = '/notification/backoffice/sms-packages';
	const reserved: Record<string, { payload: string; answer: { status: number; data: unknown } }> =
		{};
	return ({ method, path, search, body, key }: SampleStaffCall) => {
		if (path === '/notification/backoffice/ledger') {
			const page = Number(new URLSearchParams(search).get('cursor') ?? 0);
			return {
				status: 200,
				data: {
					items: ledger[page] ?? [],
					nextCursor: page + 1 < ledger.length ? String(page + 1) : null,
					total: ledger.flat().length,
					doctorAccountDeleted: false
				}
			};
		}
		if (path === LIST && method === 'GET') return { status: 200, data: packages };
		if (path === LIST && method === 'POST') {
			if (!key) return { status: 422, message: 'IDEMPOTENCY_KEY_REQUIRED' };
			const payload = JSON.stringify(body);
			if (reserved[key]) {
				return reserved[key].payload === payload
					? reserved[key].answer
					: { status: 409, message: 'Already exist: IDEMPOTENCY_KEY_REUSED' };
			}
			const { units, expiresAt = null, note = null } = body as Record<string, unknown>;
			packages.unshift(
				samplePackage(9, {
					units,
					remainingUnits: units,
					expiresAt,
					note,
					grantedAt: new Date().toISOString()
				})
			);
			reserved[key] = { payload, answer: { status: 201, data: packages[0] } };
			return reserved[key].answer;
		}
		if (path.startsWith(`${LIST}/`) && method === 'DELETE') {
			const at = packages.findIndex((entry) => entry.id === path.slice(LIST.length + 1));
			if (at < 0) return { status: 404 };
			if (typeof (body as { reason?: unknown })?.reason !== 'string') return { status: 422 };
			packages[at] = { ...packages[at], revokedAt: new Date().toISOString() };
			return { status: 200, data: packages[at] };
		}
		return null;
	};
}
