import type { ApiRequestBody } from '$shared/lib/api-client';
import {
	DOCTOR_CONTACT_EMAIL_MAX_LENGTH,
	DOCTOR_LIABILITY_COMPANY_MAX_LENGTH,
	DOCTOR_LIABILITY_CONTRACT_MAX_BYTES,
	DOCTOR_LIABILITY_CONTRACT_NAME_MAX_LENGTH
} from '$modules/doctor-dashboard/config';
import type {
	DoctorAccountFacts,
	DoctorLiabilityActor,
	DoctorLiabilityContractFacts,
	DoctorLiabilityInput,
	DoctorLicenceCategory,
	DoctorLicenceFacts,
	DoctorLicenceStatus
} from './types';

// The contract's closed lists, every word of them (U-65.6): a word they do not hold is no fact.
const CATEGORIES = ['MARKETPLACE', 'PAYMENTS'] as const satisfies readonly DoctorLicenceCategory[];
const STATUSES = [
	'ACTIVE',
	'EXPIRED',
	'PENDING',
	'REVOKED'
] as const satisfies readonly DoctorLicenceStatus[];
const ACTORS = ['DOCTOR', 'TEAM'] as const satisfies readonly DoctorLiabilityActor[];
/** The server's own cap of the list (≤ 100, `w53-b9` §Β.5). */
const LICENCES_CAP = 100;
/** A version of the terms as the CMS writes it («1.0», «2.1-a»), never a sentence. */
const VERSION = /^[0-9A-Za-z][0-9A-Za-z.-]{0,19}$/u;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);
const oneOf = <T extends string>(list: readonly T[], value: unknown): T | null =>
	list.find((entry) => entry === value) ?? null;
/** An instant the browser can read, else nothing. */
const instant = (value: unknown): string | null =>
	typeof value === 'string' && value.length <= 40 && !Number.isNaN(Date.parse(value))
		? value
		: null;
const text = (value: unknown, max: number): string | null =>
	typeof value === 'string' && value.trim() && value.trim().length <= max ? value.trim() : null;
const version = (value: unknown): string | null =>
	typeof value === 'string' && VERSION.test(value) ? value : null;

/**
 * 🔴 U-169: an address ONLY as the server hides it — a `*` before its `@`, no space, within the longest address; anything
 * else (a whole address a broken answer would carry, a sentence) is none, never shown.
 */
function masked(value: unknown): string | null {
	if (typeof value !== 'string' || value.length > DOCTOR_CONTACT_EMAIL_MAX_LENGTH) return null;
	const at = value.lastIndexOf('@');
	return at > 0 && value.slice(0, at).includes('*') && !/\s/u.test(value) ? value : null;
}

/**
 * 🔴 D-W53-106.1 · U-65.6: `GET /doctor/me/licences` field by field — each licence only whole (a kind and a status of the
 * closed lists, two instants, the start not after the end), at most the server's 100, each told once; anything else is
 * no line. An answer that is no list is `null` (a failed read).
 */
export function mapDoctorLicences(view: unknown): DoctorLicenceFacts[] | null {
	if (!isRecord(view) || !Array.isArray(view.items)) return null;
	const seen = new Set<string>();
	return view.items.slice(0, LICENCES_CAP).flatMap((item): DoctorLicenceFacts[] => {
		if (!isRecord(item)) return [];
		const category = oneOf(CATEGORIES, item.category);
		const status = oneOf(STATUSES, item.status);
		const startsAt = instant(item.startsAt);
		const endsAt = instant(item.endsAt);
		if (!category || !status || !startsAt || !endsAt) return [];
		if (Date.parse(startsAt) > Date.parse(endsAt)) return [];
		const key = `${category}|${startsAt}|${endsAt}|${status}`;
		if (seen.has(key)) return [];
		seen.add(key);
		return [{ category, startsAt, endsAt, status }];
	});
}

