import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffRole } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	changeStaffMemberRole,
	keepStaffMember,
	readStaffTeamFailure,
	rereadStaffTeam,
	staffMemberQuery
} from '$modules/backoffice/api/team';
import {
	isStaffReason,
	STAFF_REASON_MAX_LENGTH,
	staffTeamFailureWords
} from '$modules/backoffice/lib/team';
import type { StaffRoleState } from '../types';

/**
 * Screen 142 «Ρόλος»: the member the address names, the role chosen (the member's own until another is) and the reason
 * the history keeps. ONE press, ONE request; whatever is refused leaves the choice and the words, and one that changed
 * meanwhile shows the role the server holds now.
 */
export function useStaffRoleChange(options: {
	locale: () => SupportedLocale;
	tenantUserId: () => string;
	onSaved: () => void;
}) {
	const client = useQueryClient();
	const toasts = getToastsOptional();
	const words = () => ({ locale: options.locale() });
	const member = createQuery(() => ({
		...staffMemberQuery(options.tenantUserId()),
		enabled: browser
	}));
	const read = $derived({ data: member.data, error: member.error, isError: member.isError });
	const refusal = $derived(read.isError ? readStaffTeamFailure(read.error) : null);
	const view = $derived.by((): StaffRoleState => {
		if (refusal === 'gone' || refusal === 'invalid') return 'missing';
		if (refusal === 'forbidden') return 'denied';
		if (read.data) return read.data.isMe ? 'self' : 'form';
		return read.isError && refusal !== 'session' ? 'failed' : 'loading';
	});

	let chosen = $state<StaffRole | null>(null);
	let reason = $state('');
	let checked = $state(false);
	let failure = $state<string | null>(null);
	let saving = $state(false);
	const role = $derived(chosen ?? read.data?.role ?? null);
	const same = $derived(role === null || role === (read.data?.role ?? null));

	return {
		get view() {
			return view;
		},
		get member() {
			return read.data ?? null;
		},
		get role() {
			return role;
		},
		get reason() {
			return reason;
		},
		/** Said under the choice once «Αποθήκευση» was pressed with the role the member already has. */
		get roleError() {
			return checked && same ? m.backoffice_role_same({}, words()) : null;
		},
		get reasonError() {
			return checked && !isStaffReason(reason)
				? m.backoffice_team_reason_required({}, words())
				: null;
		},
		get failure() {
			return failure;
		},
		get saving() {
			return saving;
		},
		choose(next: StaffRole) {
			chosen = next;
		},
		type(next: string) {
			reason = next.slice(0, STAFF_REASON_MAX_LENGTH);
		},
		retry() {
			void member.refetch();
		},
		async save() {
			if (saving) return;
			checked = true;
			failure = null;
			if (same || role === null || !isStaffReason(reason)) return;
			saving = true;
			try {
				const body = { role, reason: reason.trim() };
				keepStaffMember(client, await changeStaffMemberRole(options.tenantUserId(), body));
				toasts?.show({ message: m.backoffice_role_saved({}, words()) });
				options.onSaved();
				void rereadStaffTeam(client);
			} catch (error) {
				const why = readStaffTeamFailure(error);
				failure = staffTeamFailureWords(why, options.locale());
				if (why === 'gone' || why === 'changed') {
					void member.refetch();
					void rereadStaffTeam(client);
				}
			} finally {
				saving = false;
			}
		}
	};
}

export type StaffRoleChange = ReturnType<typeof useStaffRoleChange>;
