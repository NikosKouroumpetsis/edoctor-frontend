import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	SAMPLE_ACCOUNT_CODE,
	sampleAccount,
	sampleAccountServer,
	sampleLicences
} from './account.sample';
import {
	acceptDoctorTerms,
	askDoctorMarketplace,
	askDoctorPayments,
	cancelDoctorContactEmail,
	getDoctorAccount,
	getDoctorLicences,
	removeDoctorLiabilityContract,
	replaceDoctorLiabilityContract,
	saveDoctorLiability,
	sendDoctorContactEmailCode,
	verifyDoctorContactEmail
} from './endpoints';
import { readDoctorAccountFailure } from './failure';
import { mapDoctorAccount, mapDoctorLicences, toDoctorLiabilityBody } from './map';

/*
 * Wave 5.3 · screen 94 «Λογαριασμός γιατρού» (U-240, D-W53-106 / 107 / 108; `w53-b9` §Β.5): the two reads field by field
 * against their closed lists (U-65.6), the masks only (U-169), the bodies of the writes and their refusals. Made-up
 * addresses only.
 */

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('mapDoctorLicences (D-W53-106.1, U-240.2, U-65.6)', () => {
	it('each licence of the closed lists one to one, in the server’s order (newest start first)', () => {
		expect(mapDoctorLicences({ items: sampleLicences() })).toEqual(sampleLicences());
	});

	it('🔴 U-240.2 (negative): an unknown status — `REJECTED` too — or kind, a broken or reversed window, a line told twice is no line; never a cost, a reason or who checked it', () => {
		const [pending, active] = sampleLicences();
		const facts = mapDoctorLicences({
			items: [
				{ ...pending, status: 'REJECTED' },
				{ ...pending, status: 'active' },
				{ ...pending, category: 'TILL' },
				{ ...pending, startsAt: 'soon' },
				{ ...pending, startsAt: active.endsAt, endsAt: active.startsAt },
				{ ...active, cost: 120, comment: 'Ο έλεγχος πέρασε', verifiedByUserId: 'u-1', reason: 'x' },
				{ ...active },
				'<script>',
				null
			]
		});
		expect(facts).toEqual([active]);
		expect(JSON.stringify(facts)).not.toMatch(/cost|comment|verified|reason|Ο έλεγχος/u);
	});

	it('(negative) an answer that is no list is a failed read (`null`); at most the server’s 100', () => {
		expect(mapDoctorLicences(null)).toBeNull();
		expect(mapDoctorLicences({ items: 'x' })).toBeNull();
		expect(mapDoctorLicences([])).toBeNull();
		const many = Array.from({ length: 150 }, (_, index) => ({
			category: 'MARKETPLACE',
			startsAt: new Date(Date.UTC(2000, 0, 1 + index)).toISOString(),
			endsAt: new Date(Date.UTC(2001, 0, 1 + index)).toISOString(),
			status: 'EXPIRED'
		}));
		expect(mapDoctorLicences({ items: many })).toHaveLength(100);
	});
});

