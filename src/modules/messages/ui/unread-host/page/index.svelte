<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { page } from '$app/state';
	import { deLocalizeHref } from '$paraglide/runtime';
	import { ApiError } from '$shared/lib/http';
	import { modeSideOfPath } from '$shared/lib/mode-side';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { InboxBadge, setInboxBadge } from '$shared/state/inbox-badge';
	import { getSessionOptional } from '$shared/state/session';
	import { unreadCountQuery } from '$modules/messages/api/conversations';
	import { BADGE_POLL_MS, INBOX_POLL_MS } from '$modules/messages/config/limits';
	import { isMessagesPage } from '$modules/messages/lib/paths';
	import { setInboxMemory, useInboxMemory } from '$modules/messages/ui/inbox-memory';
	import type { MessagesUnreadHostProps } from '../types';

	let { children }: MessagesUnreadHostProps = $props();

	const session = getSessionOptional();
	const isMember = $derived(session?.isMember ?? false);
	const basePath = $derived(deLocalizeHref(page.url.pathname));
	const onInbox = $derived(isMessagesPage(basePath));
	// 🔴 D-W51-77 · U-182.3: the badge counts the side of the page's mode — the doctor's dashboard its patients, every
	// other page the account's own as a patient; never both.
	const side = $derived(modeSideOfPath(basePath));
	// 🔴 D-W64-K1 · U-324: the doctor's side is the marketplace's — asked only once the server said the account has it (a
	// licence of the marketplace, an ended one too: `doctor`); the till's licence alone, a registration and the wait before
	// the answer ask the messages nothing on the doctor's pages. The patient's side as before.
	const standing = getDoctorStandingOptional();
	const asks = $derived(
		side === 'patient' || (standing?.known === true && standing.kind === 'doctor')
	);

	// 🔴 U-84: polling only for a member: a guest asks nothing and no timer runs (and `enabled` goes false at a sign-out,
	// which stops it). 30 s on the messages' pages, 60 s elsewhere, only while the page shows.
	const unread = createQuery(() =>
		unreadCountQuery(side, isMember && asks, onInbox ? INBOX_POLL_MS : BADGE_POLL_MS)
	);

	// A session that has ended shows here first: the page asks who it is, and learns it knows nobody.
	$effect(() => {
		if (isMember && unread.error instanceof ApiError && unread.error.status === 401) {
			session?.retryRead();
		}
	});

	setInboxBadge(new InboxBadge({ count: () => (isMember && asks ? (unread.data ?? 0) : 0) }));
	// R-10, R-11: what the messages' pages keep from one to the next lives above them.
	setInboxMemory(useInboxMemory());
</script>

<!-- U-84 Π5: the one read of the unread badge, for the whole site; the frame draws it and knows nothing of this module. -->
{@render children()}
