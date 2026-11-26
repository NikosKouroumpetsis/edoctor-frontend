/*
 * Tests only: the server of screen 94 «Λογαριασμός γιατρού» (`w53-b9` §Β.5), in memory, in the shapes of the seed's doctors
 * (§Β.6): `demo-doctor-review` (an active licence, the next under review, a contract the doctor uploaded) by default.
 * Made-up addresses only (`example.gr`), every one as the server hides it.
 */

export const SAMPLE_ACCOUNT_CODE = '246810';

type SampleLicence = { category: string; startsAt: string; endsAt: string; status: string };
type SampleContract = {
	fileName: string;
	sizeInBytes: number;
	uploadedAt: string;
	uploadedBy: string;
} | null;
type SampleLiability = {
	liabilityInsurance: boolean | null;
	liabilityCompany: string | null;
	liabilityInsuranceExpiresAt: string | null;
	updatedAt: string | null;
	updatedBy: string | null;
	contract: SampleContract;
};
type SampleTerms = {
	documentCode: string;
	version: string | null;
	accepted: boolean;
	acceptedVersion: string | null;
	acceptedAt: string | null;
	upcoming: { version: string; effectiveAt: string } | null;
};
export type SampleAccount = {
	contactEmail: {
		notificationEmailMasked: string | null;
		verified: boolean;
		pending: { notificationEmailMasked: string; expiresAt: string } | null;
	};
	liability: SampleLiability;
	terms: SampleTerms;
	activationIntent: {
		wantsMarketplace: boolean;
		wantsAppointments: boolean;
		wantsPayments: boolean;
	} | null;
};
type SampleLicenceState = { status: 'ACTIVE' | 'EXPIRED' | 'NONE'; endsAt: string | null };
export type SampleDashboard = {
	marketplace: SampleLicenceState;
	payments: SampleLicenceState;
	notice: { kind: 'EXPIRING' | 'EXPIRED'; category: 'MARKETPLACE'; endsAt: string } | null;
};

/** The server's own mask of an address (`maskEmailForDisplay`: the first letter, `***`, the domain). */
export const sampleMask = (address: string) => {
	const at = address.lastIndexOf('@');
	return `${address[0]}***@${address.slice(at + 1)}`;
};

/** `demo-doctor-review`: active to the end of 2026, the next (2027) under review, an old one that ended, a revoked one. */
export function sampleLicences(): SampleLicence[] {
	return [
		{
			category: 'MARKETPLACE',
			startsAt: '2026-12-31T22:00:00.000Z',
			endsAt: '2027-12-31T21:59:59.999Z',
			status: 'PENDING'
		},
		{
			category: 'MARKETPLACE',
			startsAt: '2025-12-31T22:00:00.000Z',
			endsAt: '2026-12-31T21:59:59.999Z',
			status: 'ACTIVE'
		},
		{
			category: 'MARKETPLACE',
			startsAt: '2025-06-30T21:00:00.000Z',
			endsAt: '2025-12-31T21:59:59.999Z',
			status: 'EXPIRED'
		},
		{
			category: 'PAYMENTS',
			startsAt: '2024-03-01T22:00:00.000Z',
			endsAt: '2025-02-28T21:59:59.999Z',
			status: 'REVOKED'
		}
	];
}

export function sampleAccount(patch: Partial<SampleAccount> = {}): SampleAccount {
	return {
		contactEmail: {
			notificationEmailMasked: 'e***@example.gr',
			verified: true,
			pending: null
		},
		liability: {
			liabilityInsurance: true,
			liabilityCompany: 'Interamerican',
			liabilityInsuranceExpiresAt: '2027-06-30T00:00:00.000Z',
			updatedAt: '2026-11-03T10:00:00.000Z',
			updatedBy: 'DOCTOR',
			contract: {
				fileName: 'Συμβόλαιο_αστικής_ευθύνης_2026.pdf',
				sizeInBytes: 245_760,
				uploadedAt: '2026-11-03T10:00:00.000Z',
				uploadedBy: 'DOCTOR'
			}
		},
		terms: {
			documentCode: 'DOCTOR_MARKETPLACE_TERMS',
			version: '1.0',
			accepted: true,
			acceptedVersion: '1.0',
			acceptedAt: '2026-11-03T10:00:00.000Z',
			upcoming: null
		},
		activationIntent: { wantsMarketplace: true, wantsAppointments: true, wantsPayments: false },
		...patch
	};
}

