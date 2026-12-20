<script lang="ts">
	import { untrack } from 'svelte';
	import {
		DoctorStanding,
		setDoctorStanding,
		type DoctorStandingKind
	} from '$shared/state/doctor-standing';
	import { Session, setSession, type SessionStatus } from '$shared/state/session';
	import UnreadHost from './index.svelte';
	import Reader from './unread-reader.harness.svelte';

	let {
		start,
		kind = 'doctor',
		onRetry,
		onReady,
		onSession
	}: {
		start: SessionStatus;
		/**
		 * 🔴 D-W64-K1: the account's doctor standing as the server answered it (the layout's host above this one) — `doctor`
		 * (a licence of the marketplace) by default; `unknown` for the wait before the answer.
		 */
		kind?: DoctorStandingKind | 'unknown';
		onRetry?: () => void;
		onReady?: (setStatus: (next: SessionStatus) => void) => void;
		onSession?: (session: Session) => void;
	} = $props();

	let status = $state<SessionStatus>(untrack(() => start));
	const session = setSession(
		new Session({
			status: () => status,
			member: () => (status === 'member' ? { firstName: 'Μαρία' } : null),
			signOut: async () => undefined,
			retry: () => onRetry?.()
		})
	);
	const answered = untrack(() => kind);
	setDoctorStanding(
		new DoctorStanding({
			facts: () =>
				answered === 'unknown'
					? undefined
					: { kind: answered, notice: null, lastMode: 'DOCTOR', card: null },
			switchTo: async () => true
		})
	);
	untrack(() => onReady?.((next) => (status = next)));
	untrack(() => onSession?.(session));
</script>

<UnreadHost>
	<Reader />
</UnreadHost>
