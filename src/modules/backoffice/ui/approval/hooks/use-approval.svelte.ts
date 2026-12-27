import { createMutation, useQueryClient } from '@tanstack/svelte-query';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	approveStaffDoctor,
	readStaffDoctorWriteFailure,
	refreshStaffDoctor,
	withdrawStaffDoctorApproval
} from '$modules/backoffice/api/doctors';
import { staffDoctorFailureMessage } from '$modules/backoffice/lib/doctors';
import type { ApprovalQuestion } from '../types';

/**
 * Screen 146 «Έγκριση»: the one question open and its one write. A press while a write is on its way does nothing; done, the
 * card is read again BEFORE the window closes, so the page never shows the button it just pressed; refused, the window stays
 * with its words and the card is read again under it when it may no longer be so (a 403 is also a doctor deleted meanwhile).
 */
export function useApproval(input: {
	doctorId: () => string;
	locale: () => SupportedLocale;
	onDone: () => void;
}) {
	const client = useQueryClient();
	const toasts = getToastsOptional();
	let question = $state<ApprovalQuestion | null>(null);
	// Known at the press itself: the library tells that a write is on its way a moment later.
	let sending = false;

	const write = createMutation<void, unknown, { question: ApprovalQuestion; words: string }>(
		() => ({
			networkMode: 'always' as const,
			mutationFn: (press) =>
				press.question === 'approve'
					? approveStaffDoctor(input.doctorId(), press.words)
					: withdrawStaffDoctorApproval(input.doctorId(), press.words),
			onSuccess: async (_, press) => {
				await refreshStaffDoctor(client, input.doctorId());
				question = null;
				toasts?.show({
					message:
						press.question === 'approve'
							? m.backoffice_approval_approved_toast({}, { locale: input.locale() })
							: m.backoffice_approval_withdrawn_toast({}, { locale: input.locale() })
				});
				input.onDone();
			},
			onError: (error) => {
				const refused = readStaffDoctorWriteFailure(error);
				if (refused === 'conflict' || refused === 'missing' || refused === 'forbidden') {
					void refreshStaffDoctor(client, input.doctorId());
				}
			},
			onSettled: () => {
				sending = false;
			}
		})
	);

	return {
		get question() {
			return question;
		},
		get pending() {
			return write.isPending;
		},
		/** Why the last press did not go through, in words (`null`: it did, or there was none). */
		get failure() {
			return write.error
				? staffDoctorFailureMessage(readStaffDoctorWriteFailure(write.error), input.locale())
				: null;
		},
		ask(next: ApprovalQuestion) {
			write.reset();
			question = next;
		},
		/** The window closes; never under a write on its way. */
		dismiss() {
			if (!sending) question = null;
		},
		confirm(words: string) {
			if (sending || !question) return;
			sending = true;
			write.mutate({ question, words: words.trim() });
		}
	};
}

export type Approval = ReturnType<typeof useApproval>;