export function sampleDashboard(patch: Partial<SampleDashboard> = {}): SampleDashboard {
	return {
		marketplace: { status: 'ACTIVE', endsAt: '2026-12-31T21:59:59.999Z' },
		payments: { status: 'NONE', endsAt: null },
		notice: null,
		...patch
	};
}

type Answer = { status: number; body: unknown };
type Call = { method: string; path: string; query: Record<string, string>; body: unknown };

/**
 * Tests only: the routes of screen 94 — the two reads, the dashboard of the frame, the contact email's code (`{ email }` a
 * new address that waits, `{}` again; `{ code }` alone confirms it; «Άκυρο»), the insurance (an end before 14/11/2026 or
 * past 14/11/2036 is 422 with the server's mark, «Όχι» clears all), the contract (only a PDF's bytes and only with «Ναι»),
 * the terms (only the version in force), the registration's «Πρόσβαση» (`activation-intent`, kept where the account reads it)
 * and the payments' interest (the registration's, which screen 94 never calls). `refuse` plants the refusal of the next call of a
 * kind; `answer` any body; every call is kept.
 */
export function sampleAccountServer(
	start: {
		account?: SampleAccount;
		licences?: SampleLicence[];
		dashboard?: SampleDashboard;
	} = {}
) {
	let account = start.account ?? sampleAccount();
	const licences = start.licences ?? sampleLicences();
	const dashboard = start.dashboard ?? sampleDashboard();
	const calls: Call[] = [];
	const planted: { method: string; ending: string; answer: Answer }[] = [];
	const ok = (data: unknown): Answer => ({
		status: 200,
		body: { status: 'success', message: '', data }
	});
	const refusal = (
		status: number,
		errorCode = `EC${status}`,
		errorMessage = 'Refused'
	): Answer => ({
		status,
		body: { status: 'error', errorCode, errorMessage }
	});
	const dashboardView = () => ({
		registration: 'COMPLETED',
		licences: { marketplace: dashboard.marketplace, payments: dashboard.payments },
		licensed: true,
		nameLocked: true,
		notice: dashboard.notice,
		lastMode: 'DOCTOR',
		card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' }
	});

	function route(method: string, path: string, body: unknown): Answer {
		const sent = (body ?? {}) as Record<string, unknown>;
		if (path === '/doctor/me/dashboard' && method === 'GET') return ok(dashboardView());
		if (path === '/doctor/me/licences' && method === 'GET') return ok({ items: licences });
		if (path === '/doctor/profile/account' && method === 'GET') return ok(account);
		if (path === '/doctor/onboarding/notification-email/verification-code' && method === 'POST') {
			const address = sent.notificationEmail;
			if (address !== undefined && (typeof address !== 'string' || !address.includes('@'))) {
				return refusal(422, 'EC422', 'VALIDATION_ERROR');
			}
			if (typeof address === 'string') {
				account = {
					...account,
					contactEmail: {
						...account.contactEmail,
						pending: {
							notificationEmailMasked: sampleMask(address),
							expiresAt: '2026-11-14T10:50:00.000Z'
						}
					}
				};
			}
			return ok({ success: true });
		}
		if (path === '/doctor/onboarding/notification-email/verify' && method === 'POST') {
			const pending = account.contactEmail.pending;
			if (!pending) return refusal(401, 'EC009');
			if (sent.code !== SAMPLE_ACCOUNT_CODE) return refusal(401, 'EC011');
			account = {
				...account,
				contactEmail: {
					notificationEmailMasked: pending.notificationEmailMasked,
					verified: true,
					pending: null
				}
			};
			return ok({ state: 'COMPLETED' });
		}
		if (path === '/doctor/onboarding/notification-email/pending' && method === 'DELETE') {
			account = { ...account, contactEmail: { ...account.contactEmail, pending: null } };
			return ok({ state: 'COMPLETED' });
		}
		if (path === '/doctor/onboarding/liability' && method === 'POST') {
			const end = sent.liabilityInsuranceExpiresAt;
			if (typeof end === 'string' && end.slice(0, 10) < '2026-11-14') {
				return refusal(422, 'EC422', 'DOCTOR_LIABILITY_EXPIRES_IN_PAST');
			}
			if (typeof end === 'string' && end.slice(0, 10) > '2036-11-14') {
				return refusal(422, 'EC422', 'DOCTOR_LIABILITY_EXPIRES_TOO_FAR');
			}
			const insured = sent.liabilityInsurance === true;
			account = {
				...account,
				liability: {
					liabilityInsurance: insured,
					liabilityCompany: insured ? ((sent.liabilityCompany as string | null) ?? null) : null,
					liabilityInsuranceExpiresAt: insured ? ((end as string | null) ?? null) : null,
					updatedAt: '2026-11-14T10:40:00.000Z',
					updatedBy: 'DOCTOR',
					contract: insured ? account.liability.contract : null
				}
			};
			return ok({ state: 'COMPLETED' });
		}
		if (path === '/doctor/profile/liability/contract' && method === 'PUT') {
			if (account.liability.liabilityInsurance !== true) {
				return refusal(409, 'EC415', 'DOCTOR_LIABILITY_INSURANCE_NOT_DECLARED');
			}
			const file = sent.file;
			if (typeof file !== 'string' || !file.startsWith('data:application/pdf;base64,JVBER')) {
				return refusal(422, 'EC422');
			}
			account = {
				...account,
				liability: {
					...account.liability,
					contract: {
						fileName: typeof sent.fileName === 'string' ? sent.fileName : 'contract.pdf',
						sizeInBytes: Math.floor((file.length - 28) * 0.75),
						uploadedAt: '2026-11-14T10:40:00.000Z',
						uploadedBy: 'DOCTOR'
					}
				}
			};
			return ok(account);
		}
		if (path === '/doctor/profile/liability/contract' && method === 'DELETE') {
			account = { ...account, liability: { ...account.liability, contract: null } };
			return ok(account);
		}
		if (path === '/doctor/profile/terms/accept' && method === 'POST') {
			if (sent.version !== account.terms.version) return refusal(400, 'EC400');
			account = {
				...account,
				terms: {
					...account.terms,
					accepted: true,
					acceptedVersion: account.terms.version,
					acceptedAt: '2026-11-14T10:40:00.000Z'
				}
			};
			return ok(account);
		}
		if (path === '/doctor/onboarding/activation-intent' && method === 'POST') {
			const answers = ['wantsMarketplace', 'wantsAppointments', 'wantsPayments'] as const;
			if (answers.some((key) => typeof sent[key] !== 'boolean')) return refusal(422, 'EC422');
			account = {
				...account,
				activationIntent: {
					wantsMarketplace: sent.wantsMarketplace as boolean,
					wantsAppointments: sent.wantsAppointments as boolean,
					wantsPayments: sent.wantsPayments as boolean
				}
			};
			return ok({ state: 'COMPLETED' });
		}
		if (path === '/doctor/onboarding/payments-interest' && method === 'POST') {
			return ok({ state: 'COMPLETED' });
		}
		return refusal(404);
	}

	async function fetchStub(input: string | URL | Request, init?: RequestInit): Promise<Response> {
		const url = new URL(input instanceof Request ? input.url : String(input));
		const method = init?.method ?? 'GET';
		const path = url.pathname.replace(/^.*\/api\/v\d+/u, '');
		const query = Object.fromEntries(url.searchParams);
		const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
		calls.push({ method, path, query, body });
		const index = planted.findIndex(
			(entry) => entry.method === method && path.endsWith(entry.ending)
		);
		const answer = index >= 0 ? planted.splice(index, 1)[0].answer : route(method, path, body);
		return new Response(JSON.stringify(answer.body), { status: answer.status });
	}

	return {
		fetch: fetchStub,
		calls,
		account: () => account,
		/** The next call of `method` whose path ends with `ending` answers a refusal (its code and its message). */
		refuse(method: string, ending: string, status: number, errorCode?: string, message?: string) {
			planted.push({ method, ending, answer: refusal(status, errorCode, message) });
		},
		/** The next call answers whatever data it is given, in the success envelope (a broken or a hostile answer). */
		answer(method: string, ending: string, data: unknown) {
			planted.push({ method, ending, answer: ok(data) });
		},
		callsOf: (method: string, ending = '') =>
			calls.filter((call) => call.method === method && call.path.endsWith(ending))
	};
}

export type SampleAccountServer = ReturnType<typeof sampleAccountServer>;