function contractOf(value: unknown): DoctorLiabilityContractFacts | null {
	if (!isRecord(value)) return null;
	const fileName = text(value.fileName, DOCTOR_LIABILITY_CONTRACT_NAME_MAX_LENGTH);
	const size = value.sizeInBytes;
	const uploadedAt = instant(value.uploadedAt);
	if (
		!fileName ||
		!uploadedAt ||
		typeof size !== 'number' ||
		!Number.isInteger(size) ||
		size < 0 ||
		size > DOCTOR_LIABILITY_CONTRACT_MAX_BYTES
	) {
		return null;
	}
	return { fileName, sizeInBytes: size, uploadedAt, uploadedBy: oneOf(ACTORS, value.uploadedBy) };
}

/**
 * 🔴 D-W53-107.2 · U-169 · U-65.6: `DoctorAccountView` field by field — the contact email only as a mask (a whole address is
 * none, the backoffice's `notificationEmail` never kept), the pending one only with its mask and its instant; the insurance
 * with its company (≤ 120) and an end that is an instant, who wrote it only from the closed list (else nobody), the
 * contract only whole; the terms' versions only as versions, `accepted` only the server's `true`; the intent (🔴
 * D-W53-108.11) its three answers each only the server's `true`, `null` when none is written. An answer that is no
 * account is `null` (a failed read).
 */
export function mapDoctorAccount(view: unknown): DoctorAccountFacts | null {
	if (!isRecord(view)) return null;
	const email = isRecord(view.contactEmail) ? view.contactEmail : null;
	const liability = isRecord(view.liability) ? view.liability : null;
	const terms = isRecord(view.terms) ? view.terms : null;
	if (!email || !liability || !terms) return null;
	const pending = isRecord(email.pending) ? email.pending : null;
	const pendingMasked = pending ? masked(pending.notificationEmailMasked) : null;
	const pendingUntil = pending ? instant(pending.expiresAt) : null;
	const upcoming = isRecord(terms.upcoming) ? terms.upcoming : null;
	const upcomingVersion = upcoming ? version(upcoming.version) : null;
	const upcomingAt = upcoming ? instant(upcoming.effectiveAt) : null;
	const insured = liability.liabilityInsurance;
	const intent = isRecord(view.activationIntent) ? view.activationIntent : null;
	return {
		contactEmail: {
			masked: masked(email.notificationEmailMasked),
			verified: email.verified === true,
			pending:
				pendingMasked && pendingUntil ? { masked: pendingMasked, expiresAt: pendingUntil } : null
		},
		liability: {
			insured: insured === true ? true : insured === false ? false : null,
			company: text(liability.liabilityCompany, DOCTOR_LIABILITY_COMPANY_MAX_LENGTH),
			expiresAt: instant(liability.liabilityInsuranceExpiresAt),
			updatedAt: instant(liability.updatedAt),
			updatedBy: oneOf(ACTORS, liability.updatedBy),
			contract: contractOf(liability.contract)
		},
		terms: {
			version: version(terms.version),
			accepted: terms.accepted === true,
			acceptedVersion: version(terms.acceptedVersion),
			acceptedAt: instant(terms.acceptedAt),
			upcoming:
				upcomingVersion && upcomingAt ? { version: upcomingVersion, effectiveAt: upcomingAt } : null
		},
		intent: intent
			? {
					wantsMarketplace: intent.wantsMarketplace === true,
					wantsAppointments: intent.wantsAppointments === true,
					wantsPayments: intent.wantsPayments === true
				}
			: null
	};
}

/** A calendar day as the server takes an end (`date-time`): that day at UTC midnight (the sign-up's own way, 41). */
function dayInstant(day: string): string {
	return new Date(`${day.slice(0, 10)}T00:00:00.000Z`).toISOString();
}

/**
 * 🔴 D-W53-108.6 · U-65.6: the body of «Αποθήκευση» of the insurance — the answer, and only with «Ναι» the company (trimmed,
 * none when blank) and the end (none when blank). Nothing else: never a `tenantUserId`, never the terms.
 */
export function toDoctorLiabilityBody(
	input: DoctorLiabilityInput
): ApiRequestBody<'saveDoctorOnboardingLiability'> {
	const company = input.company.trim();
	return {
		liabilityInsurance: input.insured,
		liabilityCompany: input.insured && company ? company : null,
		liabilityInsuranceExpiresAt:
			input.insured && /^\d{4}-\d{2}-\d{2}$/u.test(input.expiresOn)
				? dayInstant(input.expiresOn)
				: null
	};
}
