import { onMount } from 'svelte';
import { createMutation, createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { goto, replaceState } from '$app/navigation';
import { resolve } from '$app/paths';
import type { Pathname, ResolvedPathname } from '$app/types';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSession } from '$shared/state/session';
import { authQueryKeys } from '$modules/auth/api/session';
import { acceptStaffInvitation, openStaffInvitation } from '$modules/auth/api/staff';
import { readSecondStepFailure } from '$modules/auth/lib/second-step';
import { isStaffPasswordTooShort, readStaffInvitationToken } from '$modules/auth/lib/staff';
import { getAuthFlow } from '$modules/auth/ui/flow';
import { SecondStepState } from '$modules/auth/ui/second-step';
import type { StaffInvitationPhase } from '../types';

type Stage = 'open' | 'invalid' | 'setup' | 'codes' | 'expired' | 'locked';

/** A link that does not work, whatever the reason; an outage or a busy server is no such answer. */
const isDeadLink = (error: unknown) =>
	error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 429;

/**
 * Wave 7.1 · screen 140: an invited member's three steps — the password, the phone, the recovery codes. 🔴 The token comes
 * from the address's fragment (no server ever reads it), is checked before any request, stays in this instance alone and
 * leaves the address once it is spent.
 */
export function useStaffInvitation(options: {
	locale: () => SupportedLocale;
	homeHref: () => string;
}) {
	const session = getSession();
	const flow = getAuthFlow();
	let token = $state<string | null>(null);
	let mounted = $state(false);
	let stage = $state<Stage>('open');
	let password = $state('');
	let passwordError = $state<string | null>(null);
	let formError = $state<string | null>(null);
	/** From the press on: the write's own `isPending` comes a moment later, and a second account must never be asked for. */
	let accepting = $state(false);
	const words = $derived({ locale: options.locale() });

	const secondStep = new SecondStepState({
		locale: options.locale,
		onPassed: async (recoveryCodes) => {
			if (recoveryCodes.length > 0) stage = 'codes';
			await flow.confirmStaff();
			if (recoveryCodes.length === 0) finish();
		},
		onExpired: () => (stage = 'expired'),
		onLocked: () => (stage = 'locked')
	});

	onMount(() => {
		token = readStaffInvitationToken(window.location.hash);
		mounted = true;
		return () => {
			token = null;
			secondStep.clear();
			flow.reset();
		};
	});

	const isGuest = $derived(session.status === 'guest');
	const invitation = createQuery(() => ({
		queryKey: authQueryKeys.staffInvitation(),
		queryFn: () => openStaffInvitation(token ?? ''),
		enabled: browser && isGuest && token !== null && stage === 'open',
		staleTime: Infinity,
		gcTime: 0,
		retry: false
	}));
	const accept = createMutation(() => ({
		mutationFn: (asked: { token: string; password: string }) =>
			acceptStaffInvitation(asked.token, asked.password),
		gcTime: 0
	}));

	const phase = $derived.by<StaffInvitationPhase>(() => {
		if (stage !== 'open') return stage;
		if (!mounted) return 'opening';
		if (token === null) return 'invalid';
		if (session.status === 'unknown') return session.readFailed ? 'failed' : 'opening';
		if (!isGuest) return 'signed-in';
		if (invitation.data) return 'password';
		if (!invitation.isError) return 'opening';
		return isDeadLink(invitation.error) ? 'invalid' : 'failed';
	});

	function retry() {
		if (session.status === 'unknown') void session.retryRead();
		else void invitation.refetch();
	}

	async function submitPassword() {
		if (accepting || token === null) return;
		formError = null;
		passwordError = isStaffPasswordTooShort(password)
			? m.auth_staff_invitation_password_short({}, words)
			: null;
		if (passwordError) return;
		accepting = true;
		try {
			const challenge = await accept.mutateAsync({ token, password });
			accept.reset();
			password = '';
			token = null;
			replaceState(resolve(`${window.location.pathname}${window.location.search}` as Pathname), {});
			secondStep.begin(challenge);
			stage = 'setup';
		} catch (error) {
			refuse(error);
		} finally {
			accepting = false;
		}
	}

	/** The password stays in its field, unless the link itself is dead. */
	function refuse(error: unknown) {
		if (error instanceof ApiError && error.status === 422) {
			passwordError = m.auth_staff_invitation_password_short({}, words);
			return;
		}
		if (isDeadLink(error)) {
			password = '';
			stage = 'invalid';
			return;
		}
		const { kind } = readSecondStepFailure(error);
		formError =
			kind === 'network'
				? m.auth_second_step_errors_network({}, words)
				: kind === 'rate-limited'
					? m.auth_second_step_errors_rate_limited({}, words)
					: m.auth_second_step_errors_unknown({}, words);
	}

	/** «Τέλος»: the codes are kept; they leave the page and the backoffice opens. */
	function finish() {
		void goto(options.homeHref() as ResolvedPathname, { replace: true });
	}

	return {
		secondStep,
		finish,
		retry,
		submitPassword,
		signOut: () => session.signOut(),
		get phase() {
			return phase;
		},
		get email() {
			return invitation.data?.email ?? null;
		},
		get password() {
			return password;
		},
		set password(value: string) {
			password = value;
			passwordError = null;
		},
		get passwordError() {
			return passwordError;
		},
		get formError() {
			return formError;
		},
		get isAccepting() {
			return accepting;
		}
	};
}
