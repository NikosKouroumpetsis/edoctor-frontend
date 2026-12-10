import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { m } from '$paraglide/messages.js';
import { tillBranchesQuery } from '$modules/till/api/branches';
import { readTillTerminalsFailure, type TillTerminalsFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	removeTillStationCard,
	setTillOfficeIris,
	tillCardTerminalsQuery,
	tillWebEcrTerminalsQuery,
	type TillIrisProvider
} from '$modules/till/api/terminals';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { joinTillOffices, type TillOfficePlace } from '$modules/till/lib/offices';
import { tillSeriesOfficeChoices, tillSeriesOfficeOf } from '$modules/till/lib/series';
import { tillIrisPicked, tillIrisSavedText } from '$modules/till/lib/terminals';
import type { TillTerminalsLinks, TillTerminalsSheet, TillTerminalsView } from '../types';

/**
 * Wave 6.2 · screen 121 «Τερματικά καρτών» (U-291; D-W62-28, 2C, 2E; `sale.js` `terminalsBody`, `tmSheet`, `tmAct`): ONE
 * office's devices, WebECR terminals, IRIS and the doctor's Worldline account, and what the page does with them.
 * - The office is 102's choice (D-W62-1G, as 120): every office of the doctor's, the one its address names when it is his,
 *   else 102's first; another is picked by the address (`?office=<id>`). An office without a till: 102's note, nothing read.
 * - Three reads for an office with a till: its devices / IRIS / Worldline (`card-terminals`) and its WebECR terminals.
 * - Every window saves by itself (no bar, `121-terminals.html` «Αποθήκευση»): a card taken off another device (U-255: its
 *   question first), the IRIS's provider; the Worldline account in its own form (`useTillWorldline`). After each write the
 *   page, 120's menu and line (`paymentMethods`, `terminals`) and the readiness (96 / 98) are read again, then `onWrite`.
 * - Every refusal in the page's words, never the server's. 🔴 D-W62-01: an ended licence writes nothing.
 */
