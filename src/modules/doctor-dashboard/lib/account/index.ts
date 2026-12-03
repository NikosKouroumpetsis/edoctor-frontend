import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { formatDecimal, zonedDay } from '$shared/lib/format';
import type { StatusPillValue } from '$shared/ui/molecules/status-pill';
import type { DoctorLicenceNotice } from '$shared/state/doctor-standing';
import type { DoctorDashboardLicence } from '$modules/doctor-dashboard/api/dashboard';
import type {
	DoctorAccountFacts,
	DoctorAccountFailure,
	DoctorLiabilityContractFacts,
	DoctorLicenceFacts,
	DoctorLicenceStatus
} from '$modules/doctor-dashboard/api/account';
import {
	DOCTOR_CONTACT_EMAIL_MAX_LENGTH,
	DOCTOR_LIABILITY_CONTRACT_MAX_BYTES,
	DOCTOR_LIABILITY_CONTRACT_NAME_MAX_LENGTH,
	DOCTOR_LIABILITY_CONTRACT_TYPE,
	DOCTOR_LIABILITY_EXPIRY_MAX_YEARS
} from '$modules/doctor-dashboard/config';

type Locale = 'el' | 'en';

const KIB = 1024;
const MIB = 1024 * 1024;
/** `%PDF-` as base64, the first bytes of every PDF: a file that does not begin so is no PDF, whatever its name says. */
const PDF_DATA_PREFIX = `data:${DOCTOR_LIABILITY_CONTRACT_TYPE};base64,JVBERi0`;
const PDF_ENDING = '.pdf';

/** An instant's day on the platform's calendar (Athens), `YYYY-MM-DD`; `null` for no instant. */
export function doctorAccountDayOf(iso: string): string | null {
	const instant = Date.parse(iso);
	return Number.isNaN(instant) ? null : zonedDay(instant, PLATFORM_TIME_ZONE);
}

/** An instant's day in the reader's words («31 Δεκεμβρίου 2026»), on the platform's calendar. */
function dateOf(iso: string, locale: Locale): string | null {
	const day = doctorAccountDayOf(iso);
	return day
		? formatCalendarDay(day, locale, { day: 'numeric', month: 'long', year: 'numeric' })
		: null;
}

/** Today on the platform's calendar (Athens), `YYYY-MM-DD` — the least end of an insurance (D-W53-108.6). */
export function doctorAccountToday(now: number): string {
	return zonedDay(now, PLATFORM_TIME_ZONE);
}

/** The box at the top of the page: its tone and glyph, its sentence and what it means. */
export type DoctorLicenceBox = {
	kind: 'active' | 'soon' | 'ended';
	title: string;
	line: string | null;
};

/** The doctor's PENDING licence of the marketplace whose window is still ahead (a renewal under review), earliest first. */
function pendingMarketplace(
	licences: readonly DoctorLicenceFacts[],
	now: number
): DoctorLicenceFacts | null {
	return (
		licences
			.filter(
				(licence) =>
					licence.category === 'MARKETPLACE' &&
					licence.status === 'PENDING' &&
					Date.parse(licence.endsAt) > now
			)
			.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0] ?? null
	);
}

/**
 * 🔴 D-W53-108.2 (`64-switch/sw.js:917-919`, U-185.2): the licence's box, from the summary of the marketplace (`/me/dashboard`,
 * its notice the same 30 days as «Σήμερα») and the list (`/me/licences`):
 * - ended (the server's `EXPIRED`): «Η άδειά σας έληξε στις …» with what it means;
 * - ending (the notice `EXPIRING`): «Η άδειά σας λήγει στις …» — «Η ανανέωση είναι ήδη σε έλεγχο.» only with a licence under
 *   review still ahead, else «Για ανανέωση, γράψτε μας.»;
 * - active: «Ενεργή άδεια έως …», and «Η επόμενη, για το {έτος}, είναι σε έλεγχο.» only with one under review that starts
 *   later. None for no end the page can read.
 */
