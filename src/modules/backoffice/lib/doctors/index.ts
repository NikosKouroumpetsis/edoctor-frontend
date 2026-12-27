import { m } from '$paraglide/messages.js';
import { mobilePhoneLine } from '$shared/lib/office';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StatusPillValue } from '$shared/ui/molecules/status-pill';
import type {
	StaffDoctorBlocker,
	StaffDoctorBlockerCode,
	StaffDoctorCard,
	StaffDoctorLicense,
	StaffDoctorMissingPart,
	StaffDoctorReadiness,
	StaffDoctorRow,
	StaffDoctorsCounts,
	StaffDoctorsView,
	StaffDoctorWriteFailure,
	StaffRegistrationSection
} from '$modules/backoffice/api/doctors';
import {
	staffCount,
	staffDay,
	staffEndsWord,
	staffShortDay,
	staffShortLastDay
} from '$modules/backoffice/lib/format';

/*
 * Wave 7.2 · screens 145, 146, 149 in words: the doctors' list, the card and what a decision on it does, as a member of the
 * eDoctor team reads them. Every day on the platform's calendar, «today» the server's (D-118).
 */

type Locale = SupportedLocale;
type Message = (inputs: Record<string, never>, options: { locale: Locale }) => string;

/** A search the server answers: from 2 characters, 100 at most (`readBackofficeDoctorsAddress` keeps the same bound). */
export const STAFF_DOCTORS_SEARCH_MIN = 2;
export const STAFF_DOCTORS_SEARCH_MAX = 100;

/** The words as the server is asked them: trimmed, one space between them, none while they are too few. */
export function staffDoctorsSearchWords(typed: string): string {
	const words = typed.replace(/\s+/gu, ' ').trim().slice(0, STAFF_DOCTORS_SEARCH_MAX).trim();
	return [...words].length >= STAFF_DOCTORS_SEARCH_MIN ? words : '';
}

// A mobile, a tax number or an email, from its first digit, its «@», or the dot inside «nikos.alex…» before the «@» is typed.
const PRIVATE_WORDS = /[\p{N}@]|[._+]\S/u;

/**
 * 🔴 What a member searched for, split in two: the address takes a name alone. A mobile, a tax number or an email would stay
 * in the browser's history and in the logs of the page's server, so they go along in the page's own state
 * (`App.PageState`), which «back» finds again and a reload forgets.
 */
export function splitStaffDoctorsSearch(q: string): {
	address: string;
	state: { backofficeDoctors: { q: string } };
} {
	const words = q.trim();
	const hidden = PRIVATE_WORDS.test(words);
	return {
		address: hidden ? '' : words,
		state: { backofficeDoctors: { q: hidden ? words : '' } }
	};
}

/** The words the page's state keeps, cut as a search is; `null` for an entry that says nothing of the search. */
export function readStaffDoctorsSearch(state: App.PageState): string | null {
	const q: unknown = state.backofficeDoctors?.q;
	return typeof q === 'string' ? q.trim().slice(0, STAFF_DOCTORS_SEARCH_MAX) : null;
}

const LICENSE_WORDS = {
	marketplace: {
		until: m.backoffice_doctors_marketplace_until,
		ends: m.backoffice_doctors_marketplace_ends,
		ended: m.backoffice_doctors_marketplace_ended,
		starts: m.backoffice_doctors_marketplace_starts,
		revoked: m.backoffice_doctors_marketplace_revoked
	},
	payments: {
		until: m.backoffice_doctors_payments_until,
		ends: m.backoffice_doctors_payments_ends,
		ended: m.backoffice_doctors_payments_ended,
		starts: m.backoffice_doctors_payments_starts,
		revoked: m.backoffice_doctors_payments_revoked
	}
} as const;

/** One licence in a few words: «Marketplace λήγει σε 7 ημέρες», «Πληρωμές έληξαν 3/12», «Marketplace έως 10/1/2027». */
function licenseWord(
	kind: keyof typeof LICENSE_WORDS,
	license: StaffDoctorLicense,
	now: number,
	locale: Locale
): string | null {
	if (!license) return null;
	const words = LICENSE_WORDS[kind];
	const options = { locale };
	switch (license.state) {
		case 'expiring': {
			const when = staffEndsWord(license.endsAt, now, locale);
			return when
				? words.ends({ when }, options)
				: words.until({ date: staffShortLastDay(license.endsAt, now, locale) }, options);
		}
		case 'expired':
			return words.ended({ date: staffShortLastDay(license.endsAt, now, locale) }, options);
		case 'scheduled':
			return words.starts({ date: staffShortDay(license.startsAt, now, locale) }, options);
		case 'revoked':
			return words.revoked({}, options);
		case 'active':
			return words.until({ date: staffShortLastDay(license.endsAt, now, locale) }, options);
	}
}

