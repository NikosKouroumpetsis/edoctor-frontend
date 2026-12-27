import { createMutation, useQueryClient } from '@tanstack/svelte-query';
import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { appointmentDayTime } from '$shared/lib/appointment-when';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { doctorOnboardingQueryKeys } from '$modules/doctor-onboarding/api/keys';
import {
	handOverDoctorOnboarding,
	readDoctorOnboardingFailure,
	readDoctorOnboardingRetryAt
} from '$modules/doctor-onboarding/api/progress';

/**
 * Wave 7.2 · screen 150: «Αποστολή στον γιατρό» — one press, one write. The server ends the sign-up, or writes to the doctor
 * for the part that is the doctor's own; the progress is read again before the page moves on. A second press within ten
 * minutes says when the next email may leave; one more section missing reads the progress, so its own step opens.
 */
export function useHandOver(locale: () => SupportedLocale) {
	const client = useQueryClient();
	let pressed = false;
	let sent = $state(false);
	let failure = $state<string | null>(null);

	const writer = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: () => handOverDoctorOnboarding()
	}));

	function failureText(error: unknown): string {
		const options = { locale: locale() };
		const retryAt = readDoctorOnboardingRetryAt(error);
		if (retryAt) {
			const time = appointmentDayTime(retryAt, locale(), PLATFORM_TIME_ZONE)?.time ?? '';
			return m.backoffice_registration_already_sent({ time }, options);
		}
		const reason = readDoctorOnboardingFailure(error);
		if (reason === 'incomplete') return m.backoffice_registration_incomplete({}, options);
		if (reason === 'email-send-failed') return m.backoffice_registration_send_failed({}, options);
		if (reason === 'rate-limited') return m.booking_details_errors_rate_limited({}, options);
		return m.doctor_onboarding_frame_save_error({}, options);
	}

	return {
		/** The server took it: whatever the sign-up became is this page's own doing. */
		get sent() {
			return sent;
		},
		get sending() {
			return writer.isPending;
		},
		get failure() {
			return failure;
		},
		async send(): Promise<boolean> {
			if (pressed) return false;
			pressed = true;
			failure = null;
			try {
				const answer = await writer.mutateAsync();
				if (!answer) {
					failure = m.doctor_onboarding_frame_save_error({}, { locale: locale() });
					return false;
				}
				sent = true;
				await client.invalidateQueries({ queryKey: doctorOnboardingQueryKeys.progress() });
				return true;
			} catch (error) {
				failure = failureText(error);
				if (readDoctorOnboardingFailure(error) === 'incomplete') {
					await client.invalidateQueries({ queryKey: doctorOnboardingQueryKeys.progress() });
				}
				return false;
			} finally {
				pressed = false;
			}
		}
	};
}
