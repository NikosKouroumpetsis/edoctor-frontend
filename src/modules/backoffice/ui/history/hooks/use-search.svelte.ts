import { untrack } from 'svelte';
import { useDebouncedValue } from '$shared/lib/debounce';
import { STAFF_HISTORY_SEARCH_MAX_LENGTH } from '$modules/backoffice/api/history';
import { STAFF_HISTORY_SEARCH_DEBOUNCE_MS } from '$modules/backoffice/lib/history';

/**
 * The words of «Ιστορικό»'s search: what is typed at once, and the address after a moment of quiet (`onSearch`). An address
 * that changes by itself (the browser's «back», «Όλες οι ενέργειες») brings its words back into the field.
 */
export function useHistorySearch(input: {
	asked: () => string;
	onSearch: (words: string) => void;
}) {
	let sent = untrack(input.asked);
	let typed = $state(sent);
	const quiet = useDebouncedValue(() => typed.trim(), STAFF_HISTORY_SEARCH_DEBOUNCE_MS);

	$effect(() => {
		const words = quiet.current;
		if (words === sent) return;
		sent = words;
		untrack(() => input.onSearch(words));
	});
	$effect(() => {
		const asked = input.asked();
		if (asked === sent) return;
		sent = asked;
		typed = asked;
	});

	return {
		get typed() {
			return typed;
		},
		type(next: string) {
			typed = next.slice(0, STAFF_HISTORY_SEARCH_MAX_LENGTH);
		}
	};
}