/** Both licences, only what each doctor has: none ever ⇒ «Χωρίς άδεια». */
function licensesWord(doctor: StaffDoctorRow, now: number, locale: Locale): string {
	const parts = [
		licenseWord('marketplace', doctor.marketplace, now, locale),
		licenseWord('payments', doctor.payments, now, locale)
	].filter((part): part is string => Boolean(part));
	return parts.join(' · ') || m.backoffice_doctors_note_no_license({}, { locale });
}

/** Where the approval stands, for a doctor who does not have it; `null` with one, or when nothing can be said. */
function approvalWord(doctor: StaffDoctorRow, now: number, locale: Locale): string | null {
	const options = { locale };
	switch (doctor.approval) {
		case 'waiting': {
			const date = staffShortDay(doctor.completedAt, now, locale);
			return date
				? m.backoffice_doctors_note_waiting({ date }, options)
				: m.backoffice_doctors_note_waiting_plain({}, options);
		}
		case 'withdrawn':
			return m.backoffice_doctors_note_withdrawn({}, options);
		case 'incomplete':
			return m.backoffice_doctors_note_incomplete({}, options);
		default:
			return null;
	}
}

/** The name, or that none was written yet (a sign-up left in the middle). */
export function staffDoctorName(doctor: Pick<StaffDoctorRow, 'name'>, locale: Locale): string {
	return doctor.name ?? m.backoffice_doctors_no_name({}, { locale });
}

/** «Καρδιολόγος · Αθήνα», only what is known. */
export function staffDoctorPlace(doctor: Pick<StaffDoctorRow, 'specialty' | 'city'>): string {
	return [doctor.specialty, doctor.city].filter(Boolean).join(' · ');
}

/** One row of the list (the shared `PersonRows`): who, what they are and where, and the ONE thing that matters now. */
export type StaffDoctorListRow = {
	id: string;
	name: string;
	/** A name was written: its first letters may stand for a photo. */
	named: boolean;
	photo: string | null;
	lines: string[];
	note: string | null;
};

/**
 * Screen 145: the second line says what the team would act on — a ban first, then an approval that is missing, then the
 * licences; under «Λήγουν» and «Έληξαν» the licences come before the approval, since they are why the row is there.
 */
export function buildStaffDoctorListRow(
	doctor: StaffDoctorRow,
	context: { view: StaffDoctorsView; now: number; locale: Locale }
): StaffDoctorListRow {
	const { view, now, locale } = context;
	const place = staffDoctorPlace(doctor);
	const licensesFirst = view === 'expiring' || view === 'expired';
	const note = doctor.banned
		? m.backoffice_doctors_note_banned({}, { locale })
		: ((licensesFirst ? null : approvalWord(doctor, now, locale)) ??
			licensesWord(doctor, now, locale));
	return {
		id: doctor.doctorId,
		name: staffDoctorName(doctor, locale),
		named: doctor.name !== null,
		photo: doctor.avatarUrl,
		lines: place ? [place] : [],
		note
	};
}

const FILTER_WORDS = {
	all: m.backoffice_doctors_filter_all,
	waiting: m.backoffice_doctors_filter_waiting,
	expiring: m.backoffice_doctors_filter_expiring,
	expired: m.backoffice_doctors_filter_expired,
	banned: m.backoffice_doctors_filter_banned
} as const satisfies Record<StaffDoctorsView, Message>;
const FILTERS = Object.keys(FILTER_WORDS) as StaffDoctorsView[];

/** The pills «Όλοι · Για έγκριση (3) · …»: a count only once the server has said it, and none for nobody. */
export function staffDoctorsTabs(
	counts: StaffDoctorsCounts | null,
	locale: Locale
): { value: StaffDoctorsView; label: string }[] {
	return FILTERS.map((value) => {
		const label = FILTER_WORDS[value]({}, { locale });
		const count = value === 'all' ? 0 : (counts?.[value] ?? 0);
		return {
			value,
			label:
				count > 0
					? m.backoffice_doctors_filter_count(
							{ label, count: staffCount(count, locale) },
							{ locale }
						)
					: label
		};
	});
}