export function useTillTerminals(options: {
	locale: () => SupportedLocale;
	officeId: () => string | null;
	places: () => readonly TillOfficePlace[] | null;
	placesFailed: () => boolean;
	readOnly: () => boolean;
	links: () => TillTerminalsLinks;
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
	// 🔴 D-W62-1G: 102's choice over every office (an unknown or another doctor's address ⇒ its first).
	const office = $derived(offices ? tillSeriesOfficeOf(options.officeId(), offices) : null);
	// The office whose terminals there are — one with a till; they are read only then.
	const tillOffice = $derived(office?.branch ? office : null);

	const cardRead = createQuery(() => ({
		...tillCardTerminalsQuery(tillOffice?.id ?? ''),
		enabled: browser && tillOffice !== null
	}));
	const webEcrRead = createQuery(() => ({
		...tillWebEcrTerminalsQuery(tillOffice?.id ?? ''),
		enabled: browser && tillOffice !== null
	}));
	const card = $derived({ data: cardRead.data, isError: cardRead.isError, error: cardRead.error });
	const webEcr = $derived({
		data: webEcrRead.data,
		isError: webEcrRead.isError,
		error: webEcrRead.error
	});

	const view = $derived.by((): TillTerminalsView => {
		if (options.placesFailed() || (branches.data === undefined && branches.isError)) {
			return 'failed';
		}
		if (!offices) return 'loading';
		if (!office) return 'failed';
		if (!office.branch) return 'no-till';
		const reads = [card, webEcr];
		if (reads.every((read) => read.data !== undefined)) return 'ready';
		return reads.some((read) => read.data === undefined && read.isError) ? 'failed' : 'loading';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [branches.error, card.error, webEcr.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let sheet = $state<TillTerminalsSheet>(null);
	const remover = createMutation<
		{ irisStopped: boolean },
		unknown,
		{ officeId: string; stationId: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ officeId, stationId }) => removeTillStationCard(officeId, stationId)
	}));
	const iriser = createMutation<
		void,
		unknown,
		{ officeId: string; provider: TillIrisProvider | null }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ officeId, provider }) => setTillOfficeIris(officeId, provider)
	}));

	const stations = $derived(card.data?.stations ?? []);
	const stationOf = (id: string) => stations.find((station) => station.id === id) ?? null;

	/** What a write changed: this page, 120's menus and line, and the till's readiness (read now), then the screen's. */
	async function afterWrite() {
		await Promise.all([
			client.invalidateQueries({ queryKey: tillQueryKeys.terminals() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.paymentMethods() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.readiness() })
		]);
		options.onWrite?.();
	}

	/**
	 * A refused write — the session's ends it; too many says its bound; anything else (gone, changed meanwhile, the licence,
	 * the server's check, the network) reads the page again and says the change was not saved.
	 */
	async function refuse(reason: TillTerminalsFailure) {
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		const locale = options.locale();
		if (reason === 'rate-limited') {
			toasts?.show({ message: tillWriteFailureText('rate-limited', locale) });
			return;
		}
		await afterWrite();
		toasts?.show({ message: tillWriteFailureText('unknown', locale) });
	}

	return {
		get view() {
			return view;
		},
		/** The office the page shows (`null` while read). */
		get office() {
			return office;
		},
		/** 🔴 D-W62-1G: the box «Ιατρείο» only with two offices or more (102's). */
		get many() {
			return (offices?.length ?? 0) > 1;
		},
		/** 🔴 D-W62-1G: every office of «Ιατρείο» — «έδρα» for the seat, «χωρίς ταμείο» (102's choice). */
		get officeChoices() {
			return offices ? tillSeriesOfficeChoices(offices, options.locale()) : [];
		},
		/** The office's devices, IRIS and Worldline account (`null` while read). */
		get facts() {
			return card.data ?? null;
		},
		/** The office's WebECR terminals (`[]` while read). */
		get webEcr() {
			return webEcr.data ?? [];
		},
		/** The window over the page (`null` none). */
		get sheet() {
			return sheet;
		},
		/** The device of the window, while it is still the office's (`null` none). */
		get sheetStation() {
			return sheet?.kind === 'device' || sheet?.kind === 'remove'
				? stationOf(sheet.stationId)
				: null;
		},
		get removing() {
			return remover.isPending;
		},
		get savingIris() {
			return iriser.isPending;
		},
		afterWrite,
		retry() {
			if (options.placesFailed()) options.onRetryPlaces();
			if (branches.isError) void branchesRead.refetch();
			if (card.isError) void cardRead.refetch();
			if (webEcr.isError) void webEcrRead.refetch();
		},
		/** 🔴 D-W62-1G: another office — its address (`?office=<id>`), in place of this one. */
		pickOffice(officeId: string) {
			sheet = null;
			// The section's address with the office, already resolved by the screen in the page's language.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(options.links().office(officeId), { replaceState: true, keepFocus: true });
		},
		/** 🔴 D-W62-2E (`sale.js` `q-tmdev`): a device's window — its facts, and its card's removal (not with an ended licence). */
		openDevice(stationId: string) {
			if (stationOf(stationId)) sheet = { kind: 'device', stationId };
		},
		/** 🔴 U-255 (`q-tmrm`): «Αφαίρεση κάρτας από τη συσκευή» — the question first, in the device's window's place. */
		askRemove() {
			if (options.readOnly() || sheet?.kind !== 'device') return;
			if (stationOf(sheet.stationId)?.card) sheet = { kind: 'remove', stationId: sheet.stationId };
		},
		/** 🔴 D-W62-28 (`q-tmiris`): the IRIS's choice — while the office has something to go through, never read-only. */
		openIris() {
			if (options.readOnly() || (card.data?.iris.options.length ?? 0) === 0) return;
			sheet = { kind: 'iris' };
		},
		/** 🔴 D-W62-28 (`q-tmwl`): the Worldline account's window (read-only with an ended licence). */
		openWorldline() {
			sheet = { kind: 'worldline' };
		},
		/** The window closes (never while a card's removal is on its way: its question waits for the answer). */
		close() {
			if (remover.isPending) return;
			sheet = null;
		},
		/**
		 * 🔴 D-W62-27 · U-255 (`q-tmrmgo`): the card taken off the device — «Η κάρτα αφαιρέθηκε από το «{συσκευή}».»; the
		 * server stops the IRIS in the same write when it was its last device, and the page reads it again.
		 */
		async remove() {
			const at = tillOffice;
			const station = sheet?.kind === 'remove' ? stationOf(sheet.stationId) : null;
			if (options.readOnly() || remover.isPending || !at || !station?.card) return;
			try {
				await remover.mutateAsync({ officeId: at.id, stationId: station.id });
			} catch (error) {
				sheet = null;
				await refuse(readTillTerminalsFailure(error));
				return;
			}
			sheet = null;
			await afterWrite();
			toasts?.show({
				message: m.till_terminals_removed({ device: station.name }, { locale: options.locale() })
			});
		},
		/**
		 * 🔴 D-W62-28 (`q-tmirisset`): another provider of the IRIS (or «Κανένας») stored at once — the window closes with the
		 * press (the prototype's), then «Αποθηκεύτηκε. Το IRIS γίνεται μέσω …» / «… δεν φαίνεται στην «Πληρωμή».».
		 */
		async pickIris(value: string) {
			const at = tillOffice;
			const facts = card.data;
			if (options.readOnly() || iriser.isPending || !at || !facts) return;
			const provider = tillIrisPicked(facts, value);
			try {
				await iriser.mutateAsync({ officeId: at.id, provider });
			} catch (error) {
				sheet = null;
				await refuse(readTillTerminalsFailure(error));
				return;
			}
			sheet = null;
			await afterWrite();
			toasts?.show({ message: tillIrisSavedText(provider, options.locale()) });
		}
	};
}

export type TillTerminals = ReturnType<typeof useTillTerminals>;
