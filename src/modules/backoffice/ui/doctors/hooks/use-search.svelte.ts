import { untrack } from 'svelte';
import { useDebouncedValue } from '$shared/lib/debounce';
import {
	STAFF_DOCTORS_SEARCH_MAX,
	STAFF_DOCTORS_SEARCH_MIN,
	staffDoctorsSearchWords
} from '$modules/backoffice/lib/doctors';

const SEARCH_QUIET_MS = 300;

/**
 * The words of the doctors' search: what is typed at once, and the address after a moment of quiet (`onSearch`) — from two
 * characters, as the server searches. An address that changes by itself (the browser's «back», «Αρχική») brings its words
 * back into the field.
 */
export function useDoctorsSearch(input: {
	asked: () => string;
	onSearch: (words: string) => void;
}) {
	let sent = untrack(input.asked);
	let typed = $state(sent);
	const quiet = useDebouncedValue(() => staffDoctorsSearchWords(typed), SEARCH_QUIET_MS);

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
		/** Too few characters to search with: the field says so, and the list stays whole. */
		get short() {
			const length = [...typed.trim()].length;
			return length > 0 && length < STAFF_DOCTORS_SEARCH_MIN;
		},
		type(next: string) {
			typed = next.slice(0, STAFF_DOCTORS_SEARCH_MAX);
		}
	};
}
