import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { m } from '$paraglide/messages.js';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	cancelStaffInvitation,
	forgetStaffInvitation,
	keepStaffInvitation,
	readStaffTeamFailure,
	rereadStaffTeam,
	resendStaffInvitation,
	staffTeamQuery
} from '$modules/backoffice/api/team';
import { staffTeamFailureWords } from '$modules/backoffice/lib/team';
import type { StaffInvitationView } from '../types';

const MINUTE_MS = 60_000;

/**
 * Screen 142 · one invitation, from the team's one read (the server has no read of its own for it), and its two writes:
 * «Αποστολή ξανά», which mails a new link and leaves the old one dead, and its cancellation. ONE press, ONE request; one
 * that was accepted or cancelled meanwhile is read again and says so.
 */
export function useStaffInvitation(options: {
	locale: () => SupportedLocale;
	invitationId: () => string;
	onCancelled: () => void;
}) {
	const client = useQueryClient();
	const toasts = getToastsOptional();
	const words = () => ({ locale: options.locale() });
	let now = $state(readServerNow());
	$effect(() => {
		const tick = setInterval(() => (now = readServerNow()), MINUTE_MS);
		return () => clearInterval(tick);
	});

	const team = createQuery(() => ({ ...staffTeamQuery(), enabled: browser }));
	const read = $derived({ data: team.data, error: team.error, isError: team.isError });
	const refusal = $derived(read.isError ? readStaffTeamFailure(read.error) : null);
	const invitation = $derived(
		read.data?.invitations.find((held) => held.invitationId === options.invitationId()) ?? null
	);
	let asking = $state(false);
	let pending = $state<'resend' | 'cancel' | null>(null);
	let failure = $state<string | null>(null);
	/** A cancellation that went through takes the page to the list: what it leaves never reads as one that is gone. */
	let leaving = $state(false);
	const view = $derived.by((): StaffInvitationView => {
		if (refusal === 'forbidden') return 'denied';
		if (invitation) return 'ready';
		if (read.data && !leaving) return 'missing';
		return read.isError && refusal !== 'session' ? 'failed' : 'loading';
	});

	/** What a refusal says, and whether it is about an invitation that waits no more. */
	function refused(error: unknown): { message: string | null; gone: boolean } {
		const reason = readStaffTeamFailure(error);
		if (reason === 'gone' || reason === 'changed') void rereadStaffTeam(client);
		return {
			message: staffTeamFailureWords(reason, options.locale(), 'invitation'),
			gone: reason === 'gone'
		};
	}

	return {
		get view() {
			return view;
		},
		get invitation() {
			return invitation;
		},
		get now() {
			return now;
		},
		get asking() {
			return asking;
		},
		get pending() {
			return pending;
		},
		get failure() {
			return failure;
		},
		ask() {
			failure = null;
			asking = true;
		},
		dismiss() {
			if (pending === null) asking = false;
		},
		retry() {
			void team.refetch();
		},
		async resend() {
			if (pending !== null) return;
			pending = 'resend';
			const id = options.invitationId();
			try {
				keepStaffInvitation(client, await resendStaffInvitation(id));
				toasts?.show({ message: m.backoffice_invitation_resent({}, words()) });
				void rereadStaffTeam(client);
			} catch (error) {
				const { message } = refused(error);
				if (message) toasts?.show({ message, tone: 'danger' });
			} finally {
				pending = null;
			}
		},
		async cancel() {
			if (pending !== null) return;
			pending = 'cancel';
			failure = null;
			const id = options.invitationId();
			try {
				await cancelStaffInvitation(id);
				leaving = true;
				asking = false;
				toasts?.show({ message: m.backoffice_invitation_cancelled({}, words()) });
				options.onCancelled();
				forgetStaffInvitation(client, id);
				void rereadStaffTeam(client);
			} catch (error) {
				const { message, gone } = refused(error);
				if (gone) {
					asking = false;
					if (message) toasts?.show({ message, tone: 'danger' });
				} else failure = message;
			} finally {
				pending = null;
			}
		}
	};
}

export type StaffInvitationRead = ReturnType<typeof useStaffInvitation>;