const EMPTY_WORDS = {
	all: m.backoffice_doctors_empty_all,
	waiting: m.backoffice_doctors_empty_waiting,
	expiring: m.backoffice_doctors_empty_expiring,
	expired: m.backoffice_doctors_empty_expired,
	banned: m.backoffice_doctors_empty_banned
} as const satisfies Record<StaffDoctorsView, Message>;

/** What an empty choice says; the words of a search are the caller's to quote. */
export function staffDoctorsEmptyTitle(view: StaffDoctorsView, locale: Locale): string {
	return EMPTY_WORDS[view]({}, { locale });
}

/** A licence that opens something today. */
const inForce = (license: StaffDoctorLicense) =>
	license?.state === 'active' || license?.state === 'expiring';

const APPROVAL_TAGS = {
	waiting: { tone: 'warning', words: m.backoffice_doctor_tag_waiting },
	approved: { tone: 'success', words: m.backoffice_doctor_tag_approved },
	withdrawn: { tone: 'refused', words: m.backoffice_doctor_tag_withdrawn },
	incomplete: { tone: 'muted', words: m.backoffice_doctor_tag_incomplete }
} as const;

/** What the doctor's licences make of the account today: one of the two, both, an ended one, none. */
function licensesTag(doctor: StaffDoctorRow, locale: Locale): StatusPillValue {
	const options = { locale };
	const marketplace = inForce(doctor.marketplace);
	const payments = inForce(doctor.payments);
	if (marketplace && payments)
		return { tone: 'muted', label: m.backoffice_doctor_tag_both({}, options) };
	if (marketplace)
		return { tone: 'muted', label: m.backoffice_doctor_tag_marketplace({}, options) };
	if (payments) return { tone: 'muted', label: m.backoffice_doctor_tag_payments({}, options) };
	const states = [doctor.marketplace?.state, doctor.payments?.state];
	if (states.includes('scheduled'))
		return { tone: 'muted', label: m.backoffice_doctor_tag_scheduled({}, options) };
	if (states.includes('expired'))
		return { tone: 'warning', label: m.backoffice_doctor_tag_expired({}, options) };
	return { tone: 'muted', label: m.backoffice_doctor_tag_no_license({}, options) };
}

// What only the doctor gives: with nothing else missing the sign-up is filled in and waits for the doctor.
const DOCTORS_OWN_PART: readonly StaffRegistrationSection[] = ['CONTACT_EMAIL', 'TERMS'];

/** Screen 150: whether a sign-up that is not finished waits for the doctor alone (the terms, the email's code). */
export function waitsForDoctor(
	card: Pick<StaffDoctorCard, 'approval' | 'registrationMissing'>
): boolean {
	const missing = card.registrationMissing;
	return (
		card.approval === 'incomplete' &&
		missing !== null &&
		missing.length > 0 &&
		missing.every((section) => DOCTORS_OWN_PART.includes(section))
	);
}

/** The tags under the name (screen 146): a ban, where the approval stands, what the licences open. */
export function staffDoctorTags(
	doctor: StaffDoctorCard,
	locale: Locale
): (StatusPillValue & { id: 'ban' | 'approval' | 'licenses' })[] {
	const approval = waitsForDoctor(doctor)
		? { tone: 'warning' as const, words: m.backoffice_registration_waiting }
		: doctor.approval
			? APPROVAL_TAGS[doctor.approval]
			: null;
	return [
		...(doctor.banned
			? [
					{
						id: 'ban' as const,
						tone: 'refused' as const,
						label: m.backoffice_doctor_tag_banned({}, { locale })
					}
				]
			: []),
		...(approval
			? [{ id: 'approval' as const, tone: approval.tone, label: approval.words({}, { locale }) }]
			: []),
		{ id: 'licenses' as const, ...licensesTag(doctor, locale) }
	];
}

/** One line of «Επικοινωνία»: `copy` is what «Αντιγραφή» takes, `null` for what was never given. */
export type StaffDoctorContactRow = {
	id: 'phone' | 'email' | 'notification-email' | 'tax-number';
	label: string;
	value: string | null;
	copy: string | null;
	href: string | null;
};

