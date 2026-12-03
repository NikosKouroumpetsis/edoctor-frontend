import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { tillBranchesQuery } from '$modules/till/api/branches';
import { readTillSeriesFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	createTillSeries,
	tillSeriesNewNamesQuery,
	tillSeriesQuery,
	type TillSeriesInput
} from '$modules/till/api/series';
import { joinTillOffices, type TillOfficePlace } from '$modules/till/lib/offices';
import { tillSeriesOfficeOf } from '$modules/till/lib/series';
import {
	isTillSeriesKind,
	isTillSeriesNameTaken,
	tillSeriesDescriptionTyped,
	tillSeriesInputOf,
	tillSeriesNameTyped,
	tillSeriesPageFailureText,
	tillSeriesProblems,
	tillSeriesStartTyped,
	type TillSeriesValues
} from '$modules/till/lib/series-form';
import type { TillSeriesLinks } from '../types';
import { refreshAfterSeriesWrite } from './refresh';

/** Where «Νέα σειρά» stands: its reads on their way, one without an answer, an office without a till, or the form. */
export type TillSeriesCreateView = 'loading' | 'failed' | 'no-till' | 'form';

/**
 * Wave 6.1 · screen 103 «Νέα σειρά» (U-251, U-259; D-W61-60, 61, 6B, 6F; `till.js` `seNew`, `seBody`, `seSave`, `k-ekind`).
 * - The office: the one its address names when it is the doctor's (`?office=<id>`, the list's rule), else the first; an
 *   office without a till has no series to make (the 102's note).
 * - «Όνομα σειράς» is the next free name of the kind (`new-names`, the server's ONE rule) and follows the kind while the
 *   doctor has not written in it; «Προεπιλογή σε αυτό το ιατρείο» only while the office has another of the kind.
 * - «Δημιουργία σειράς» ⇒ `POST` ⇒ «Η σειρά δημιουργήθηκε» ⇒ the list of that office. A name the office has ⇒ under its
 *   field (at once, and as the server's `SERIES_NAME_TAKEN`); any other refusal in the page's words under the form.
 * The values live in the page's memory only, never in an address, a storage or a log (U-65.6).
 */
