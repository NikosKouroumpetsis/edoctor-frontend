import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	readDoctorDescriptionFailure,
	writeDoctorDescription
} from '$modules/doctor-dashboard/api/description';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	doctorMyProfileQuery,
	doctorMyProfileTextQuery,
	type DoctorDescriptionReader,
	type DoctorProfileTextFacts
} from '$modules/doctor-dashboard/api/profile';
import { DOCTOR_DESCRIPTION_MAX_LENGTH } from '$modules/doctor-dashboard/config';
import { readDescriptionText, toDescriptionText } from '$modules/doctor-dashboard/lib/description';
import type { DoctorDescriptionState } from '../types';

/**
 * Wave 7.2 · screen 151 (U-207.2): the description the eDoctor team writes. The field opens with the page's own paragraphs
 * (the read of screen 79), and a read that comes back later never writes over what was typed. ONE press, ONE write; a
 * refusal keeps every word, and saving what already stands writes nothing.
 */
export function useDoctorDescription(options: {
	locale: () => SupportedLocale;
	read: () => DoctorDescriptionReader;
	onClose: () => void;
	onSaved: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const words = () => ({ locale: options.locale() });

	const page = createQuery(() => ({
		...doctorMyProfileTextQuery(options.read()),
		enabled: browser
	}));
	// The name of «Το προφίλ μου», the list's own read: a page with no Greek text yet is made under it.
	const overview = createQuery(() => ({
		...doctorMyProfileQuery(options.locale()),
		refetchOnMount: false,
		enabled: browser
	}));
	const answer = $derived({ data: page.data, isError: page.isError });
	const fullName = $derived(
		answer.data?.fullName ?? overview.data?.sections.about.fullName ?? null
	);

	let typed = $state<string | null>(null);
	let failure = $state<string | null>(null);
	let saving = $state(false);
	const stands = $derived(answer.data?.paragraphs ?? []);
	const text = $derived(typed ?? toDescriptionText(stands));
	const paragraphs = $derived(readDescriptionText(text));

	const writer = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: writeDoctorDescription
	}));

	return {
		get state(): DoctorDescriptionState {
			if (answer.data !== undefined) return 'ready';
			return answer.isError ? 'failed' : 'loading';
		},
		get text() {
			return text;
		},
		/** What was typed as the public page will draw it. */
		get preview() {
			return toDescriptionText(paragraphs);
		},
		get complete() {
			return text.length <= DOCTOR_DESCRIPTION_MAX_LENGTH;
		},
		get saving() {
			return saving;
		},
		get failure() {
			return failure;
		},
		type(next: string) {
			typed = next.slice(0, DOCTOR_DESCRIPTION_MAX_LENGTH);
			failure = null;
		},
		async save() {
			if (saving) return;
			if (typed === null || toDescriptionText(paragraphs) === toDescriptionText(stands)) {
				options.onClose();
				return;
			}
			const written = [...paragraphs];
			saving = true;
			failure = null;
			try {
				await writer.mutateAsync({ paragraphs: written, fullName });
				client.setQueryData<DoctorProfileTextFacts>(
					doctorDashboardQueryKeys.profileText(),
					(old) => old && { ...old, paragraphs: written }
				);
				toasts?.show({ message: m.doctor_photos_saved({}, words()) });
				options.onSaved();
			} catch (error) {
				const reason = readDoctorDescriptionFailure(error);
				if (reason === 'session') session?.expire({});
				else if (reason === 'refused') failure = m.relatives_failure_invalid({}, words());
				else if (reason === 'rate-limited') {
					failure = m.doctor_reason_rate_limited({}, words());
				} else failure = m.doctor_my_specializations_error_failed({}, words());
			} finally {
				saving = false;
			}
		},
		retry() {
			void page.refetch();
		}
	};
}

export type DoctorDescription = ReturnType<typeof useDoctorDescription>;
