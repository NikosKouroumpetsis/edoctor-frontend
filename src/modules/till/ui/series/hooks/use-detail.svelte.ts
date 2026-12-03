import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillSeriesFailure, type TillSeriesFailure } from '$modules/till/api/failure';
import {
	archiveTillSeries,
	deleteTillSeries,
	tillSeriesDetailQuery,
	tillSeriesQuery,
	tillSeriesTaxesQuery,
	updateTillSeries,
	type TillSeriesChange
} from '$modules/till/api/series';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import {
	isTillSeriesNameTaken,
	tillSeriesChangePlan,
	tillSeriesDescriptionTyped,
	tillSeriesNameTyped,
	tillSeriesPageFailureText,
	tillSeriesProblems,
	tillSeriesRemovedText,
	tillSeriesSaved,
	tillSeriesStartTyped,
	type TillSeriesValues
} from '$modules/till/lib/series-form';
import type { TillSeriesLinks } from '../types';
import { refreshAfterSeriesWrite } from './refresh';

/** Where the page of a series stands: its read on its way, one without an answer, or the series. */
export type TillSeriesDetailView = 'loading' | 'failed' | 'ready';

/**
 * Wave 6.1 · screen 103, ONE series (U-251, U-255, U-259; D-W61-62 … 64, 6C, 6D, 6F, 6H; `till.js` `seOpen`, `seBody`,
 * `seSheet`, `seSave`, `k-edelok`).
 * - The fields are the page's own until «Αποθήκευση» (`draft` over the saved values): the name and the start number only
 *   while the series issued nothing (they lock with its first document); the kind never.
 * - «Αποθήκευση» sends ONLY what changed (`PATCH`) ⇒ «Αποθηκεύτηκε.» ⇒ the list of its office. A name the office has ⇒
 *   under its field; a document issued meanwhile (`SERIES_LOCKED`) ⇒ the series read again and the page's words.
 * - «Αρχειοθέτηση σειράς» (it issued) / «Διαγραφή σειράς» (it issued nothing) ask first (U-255) with what follows, from
 *   the server's facts alone ⇒ `archive` (screen 102's) or `DELETE` ⇒ «Η σειρά … αρχειοθετήθηκε / διαγράφηκε» ⇒ the list.
 *   A refusal of the window in a toast (D-W61-4U); a card payment that waits says the series' own note.
 * - A series that is gone (another tab, a reload) leaves for the section. 🔴 D-W61-6H: an ended licence writes nothing.
 */
