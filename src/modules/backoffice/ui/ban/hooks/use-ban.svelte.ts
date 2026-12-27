import { createMutation, useQueryClient } from '@tanstack/svelte-query';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	banStaffDoctorAccount,
	readStaffDoctorWriteFailure,
	refreshStaffDoctor,
	unbanStaffDoctorAccount,
	type StaffDoctorWriteFailure
} from '$modules/backoffice/api/doctors';
import { staffDoctorFailureMessage } from '$modules/backoffice/lib/doctors';

/** The server answers 404 to the lifting of a ban that is no longer there: a colleague was first. */
function readBanFailure(error: unknown, lift: boolean): StaffDoctorWriteFailure {
	const refused = readStaffDoctorWriteFailure(error);
	return lift && refused === 'missing' ? 'conflict' : refused;
}

/**
 * Screen 149: the ban of a doctor's account and its lifting, one write at a time. What the window asks is fixed when it
 * opens (`lifting`), so a card read again under it never turns a ban into its opposite; done, the card is read again before
 * the window closes, and refused, the window stays with its words.
 */
export function useBan(input: {
	account: () => { doctorId: string; tenantUserId: string };
	locale: () => SupportedLocale;
}) {
	const client = useQueryClient();
	const toasts = getToastsOptional();
	let open = $state(false);
	let lifting = $state(false);
	// Known at the press itself: the library tells that a write is on its way a moment later.
	let sending = false;

	const write = createMutation<void, unknown, { lift: boolean; reason: string }>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ lift, reason }) =>
			lift
				? unbanStaffDoctorAccount(input.account().tenantUserId, reason)
				: banStaffDoctorAccount(input.account().tenantUserId, reason),
		onSuccess: async (_, { lift }) => {
			await refreshStaffDoctor(client, input.account().doctorId);
			open = false;
			toasts?.show({
				message: lift
					? m.backoffice_ban_lifted_toast({}, { locale: input.locale() })
					: m.backoffice_ban_banned_toast({}, { locale: input.locale() })
			});
		},
		onError: (error, { lift }) => {
			const refused = readBanFailure(error, lift);
			if (refused === 'conflict' || refused === 'missing') {
				void refreshStaffDoctor(client, input.account().doctorId);
			}
		},
		onSettled: () => {
			sending = false;
		}
	}));

	return {
		get open() {
			return open;
		},
		/** The window asks for the lifting, not for the ban. */
		get lifting() {
			return lifting;
		},
		get pending() {
			return write.isPending;
		},
		/** Why the last press did not go through, in words (`null`: it did, or there was none). */
		get failure() {
			return write.error
				? staffDoctorFailureMessage(readBanFailure(write.error, lifting), input.locale())
				: null;
		},
		ask(lift: boolean) {
			write.reset();
			lifting = lift;
			open = true;
		},
		/** The window closes; never under a write on its way. */
		dismiss() {
			if (!sending) open = false;
		},
		confirm(reason: string) {
			if (sending) return;
			sending = true;
			write.mutate({ lift: lifting, reason: reason.trim() });
		}
	};
}

export type Ban = ReturnType<typeof useBan>;