describe('mapDoctorAccount (D-W53-107.2, U-169, U-65.6)', () => {
	it('the account of the seed’s `demo-doctor-review` field by field', () => {
		expect(mapDoctorAccount(sampleAccount())).toEqual({
			contactEmail: { masked: 'e***@example.gr', verified: true, pending: null },
			liability: {
				insured: true,
				company: 'Interamerican',
				expiresAt: '2027-06-30T00:00:00.000Z',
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
				version: '1.0',
				accepted: true,
				acceptedVersion: '1.0',
				acceptedAt: '2026-11-03T10:00:00.000Z',
				upcoming: null
			},
			intent: { wantsMarketplace: true, wantsAppointments: true, wantsPayments: false }
		});
	});

	it('🔴 U-169 (negative): an address only as the server hides it — a whole one (the backoffice’s `notificationEmail` too), a sentence, a space is none, never shown', () => {
		const planted = sampleAccount({
			contactEmail: {
				notificationEmailMasked: 'eleni@example.gr',
				verified: true,
				pending: { notificationEmailMasked: 'new@example.gr', expiresAt: '2026-11-14T10:50:00Z' },
				notificationEmail: 'eleni@example.gr'
			} as never
		});
		const facts = mapDoctorAccount(planted);
		expect(facts?.contactEmail).toEqual({ masked: null, verified: true, pending: null });
		expect(JSON.stringify(facts)).not.toContain('eleni@example.gr');
		expect(JSON.stringify(facts)).not.toContain('new@example.gr');
		for (const masked of ['e*** @example.gr', '***', 'a*b', `${'e'.repeat(250)}***@x.gr`, 7]) {
			expect(
				mapDoctorAccount(
					sampleAccount({
						contactEmail: {
							notificationEmailMasked: masked,
							verified: true,
							pending: null
						} as never
					})
				)?.contactEmail.masked,
				String(masked)
			).toBeNull();
		}
	});

	it('the address that waits for its code — its mask and until when; one without either is none', () => {
		const pending = {
			notificationEmailMasked: 'n***@example.gr',
			expiresAt: '2026-11-14T10:50:00.000Z'
		};
		const read = (value: unknown) =>
			mapDoctorAccount(
				sampleAccount({
					contactEmail: {
						notificationEmailMasked: 'e***@example.gr',
						verified: true,
						pending: value
					} as never
				})
			)?.contactEmail.pending;
		expect(read(pending)).toEqual({
			masked: 'n***@example.gr',
			expiresAt: '2026-11-14T10:50:00.000Z'
		});
		expect(read({ ...pending, expiresAt: 'soon' })).toBeNull();
		expect(read({ ...pending, notificationEmailMasked: 'new@example.gr' })).toBeNull();
		expect(read('n***@example.gr')).toBeNull();
	});

	it('🔴 D-W53-106.4 · U-65.6: `DOCTOR | TEAM` only (another word is nobody); a contract only whole (≤ 120, ≤ 10 MB); a company past 120 is none', () => {
		const liability = sampleAccount().liability;
		const read = (patch: Record<string, unknown>) =>
			mapDoctorAccount(sampleAccount({ liability: { ...liability, ...patch } as never }))
				?.liability;
		expect(read({ updatedBy: 'TEAM' })?.updatedBy).toBe('TEAM');
		expect(read({ updatedBy: 'ADMIN' })?.updatedBy).toBeNull();
		expect(read({ updatedBy: 'team' })?.updatedBy).toBeNull();
		const contract = liability.contract as Record<string, unknown>;
		expect(read({ contract: { ...contract, uploadedBy: 'TEAM' } })?.contract?.uploadedBy).toBe(
			'TEAM'
		);
		expect(
			read({ contract: { ...contract, uploadedBy: 'SUPPORT' } })?.contract?.uploadedBy
		).toBeNull();
		for (const broken of [
			{ ...contract, fileName: 'α'.repeat(121) },
			{ ...contract, fileName: '  ' },
			{ ...contract, sizeInBytes: 10 * 1024 * 1024 + 1 },
			{ ...contract, sizeInBytes: -1 },
			{ ...contract, sizeInBytes: 1.5 },
			{ ...contract, uploadedAt: 'yesterday' },
			'contract.pdf'
		]) {
			expect(read({ contract: broken })?.contract, JSON.stringify(broken)).toBeNull();
		}
		expect(read({ liabilityCompany: 'α'.repeat(121) })?.company).toBeNull();
		expect(read({ liabilityInsurance: 'yes' })?.insured).toBeNull();
		expect(read({ liabilityInsurance: false })?.insured).toBe(false);
		// The contract's bytes and its hash never travel: nothing of them is kept even when planted.
		const planted = read({ contract: { ...contract, content: 'JVBERi0', sha256: 'ab' } });
		expect(Object.keys(planted?.contract ?? {})).toEqual([
			'fileName',
			'sizeInBytes',
			'uploadedAt',
			'uploadedBy'
		]);
	});

	it('🔴 D-W53-107.4 · D-W53-108.11: the terms — versions only as versions, `accepted` only the server’s `true`, an announced one only whole; the intent’s three answers each only the server’s `true`, `null` none written', () => {
		const terms = sampleAccount().terms;
		const read = (patch: Record<string, unknown>, intent: unknown = undefined) =>
			mapDoctorAccount(
				sampleAccount({
					terms: { ...terms, ...patch } as never,
					...(intent === undefined ? {} : { activationIntent: intent as never })
				})
			);
		expect(
			read({ upcoming: { version: '1.1', effectiveAt: '2026-12-15T00:00:00Z' } })?.terms.upcoming
		).toEqual({
			version: '1.1',
			effectiveAt: '2026-12-15T00:00:00Z'
		});
		expect(
			read({ upcoming: { version: '<b>1.1</b>', effectiveAt: '2026-12-15T00:00:00Z' } })?.terms
				.upcoming
		).toBeNull();
		expect(read({ upcoming: { version: '1.1', effectiveAt: 'soon' } })?.terms.upcoming).toBeNull();
		expect(read({ accepted: 'true' })?.terms.accepted).toBe(false);
		expect(read({ version: 'νέα έκδοση' })?.terms.version).toBeNull();
		expect(
			read({}, { wantsMarketplace: true, wantsAppointments: false, wantsPayments: true })?.intent
		).toEqual({ wantsMarketplace: true, wantsAppointments: false, wantsPayments: true });
		expect(
			read({}, { wantsMarketplace: 'yes', wantsAppointments: 1, wantsPayments: 'true' })?.intent
		).toEqual({ wantsMarketplace: false, wantsAppointments: false, wantsPayments: false });
		expect(read({}, null)?.intent).toBeNull();
		expect(read({}, 'wantsPayments')?.intent).toBeNull();
	});

	it('(negative) an answer that is no account is a failed read (`null`)', () => {
		expect(mapDoctorAccount(null)).toBeNull();
		expect(mapDoctorAccount('account')).toBeNull();
		expect(mapDoctorAccount({ ...sampleAccount(), contactEmail: null })).toBeNull();
		expect(mapDoctorAccount({ ...sampleAccount(), terms: [] })).toBeNull();
	});
});