export function buildDoctorLicenceBox(input: {
	marketplace: DoctorDashboardLicence;
	notice: DoctorLicenceNotice | null;
	licences: readonly DoctorLicenceFacts[];
	now: number;
	locale: Locale;
}): DoctorLicenceBox | null {
	const { marketplace, notice, licences, now, locale } = input;
	const options = { locale };
	const pending = pendingMarketplace(licences, now);
	if (notice?.kind === 'EXPIRED' || marketplace.status === 'EXPIRED') {
		const date = dateOf(notice?.endsAt ?? marketplace.endsAt ?? '', locale);
		return date
			? {
					kind: 'ended',
					title: m.doctor_licence_expired_title({ date }, options),
					line: m.doctor_account_licence_ended_body({}, options)
				}
			: null;
	}
	if (notice?.kind === 'EXPIRING') {
		const date = dateOf(notice.endsAt, locale);
		if (!date) return null;
		const renewal = pending
			? m.doctor_account_licence_renewal_pending({}, options)
			: m.doctor_account_licence_renewal_write({}, options);
		return {
			kind: 'soon',
			title: m.doctor_licence_expiring_title({ date }, options),
			line: `${m.doctor_account_licence_soon_body({}, options)} ${renewal}`
		};
	}
	if (marketplace.status !== 'ACTIVE' || !marketplace.endsAt) return null;
	const date = dateOf(marketplace.endsAt, locale);
	if (!date) return null;
	const next = pending && Date.parse(pending.startsAt) > now ? pending : null;
	const year = next ? doctorAccountDayOf(next.startsAt)?.slice(0, 4) : null;
	return {
		kind: 'active',
		title: m.doctor_account_licence_active({ date }, options),
		line: year ? m.doctor_account_licence_next({ year }, options) : null
	};
}

const LICENCE_PILLS: Record<
	DoctorLicenceStatus,
	{ tone: StatusPillValue['tone']; label: (o: { locale: Locale }) => string }
> = {
	ACTIVE: { tone: 'success', label: (o) => m.doctor_account_licence_status_active({}, o) },
	EXPIRED: { tone: 'muted', label: (o) => m.doctor_account_licence_status_ended({}, o) },
	PENDING: { tone: 'warning', label: (o) => m.doctor_account_licence_status_pending({}, o) },
	REVOKED: { tone: 'refused', label: (o) => m.doctor_account_licence_status_revoked({}, o) }
};

/** One row of «Οι άδειές σας»: its kind, «{έναρξη} – {λήξη}» and its pill. */
export type DoctorLicenceRow = { key: string; kind: string; range: string; pill: StatusPillValue };

/**
 * 🔴 D-W53-108.3 (`sw.js:888-891`, U-240.2): «Οι άδειές σας» — one row per licence in the server's order (newest start
 * first): its kind («Προφίλ στην αναζήτηση και online ραντεβού» / «Ταμείο και αποδείξεις»), «{έναρξη} – {λήξη}» on the
 * platform's calendar and «Ενεργή / Έληξε / Σε έλεγχο / Ανακλήθηκε»; a row whose days cannot be read is none.
 */
export function buildDoctorLicenceRows(
	licences: readonly DoctorLicenceFacts[],
	locale: Locale
): DoctorLicenceRow[] {
	const options = { locale };
	return licences.flatMap((licence, index) => {
		const from = dateOf(licence.startsAt, locale);
		const to = dateOf(licence.endsAt, locale);
		if (!from || !to) return [];
		const pill = LICENCE_PILLS[licence.status];
		return [
			{
				key: `${index}:${licence.category}:${licence.startsAt}`,
				kind:
					licence.category === 'MARKETPLACE'
						? m.doctor_account_licence_marketplace({}, options)
						: m.doctor_onboarding_access_payments({}, options),
				range: m.doctor_account_licence_range({ from, to }, options),
				pill: { tone: pill.tone, label: pill.label(options) }
			}
		];
	});
}

/** One of «Υπηρεσίες eDoctor»: «Ενεργό», «Σε παύση», «Θέλω να ενεργοποιηθεί», or the team's line once asked. */
export type DoctorServiceState = 'on' | 'off' | 'want' | 'asked';
export type DoctorServiceRow = {
	id: 'search' | 'appointments' | 'payments';
	title: string;
	line: string;
	state: DoctorServiceState;
};

/** A licence as one of «Υπηρεσίες eDoctor» reads it: held, ended, or never held — asked for or not yet. */
function doctorServiceState(licence: DoctorDashboardLicence, asked: boolean): DoctorServiceState {
	if (licence.status === 'ACTIVE') return 'on';
	if (licence.status === 'EXPIRED') return 'off';
	return asked ? 'asked' : 'want';
}

/**
 * 🔴 D-W53-108.4 (`sw.js:879`, `:920`, U-240.1) · D-W61-4X (`sw.js:923`): the three of the registration's «Πρόσβαση», by
 * its names — each «Ενεργό» with an active licence, «Σε παύση» once it ended, and never held «Θέλω να ενεργοποιηθεί» — or,
 * the wish already written (`activationIntent`, the server's: it stays after a reload, D-W53-108.11), the team's line in
 * its place. A till-only doctor never held the profile or online booking.
 */
