import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { readServerNow } from '$shared/lib/server-clock';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { tillAttentionQuery } from '$modules/till/api/documents';
import { tillReadinessOfficesQuery } from '$modules/till/api/readiness';
import {
	tillAttentionEntries,
	tillAttentionGroups,
	tillAttentionMany
} from '$modules/till/lib/attention';
import { tillHomeOffices } from '$modules/till/lib/home';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/** What 135 draws: its wait, a read that got no answer, «Όλα εντάξει», or the groups. */
export type TillAttentionView = 'loading' | 'failed' | 'empty' | 'list';

/**
 * Wave 6.4 · screen 135 «Θέλουν προσοχή» (D-W64-61 … 6D): READS ONLY — the pending list of every office (96's read, the
 * same key: it opens on what 96 read, again every 60″ while it shows) and the readiness (which offices have a till: more
 * than one writes the office on each card, D-W64-62); the licence that ended (Δ: no button that changes something, the
 * notice on top, D-W64-67); the server's «now» of the last read (D-118: «σήμερα», «χθες»).
 */
export function useTillAttention(options: { places: () => readonly TillOfficePlace[] | null }) {
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);

	const attention = createQuery(() => ({ ...tillAttentionQuery(), enabled: browser }));
	const readiness = createQuery(() => ({ ...tillReadinessOfficesQuery(), enabled: browser }));
	// 🔴 Every read's `data` and `isError` are READ every time, never behind a `&&` (the `use-today` way).
	const reads = $derived({
		attention: {
			data: attention.data,
			isError: attention.isError,
			at: attention.dataUpdatedAt
		},
		readiness: { data: readiness.data }
	});

	const tillOffices = $derived.by(() => {
		const places = options.places();
		const facts = reads.readiness.data;
		return places && facts ? tillHomeOffices(places, facts.offices).length : null;
	});
	const list = $derived(reads.attention.data ?? null);
	const entries = $derived(tillAttentionEntries(list, readOnly));
	const many = $derived(tillAttentionMany(tillOffices, list?.rows ?? []));
	const now = $derived.by(() => {
		void reads.attention.at;
		return readServerNow();
	});

	const view = $derived.by((): TillAttentionView => {
		const read = reads.attention;
		if (read.isError && read.data === undefined) return 'failed';
		if (read.data === undefined) return 'loading';
		return entries.some((entry) => entry.group !== 'info') ? 'list' : 'empty';
	});

	return {
		get view() {
			return view;
		},
		get readOnly() {
			return readOnly;
		},
		/** The ended licence's last day (`null` none). */
		get endsAt() {
			return standing?.till.endsAt ?? null;
		},
		/** The server's count of what waits (`0` none read). */
		get total() {
			return list?.total ?? 0;
		},
		get provider() {
			return list?.provider ?? null;
		},
		get groups() {
			return tillAttentionGroups(entries);
		},
		get many() {
			return many;
		},
		get now() {
			return now;
		},
		/** A read that got no answer, asked again (the page's «Δοκιμάστε ξανά»). */
		retry() {
			void attention.refetch();
		}
	};
}

export type TillAttentionPage = ReturnType<typeof useTillAttention>;