/** Screen 146 «Επικοινωνία»: the mobile, the email (the one for notifications only when another), the tax number, whole. */
export function staffDoctorContactRows(
	card: StaffDoctorCard,
	locale: Locale
): StaffDoctorContactRow[] {
	const options = { locale };
	const phone = mobilePhoneLine(card.phone);
	const mail = (address: string | null) => (address ? `mailto:${address}` : null);
	const rows: StaffDoctorContactRow[] = [
		{
			id: 'phone',
			label: m.backoffice_doctor_contact_phone({}, options),
			value: phone?.label ?? null,
			copy: phone?.dial ?? null,
			href: phone ? `tel:${phone.dial}` : null
		},
		{
			id: 'email',
			label: m.backoffice_doctor_contact_email({}, options),
			value: card.email,
			copy: card.email,
			href: mail(card.email)
		}
	];
	if (
		card.notificationEmail &&
		card.notificationEmail.toLowerCase() !== card.email?.toLowerCase()
	) {
		rows.push({
			id: 'notification-email',
			label: m.backoffice_doctor_contact_notification_email({}, options),
			value: card.notificationEmail,
			copy: card.notificationEmail,
			href: mail(card.notificationEmail)
		});
	}
	rows.push({
		id: 'tax-number',
		label: m.backoffice_doctor_contact_tax_number({}, options),
		value: card.taxNumber,
		copy: card.taxNumber,
		href: null
	});
	return rows;
}

/** What each code of the readiness means to the team, total over the contract's codes: a new one breaks the build. */
const BLOCKER_WORDS = {
	ONBOARDING_INCOMPLETE: m.backoffice_approval_missing_onboarding,
	DOCTOR_NOTIFICATION_EMAIL_MISSING: m.backoffice_approval_missing_email,
	DOCTOR_NOTIFICATION_EMAIL_UNVERIFIED: m.backoffice_approval_missing_email_check,
	DOCTOR_PHONE_UNVERIFIED: m.backoffice_approval_missing_phone_check,
	DOCTOR_NOT_ADMIN_VERIFIED: m.backoffice_approval_missing_approval,
	MARKETPLACE_LICENSE_INACTIVE: m.backoffice_approval_missing_marketplace,
	PAYMENTS_LICENSE_INACTIVE: m.backoffice_approval_missing_payments,
	PAYMENTS_SETUP_MISSING: m.backoffice_approval_missing_till_setup,
	ESP_MISSING: m.backoffice_approval_missing_provider,
	ESP_UNVERIFIED: m.backoffice_approval_missing_provider_check,
	ERP_ISSUER_MISSING: m.backoffice_approval_missing_business,
	ERP_ISSUER_HQ_MISSING: m.backoffice_approval_missing_seat,
	ERP_SERIES_MISSING: m.backoffice_approval_missing_series,
	ERP_PAYMENT_METHOD_MISSING: m.backoffice_approval_missing_pay_method,
	DEFAULT_ONBOARDING_SERVICE_NOT_CONFIGURED: m.backoffice_approval_missing_catalogue_visit,
	DEFAULT_ONBOARDING_SERVICE_AMBIGUOUS: m.backoffice_approval_missing_catalogue_visits,
	DEFAULT_DOCTOR_SERVICE_MISSING: m.backoffice_approval_missing_visit,
	DEFAULT_DOCTOR_SERVICE_DUPLICATE: m.backoffice_approval_missing_visit_twice,
	DEFAULT_DOCTOR_SERVICE_PRICE_INVALID: m.backoffice_approval_missing_visit_price,
	DEFAULT_DOCTOR_SERVICE_DURATION_INVALID: m.backoffice_approval_missing_visit_duration,
	OFFICE_MISSING: m.backoffice_approval_missing_office,
	OFFICE_PHONE_MISSING: m.backoffice_approval_missing_office_phone,
	OFFICE_ADDRESS_MISSING: m.backoffice_approval_missing_office_address,
	OFFICE_LOCATION_NOT_RESOLVED: m.backoffice_approval_missing_office_place,
	APPOINTMENT_INTENT_MISSING: m.backoffice_approval_missing_intent,
	APPOINTMENTS_DISABLED: m.backoffice_approval_missing_appointments_off,
	NO_ENABLED_AVAILABILITY: m.backoffice_approval_missing_hours,
	CALENDAR_MODE_REQUIRED: m.backoffice_approval_missing_calendar,
	EXTERNAL_CALENDAR_CONNECTION_REQUIRED: m.backoffice_approval_missing_calendar_connect,
	EXTERNAL_CALENDAR_SELECTION_REQUIRED: m.backoffice_approval_missing_calendar_choice,
	EXTERNAL_CALENDAR_SYNC_INACTIVE: m.backoffice_approval_missing_calendar_sync
} as const satisfies Record<StaffDoctorBlockerCode, Message>;

