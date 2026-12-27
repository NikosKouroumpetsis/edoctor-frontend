import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { m } from '$paraglide/messages.js';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	forgetStaffMember,
	keepStaffMember,
	readStaffTeamFailure,
	removeStaffMember,
	rereadStaffTeam,
	resetStaffMemberSecondStep,
	signStaffMemberOut,
	staffMemberQuery
} from '$modules/backoffice/api/team';
import { staffTeamFailureWords } from '$modules/backoffice/lib/team';
import type { StaffMemberQuestion, StaffMemberState } from '../types';

const MINUTE_MS = 60_000;

/**
 * Screen 142 · one member and what an admin does to it: the devices signed out, the second step reset, the member
 * removed — the last two behind a question that asks why. One press is one request; one that did not go through leaves
 * the question and the words as they are; a member gone or changed meanwhile is read again.
 */
export function useStaffMember(options: {
	locale: () => SupportedLocale;
	tenantUserId: () => string;
	/** The member is no longer in the team: the page goes back to the list. */
	onRemoved: () => void;
}) {
	const client = useQueryClient();
	const toasts = getToastsOptional();
	const words = () => ({ locale: options.locale() });
	let now = $state(readServerNow());
	$effect(() => {
		const tick = setInterval(() => (now = readServerNow()), MINUTE_MS);
		return () => clearInterval(tick);
	});

	const member = createQuery(() => ({
		...staffMemberQuery(options.tenantUserId()),
		enabled: browser
	}));
	const read = $derived({ data: member.data, error: member.error, isError: member.isError });
	const refusal = $derived(read.isError ? readStaffTeamFailure(read.error) : null);
	const state = $derived.by((): StaffMemberState => {
		if (refusal === 'gone' || refusal === 'invalid') return 'missing';
		if (refusal === 'forbidden') return 'denied';
		if (read.data) return 'ready';
		return read.isError && refusal !== 'session' ? 'failed' : 'loading';
	});

	let question = $state<StaffMemberQuestion | null>(null);
	let pending = $state<StaffMemberQuestion | 'sign-out' | null>(null);
	let failure = $state<string | null>(null);

	/** ONE press, ONE request; `true` when the server did it. */
	async function run(kind: StaffMemberQuestion | 'sign-out', write: () => Promise<void>) {
		if (pending !== null) return false;
		pending = kind;
		failure = null;
		try {
			await write();
			return true;
		} catch (error) {
			const reason = readStaffTeamFailure(error);
			const message = staffTeamFailureWords(reason, options.locale());
			if (reason === 'gone' || reason === 'changed') {
				void member.refetch();
				void rereadStaffTeam(client);
			}
			if (kind === 'sign-out' || reason === 'gone') {
				question = null;
				if (message) toasts?.show({ message, tone: 'danger' });
			} else failure = message;
			return false;
		} finally {
			pending = null;
		}
	}

	return {
		get state() {
			return state;
		},
		get member() {
			return read.data ?? null;
		},
		get now() {
			return now;
		},
		get question() {
			return question;
		},
		get pending() {
			return pending;
		},
		get failure() {
			return failure;
		},
		ask(next: StaffMemberQuestion) {
			failure = null;
			question = next;
		},
		dismiss() {
			if (pending === null) question = null;
		},
		retry() {
			void member.refetch();
		},
		async signOut() {
			const id = options.tenantUserId();
			const done = await run('sign-out', async () =>
				keepStaffMember(client, await signStaffMemberOut(id))
			);
			if (!done) return;
			toasts?.show({ message: m.backoffice_member_signed_out({}, words()) });
			void rereadStaffTeam(client);
		},
		async reset(reason: string) {
			const id = options.tenantUserId();
			const done = await run('reset', async () =>
				keepStaffMember(client, await resetStaffMemberSecondStep(id, reason))
			);
			if (!done) return;
			question = null;
			toasts?.show({ message: m.backoffice_member_reset_done({}, words()) });
			void rereadStaffTeam(client);
		},
		async remove(reason: string) {
			const id = options.tenantUserId();
			if (!(await run('remove', () => removeStaffMember(id, reason)))) return;
			question = null;
			toasts?.show({ message: m.backoffice_member_removed({}, words()) });
			options.onRemoved();
			forgetStaffMember(client, id);
			void rereadStaffTeam(client);
		}
	};
}

export type StaffMemberRead = ReturnType<typeof useStaffMember>;
