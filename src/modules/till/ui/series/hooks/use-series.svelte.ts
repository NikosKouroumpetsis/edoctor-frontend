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
import { readTillSeriesFailure, type TillSeriesFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	bootstrapTillSeries,
	restoreTillSeries,
	startTillSeries,
	tillSeriesQuery
} from '$modules/till/api/series';
import { joinTillOffices, type TillOfficePlace } from '$modules/till/lib/offices';
import {
	tillSeriesCreatedText,
	tillSeriesFailureText,
	tillSeriesOfficeChoices,
	tillSeriesOfficeOf
} from '$modules/till/lib/series';
import type { TillSeriesLinks, TillSeriesView } from '../types';

/**
 * Wave 6.1 · screen 102 «Σειρές παραστατικών» (U-251, U-258; D-W61-59 … 5F; `till.js` `srBody`, `srSheet`): the series of
 * ONE office and what the page does with them.
 * - The office: the one its address names when it is the doctor's, else the first (`tillSeriesOfficeOf`); another is
 *   picked by the address (`?office=<id>`), so it stays through a reload and «πίσω».
 * - Three reads: the tills of the offices (which has one), the office's active series and its archived ones (their count
 *   is the closed row's «Αρχειοθετημένες (ν)»; opening it reads them again).
 * - 🔴 D-W61-5C «Η «Νέα απόδειξη» ανοίγει με»: a choice ⇒ `start` ⇒ the window closes; 🔴 D-W61-5E «Επαναφορά» (no window:
 *   it destroys nothing) ⇒ «Η σειρά {κωδικός} κόβει ξανά»; «Δημιουργία βασικών σειρών» ⇒ «Φτιάχτηκαν 6 σειρές…».
 * - Every outcome in a toast (D-W61-4U's way), never the server's words; after every write the office's lists, the till's
 *   readiness (the dots of 98) and the screen's (the doctor's). 🔴 D-W61-5F: an ended licence writes nothing.
 * Each write carries an id only (no secret, U-169): the mutations keep nothing of the doctor's.
 */