export function buildDoctorServices(input: {
	marketplace: DoctorDashboardLicence;
	payments: DoctorDashboardLicence;
	wantsMarketplace: boolean;
	wantsAppointments: boolean;
	wantsPayments: boolean;
	locale: Locale;
}): DoctorServiceRow[] {
	const options = { locale: input.locale };
	return [
		{
			id: 'search',
			title: m.doctor_onboarding_access_marketplace({}, options),
			line: m.doctor_onboarding_access_marketplace_hint({}, options),
			state: doctorServiceState(input.marketplace, input.wantsMarketplace)
		},
		{
			id: 'appointments',
			title: m.doctor_onboarding_access_appointments({}, options),
			line: m.doctor_onboarding_access_appointments_hint({}, options),
			state: doctorServiceState(input.marketplace, input.wantsAppointments)
		},
		{
			id: 'payments',
			title: m.doctor_onboarding_access_payments({}, options),
			line: m.doctor_onboarding_access_payments_hint({}, options),
			state: doctorServiceState(input.payments, input.wantsPayments)
		}
	];
}

/** The team's words once a service is asked for: the till's name its own (D-W53-108.11), the other two none (D-W61-4X). */
export function doctorServiceAskedText(id: DoctorServiceRow['id'], locale: Locale): string {
	return id === 'payments'
		? m.doctor_account_service_asked({}, { locale })
		: m.doctor_account_service_asked_marketplace({}, { locale });
}

/** A row of «Στοιχεία»: what it holds now (muted), what it lacks (the strong colour, with the dot), each `null` none. */
export type DoctorAccountRowWords = { has: string | null; missing: string | null };

/**
 * 🔴 D-W53-108.5 (`sw.js:927`, U-169): «Email επικοινωνίας» — «{μάσκα} · επαληθευμένο», always the server's mask; an address
 * not verified yet in the «λείπει» form («Δεν έχει επαληθευτεί», screen 91's), none at all «Προσθέστε email επικοινωνίας».
 */
export function doctorContactEmailRow(
	email: DoctorAccountFacts['contactEmail'],
	locale: Locale
): DoctorAccountRowWords {
	const options = { locale };
	if (!email.masked) return { has: null, missing: m.doctor_account_email_missing({}, options) };
	return email.verified
		? { has: m.doctor_account_email_verified({ email: email.masked }, options), missing: null }
		: { has: email.masked, missing: m.doctor_booking_phone_unverified({}, options) };
}

/**
 * 🔴 D-W53-108.6 (`sw.js:922`): «Ασφάλιση αστικής ευθύνης» — «Ναι · {εταιρεία} · λήξη {ημερομηνία} · συμβόλαιο PDF», each part
 * only when there is one, or «Όχι»; nothing for no answer.
 */
export function doctorInsuranceRow(
	liability: DoctorAccountFacts['liability'],
	locale: Locale
): DoctorAccountRowWords {
	const options = { locale };
	if (liability.insured === false) return { has: m.common_no({}, options), missing: null };
	if (liability.insured !== true) return { has: null, missing: null };
	const until = liability.expiresAt ? dateOf(liability.expiresAt, locale) : null;
	const parts = [
		m.common_yes({}, options),
		liability.company,
		until ? m.doctor_account_insurance_until({ date: until }, options) : null,
		liability.contract ? m.doctor_account_insurance_contract({}, options) : null
	].filter((part): part is string => Boolean(part));
	return { has: parts.join(' · '), missing: null };
}

/** «Όροι για γιατρούς» as its row says it, and which edition it opens. */
export type DoctorTermsRow = DoctorAccountRowWords & {
	/** «Νέα έκδοση {v}, ισχύει από {ημερομηνία}», a small line without a dot; `null` none announced. */
	upcoming: string | null;
	/** `upcoming` opens the announced text (no «Αποδέχομαι»); `current` the text in force. */
	edition: 'current' | 'upcoming';
};

/**
 * 🔴 D-W53-108.7 (D-W53-107.4, Ε-Β19-4): «Όροι για γιατρούς» —
 * - accepted: «Αποδεχτήκατε την έκδοση {v} στις {ημερομηνία}», the text in force;
 * - a newer version announced: also «Νέα έκδοση {v}, ισχύει από {ημερομηνία}», and the row opens the announced text;
 * - the version in force not accepted: the «λείπει» form «Νέα έκδοση {v}: διαβάστε και αποδεχτείτε» («Διαβάστε και
 *   αποδεχτείτε την έκδοση {v}» with none accepted before), the text in force with «Αποδέχομαι» at its end.
 */