describe('toDoctorLiabilityBody (D-W53-108.6, U-65.6)', () => {
	it('«Ναι»: the company trimmed and the end at UTC midnight; blanks none — nothing else (no `tenantUserId`, no terms)', () => {
		expect(
			toDoctorLiabilityBody({ insured: true, company: ' Interamerican ', expiresOn: '2027-06-30' })
		).toEqual({
			liabilityInsurance: true,
			liabilityCompany: 'Interamerican',
			liabilityInsuranceExpiresAt: '2027-06-30T00:00:00.000Z'
		});
		expect(toDoctorLiabilityBody({ insured: true, company: '  ', expiresOn: '' })).toEqual({
			liabilityInsurance: true,
			liabilityCompany: null,
			liabilityInsuranceExpiresAt: null
		});
	});

	it('🔴 D-W53-106.3: «Όχι» sends neither the company nor the end, whatever the page still held', () => {
		expect(
			toDoctorLiabilityBody({ insured: false, company: 'Interamerican', expiresOn: '2027-06-30' })
		).toEqual({
			liabilityInsurance: false,
			liabilityCompany: null,
			liabilityInsuranceExpiresAt: null
		});
		expect(
			toDoctorLiabilityBody({ insured: true, company: '', expiresOn: '30/06/2027' })
				.liabilityInsuranceExpiresAt
		).toBeNull();
	});
});