export function useTillSeries(options: {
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
	// The office whose series are read: only one with a till (an office without one has none to show).
	const tillOffice = $derived(office?.branch ? office.id : null);

	const activeRead = createQuery(() => ({
		...tillSeriesQuery(tillOffice ?? '', false),
		enabled: browser && tillOffice !== null
	}));
	const archivedRead = createQuery(() => ({
		...tillSeriesQuery(tillOffice ?? '', true),
		enabled: browser && tillOffice !== null
	}));
	const active = $derived({
		data: activeRead.data,
		isError: activeRead.isError,
		error: activeRead.error
	});
	const archived = $derived({ data: archivedRead.data, error: archivedRead.error });

	const view = $derived.by((): TillSeriesView => {
		if (options.placesFailed() || (branches.data === undefined && branches.isError)) {
			return 'failed';
		}
		if (!offices) return 'loading';
		if (!office?.branch) return 'no-till';
		if (active.data === undefined) return active.isError ? 'failed' : 'loading';
		return active.data.length === 0 ? 'empty' : 'list';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [branches.error, active.error, archived.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	// The archived series shown under their row: open for one office (another office opens it closed).
	let archivedOpenFor = $state<string | null>(null);
	let startAsked = $state(false);
	// The start series just pressed, shown chosen while its write is on its way.
	let startChoice = $state<string | null>(null);
	let restoring = $state<string | null>(null);

	const opts = () => ({ locale: options.locale() });

	/** What a write changed: every list of the office (read now), the till's readiness, then the screen's. */
	async function afterWrite() {
		await Promise.all([
			client.invalidateQueries({ queryKey: tillQueryKeys.series() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.readiness() })
		]);
		options.onWrite?.();
	}

	/** A refusal in a toast — the session's ends it; a series or a till that went meanwhile reads the page again first. */
	async function refuse(reason: TillSeriesFailure) {
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason !== 'rate-limited') await afterWrite();
		if (reason === 'gone') await client.invalidateQueries({ queryKey: tillQueryKeys.branches() });
		toasts?.show({ message: tillSeriesFailureText(reason, options.locale()) });
	}

	const starter = createMutation<unknown, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (seriesId) => startTillSeries(seriesId)
	}));
	const restorer = createMutation<{ code: string } | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (seriesId) => restoreTillSeries(seriesId)
	}));
	const bootstrapper = createMutation<number, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (officeId) => bootstrapTillSeries(officeId)
	}));

	return {
		get view() {
			return view;
		},
		/** The office the page shows (`null` while read). */
		get office() {
			return office;
		},
		/** 🔴 D-W61-5A: the box «Ιατρείο» only with two offices or more. */
		get many() {
			return (offices?.length ?? 0) > 1;
		},
		/** 🔴 D-W61-5A: every office of the doctor's for «Ιατρείο» — «έδρα», «χωρίς ταμείο». */
		get officeChoices() {
			return offices ? tillSeriesOfficeChoices(offices, options.locale()) : [];
		},
		/** The office's active series, once read. */
		get series() {
			return active.data ?? [];
		},
		/** The office's archived series, once read (none while read, or when the read was not answered). */
		get archived() {
			return archived.data ?? [];
		},
		get archivedOpen() {
			return tillOffice !== null && archivedOpenFor === tillOffice;
		},
		get startAsked() {
			return startAsked;
		},
		/** The start series pressed while its write is on its way (`null` none). */
		get startChoice() {
			return startChoice;
		},
		get starting() {
			return starter.isPending;
		},
		/** The archived series whose «Επαναφορά» is on its way (`null` none). */
		get restoring() {
			return restoring;
		},
		get bootstrapping() {
			return bootstrapper.isPending;
		},
		retry() {
			if (options.placesFailed()) options.onRetryPlaces();
			if (branches.isError) void branchesRead.refetch();
			if (active.isError) void activeRead.refetch();
		},
		/** 🔴 D-W61-59: another office — its address (`?office=<id>`), in place of this one's in the history. */
		pickOffice(officeId: string) {
			// The section's address with the office, already resolved by the screen in the page's language.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(options.links().office(officeId), { replaceState: true, keepFocus: true });
		},
		/** 🔴 D-W61-5E: «Αρχειοθετημένες (ν)» opens (reading them again, now) or closes. */
		toggleArchived() {
			if (tillOffice === null) return;
			if (archivedOpenFor === tillOffice) {
				archivedOpenFor = null;
				return;
			}
			archivedOpenFor = tillOffice;
			void archivedRead.refetch();
		},
		/** 🔴 D-W61-5C · D-W61-5F: the window of the start series — never with an ended licence. */
		askStart(open: boolean) {
			if (open && options.readOnly()) return;
			if (!open && starter.isPending) return;
			startAsked = open;
		},
		/** 🔴 D-W61-53 · D-W61-5C: a choice of the window — `start` (body `{}`), then the window closes and the list is read. */
		async start(seriesId: string) {
			if (options.readOnly() || starter.isPending) return;
			startChoice = seriesId;
			try {
				await starter.mutateAsync(seriesId);
			} catch (error) {
				startChoice = null;
				startAsked = false;
				await refuse(readTillSeriesFailure(error));
				return;
			}
			await afterWrite();
			startChoice = null;
			startAsked = false;
			toasts?.show({ message: m.doctor_photos_saved({}, opts()) });
		},
		/** 🔴 D-W61-54 · D-W61-5E «Επαναφορά» (no window): `restore` (body `{}`) ⇒ «Η σειρά {κωδικός} κόβει ξανά». */
		async restore(seriesId: string, code: string) {
			if (options.readOnly() || restoring !== null) return;
			restoring = seriesId;
			try {
				const restored = await restorer.mutateAsync(seriesId);
				await afterWrite();
				toasts?.show({
					message: m.till_series_restored({ code: restored?.code ?? code }, opts())
				});
			} catch (error) {
				await refuse(readTillSeriesFailure(error));
			} finally {
				restoring = null;
			}
		},
		/** 🔴 D-W61-5E «Δημιουργία βασικών σειρών»: the six basic series of the office ⇒ «Φτιάχτηκαν {ν} σειρές…». */
		async bootstrap() {
			const officeId = tillOffice;
			if (options.readOnly() || officeId === null || bootstrapper.isPending) return;
			try {
				const created = await bootstrapper.mutateAsync(officeId);
				await afterWrite();
				const message = tillSeriesCreatedText(created, options.locale());
				if (message) toasts?.show({ message });
			} catch (error) {
				await refuse(readTillSeriesFailure(error));
			}
		}
	};
}

export type TillSeries = ReturnType<typeof useTillSeries>;
