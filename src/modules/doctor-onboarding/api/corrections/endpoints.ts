import type { ApiRequestBody } from '$shared/lib/api-client';
import { httpSessionPatch, httpSessionPost } from '$shared/lib/http';

/** The doctor's name as the account and the public page write it, in Greek (U-207.3). */
export type DoctorRename = { firstName: string; lastName: string };

const GREEK_PAGE = '/doctor/profile/translations/el';

/**
 * Wave 7.2 · screen 151 (U-207.1): the eDoctor team corrects a doctor's name. The one write only the team may send: the
 * account, the public page with its address and the words of the photos change together. A doctor whose page has no Greek
 * text yet (signed up in English) gets it from the sign-up's own write of the name.
 */
export async function renameDoctor({ firstName, lastName }: DoctorRename): Promise<void> {
	const page = await httpSessionPatch<unknown>(GREEK_PAGE, { body: { firstName, lastName } });
	if (page) return;
	const body: ApiRequestBody<'saveDoctorOnboardingBasicInfo'> = {
		firstName,
		lastName,
		language: 'el'
	};
	await httpSessionPost<unknown>('/doctor/onboarding/basic-info', { body });
}