const PART_WORDS = {
	doctorTranslation: m.backoffice_approval_missing_name,
	professional: m.backoffice_approval_missing_specialty,
	professionalTranslation: m.backoffice_approval_missing_specialty_name
} as const satisfies Record<StaffDoctorMissingPart, Message>;

/** One blocker as a sentence for the team; a code of a newer server is named by itself, never hidden. */
export function staffDoctorBlockerLine(
	blocker: Pick<StaffDoctorBlocker, 'code' | 'missing'>,
	locale: Locale
): string {
	const options = { locale };
	if (blocker.code === 'ONBOARDING_INCOMPLETE' && blocker.missing)
		return PART_WORDS[blocker.missing]({}, options);
	return Object.hasOwn(BLOCKER_WORDS, blocker.code)
		? BLOCKER_WORDS[blocker.code]({}, options)
		: m.backoffice_approval_missing_other({ code: blocker.code }, options);
}

const SECTION_WORDS = {
	BASIC_INFO: m.backoffice_approval_missing_basic,
	CONTACT_EMAIL: m.backoffice_approval_missing_email_check,
	PROFESSIONAL: m.backoffice_approval_missing_specialty,
	OFFICE_ADDRESS: m.backoffice_approval_missing_office_address,
	OFFICE_PHONE: m.backoffice_approval_missing_office_phone,
	OFFICE_PAYMENTS: m.backoffice_approval_missing_office_payments,
	SERVICE_PRICING: m.backoffice_approval_missing_visit_price,
	CALENDAR: m.backoffice_approval_missing_calendar,
	LIABILITY: m.backoffice_approval_missing_liability,
	TERMS: m.backoffice_approval_missing_terms,
	ACTIVATION_INTENT: m.backoffice_approval_missing_wishes
} as const satisfies Record<StaffRegistrationSection, Message>;

/** What the sign-up lacks, a sentence for each section; one of a newer server is named by itself, never hidden. */
function registrationLines(
	card: Pick<StaffDoctorCard, 'registrationMissing' | 'notificationEmail'>,
	locale: Locale
): string[] {
	const options = { locale };
	return (card.registrationMissing ?? []).map((section) => {
		if (section === 'CONTACT_EMAIL' && card.notificationEmail === null)
			return m.backoffice_approval_missing_email({}, options);
		return Object.hasOwn(SECTION_WORDS, section)
			? SECTION_WORDS[section]({}, options)
			: m.backoffice_approval_missing_other({ code: section }, options);
	});
}

/** What a missing thing holds back. */
export type StaffDoctorMissingGroupId = 'registration' | 'search' | 'appointments' | 'till';

const GROUP_WORDS = {
	registration: m.backoffice_approval_group_registration,
	search: m.backoffice_approval_group_search,
	appointments: m.backoffice_approval_group_appointments,
	till: m.backoffice_approval_group_till
} as const satisfies Record<StaffDoctorMissingGroupId, Message>;
const GROUPS = Object.keys(GROUP_WORDS) as StaffDoctorMissingGroupId[];

const GROUP_OF = {
	onboardingComplete: 'registration',
	adminVerified: null,
	marketplaceLicensed: 'search',
	publicVisible: 'search',
	schedulingReady: 'appointments',
	paymentsLicensed: 'till',
	paymentsReady: 'till'
} as const satisfies Record<StaffDoctorBlocker['capability'], StaffDoctorMissingGroupId | null>;

/**
 * What the doctor is here for, by the server's own rule (`DoctorActivationPolicy.requiredLicenses`): the till when it was
 * asked for, the search when it (or appointments) was, or when nothing was said — and whatever a licence was ever given for.
 */
export function staffDoctorKinds(
	doctor: Pick<StaffDoctorRow, 'marketplace' | 'payments'>,
	wants: StaffDoctorReadiness['wants']
): { marketplace: boolean; payments: boolean } {
	const payments = wants.payments === true || doctor.payments !== null;
	return {
		payments,
		marketplace:
			wants.marketplace === true ||
			wants.appointments === true ||
			doctor.marketplace !== null ||
			!payments
	};
}

