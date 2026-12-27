import { untrack } from 'svelte';
import type { Pathname, ResolvedPathname } from '$app/types';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { useQueryClient } from '@tanstack/svelte-query';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { Session } from '$shared/state/session';
import { forgetStaffActivity } from '$shared/storage/staff-session-storage';
import { forgetStaffSession, onStaffSessionEnded } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { signInSearch, withoutSearchWords } from '$modules/backoffice/lib/paths';
import { IDLE_END_MS } from '$modules/backoffice/ui/idle';

/** How long the end of the idle time waits for the server before it goes on alone (a network that is still waking up). */
export const IDLE_SIGN_OUT_WAIT_MS = 5_000;

/**
 * What the frame draws: `waiting` until the browser has asked who is here (the page's server knows nobody), `failed` when the
 * answer was lost, `open` for the team alone; `leaving` draws nothing of the page while it goes somewhere else.
 */
export type BackofficeGate = 'waiting' | 'failed' | 'open' | 'leaving';

/**
 * Wave 7.1 · screen 141 (`140-web-contract.md` §3, §4): who stays in `/backoffice/*`. A guest signs in first and comes back to
 * the same page; an account that is not of the team gets the site's «not found», with no word of the backoffice. The end of
 * a session, however it comes (a `401`, 30 minutes without movement, «Αποσύνδεση» here or in another tab), hides the page at
 * once, takes everything read for the team out of the tab and leads to the sign-in. The refusal itself is the server's.
 */
export function useGate({
	session,
	locale,
	onRefused
}: {
	session: Session | undefined;
	locale: () => SupportedLocale;
	onRefused: () => void;
}) {
	const queryClient = useQueryClient();
	let idleOver = $state(false);
	// Whoever was here as a member of the team leaves an empty page behind, never the skeleton of a page that will not come.
	let wasStaff = $state(false);
	let left = false;
	// The last movement in any tab of this browser, as the idle guard hears of it.
	let movedAt = Date.now();
	const forgottenBefore = untrack(() => session?.forgotten ?? 0);

	const status = $derived(session?.status ?? 'guest');
	const gate = $derived.by((): BackofficeGate => {
		if (idleOver) return 'leaving';
		if (status === 'staff') return 'open';
		if (status === 'unknown') return session?.readFailed ? 'failed' : 'waiting';
		return wasStaff ? 'leaving' : 'waiting';
	});

	/** The page to come back to; what a member searched for (a name, a tax number, a mobile) never stays in the address. */
	function wayBack() {
		const { pathname, search } = page.url;
		return wasStaff ? withoutSearchWords(pathname, search) : `${pathname}${search}`;
	}

	function toSignIn({ back, idle = false }: { back: boolean; idle?: boolean }) {
		if (left) return;
		left = true;
		const next = back ? wayBack() : null;
		const login = resolve(localizeHref('/login', { locale: locale() }) as Pathname);
		void goto(`${login}${signInSearch({ next, idle })}` as ResolvedPathname, { replace: true });
	}

	/** Nothing of the team stays in this tab after its session: no read, no instant of a renewal or of a movement. */
	function forget() {
		queryClient.removeQueries({ queryKey: backofficeQueryKeys.all });
		forgetStaffSession();
		forgetStaffActivity();
	}

	$effect(() => {
		const now = status;
		if (now === 'unknown') return;
		if (now === 'staff') {
			wasStaff = true;
			return;
		}
		if (untrack(() => wasStaff)) forget();
		// The session says that it was a sign-out (`forgotten`) just after it knows nobody: asked once both are here.
		const settled = setTimeout(() => {
			if (now === 'member') onRefused();
			else if (!idleOver) {
				// 🔴 m2: whichever tab ended it, nobody having moved for 30 minutes is the idle time, and only that is. Else a
				// sign-out (here or in another tab) ends the visit, and a session that merely ended comes back to its page.
				const idle = wasStaff && Date.now() - movedAt >= IDLE_END_MS;
				toSignIn({ back: idle || (session?.forgotten ?? 0) === forgottenBefore, idle });
			}
		});
		return () => clearTimeout(settled);
	});

	// Another member in this tab: what is read from here on belongs to a session of its own.
	let member: string | undefined;
	$effect(() => {
		const id = session?.staff?.tenantUserId;
		if (!id) return;
		if (member !== undefined && member !== id) forgetStaffSession();
		member = id;
	});

	/** The page knows nobody from here on, and the sign-in is the page it goes to, never a window over this one. */
	function expire() {
		if (!session) return;
		session.hasPageFlow = true;
		session.expire();
	}

	$effect(() => onStaffSessionEnded(expire));

	return {
		/** Where the frame stands. */
		get gate() {
			return gate;
		},
		/** Somebody moved, in this tab or in another. */
		moved(at: number) {
			movedAt = at;
		},
		/** 30 minutes without movement. A sign-out the server did not hear of (no network) ends here all the same. */
		async endIdle() {
			if (idleOver) return;
			idleOver = true;
			await Promise.race([
				session?.signOut(),
				new Promise((done) => setTimeout(done, IDLE_SIGN_OUT_WAIT_MS))
			]);
			if (session?.isStaff) expire();
			forget();
			toSignIn({ back: true, idle: true });
		}
	};
}
