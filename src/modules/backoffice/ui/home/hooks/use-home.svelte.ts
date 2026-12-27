import { createQuery } from '@tanstack/svelte-query';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { staffSummaryQuery } from '$modules/backoffice/api/summary';
import {
	backofficeGreeting,
	backofficeToday,
	buildBackofficeHomeCards
} from '$modules/backoffice/lib/home';

const MINUTE_IN_MS = 60_000;

/**
 * Wave 7.1 · screen 141 «Αρχική»: the greeting and the day on the platform's clock, which move on while the page stays open,
 * and what waits. An answer already on the page stays there when asking for it again fails.
 */
export function useHome({ locale }: { locale: () => SupportedLocale }) {
	const session = getSessionOptional();
	const summary = createQuery(() => staffSummaryQuery());
	let now = $state(readServerNow());

	$effect(() => {
		const clock = setInterval(() => (now = readServerNow()), MINUTE_IN_MS);
		return () => clearInterval(clock);
	});

	const cards = $derived(
		summary.data ? buildBackofficeHomeCards(summary.data, now, locale()) : null
	);

	return {
		get greeting() {
			return backofficeGreeting(session?.staff?.firstName, now, locale());
		},
		get today() {
			return backofficeToday(now, locale());
		},
		get view(): 'loading' | 'failed' | 'empty' | 'cards' {
			if (cards) return cards.length > 0 ? 'cards' : 'empty';
			return summary.isError && !summary.isFetching ? 'failed' : 'loading';
		},
		get cards() {
			return cards ?? [];
		},
		retry: () => void summary.refetch()
	};
}