export function useTillSeriesDetail(options: {
	locale: () => SupportedLocale;
	seriesId: () => string;
	places: () => readonly TillOfficePlace[] | null;
	readOnly: () => boolean;
	links: () => TillSeriesLinks;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const seriesRead = createQuery(() => ({
		...tillSeriesDetailQuery(options.seriesId()),
		enabled: browser
	}));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const read = $derived({
		data: seriesRead.data,
		isError: seriesRead.isError,
		error: seriesRead.error
	});
	const series = $derived(read.data ?? null);
	// The office's other series: a name another of them has is taken (the server's rule, `seDup`).
	const listRead = createQuery(() => ({
		...tillSeriesQuery(series?.officeId ?? '', false),
		enabled: browser && series !== null && !options.readOnly()
	}));
	const others = $derived(listRead.data ?? []);
	// 🔴 D-W61-6C: the two taxes' lines — only a series that carries them (2.1).
	const taxesRead = createQuery(() => ({
		...tillSeriesTaxesQuery(options.seriesId()),
		enabled: browser && series?.isTaxFee === true
	}));
	const taxes = $derived(taxesRead.data ?? null);

	const view = $derived.by((): TillSeriesDetailView => {
		if (read.data) return 'ready';
		return read.isError ? 'failed' : 'loading';
	});
	// A series that is not there (another doctor's, archived or deleted meanwhile, or a broken answer): the section.
	const gone = $derived(
		(read.error instanceof ApiError && read.error.status === 404) ||
			(seriesRead.isSuccess && read.data === null)
	);
	// The page leaves once its write is done: nothing read after it decides where it goes.
	let leaving = false;
	$effect(() => {
		if (!gone || leaving) return;
		leaving = true;
		// The section's address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		untrack(() => void goto(options.links().list, { replaceState: true }));
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [read.error, listRead.error, taxesRead.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const saved = $derived(series ? tillSeriesSaved(series) : null);
	// What the doctor typed since the page opened; until then each value IS the saved one.
	let draft = $state<Partial<TillSeriesValues>>({});
	const values = $derived<TillSeriesValues | null>(saved ? { ...saved, ...draft } : null);
	let tried = $state(false);
	// The name the server said the office has (`SERIES_NAME_TAKEN`), until it is written again.
	let refusedName = $state<string | null>(null);
	let failure = $state<string | null>(null);
	let asked = $state(false);

	const open = $derived(series !== null && series.issuedCount === 0);
	const taken = $derived(
		series !== null &&
			values !== null &&
			open &&
			values.name.trim() !== series.code &&
			(isTillSeriesNameTaken(values.name, others, series.id) ||
				(refusedName !== null && refusedName === values.name.trim()))
	);
	const problems = $derived(
		values ? tillSeriesProblems(values, { tried, taken, startShown: open }) : null
	);
	const plan = $derived(
		series && saved && values ? tillSeriesChangePlan(series, saved, values) : null
	);

	const writer = createMutation<unknown, unknown, TillSeriesChange>(() => ({
		networkMode: 'always' as const,
		mutationFn: (change) => updateTillSeries(options.seriesId(), change)
	}));
	const remover = createMutation<unknown, unknown, boolean>(() => ({
		networkMode: 'always' as const,
		mutationFn: (archive) =>
			archive ? archiveTillSeries(options.seriesId()) : deleteTillSeries(options.seriesId())
	}));
	const opts = () => ({ locale: options.locale() });

	/** A field's new value; a refusal's words go with the change. */
	function take(next: Partial<TillSeriesValues>) {
		if (options.readOnly()) return;
		draft = { ...draft, ...next };
		failure = null;
	}

	/** Leave for the list of the series' office, in place of this page in the history. */
	function toList(officeId: string | null) {
		leaving = true;
		const to = officeId ? options.links().office(officeId) : options.links().list;
		// The office's list, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(to, { replaceState: true });
	}

	/** A refusal of «Αποθήκευση»: the session, the name under its field, a lock read again; else the page's words. */
	async function refuseSave(reason: TillSeriesFailure) {
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'name-taken') {
			refusedName = values?.name.trim() ?? null;
			await refreshAfterSeriesWrite(client, options.onWrite);
			return;
		}
		if (reason === 'series-locked') {
			// The name and the number locked meanwhile: what was typed in them goes, the series is read again.
			const kept: Partial<TillSeriesValues> = {};
			if (draft.description !== undefined) kept.description = draft.description;
			if (draft.isDefault !== undefined) kept.isDefault = draft.isDefault;
			draft = kept;
		}
		if (reason !== 'rate-limited') await refreshAfterSeriesWrite(client, options.onWrite);
		failure = tillSeriesPageFailureText(reason, options.locale());
	}

	return {
		get view() {
			return view;
		},
		/** The series as the server keeps it (`null` while read). */
		get series() {
			return series;
		},
		/** The office's street and number (`till.js` `of[1]`), `null` while the offices are read. */
		get officeTitle() {
			const officeId = series?.officeId;
			return options.places()?.find((place) => place.id === officeId)?.title ?? null;
		},
		/** Its tax rules (`null`: not read, or none to read). */
		get taxes() {
			return taxes;
		},
		get values() {
			return values;
		},
		get problems() {
			return problems;
		},
		/** The series issued nothing yet: its name and its start number still change. */
		get open() {
			return open;
		},
		/** «Αποθήκευση» lights up with a change and while no field is wrong. */
		get changed() {
			return plan !== null;
		},
		get saving() {
			return writer.isPending;
		},
		get failure() {
			return failure;
		},
		/** The window «Αρχειοθέτηση / Διαγραφή σειράς;» is open. */
		get asked() {
			return asked;
		},
		get removing() {
			return remover.isPending;
		},
		retry() {
			void seriesRead.refetch();
		},
		typeName(next: string) {
			if (!open) return;
			take({ name: tillSeriesNameTyped(next) });
		},
		typeDescription(next: string) {
			take({ description: tillSeriesDescriptionTyped(next) });
		},
		typeStart(next: string) {
			if (!open) return;
			take({ start: tillSeriesStartTyped(next) });
		},
		toggleDefault() {
			if (!values || series?.isOnlyOfKind) return;
			take({ isDefault: !values.isDefault });
		},
		/** «Άκυρο»: the list of the series' office. */
		cancel() {
			toList(series?.officeId ?? null);
		},
		/** 🔴 D-W61-63 «Αποθήκευση»: only what changed; nothing while a field is wrong. */
		async save() {
			if (writer.isPending || options.readOnly() || !series || !values) return;
			tried = true;
			failure = null;
			const now = tillSeriesProblems(values, { tried: true, taken, startShown: open });
			if (now.name || now.start || plan === null) return;
			const officeId = series.officeId;
			try {
				await writer.mutateAsync(plan);
			} catch (error) {
				await refuseSave(readTillSeriesFailure(error));
				return;
			}
			leaving = true;
			await refreshAfterSeriesWrite(client, options.onWrite);
			draft = {};
			tried = false;
			refusedName = null;
			toasts?.show({ message: m.doctor_photos_saved({}, opts()) });
			toList(officeId);
		},
		/** U-255: the window first; nothing changes before its first button. 🔴 D-W61-6H: never with an ended licence. */
		ask(next: boolean) {
			if (next && (options.readOnly() || !series || series.busy)) return;
			if (!next && remover.isPending) return;
			failure = null;
			asked = next;
		},
		/** 🔴 D-W61-6D: the window's first button — `archive` (it issued) or `DELETE` (it issued nothing). */
		async remove() {
			if (!series || remover.isPending || options.readOnly()) return;
			const removed = series;
			try {
				await remover.mutateAsync(removed.issuedCount > 0);
			} catch (error) {
				asked = false;
				const reason = readTillSeriesFailure(error);
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				if (reason !== 'rate-limited') await refreshAfterSeriesWrite(client, options.onWrite);
				toasts?.show({ message: tillSeriesPageFailureText(reason, options.locale()) });
				return;
			}
			leaving = true;
			asked = false;
			await refreshAfterSeriesWrite(client, options.onWrite, removed.id);
			toasts?.show({ message: tillSeriesRemovedText(removed, options.locale()) });
			toList(removed.officeId);
		}
	};
}

export type TillSeriesDetail = ReturnType<typeof useTillSeriesDetail>;
