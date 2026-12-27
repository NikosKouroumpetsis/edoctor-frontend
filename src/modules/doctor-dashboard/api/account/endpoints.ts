import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';
import {
	httpSessionDelete,
	httpSessionGet,
	httpSessionPost,
	httpSessionPut
} from '$shared/lib/http';
import { mapDoctorAccount, mapDoctorLicences, toDoctorLiabilityBody } from './map';
import type {
	DoctorAccountFacts,
	DoctorActivationIntentFacts,
	DoctorLiabilityContractUpload,
	DoctorLiabilityInput,
	DoctorLicenceFacts
} from './types';

const ACCOUNT = '/doctor/profile/account';
const LICENCES = '/doctor/me/licences';
const CONTRACT = '/doctor/profile/liability/contract';
const TERMS_ACCEPT = '/doctor/profile/terms/accept';
const EMAIL = '/doctor/onboarding/notification-email';
const LIABILITY = '/doctor/onboarding/liability';
const ACTIVATION_INTENT = '/doctor/onboarding/activation-intent';

/** 🔴 D-W53-106.1: the session's own licences, newest start first (`no-store`, with the cookies); `null` for no list. */
export async function getDoctorLicences(
	signal?: AbortSignal
): Promise<DoctorLicenceFacts[] | null> {
	return mapDoctorLicences(
		await httpSessionGet<ApiResponseData<'listDoctorLicences', 200>>(LICENCES, { signal })
	);
}

/** 🔴 D-W53-107.2: the session's own account as FACTS — never a `tenantUserId` (that is the backoffice's). */
export async function getDoctorAccount(signal?: AbortSignal): Promise<DoctorAccountFacts | null> {
	return mapDoctorAccount(
		await httpSessionGet<ApiResponseData<'getDoctorAccount', 200>>(ACCOUNT, { signal })
	);
}

/**
 * 🔴 D-W53-106.2 / 108.5: a code to a new contact email — over a verified one the new address only waits for its code and
 * every email keeps going to the old one (`w53-b9` §Β.5). With no address it is «Αποστολή ξανά» (`{}`): to the address
 * that waits, else the stored one. 🔴 D-W3-39: `?lang=` the page's, so the email is written in it.
 */
export async function sendDoctorContactEmailCode(
	lang: string,
	notificationEmail?: string
): Promise<boolean> {
	const body: ApiRequestBody<'sendDoctorOnboardingNotificationEmailCode'> = notificationEmail
		? { notificationEmail }
		: {};
	const answer = await httpSessionPost<ApiResponseData<
		'sendDoctorOnboardingNotificationEmailCode',
		200
	> | null>(`${EMAIL}/verification-code`, { params: { lang }, body });
	return answer?.success === true;
}

/**
 * Wave 7.2 · screen 151 (`api-contract.md` §Η.3): the eDoctor team writes a doctor's contact email, with no code — the server
 * sends that to the doctor, who alone confirms it.
 */
export async function writeDoctorContactEmail(notificationEmail: string): Promise<void> {
	const body: ApiRequestBody<'setDoctorOnboardingNotificationEmail'> = { notificationEmail };
	await httpSessionPut<unknown>(EMAIL, { body });
}

/**
 * 🔴 D-W53-107.12: the code ALONE (`{ code }`) — for the address that waits, else the stored one; the page knows only the
 * masks (U-169), so the code is all it sends, on the first visit as after a return. Its answer is the registration's
 * progress, which the page does not read: the account is read again.
 */
export async function verifyDoctorContactEmail(code: string): Promise<void> {
	const body: ApiRequestBody<'verifyDoctorOnboardingNotificationEmail'> = { code };
	await httpSessionPost<unknown>(`${EMAIL}/verify`, { body });
}

/** 🔴 D-W53-107.8 Π3: «Άκυρο» of a change — the address that waits and its code go; the verified one stays. */
export async function cancelDoctorContactEmail(): Promise<void> {
	await httpSessionDelete<unknown>(`${EMAIL}/pending`);
}