export function doctorTermsRow(terms: DoctorAccountFacts['terms'], locale: Locale): DoctorTermsRow {
	const options = { locale };
	const acceptedOn = terms.acceptedAt ? dateOf(terms.acceptedAt, locale) : null;
	const effective = terms.upcoming ? dateOf(terms.upcoming.effectiveAt, locale) : null;
	const upcoming =
		terms.upcoming && effective
			? m.doctor_account_terms_upcoming(
					{ version: terms.upcoming.version, date: effective },
					options
				)
			: null;
	if (!terms.accepted && terms.version) {
		return {
			has: null,
			missing: terms.acceptedVersion
				? m.doctor_account_terms_new({ version: terms.version }, options)
				: m.doctor_account_terms_first({ version: terms.version }, options),
			upcoming,
			edition: 'current'
		};
	}
	return {
		has:
			terms.acceptedVersion && acceptedOn
				? m.doctor_account_terms_accepted(
						{ version: terms.acceptedVersion, date: acceptedOn },
						options
					)
				: null,
		missing: null,
		upcoming,
		edition: upcoming ? 'upcoming' : 'current'
	};
}

/**
 * 🔴 D-W53-108.7: whether the text of the terms a page shows takes «Αποδέχομαι» — the version in force, not accepted yet,
 * and the very version the page shows (an announced text never does, Ε-Β19-4).
 */
export function doctorTermsAcceptable(
	terms: DoctorAccountFacts['terms'],
	shownVersion: string | null
): boolean {
	return !terms.accepted && terms.version !== null && terms.version === shownVersion;
}

/** What is wrong with an insurance's end: before today, or more than ten years after it (the server's own rule). */
export type DoctorInsuranceExpiryProblem = 'past' | 'too-far';

/**
 * 🔴 D-W53-108.6 / 108.9 (`DoctorLiabilityPolicy.expiryProblemOf`, D-W53-107.8 Π4): an end (`YYYY-MM-DD`) on the platform's
 * calendar — a day before today is «past», a day after today ten years on «too-far», today and any day up to then none.
 */
export function doctorInsuranceExpiryProblem(
	day: string,
	now: number
): DoctorInsuranceExpiryProblem | null {
	if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) return null;
	const today = doctorAccountToday(now);
	if (day < today) return 'past';
	const latest = `${String(Number(today.slice(0, 4)) + DOCTOR_LIABILITY_EXPIRY_MAX_YEARS).padStart(4, '0')}${today.slice(4)}`;
	return day > latest ? 'too-far' : null;
}

/** Why a picked file is not sent: not a PDF, or heavier than 10 MB. */
export type DoctorContractIssue = 'type' | 'size';

/**
 * 🔴 D-W53-108.6 · U-65.6 (U-240.3): a picked contract before a byte leaves — the type the browser names first, then its
 * weight; `null` a file that may be read. Its bytes are checked once read (`isDoctorContractData`); the server checks all
 * of it again (`%PDF`, 10 MB, no active content).
 */
export function checkDoctorContractFile(file: {
	type: string;
	size: number;
}): DoctorContractIssue | null {
	if (file.type.toLowerCase() !== DOCTOR_LIABILITY_CONTRACT_TYPE) return 'type';
	return file.size > DOCTOR_LIABILITY_CONTRACT_MAX_BYTES || file.size <= 0 ? 'size' : null;
}

/** 🔴 U-65.6: a read file is a PDF only when its bytes begin as one (`%PDF-`), whatever its name or its type said. */
export function isDoctorContractData(dataUri: string): boolean {
	return dataUri.startsWith(PDF_DATA_PREFIX);
}

/**
 * The name a contract is shown under: the file's own, one line without a folder, ending in `.pdf`, at most 120 (the end
 * of a longer one cut before `.pdf`); the server cleans it again.
 */
export function doctorContractFileName(name: string): string {
	const base = (name.split(/[\\/]/u).pop() ?? '').replace(/\s+/gu, ' ').trim();
	const stem = base.toLowerCase().endsWith(PDF_ENDING) ? base.slice(0, -PDF_ENDING.length) : base;
	const room = DOCTOR_LIABILITY_CONTRACT_NAME_MAX_LENGTH - PDF_ENDING.length;
	const kept = Array.from(stem).slice(0, room).join('').trim();
	return `${kept || 'contract'}${PDF_ENDING}`;
}

