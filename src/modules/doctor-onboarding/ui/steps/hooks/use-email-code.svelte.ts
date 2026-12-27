import { createMutation } from '@tanstack/svelte-query';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import {
	readDoctorOnboardingFailure,
	sendDoctorOnboardingEmailCode
} from '$modules/doctor-onboarding/api/progress';
import type { DoctorOnboardingStepController } from './use-step.svelte';

/**
 * The code of the contact email on file (record §6.4), from its own page and (wave 7.2, screen 150) from the overview of a
 * sign-up the team filled in: one write, in the page's language (D-W3-39).
 */
export function useEmailCode(
	controller: DoctorOnboardingStepController,
	locale: () => SupportedLocale
) {
	const sender = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: () => sendDoctorOnboardingEmailCode(locale())
	}));

	return {
		get sending() {
			return sender.isPending;
		},
		/** `null` once the code left; else why it did not, in words — none for a session that ended, which the site says. */
		async send(): Promise<string | null> {
			try {
				await sender.mutateAsync();
				return null;
			} catch (error) {
				const reason = readDoctorOnboardingFailure(error);
				if (reason === 'session') {
					controller.session?.expire({});
					return '';
				}
				return reason === 'rate-limited'
					? m.auth_otp_errors_rate_limited({}, { locale: locale() })
					: m.doctor_onboarding_contact_email_send_failed({}, { locale: locale() });
			}
		}
	};
}
