import { AFM_LENGTH } from '$shared/lib/form';
import { resolveMediaUrl } from '$shared/lib/http';
import { isUuid } from '$shared/lib/ids';
import { readInstant } from '$shared/lib/instant';
import type {
	StaffDoctorApproval,
	StaffDoctorBan,
	StaffDoctorBlocker,
	StaffDoctorBlockerCapability,
	StaffDoctorBlockerCode,
	StaffDoctorCard,
	StaffDoctorLicense,
	StaffDoctorMissingPart,
	StaffDoctorReadiness,
	StaffDoctorRow,
	StaffDoctorsCounts,
	StaffDoctorsPage,
	StaffLicenseState,
	StaffRegistrationSection
} from './types';

// The page asks for at most 50 rows: more is no answer of the contract's.
const MAX_ROWS = 50;
const MAX_NAME = 200;
const MAX_EMAIL = 254;
const MAX_PHONE = 20;
const MAX_WORDS = 1000;
const MAX_CURSOR = 512;

const LICENSE_STATES = {
	active: true,
	expiring: true,
	expired: true,
	scheduled: true,
	revoked: true
} as const satisfies Record<StaffLicenseState, true>;
const APPROVALS = {
	incomplete: true,
	waiting: true,
	approved: true,
	withdrawn: true
} as const satisfies Record<StaffDoctorApproval, true>;
const MISSING_PARTS = {
	doctorTranslation: true,
	professional: true,
	professionalTranslation: true
} as const satisfies Record<StaffDoctorMissingPart, true>;
const CAPABILITIES = {
	onboardingComplete: true,
	adminVerified: true,
	marketplaceLicensed: true,
	publicVisible: true,
	schedulingReady: true,
	paymentsLicensed: true,
	paymentsReady: true
} as const satisfies Record<StaffDoctorBlockerCapability, true>;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

const textUpTo = (max: number) => (value: unknown) => {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= max ? read : null;
};
const name = textUpTo(MAX_NAME);
const words = textUpTo(MAX_WORDS);

/** The value only when it is a word of a closed list; anything else is none. */
function wordOf<T extends string>(list: Record<T, true>, value: unknown): T | null {
	return typeof value === 'string' && Object.hasOwn(list, value) ? (value as T) : null;
}

const serverId = (value: unknown) => {
	const id = typeof value === 'string' ? value.trim() : '';
	return id && isUuid(id) ? id : null;
};
const email = (value: unknown) => {
	const read = textUpTo(MAX_EMAIL)(value);
	return read && read.includes('@') ? read : null;
};
const phone = (value: unknown) => {
	const read = textUpTo(MAX_PHONE)(value);
	return read && /^\+?\d+$/u.test(read) ? read : null;
};
const taxNumber = (value: unknown) => {
	const read = textUpTo(MAX_PHONE)(value);
	return read && new RegExp(`^\\d{${AFM_LENGTH}}$`, 'u').test(read) ? read : null;
};
const flag = (value: unknown) => (typeof value === 'boolean' ? value : null);
const count = (value: unknown) =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0;

/** A licence with a state this build knows and both its days; anything else is none, never a guess. */
function mapLicense(value: unknown): StaffDoctorLicense {
	const license = record(value);
	const state = wordOf<StaffLicenseState>(LICENSE_STATES, license?.state);
	const startsAt = readInstant(license?.startsAt);
	const endsAt = readInstant(license?.endsAt);
	return state && startsAt && endsAt ? { state, startsAt, endsAt } : null;
}

/** 🔴 U-65.6: one doctor of the list as FACTS, field by field; `null` for a row without the two ids it is opened by. */
export function mapStaffDoctorRow(value: unknown): StaffDoctorRow | null {
	const row = record(value);
	const doctorId = serverId(row?.doctorId);
	const tenantUserId = serverId(row?.tenantUserId);
	if (!row || !doctorId || !tenantUserId) return null;
	const avatar = textUpTo(MAX_WORDS)(row.avatarUrl);
	return {
		doctorId,
		tenantUserId,
		name: name(row.name),
		specialty: name(row.specialty),
		city: name(row.city),
		avatarUrl: avatar ? resolveMediaUrl(avatar) : null,
		approval: wordOf<StaffDoctorApproval>(APPROVALS, row.approval),
		marketplace: mapLicense(row.marketplace),
		payments: mapLicense(row.payments),
		banned: row.banned === true,
		registeredAt: readInstant(row.registeredAt),
		completedAt: readInstant(row.completedAt)
	};
}

