import { createMutation, createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { renameDoctor } from '$modules/doctor-onboarding/api/corrections';
import {
	doctorOnboardingProgressQuery,
	readDoctorOnboardingFailure,
	saveDoctorOnboardingStep
} from '$modules/doctor-onboarding/api/progress';
import { toDoctorLicenseInput } from '$modules/doctor-onboarding/lib/payload';
import {
	isValidDoctorName,
	isValidLicenseDate,
	isValidLicenseNumber
} from '$modules/doctor-onboarding/lib/validation';
import {
	readDoctorBasicValues,
	readDoctorProfessionalValues
} from '$modules/doctor-onboarding/lib/values';
import type {
	DoctorOnboardingDraftFields,
	DoctorOnboardingEdits
} from '$modules/doctor-onboarding/types';
import type { DoctorCorrectionKind, DoctorCorrectionState } from '../types';

/**
 * Wave 7.2 · screen 151 (U-207.1, U-209.2): what the first licence locked for the doctor, corrected by the eDoctor team — the
 * name, the specialty, the practice licence. The fields open with the sign-up's own facts (`GET /doctor/onboarding`), the
 * rules are the sign-up's (`lib/validation`), and a read that comes back later never writes over what was typed. ONE press,
 * ONE write; a refusal keeps every word, and saving what already stands writes nothing.
 */
export function useDoctorCorrection(options: {
	locale: () => SupportedLocale;
	kind: () => DoctorCorrectionKind;
	onClose: () => void;
	onSaved: () => void;
}) {
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const words = () => ({ locale: options.locale() });
	const read = createQuery(() => ({ ...doctorOnboardingProgressQuery(), enabled: browser }));
	const answer = $derived({ data: read.data, isError: read.isError });

	const edits = $state<DoctorOnboardingEdits>({});
	let failure = $state<string | null>(null);
	let saving = $state(false);
	const saved = $derived(readValues({}));
	const values = $derived(readValues(edits));

	function readValues(over: DoctorOnboardingEdits) {
		const { firstName, lastName } = readDoctorBasicValues(over, answer.data);
		return { firstName, lastName, ...readDoctorProfessionalValues(over, answer.data) };
	}

	const complete = $derived.by(() => {
		switch (options.kind()) {
			case 'name':
				return isValidDoctorName(values.firstName) && isValidDoctorName(values.lastName);
			case 'profession':
				return values.professionalId !== null;
			case 'licence':
				return (
					isValidLicenseNumber(values.licenseNumber) &&
					isValidLicenseDate(values.licenseObtainedDate, Date.now())
				);
		}
	});
	const changed = $derived.by(() => {
		const same = (field: keyof typeof values) =>
			(values[field] ?? '').trim() === (saved[field] ?? '').trim();
		switch (options.kind()) {
			case 'name':
				return !same('firstName') || !same('lastName');
			case 'profession':
				return !same('professionalId');
			case 'licence':
				return !same('licenseNumber') || !same('licenseObtainedDate');
		}
	});

	const writer = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: async (kind: DoctorCorrectionKind): Promise<void> => {
			if (kind === 'name') {
				await renameDoctor({
					firstName: values.firstName.trim(),
					lastName: values.lastName.trim()
				});
			} else if (kind === 'profession') {
				const professionalId = values.professionalId ?? '';
				await saveDoctorOnboardingStep({ kind: 'professional', professionalId });
			} else {
				await saveDoctorOnboardingStep({ kind: 'license', input: toDoctorLicenseInput(values) });
			}
		}
	}));

	/** Why it was not saved, in the profile's own words; `null` for a session that ended, which the frame says. */
	function failureText(error: unknown): string | null {
		const reason = readDoctorOnboardingFailure(error);
		if (reason === 'session') return null;
		if (reason === 'invalid') return m.relatives_failure_invalid({}, words());
		if (reason === 'rate-limited') return m.doctor_reason_rate_limited({}, words());
		return m.doctor_my_specializations_error_failed({}, words());
	}

	return {
		get state(): DoctorCorrectionState {
			if (answer.data !== undefined) return 'ready';
			return answer.isError ? 'failed' : 'loading';
		},
		get signedIn() {
			return session?.isMember ?? false;
		},
		get values() {
			return values;
		},
		get complete() {
			return complete;
		},
		get changed() {
			return changed;
		},
		get saving() {
			return saving;
		},
		get failure() {
			return failure;
		},
		rename(
			patch: Partial<Pick<DoctorOnboardingDraftFields['basicInfo'], 'firstName' | 'lastName'>>
		) {
			edits.basicInfo = { ...edits.basicInfo, ...patch };
			failure = null;
		},
		change(patch: Partial<DoctorOnboardingDraftFields['professional']>) {
			edits.professional = { ...edits.professional, ...patch };
			failure = null;
		},
		async save() {
			if (saving || !complete) return;
			if (!changed) {
				options.onClose();
				return;
			}
			saving = true;
			failure = null;
			try {
				await writer.mutateAsync(options.kind());
				toasts?.show({ message: m.doctor_photos_saved({}, words()) });
				options.onSaved();
			} catch (error) {
				failure = failureText(error);
				if (failure === null) session?.expire({});
			} finally {
				saving = false;
			}
		},
		retry() {
			void read.refetch();
		}
	};
}

export type DoctorCorrection = ReturnType<typeof useDoctorCorrection>;