/** 🔴 D-W53-108.6: «Αποθήκευση» of the insurance (the sign-up's own write, after the licence too, U-240.1). */
export async function saveDoctorLiability(input: DoctorLiabilityInput): Promise<void> {
	await httpSessionPost<unknown>(LIABILITY, { body: toDoctorLiabilityBody(input) });
}

/**
 * 🔴 D-W53-106.4: the contract in place of the one before (one per doctor) — the PDF as a `data:` text inside the JSON and
 * the name it is shown under; nothing names a doctor. The account as the server now keeps it.
 */
export async function replaceDoctorLiabilityContract(
	upload: DoctorLiabilityContractUpload
): Promise<DoctorAccountFacts | null> {
	const body: ApiRequestBody<'replaceDoctorLiabilityContract'> = {
		file: upload.file,
		fileName: upload.fileName
	};
	return mapDoctorAccount(
		await httpSessionPut<ApiResponseData<'replaceDoctorLiabilityContract', 200>>(CONTRACT, {
			body
		})
	);
}

/** 🔴 D-W53-106.4: «Αφαίρεση» of the contract; the account as the server now keeps it. */
export async function removeDoctorLiabilityContract(): Promise<DoctorAccountFacts | null> {
	return mapDoctorAccount(
		await httpSessionDelete<ApiResponseData<'removeDoctorLiabilityContract', 200>>(CONTRACT)
	);
}

/**
 * 🔴 D-W53-107.5: «Αποδέχομαι» of the doctor terms — only the version in force, by the doctor alone; the account as the
 * server now keeps it.
 */
export async function acceptDoctorTerms(
	versionInForce: string
): Promise<DoctorAccountFacts | null> {
	const body: ApiRequestBody<'acceptDoctorTerms'> = {
		documentCode: 'DOCTOR_MARKETPLACE_TERMS',
		version: versionInForce
	};
	return mapDoctorAccount(
		await httpSessionPost<ApiResponseData<'acceptDoctorTerms', 200>>(TERMS_ACCEPT, { body })
	);
}

/**
 * 🔴 D-W53-108.11 (a correction of 108.4): «Θέλω να ενεργοποιηθεί» of «Ταμείο και αποδείξεις» writes the registration's
 * «Πρόσβαση» (`POST onboarding/activation-intent`) — `wantsPayments: true`, the other two as the account reads them (none
 * written ⇒ `true`: the doctor of screen 94 holds a licence of the marketplace). The server keeps the wish where the page
 * reads it (`activationIntent`) and puts the doctor on the team's list. Never `payments-interest` (the registration's).
 */
export async function askDoctorPayments(
	current: DoctorActivationIntentFacts | null
): Promise<void> {
	const body: ApiRequestBody<'saveDoctorOnboardingActivationIntent'> = {
		wantsMarketplace: current?.wantsMarketplace ?? true,
		wantsAppointments: current?.wantsAppointments ?? true,
		wantsPayments: true
	};
	await httpSessionPost<unknown>(ACTIVATION_INTENT, { body });
}

/**
 * 🔴 D-W61-4X (`sw.js:923`): «Θέλω να ενεργοποιηθεί» of «Προφίλ στην αναζήτηση» or «Online ραντεβού» — a doctor who holds
 * only the till: that one `true`, the other as the account reads it (none written ⇒ `false`), the till as read (none ⇒
 * `true`: the doctor holds it). The same `POST onboarding/activation-intent` as the till's.
 */
export async function askDoctorMarketplace(
	current: DoctorActivationIntentFacts | null,
	service: 'search' | 'appointments'
): Promise<void> {
	const body: ApiRequestBody<'saveDoctorOnboardingActivationIntent'> = {
		wantsMarketplace: service === 'search' || current?.wantsMarketplace === true,
		wantsAppointments: service === 'appointments' || current?.wantsAppointments === true,
		wantsPayments: current?.wantsPayments ?? true
	};
	await httpSessionPost<unknown>(ACTIVATION_INTENT, { body });
}
