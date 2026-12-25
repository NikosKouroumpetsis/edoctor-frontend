import { goto } from '$app/navigation';

/**
 * Goes to `href` from the top of the page with the focus left where it is (another office's pill, a new search): SvelteKit's
 * `reset` moves both or neither. A move another one overtook scrolls nothing: the address is no longer this one.
 */
export async function gotoTop(href: string, options: { replace?: boolean } = {}) {
	// The caller's address, already resolved (the shared code knows no route).
	// eslint-disable-next-line svelte/no-navigation-without-resolve
	await goto(href, { ...options, reset: false });
	if (new URL(href, location.href).href === location.href) window.scrollTo(0, 0);
}