/** A file's weight in the reader's words: «240 KB», «1,2 MB». */
export function doctorFileSize(bytes: number, locale: Locale): string {
	if (bytes >= MIB) return `${formatDecimal(bytes / MIB, locale, 1, 0)} MB`;
	return `${Math.max(1, Math.round(bytes / KIB))} KB`;
}

/**
 * 🔴 D-W53-108.6 (`sw.js:911`, U-240.3): the contract's card line — «{μέγεθος} · ανέβηκε στις {ημερομηνία}», and « από την
 * ομάδα του eDoctor» when the team uploaded it.
 */
export function doctorContractLine(contract: DoctorLiabilityContractFacts, locale: Locale): string {
	const options = { locale };
	const size = doctorFileSize(contract.sizeInBytes, locale);
	const date = dateOf(contract.uploadedAt, locale);
	if (!date) return size;
	return contract.uploadedBy === 'TEAM'
		? m.doctor_account_contract_uploaded_team({ size, date }, options)
		: m.doctor_account_contract_uploaded({ size, date }, options);
}

/**
 * 🔴 D-W53-108.6 (`sw.js:913`): «Τα στοιχεία της ασφάλισης τα ενημέρωσε η ομάδα του eDoctor στις {ημερομηνία}.» — only when
 * the team wrote them last; none else.
 */
export function doctorLiabilityTeamLine(
	liability: DoctorAccountFacts['liability'],
	locale: Locale
): string | null {
	if (liability.updatedBy !== 'TEAM' || !liability.updatedAt) return null;
	const date = dateOf(liability.updatedAt, locale);
	return date ? m.doctor_account_insurance_team({ date }, { locale }) : null;
}

/** 🔴 U-65.6: an address the page sends a code to — one `@`, a dot after it, no space, at most 254 (the sign-up's rule). */
export function isDoctorContactEmail(value: string): boolean {
	const trimmed = value.trim();
	return (
		trimmed.length <= DOCTOR_CONTACT_EMAIL_MAX_LENGTH && /^[^@\s]+@[^@\s]+\.[^@\s]+$/u.test(trimmed)
	);
}

/** The six digits of the code, nothing else. */
export function isDoctorContactCode(value: string): boolean {
	return /^\d{6}$/u.test(value);
}

/**
 * 🔴 D-W53-108.5 (`sw.js:895`): «Στείλαμε κωδικό στο {μάσκα νέας}. Γράψτε τον εδώ. Μέχρι τότε, τα email πάνε στο {μάσκα
 * τωρινής}.» — the second sentence only while a verified address keeps the emails (a change that waits).
 */
export function doctorContactCodeLead(
	email: DoctorAccountFacts['contactEmail'],
	locale: Locale
): string | null {
	const options = { locale };
	const target = email.pending?.masked ?? email.masked;
	if (!target) return null;
	const sent = m.doctor_account_code_sent({ email: target }, options);
	return email.pending && email.masked
		? `${sent} ${m.doctor_account_code_until({ email: email.masked }, options)}`
		: sent;
}

/**
 * The words of a refusal of screen 94 — the code's in the sign-up's own words (record §6.4; the bound of its sends too), the
 * insurance's end in the page's (D-W53-108.6), any other bound the shared words; a session that ended says nothing here
 * (the page ends it).
 */
export function doctorAccountFailureText(
	failure: Exclude<DoctorAccountFailure, 'session'>,
	locale: Locale,
	write: 'email' | 'other' = 'other'
): string {
	const options = { locale };
	if (failure === 'rate-limited' && write === 'email') {
		return m.auth_otp_errors_rate_limited({}, options);
	}
	switch (failure) {
		case 'invalid-code':
			return m.auth_otp_errors_invalid_code({}, options);
		case 'stale-code':
			return m.auth_otp_errors_stale_code({}, options);
		case 'locked':
			return m.auth_otp_errors_locked({}, options);
		case 'rate-limited':
			return m.doctor_reason_rate_limited({}, options);
		case 'send-failed':
			return m.doctor_onboarding_contact_email_send_failed({}, options);
		case 'invalid-email':
			return m.doctor_onboarding_contact_email_invalid({}, options);
		case 'expires-past':
			return m.doctor_liability_expiry_past({}, options);
		case 'expires-too-far':
			return m.doctor_liability_expiry_too_far({}, options);
		case 'contract':
			return m.doctor_account_contract_help_short({}, options);
		default:
			return m.doctor_my_specializations_error_failed({}, options);
	}
}
