import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { readStaffTeamFailure, staffTeamQuery } from '$modules/backoffice/api/team';
import { canManageTeam } from '$modules/backoffice/lib/rights';
import { buildStaffInvitationRow, buildStaffMemberRow } from '$modules/backoffice/lib/team';
import type { StaffTeamView } from '../types';

const MINUTE_MS = 60_000;

/**
 * Screen 142 · the ONE read of «Ομάδα» (`GET /auth/staff-team`), asked only for an admin: any other role sees that it may
 * not, with no request, and so does an admin whose role changed while the page was open (`403`). «σήμερα», «λήγει
 * αύριο» follow the server's clock, a minute at a time.
 */
export function useStaffTeam(options: { locale: () => SupportedLocale }) {
	const session = getSessionOptional();
	const allowed = $derived(canManageTeam(session?.staff?.role));
	let now = $state(readServerNow());
	$effect(() => {
		const tick = setInterval(() => (now = readServerNow()), MINUTE_MS);
		return () => clearInterval(tick);
	});

	const team = createQuery(() => ({ ...staffTeamQuery(), enabled: browser && allowed }));
	const read = $derived({ data: team.data, error: team.error, isError: team.isError });
	const refused = $derived(read.isError && readStaffTeamFailure(read.error) === 'forbidden');
	const view = $derived.by((): StaffTeamView => {
		if (!allowed || refused) return 'denied';
		if (read.data) return 'ready';
		return read.isError ? 'failed' : 'loading';
	});
	const members = $derived(
		(read.data?.members ?? []).map((member) => buildStaffMemberRow(member, now, options.locale()))
	);
	const invitations = $derived(
		(read.data?.invitations ?? []).map((invitation) =>
			buildStaffInvitationRow(invitation, now, options.locale())
		)
	);

	return {
		get view() {
			return view;
		},
		get members() {
			return members;
		},
		get invitations() {
			return invitations;
		},
		/** Nobody else yet, and nobody invited: the list says how the next one comes in. */
		get alone() {
			return members.length === 1 && invitations.length === 0;
		},
		retry() {
			void team.refetch();
		}
	};
}

export type StaffTeamRead = ReturnType<typeof useStaffTeam>;
