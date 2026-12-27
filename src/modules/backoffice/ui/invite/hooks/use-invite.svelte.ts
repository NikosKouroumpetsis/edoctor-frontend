import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { m } from '$paraglide/messages.js';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffRole } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	inviteStaffMember,
	keepStaffInvitation,
	readStaffTeamFailure,
	rereadStaffTeam,
	staffTeamQuery
} from '$modules/backoffice/api/team';
import { staffInviteEmailProblem, staffTeamFailureWords } from '$modules/backoffice/lib/team';

export type StaffInviteField = 'firstName' | 'lastName' | 'email';

/**
 * Screen 142 «Νέο μέλος»: the four things an invitation takes, the page's own checks before any request (a name, an
 * address that is nobody's yet in the team), and ONE press, ONE request. A refusal keeps every word: an address with an
 * account already, or a banned one, is said under its field, anything else over the button.
 */
export function useStaffInvite(options: {
	locale: () => SupportedLocale;
	onSent: (invitationId: string) => void;
}) {
	const client = useQueryClient();
	const toasts = getToastsOptional();
	const words = () => ({ locale: options.locale() });
	const team = createQuery(() => ({ ...staffTeamQuery(), enabled: browser }));

	const fields = $state<Record<StaffInviteField, string>>({
		firstName: '',
		lastName: '',
		email: ''
	});
	let role = $state<StaffRole>('SUPPORT');
	let errors = $state<Partial<Record<StaffInviteField, string>>>({});
	let failure = $state<string | null>(null);
	let sending = $state(false);

	function check(): boolean {
		const found: Partial<Record<StaffInviteField, string>> = {};
		if (!fields.firstName.trim()) {
			found.firstName = m.backoffice_invite_first_name_required({}, words());
		}
		if (!fields.lastName.trim()) {
			found.lastName = m.backoffice_invite_last_name_required({}, words());
		}
		const email = staffInviteEmailProblem(
			fields.email,
			team.data ?? null,
			readServerNow(),
			options.locale()
		);
		if (email) found.email = email;
		errors = found;
		return Object.keys(found).length === 0;
	}

	return {
		fields,
		get role() {
			return role;
		},
		set role(next: StaffRole) {
			role = next;
		},
		get errors() {
			return errors;
		},
		get failure() {
			return failure;
		},
		get sending() {
			return sending;
		},
		type(field: StaffInviteField, value: string) {
			fields[field] = value;
			if (errors[field]) errors = { ...errors, [field]: undefined };
		},
		/** `false` when something is missing or was refused: the page takes the person to the first field marked. */
		async send(): Promise<boolean> {
			if (sending) return true;
			failure = null;
			if (!check()) return false;
			sending = true;
			try {
				const invitation = await inviteStaffMember({ ...fields, role });
				keepStaffInvitation(client, invitation);
				toasts?.show({ message: m.backoffice_invite_sent({}, words()) });
				options.onSent(invitation.invitationId);
				void rereadStaffTeam(client);
				return true;
			} catch (error) {
				const reason = readStaffTeamFailure(error);
				const message = staffTeamFailureWords(reason, options.locale());
				if ((reason === 'taken' || reason === 'banned-email') && message) {
					errors = { ...errors, email: message };
					return false;
				}
				failure = message;
				return true;
			} finally {
				sending = false;
			}
		}
	};
}

export type StaffInvite = ReturnType<typeof useStaffInvite>;
