<script lang="ts" module>
	import type { Session, SessionStaff, SessionStatus } from '$shared/state/session';

	export type FrameControls = {
		session: Session;
		/** What the session's own read answers from here on. */
		answer: (status: SessionStatus, staff?: SessionStaff | null) => void;
	};
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { Session as PageSession, setSession } from '$shared/state/session';
	import BackofficeFrame from './index.svelte';

	let {
		client,
		status: first,
		staff: member = null,
		failed = false,
		signsOut = true,
		retry,
		onRefused,
		onReady,
		children
	}: {
		client: QueryClient;
		status: SessionStatus;
		staff?: SessionStaff | null;
		failed?: boolean;
		/** `false`: the server does not hear the sign-out; `never`: it does not answer it at all. */
		signsOut?: boolean | 'never';
		retry?: () => void;
		onRefused: () => void;
		onReady: (controls: FrameControls) => void;
		children: Snippet;
	} = $props();

	let status = $state(untrack(() => first));
	let staff = $state(untrack(() => member));

	untrack(() => {
		const session = setSession(
			new PageSession({
				status: () => status,
				member: () => (status === 'member' ? { firstName: 'Μαρία' } : null),
				staff: () => (status === 'staff' ? staff : null),
				failed: () => failed,
				retry,
				expire: () => (status = 'guest'),
				signOut: async () => {
					if (signsOut === 'never') return new Promise<boolean>(() => undefined);
					if (!signsOut) return false;
					status = 'guest';
					return true;
				}
			})
		);
		onReady({
			session,
			answer: (next, who = staff) => {
				status = next;
				staff = who;
			}
		});
	});
</script>

<!-- Tests only: the team's frame under the page tree's session and query client. -->
<QueryClientProvider {client}>
	<BackofficeFrame {onRefused}>
		{@render children()}
	</BackofficeFrame>
</QueryClientProvider>