describe('the calls of screen 94 (`w53-b9` §Β.5 / §Β.11)', () => {
	it('the reads: the session’s own, nothing in the address names a doctor', async () => {
		const server = sampleAccountServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		expect(await getDoctorLicences()).toEqual(sampleLicences());
		expect((await getDoctorAccount())?.contactEmail.masked).toBe('e***@example.gr');
		expect(server.calls.map((call) => [call.method, call.path, call.query])).toEqual([
			['GET', '/doctor/me/licences', {}],
			['GET', '/doctor/profile/account', {}]
		]);
	});

	it('🔴 D-W53-107.12: a new address `{ notificationEmail }`, «Αποστολή ξανά» `{}`, the code ALONE `{ code }`, «Άκυρο» `DELETE …/pending` with no body', async () => {
		const server = sampleAccountServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		expect(await sendDoctorContactEmailCode('el', 'new@example.gr')).toBe(true);
		expect(await sendDoctorContactEmailCode('en')).toBe(true);
		await verifyDoctorContactEmail(SAMPLE_ACCOUNT_CODE);
		await cancelDoctorContactEmail();
		expect(server.calls.map((call) => [call.method, call.path, call.query, call.body])).toEqual([
			[
				'POST',
				'/doctor/onboarding/notification-email/verification-code',
				{ lang: 'el' },
				{ notificationEmail: 'new@example.gr' }
			],
			['POST', '/doctor/onboarding/notification-email/verification-code', { lang: 'en' }, {}],
			['POST', '/doctor/onboarding/notification-email/verify', {}, { code: SAMPLE_ACCOUNT_CODE }],
			['DELETE', '/doctor/onboarding/notification-email/pending', {}, undefined]
		]);
		expect(server.account().contactEmail).toEqual({
			notificationEmailMasked: 'n***@example.gr',
			verified: true,
			pending: null
		});
	});

	it('🔴 D-W53-106.4 / 107.5 / 108.11: the insurance, the contract (a `data:` PDF and its name), the terms (the version only) and the till’s wish — each its own route', async () => {
		const server = sampleAccountServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		await saveDoctorLiability({
			insured: true,
			company: 'Ευρωπαϊκή Πίστη',
			expiresOn: '2027-01-31'
		});
		const file = 'data:application/pdf;base64,JVBERi0xLjcKJeLjz9MK';
		const replaced = await replaceDoctorLiabilityContract({ file, fileName: 'policy.pdf' });
		expect(replaced?.liability.contract?.fileName).toBe('policy.pdf');
		expect((await removeDoctorLiabilityContract())?.liability.contract).toBeNull();
		expect((await acceptDoctorTerms('1.0'))?.terms.accepted).toBe(true);
		await askDoctorPayments({
			wantsMarketplace: true,
			wantsAppointments: false,
			wantsPayments: false
		});
		expect(server.calls.map((call) => [call.method, call.path, call.body])).toEqual([
			[
				'POST',
				'/doctor/onboarding/liability',
				{
					liabilityInsurance: true,
					liabilityCompany: 'Ευρωπαϊκή Πίστη',
					liabilityInsuranceExpiresAt: '2027-01-31T00:00:00.000Z'
				}
			],
			['PUT', '/doctor/profile/liability/contract', { file, fileName: 'policy.pdf' }],
			['DELETE', '/doctor/profile/liability/contract', undefined],
			[
				'POST',
				'/doctor/profile/terms/accept',
				{ documentCode: 'DOCTOR_MARKETPLACE_TERMS', version: '1.0' }
			],
			[
				'POST',
				'/doctor/onboarding/activation-intent',
				{ wantsMarketplace: true, wantsAppointments: false, wantsPayments: true }
			]
		]);
	});

	it('🔴 D-W53-108.11: «Θέλω να ενεργοποιηθεί» writes the registration’s «Πρόσβαση» — `wantsPayments: true`, the other two as read, both `true` with none written; the account then reads the wish; (negative) never `payments-interest`', async () => {
		const server = sampleAccountServer({ account: sampleAccount({ activationIntent: null }) });
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		await askDoctorPayments(null);
		await askDoctorPayments({
			wantsMarketplace: false,
			wantsAppointments: true,
			wantsPayments: false
		});
		expect(server.callsOf('POST', '/activation-intent').map((call) => call.body)).toEqual([
			{ wantsMarketplace: true, wantsAppointments: true, wantsPayments: true },
			{ wantsMarketplace: false, wantsAppointments: true, wantsPayments: true }
		]);
		expect((await getDoctorAccount())?.intent?.wantsPayments).toBe(true);
		expect(server.callsOf('POST', '/payments-interest')).toEqual([]);
	});

	it('🔴 D-W61-4X: the profile’s or online booking’s «Θέλω να ενεργοποιηθεί» — that one `true`, the other as read (none ⇒ `false`), the till as read (none ⇒ `true`)', async () => {
		const server = sampleAccountServer({ account: sampleAccount({ activationIntent: null }) });
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		await askDoctorMarketplace(
			{ wantsMarketplace: false, wantsAppointments: false, wantsPayments: true },
			'search'
		);
		await askDoctorMarketplace(
			{ wantsMarketplace: true, wantsAppointments: false, wantsPayments: true },
			'appointments'
		);
		await askDoctorMarketplace(null, 'appointments');
		expect(server.callsOf('POST', '/activation-intent').map((call) => call.body)).toEqual([
			{ wantsMarketplace: true, wantsAppointments: false, wantsPayments: true },
			{ wantsMarketplace: true, wantsAppointments: true, wantsPayments: true },
			{ wantsMarketplace: false, wantsAppointments: true, wantsPayments: true }
		]);
	});
});

