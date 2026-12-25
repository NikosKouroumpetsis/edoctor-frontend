import { afterNavigate } from '$app/navigation';

/**
 * A page's «‹»: back to the page of the site it came from (the results with their search); opened from outside, it
 * follows its own link (the results).
 */
export function useSiteBack(): (event: MouseEvent) => void {
	let cameFromSite = false;
	// A window of this page reached again with «forward» (shallow) is no page before it.
	afterNavigate(({ from, shallow }) => {
		if (from && !shallow) cameFromSite = true;
	});
	return (event) => {
		if (!cameFromSite) return;
		event.preventDefault();
		history.back();
	};
}