export type StaffDoctorMissingGroup = {
	id: StaffDoctorMissingGroupId;
	title: string;
	lines: string[];
};

/**
 * «Τι λείπει» (screen 146): the sentences of what blocks, under what each holds back — only of what concerns THIS doctor
 * (the till alone never hears of offices on the map, the marketplace alone never of receipts). The approval itself is not
 * in it: it is what the member is deciding. Whoever did not ask for appointments hears that alone, not its consequences.
 * A sign-up whose sections the server names says those, not only that its end was not reached.
 */
export function buildStaffDoctorMissing(
	doctor: Pick<
		StaffDoctorCard,
		'marketplace' | 'payments' | 'readiness' | 'registrationMissing' | 'notificationEmail'
	>,
	locale: Locale
): StaffDoctorMissingGroup[] {
	const { readiness } = doctor;
	if (!readiness) return [];
	const kinds = staffDoctorKinds(doctor, readiness.wants);
	const noAppointments = readiness.blockers.some(
		(blocker) => blocker.code === 'APPOINTMENT_INTENT_MISSING'
	);
	return GROUPS.flatMap((id) => {
		if (id === 'till' && !kinds.payments) return [];
		if ((id === 'search' || id === 'appointments') && !kinds.marketplace) return [];
		const lines = readiness.blockers
			.filter((blocker) => GROUP_OF[blocker.capability] === id)
			.filter(
				(blocker) =>
					id !== 'appointments' || !noAppointments || blocker.code === 'APPOINTMENT_INTENT_MISSING'
			)
			.filter(
				(blocker) =>
					id !== 'registration' ||
					doctor.registrationMissing === null ||
					blocker.code !== 'ONBOARDING_INCOMPLETE' ||
					blocker.missing !== null
			)
			.map((blocker) => staffDoctorBlockerLine(blocker, locale));
		if (id === 'registration') lines.unshift(...registrationLines(doctor, locale));
		return lines.length > 0
			? [{ id, title: GROUP_WORDS[id]({}, { locale }), lines: [...new Set(lines)] }]
			: [];
	});
}

/**
 * What «Έγκριση» will do (the server takes it whatever is missing): what happens at once, and — with something missing —
 * what does not work until it is filled in. A banned account stays hidden with its approval, so nothing is promised now.
 */
export function buildStaffApprovalOutcome(
	doctor: Pick<
		StaffDoctorCard,
		'marketplace' | 'payments' | 'readiness' | 'registrationMissing' | 'notificationEmail' | 'ban'
	>,
	locale: Locale
): { happens: string[]; warnings: string[] } {
	const options = { locale };
	const { readiness } = doctor;
	if (!readiness) {
		return {
			happens: [m.backoffice_approval_dialog_ready({}, options)],
			warnings: [m.backoffice_approval_dialog_missing_unread({}, options)]
		};
	}
	const { wants } = readiness;
	const kinds = staffDoctorKinds(doctor, wants);
	const missing = new Set(buildStaffDoctorMissing(doctor, locale).map((group) => group.id));
	const searchBlocked = missing.has('registration') || missing.has('search');
	const needsMarketplace =
		wants.marketplace === true || wants.appointments === true || wants.payments !== true;
	const announced =
		readiness.onboardingComplete &&
		(!needsMarketplace || readiness.marketplaceLicensed) &&
		(wants.payments !== true || readiness.paymentsLicensed);
	return {
		happens: doctor.ban
			? [m.backoffice_approval_dialog_banned({}, options)]
			: [
					kinds.marketplace && !searchBlocked
						? m.backoffice_approval_dialog_visible({}, options)
						: m.backoffice_approval_dialog_ready({}, options),
					announced
						? m.backoffice_approval_dialog_message_now({}, options)
						: m.backoffice_approval_dialog_message_later({}, options)
				],
		warnings: [
			...(kinds.marketplace && searchBlocked
				? [m.backoffice_approval_dialog_missing_search({}, options)]
				: []),
			...(missing.has('appointments') && wants.appointments === true
				? [m.backoffice_approval_dialog_missing_appointments({}, options)]
				: []),
			...(missing.has('till') ? [m.backoffice_approval_dialog_missing_till({}, options)] : [])
		]
	};
}