/** The rows that can be opened, each doctor once (the list, and the three of «Αρχική»). */
export function mapStaffDoctorRows(value: unknown): StaffDoctorRow[] {
	const seen = new Set<string>();
	return (Array.isArray(value) ? value : []).slice(0, MAX_ROWS).flatMap((entry) => {
		const row = mapStaffDoctorRow(entry);
		if (!row || seen.has(row.doctorId)) return [];
		seen.add(row.doctorId);
		return [row];
	});
}

function mapCounts(value: unknown): StaffDoctorsCounts {
	const counts = record(value);
	const of = (view: keyof StaffDoctorsCounts) => count(counts?.[view]);
	return {
		waiting: of('waiting'),
		expiring: of('expiring'),
		expired: of('expired'),
		banned: of('banned')
	};
}

/** One page of the list: its rows, where the next one begins, how many each choice has. */
export function mapStaffDoctorsPage(value: unknown): StaffDoctorsPage {
	const page = record(value);
	return {
		items: mapStaffDoctorRows(page?.items),
		nextCursor: textUpTo(MAX_CURSOR)(page?.nextCursor),
		counts: mapCounts(page?.counts)
	};
}

function mapBlocker(value: unknown): StaffDoctorBlocker[] {
	const blocker = record(value);
	const code = blocker?.code;
	const capability = wordOf<StaffDoctorBlockerCapability>(CAPABILITIES, blocker?.capability);
	if (typeof code !== 'string' || !/^[A-Z_]{1,64}$/u.test(code) || !capability) return [];
	return [
		{
			code: code as StaffDoctorBlockerCode,
			capability,
			missing: wordOf<StaffDoctorMissingPart>(MISSING_PARTS, record(blocker?.metadata)?.missing)
		}
	];
}

/**
 * The readiness as the card needs it; `null` when the answer names no list of blockers, so the page says it could not read
 * it and never «nothing is missing».
 */
export function mapStaffDoctorReadiness(value: unknown): StaffDoctorReadiness | null {
	const view = record(value);
	if (!view || !Array.isArray(view.blockers)) return null;
	const intent = record(record(view.facts)?.intent);
	const capabilities = record(view.capabilities);
	return {
		wants: {
			marketplace: flag(intent?.wantsMarketplace),
			payments: flag(intent?.wantsPayments),
			appointments: flag(intent?.wantsAppointments)
		},
		onboardingComplete: capabilities?.onboardingComplete === true,
		adminVerified: capabilities?.adminVerified === true,
		publicVisible: capabilities?.publicVisible === true,
		marketplaceLicensed: capabilities?.marketplaceLicensed === true,
		paymentsLicensed: capabilities?.paymentsLicensed === true,
		blockers: view.blockers.flatMap(mapBlocker)
	};
}

/** The sections by their own code: one this build cannot name is kept, so it is never taken for a sign-up filled in. */
function mapRegistrationMissing(value: unknown): StaffRegistrationSection[] | null {
	if (!Array.isArray(value)) return null;
	const codes = value.filter(
		(code): code is string => typeof code === 'string' && /^[A-Z_]{1,64}$/u.test(code)
	);
	return codes.length === value.length ? ([...new Set(codes)] as StaffRegistrationSection[]) : null;
}

function mapBan(value: unknown): StaffDoctorBan | null {
	const ban = record(value);
	return ban
		? { at: readInstant(ban.at), reason: words(ban.reason), byName: name(ban.byName) }
		: null;
}

/** 🔴 U-65.6: the card as FACTS; `null` for an answer that names no doctor. A ban on either side of it is a ban. */
export function mapStaffDoctorCard(value: unknown): StaffDoctorCard | null {
	const card = record(value);
	const row = mapStaffDoctorRow(card);
	if (!card || !row) return null;
	const approval = record(card.approvalInfo);
	const ban = mapBan(card.ban);
	const slug = name(card.publicSlug);
	return {
		...row,
		banned: row.banned || ban !== null,
		email: email(card.email),
		phone: phone(card.phone),
		notificationEmail: email(card.notificationEmail),
		taxNumber: taxNumber(card.taxNumber),
		publicSlug: slug && /^[\p{L}\p{N}-]+$/u.test(slug) ? slug : null,
		approvalInfo: {
			at: readInstant(approval?.at),
			byName: name(approval?.byName),
			note: words(approval?.note)
		},
		readiness: mapStaffDoctorReadiness(card.readiness),
		registrationMissing: mapRegistrationMissing(card.registrationMissing),
		ban
	};
}