describe('readDoctorAccountFailure (D-W53-108.5 / 108.6, `w53-b9` §Β.5)', () => {
	const refusal = (status: number, code?: string, message = 'Refused') =>
		new ApiError(message, status, '/x', code);

	it('a code refused by its own code first (a `401` too), else a `401` is the session', () => {
		expect(readDoctorAccountFailure(refusal(401, 'EC011'))).toBe('invalid-code');
		expect(readDoctorAccountFailure(refusal(401, 'EC010'))).toBe('invalid-code');
		expect(readDoctorAccountFailure(refusal(401, 'EC009'))).toBe('stale-code');
		expect(readDoctorAccountFailure(refusal(401, 'EC007'))).toBe('stale-code');
		expect(readDoctorAccountFailure(refusal(401, 'EC008'))).toBe('locked');
		expect(readDoctorAccountFailure(refusal(403, 'USER_LOCKED'))).toBe('locked');
		expect(readDoctorAccountFailure(refusal(401, 'EC401'))).toBe('session');
		expect(readDoctorAccountFailure(refusal(401))).toBe('session');
		expect(readDoctorAccountFailure(refusal(429, 'EC429'))).toBe('rate-limited');
	});

	it('the server’s marks: the code that did not leave, the insurance’s end; a 422 / 413 of the contract, a 400 of the terms, a 422 of an address', () => {
		expect(
			readDoctorAccountFailure(refusal(403, 'EC015', 'DOCTOR_NOTIFICATION_EMAIL_SEND_FAILED'))
		).toBe('send-failed');
		expect(
			readDoctorAccountFailure(refusal(422, 'EC422', 'DOCTOR_LIABILITY_EXPIRES_IN_PAST'))
		).toBe('expires-past');
		expect(
			readDoctorAccountFailure(refusal(422, 'EC422', 'DOCTOR_LIABILITY_EXPIRES_TOO_FAR'))
		).toBe('expires-too-far');
		expect(readDoctorAccountFailure(refusal(422, 'EC422'), 'contract')).toBe('contract');
		expect(readDoctorAccountFailure(refusal(413), 'contract')).toBe('contract');
		expect(readDoctorAccountFailure(refusal(422, 'EC422'), 'liability')).toBe('unknown');
		expect(readDoctorAccountFailure(refusal(400, 'EC400'), 'terms')).toBe('terms-version');
		expect(readDoctorAccountFailure(refusal(422, 'EC422'), 'email')).toBe('invalid-email');
	});

	it('(negative) a mark only as a whole word; no answer at all, a 5xx, a 409 is nobody decided', () => {
		expect(
			readDoctorAccountFailure(refusal(422, 'EC422', 'XDOCTOR_LIABILITY_EXPIRES_IN_PASTX'))
		).toBe('unknown');
		expect(readDoctorAccountFailure(new Error('offline'))).toBe('unknown');
		expect(readDoctorAccountFailure(refusal(500))).toBe('unknown');
		expect(
			readDoctorAccountFailure(
				refusal(409, 'EC415', 'DOCTOR_LIABILITY_INSURANCE_NOT_DECLARED'),
				'contract'
			)
		).toBe('unknown');
	});
});