export function useTillSeriesCreate(options: {
	locale: () => SupportedLocale;
	officeId: () => string | null;
	places: () => readonly TillOfficePlace[] | null;
	placesFailed: () => boolean;
	readOnly: () => boolean;
	links: () => TillSeriesLinks;
	onRetryPlaces: () => void;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const branchesRead = createQuery(() => ({ ...tillBranchesQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const branches = $derived({
		data: branchesRead.data,
		isError: branchesRead.isError,
		error: branchesRead.error
	});
	const offices = $derived.by(() => {
		const places = options.places();
		return places && branches.data ? joinTillOffices(places, branches.data) : null;
	});
	const office = $derived(offices ? tillSeriesOfficeOf(options.officeId(), offices) : null);
	const tillOffice = $derived(office?.branch ? office.id : null);

	const namesRead = createQuery(() => ({
		...tillSeriesNewNamesQuery(tillOffice ?? ''),
		enabled: browser && tillOffice !== null && !options.readOnly()
	}));
	const listRead = createQuery(() => ({
		...tillSeriesQuery(tillOffice ?? '', false),
		enabled: browser && tillOffice !== null
	}));
	const names = $derived({ data: namesRead.data, error: namesRead.error });
	const list = $derived({ data: listRead.data, error: listRead.error });

	const view = $derived.by((): TillSeriesCreateView => {
		if (options.placesFailed() || (branches.data === undefined && branches.isError)) {
			return 'failed';
		}
		if (!offices) return 'loading';
		if (!office?.branch) return 'no-till';
		// The server says the office has no till (it lost it meanwhile): the 102's note.
		if (names.error instanceof ApiError && names.error.status === 404) return 'no-till';
		if (names.data === undefined || list.data === undefined) {
			return names.error || list.error ? 'failed' : 'loading';
		}
		return 'form';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [branches.error, names.error, list.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let kind = $state('11.2');
	// What the doctor wrote as the name (`null`: nothing yet — the name follows the kind).
	let typedName = $state<string | null>(null);
	let description = $state('');
	let start = $state('1');
	let isDefault = $state(false);
	let tried = $state(false);
	// The name the server said the office has (`SERIES_NAME_TAKEN`), until it is written again.
	let refusedName = $state<string | null>(null);
	let failure = $state<string | null>(null);

	const chosenKind = $derived(isTillSeriesKind(kind) ? kind : '11.2');
	const values = $derived<TillSeriesValues>({
		name: typedName ?? names.data?.[chosenKind] ?? '',
		description,
		start,
		isDefault
	});
	const series = $derived(list.data ?? []);
	// 🔴 U-251 (`till.js` `many`): «Προεπιλογή σε αυτό το ιατρείο» only beside another series of the kind in the office.
	const defaultShown = $derived(series.some((entry) => entry.myDataType === chosenKind));
	const taken = $derived(
		isTillSeriesNameTaken(values.name, series, null) ||
			(refusedName !== null && refusedName === values.name.trim())
	);
	const problems = $derived(tillSeriesProblems(values, { tried, taken, startShown: true }));

	const writer = createMutation<unknown, unknown, TillSeriesInput>(() => ({
		networkMode: 'always' as const,
		mutationFn: (input) => createTillSeries(input)
	}));

	/** Any change of a field takes a refusal's words with it. */
	function edited() {
		failure = null;
	}

	return {
		get view() {
			return view;
		},
		/** The office the new series is for (`null` while read). */
		get office() {
			return office;
		},
		get kind() {
			return chosenKind;
		},
		get values() {
			return values;
		},
		get problems() {
			return problems;
		},
		/** 🔴 U-251: the switch «Προεπιλογή σε αυτό το ιατρείο» — only beside another series of the kind. */
		get defaultShown() {
			return defaultShown;
		},
		get saving() {
			return writer.isPending;
		},
		get failure() {
			return failure;
		},
		retry() {
			if (options.placesFailed()) options.onRetryPlaces();
			if (branches.isError) void branchesRead.refetch();
			if (names.error) void namesRead.refetch();
			if (list.error) void listRead.refetch();
		},
		/** 🔴 D-W61-6B (`k-ekind`): another kind — its name comes with it while the doctor wrote none of his own. */
		pickKind(next: string) {
			if (options.readOnly() || !isTillSeriesKind(next)) return;
			kind = next;
			isDefault = false;
			edited();
		},
		typeName(next: string) {
			typedName = tillSeriesNameTyped(next);
			edited();
		},
		typeDescription(next: string) {
			description = tillSeriesDescriptionTyped(next);
			edited();
		},
		typeStart(next: string) {
			start = tillSeriesStartTyped(next);
			edited();
		},
		toggleDefault() {
			if (options.readOnly()) return;
			isDefault = !isDefault;
			edited();
		},
		/** «Άκυρο»: the list of the office — the page leaves the history. */
		cancel() {
			const to = office ? options.links().office(office.id) : options.links().list;
			// The section's address, already resolved by the screen in the page's language.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(to, { replaceState: true });
		},
		/** 🔴 D-W61-60 «Δημιουργία σειράς»: nothing while a field is wrong; ⇒ the list of the office with its words. */
		async create() {
			if (writer.isPending || options.readOnly() || tillOffice === null) return;
			tried = true;
			failure = null;
			const now = tillSeriesProblems(values, { tried: true, taken, startShown: true });
			if (now.name || now.start) return;
			const officeId = tillOffice;
			try {
				await writer.mutateAsync(tillSeriesInputOf(officeId, chosenKind, values, defaultShown));
			} catch (error) {
				const reason = readTillSeriesFailure(error);
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				if (reason === 'name-taken') {
					refusedName = values.name.trim();
					await refreshAfterSeriesWrite(client, options.onWrite);
					return;
				}
				if (reason !== 'rate-limited') await refreshAfterSeriesWrite(client, options.onWrite);
				if (reason === 'gone')
					await client.invalidateQueries({ queryKey: tillQueryKeys.branches() });
				failure = tillSeriesPageFailureText(reason, options.locale());
				return;
			}
			await refreshAfterSeriesWrite(client, options.onWrite);
			toasts?.show({ message: m.till_series_made({}, { locale: options.locale() }) });
			// The office's list, already resolved by the screen in the page's language.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(options.links().office(officeId), { replaceState: true });
		}
	};
}

export type TillSeriesCreate = ReturnType<typeof useTillSeriesCreate>;