/** «Εγκρίθηκε 23/12/2026 · Μάνος Ρήγας», only what is known (a name is never bent into a sentence). */
const signed = (words: string, at: string, byName: string | null) =>
	[[words, at].filter(Boolean).join(' '), byName].filter(Boolean).join(' · ');

/**
 * Whether the approval was given: a sign-up left in the middle may have it too (the server takes it), and stays
 * `incomplete` until it is finished.
 */
export function isStaffDoctorApproved(card: StaffDoctorCard): boolean {
	return (
		card.approval === 'approved' ||
		(card.approval === 'incomplete' && card.readiness?.adminVerified === true)
	);
}

/** The sign-up of a card that is not finished: filled in and waiting for the doctor, and for what; or left in the middle. */
function unfinishedLine(card: StaffDoctorCard, locale: Locale): string {
	const options = { locale };
	if (waitsForDoctor(card)) {
		const terms = card.registrationMissing?.includes('TERMS');
		const email = card.registrationMissing?.includes('CONTACT_EMAIL');
		if (terms && email) return m.backoffice_approval_waits_both({}, options);
		return email
			? m.backoffice_approval_waits_email({}, options)
			: m.backoffice_approval_waits_terms({}, options);
	}
	if (card.registrationMissing?.length === 0) return m.backoffice_approval_waits_end({}, options);
	const date = staffDay(card.registeredAt, locale);
	return date
		? m.backoffice_approval_incomplete({ date }, options)
		: m.backoffice_approval_incomplete_plain({}, options);
}

/** Where the approval stands: the sign-up it waits for, who gave it or took it back and when, and what they wrote. */
export function staffApprovalLines(card: StaffDoctorCard, locale: Locale): string[] {
	const options = { locale };
	const { at, byName, note } = card.approvalInfo;
	const given = isStaffDoctorApproved(card);
	const lines: string[] = [];
	if (card.approval === null) lines.push(m.backoffice_approval_unknown({}, options));
	if (card.approval === 'waiting') {
		const date = staffDay(card.completedAt, locale);
		lines.push(
			date
				? m.backoffice_approval_waiting({ date }, options)
				: m.backoffice_approval_waiting_plain({}, options)
		);
	}
	if (card.approval === 'incomplete') lines.push(unfinishedLine(card, locale));
	const words = given
		? m.backoffice_approval_approved({}, options)
		: card.approval === 'withdrawn'
			? m.backoffice_approval_withdrawn({}, options)
			: null;
	if (words) lines.push(signed(words, staffDay(at, locale), byName));
	if (note) {
		lines.push(
			given
				? m.backoffice_approval_note({ note }, options)
				: m.backoffice_approval_reason({ reason: note }, options)
		);
	}
	return lines;
}

/** «Λογαριασμός» of the card in one line: active since the sign-up, or banned, when and by whom. */
export function staffAccountLine(card: StaffDoctorCard, locale: Locale): string {
	const options = { locale };
	if (card.banned) {
		return signed(
			m.backoffice_ban_banned({}, options),
			staffDay(card.ban?.at ?? null, locale),
			card.ban?.byName ?? null
		);
	}
	const date = staffDay(card.registeredAt, locale);
	return date
		? m.backoffice_ban_active_since({ date }, options)
		: m.backoffice_ban_active({}, options);
}

const FAILURE_WORDS = {
	forbidden: m.backoffice_action_refused,
	'own-account': m.backoffice_action_own_account,
	'team-member': m.backoffice_doctor_failure_team_member,
	'team-admin': m.backoffice_doctor_failure_team_admin,
	conflict: m.backoffice_doctor_failure_conflict,
	missing: m.backoffice_doctor_failure_missing,
	invalid: m.backoffice_doctor_failure_invalid,
	'rate-limited': m.backoffice_doctor_failure_rate_limited,
	unknown: m.backoffice_doctor_failure_unknown
} as const satisfies Record<Exclude<StaffDoctorWriteFailure, 'session'>, Message>;

/** Why a write was refused; `null` for a session that ended (the frame itself goes to the sign-in). */
export function staffDoctorFailureMessage(
	failure: StaffDoctorWriteFailure,
	locale: Locale
): string | null {
	return failure === 'session' ? null : FAILURE_WORDS[failure]({}, { locale });
}
