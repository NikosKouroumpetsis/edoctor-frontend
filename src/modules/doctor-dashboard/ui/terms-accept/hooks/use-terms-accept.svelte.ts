import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	acceptDoctorTerms,
	doctorAccountQuery,
	readDoctorAccountFailure
} from '$modules/doctor-dashboard/api/account';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	doctorAccountFailureText,
	doctorTermsAcceptable
} from '$modules/doctor-dashboard/lib/account';

/**
 * Wave 5.3 · screen 94 (U-240.1, D-W53-108.7, D-W53-107.4 / 107.5): «Αποδέχομαι» at the end of the doctors' terms.
 * - Read only for a doctor of the dashboard (U-183.5: the account's read is the licence's; 🔴 U-247.1 · D-W61-19: the
 *   till's licence alone too), in the browser; shown only for the version in force not accepted yet, on its own text
 *   (never the announced one, Ε-Β19-4).
 * - The press: `POST /doctor/profile/terms/accept` with that version ⇒ the account as the server keeps it, «Αποθηκεύτηκε.»
 *   and back to «Λογαριασμός γιατρού». A version that moved on (400) reads the account again and says so; a `401` ends
 *   the session.
 */
export function useDoctorTermsAccept(options: {
	locale: () => SupportedLocale;
	shownVersion: () => string | null;
	accountHref: () => string;
}) {
	const client = useQueryClient();
	const standing = getDoctorStandingOptional();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const messages = () => ({ locale: options.locale() });

	const read = createQuery(() => ({
		...doctorAccountQuery(),
		enabled: browser && (standing?.canEnterDoctorMode ?? false)
	}));
	const terms = $derived(read.data?.terms ?? null);
	const shown = $derived(terms !== null && doctorTermsAcceptable(terms, options.shownVersion()));
	let failure = $state<string | null>(null);

	const writer = createMutation<void, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: async (version) => {
			const answer = await acceptDoctorTerms(version);
			if (answer) client.setQueryData(doctorDashboardQueryKeys.accountView(), answer);
		}
	}));

	return {
		/** «Αποδέχομαι» belongs at the end of this text. */
		get shown() {
			return shown;
		},
		get busy() {
			return writer.isPending;
		},
		get failure() {
			return failure;
		},
		/** ONE press, ONE write, of the version in force the account names. */
		async accept() {
			const version = terms?.version;
			if (!shown || !version || writer.isPending) return;
			failure = null;
			try {
				await writer.mutateAsync(version);
			} catch (error) {
				const reason = readDoctorAccountFailure(error, 'terms');
				void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.account() });
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				failure = doctorAccountFailureText(reason, options.locale());
				return;
			}
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.account() });
			toasts?.show({ message: m.doctor_photos_saved({}, messages()) });
			// The hub's own address, already resolved in the page's language by the screen.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			await goto(options.accountHref());
		}
	};
}

export type DoctorTermsAccept = ReturnType<typeof useDoctorTermsAccept>;
