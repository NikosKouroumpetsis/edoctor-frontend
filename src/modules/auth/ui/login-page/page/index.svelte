<script lang="ts">
	import type { Pathname, ResolvedPathname } from '$app/types';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { onMount, untrack } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { localizeHref } from '$paraglide/runtime';
	import { useId } from '$shared/lib/headless';
	import { getPageLocale } from '$shared/preferences/i18n/page-locale';
	import { getSession } from '$shared/state/session';
	import { staffHomePath } from '$modules/auth/config/staff';
	import { takePendingReturn } from '$modules/auth/lib/known-account';
	import { readResumedAction } from '$modules/auth/lib/return-path';
	import { readStaffNext } from '$modules/auth/lib/staff';
	import AuthFlow, { getAuthFlow } from '$modules/auth/ui/flow';
	import type { AuthLoginPageProps } from '../types';

	let { params }: AuthLoginPageProps = $props();

	const session = getSession();
	const flow = getAuthFlow();
	const locale = $derived(getPageLocale(page.url));
	const options = $derived({ locale });
	const localized = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const titleId = useId(undefined, 'auth-page-title');
	let windowHeight = $state(0);

	// Π4: a provider's return may carry the way back in the address; a failed one comes back without it (`?error=`),
	// so it waits in the tab too. Both are checked before use (`readSafeNext`, the closed `do`). 🔴 D-W3-37: an action
	// that writes goes on only from the tab's own return, never from the address alone.
	let stored = $state<{ next: string | null; action: typeof params.action } | null>(null);
	const next = $derived(params.next ?? stored?.next ?? null);
	const action = $derived(readResumedAction(params.action, stored?.action ?? null));

	onMount(() => {
		stored = takePendingReturn();
		session.hasPageFlow = true;
		flow.pageReturn = { next, action };
		if (params.via) flow.expectProviderReturn(params.via);
		if (!flow.isAfterSignIn) flow.open();
		if (params.reason === 'idle') flow.showNotice(m.auth_login_signed_out_idle({}, options));
		const failed = params.error;
		if (failed === 'google') flow.showError(m.auth_prompt_errors_google_failed({}, options));
		if (failed === 'apple') flow.showError(m.auth_prompt_errors_apple_failed({}, options));
		return () => {
			// A guest leaving this page, however, has left the sign-in; a provider's redirect leaves the document, not this.
			if (!session.isMember) session.cancelSignIn();
			session.hasPageFlow = false;
			flow.pageReturn = null;
			flow.reset();
		};
	});

	/**
	 * Where the page leads: the checked `next`, else the home (`use-signed-in-exit`, `use-modal-exit`). A `next` that is no page
	 * of the site (an old link) leads home too: SvelteKit 3 refuses such a move, and a member would stay on the sign-in.
	 */
	function leave() {
		goTo(next, localized('/'));
	}

	function goTo(way: string | null, home: ResolvedPathname) {
		goto((way ?? home) as ResolvedPathname, { replace: true }).catch(
			() => void goto(home, { replace: true })
		);
	}

	/**
	 * Wave 7.1 · screen 140: a member of the eDoctor team never stays here either, and goes to the backoffice — to the
	 * page of it that asked, if one did. What asked for the sign-in as a patient's is dropped.
	 */
	function leaveAsStaff() {
		flow.reset();
		session.cancelSignIn();
		goTo(readStaffNext(next), localized(staffHomePath));
	}

	// Once: the second step's end and the session's answer both say so, one after the other.
	let staffLeft = false;
	$effect(() => {
		if (staffLeft || flow.isAfterSignIn || !(flow.staffProven || session.isStaff)) return;
		staffLeft = true;
		untrack(leaveAsStaff);
	});

	// A member never stays on this page (`use-signed-in-exit`): the action goes along for the page it was asked on.
	$effect(() => {
		if (session.isMember && !flow.isAfterSignIn) {
			session.resume(action);
			session.completeSignIn();
			leave();
		}
	});

	function afterSignIn() {
		if (flow.currentStep === 'second-step-codes') {
			leaveAsStaff();
			return;
		}
		flow.reset();
		session.resume(action);
		session.completeSignIn();
		leave();
	}
</script>

<!-- No surface holds the page's Escape: it closes a small surface of the step, and nothing else. -->
<svelte:window
	onkeydown={(event) => {
		if (event.key === 'Escape' && flow.sub) flow.sub = null;
	}}
/>

<svelte:head>
	<title>{m.auth_login_page_title({}, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- Ε2 (U-80.1): from 744 the same card of 480 in the middle of the band under the bar, nothing else; below 744 the
     application's sheet over nothing (the capsule and the footer give it the whole screen, `frame.ts`). -->
<main
	data-testid="auth-login-page"
	class="flex min-h-page items-center justify-center bg-background tablet:px-6 tablet:py-section"
>
	<div aria-hidden="true" class="fixed inset-0 z-40 bg-overlay tablet:hidden"></div>
	<section
		aria-labelledby={titleId}
		data-testid="auth-login-card"
		style={windowHeight ? `--auth-window-h:${windowHeight}px` : undefined}
		class="fixed inset-x-0 top-3 bottom-0 z-50 flex flex-col overflow-hidden rounded-t-xl bg-card tablet:static tablet:z-auto tablet:h-auth-window tablet:max-h-window tablet:w-full tablet:max-w-text tablet:rounded-panel tablet:shadow-overlay tablet:transition-[height] tablet:duration-standard tablet:ease-standard"
	>
		<AuthFlow
			{flow}
			{locale}
			{titleId}
			privacyHref={localized('/legal/privacy-policy')}
			termsHref={localized('/legal/terms-of-use')}
			deletionHref={localized('/account-deletion')}
			onClose={() => {
				session.cancelSignIn();
				leave();
			}}
			onStaffSignOut={() => void session.signOut()}
			onLeaveAfterSignIn={afterSignIn}
			onWindowHeight={(height) => (windowHeight = height)}
		/>
	</section>
</main>
