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
import {
	readTillPaymentMethodsFailure,
	type TillPaymentMethodsFailure
} from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	setTillPaymentMethods,
	tillOfficeMenuQuery,
	type TillPaymentMethodRow
} from '$modules/till/api/payment-methods';
import { tillCardTerminalsQuery } from '$modules/till/api/terminals';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { joinTillOffices, type TillOfficePlace } from '$modules/till/lib/offices';
import {
	isSameTillPayOrder,
	tillPayMethodLines,
	tillPayMethodsBody,
	tillPayMethodsHidden,
	tillPayMethodsMove,
	tillPayMethodsShown,
	tillPayMethodsToggle,
	type TillPayMethodKind
} from '$modules/till/lib/pay-methods';
import { tillSeriesOfficeChoices, tillSeriesOfficeOf } from '$modules/till/lib/series';
import { tillPayDevices } from '$modules/till/lib/terminals';
import type { TillPayMethodsLinks, TillPayMethodsView } from '../types';

/**
 * Wave 6.2 · screen 120 «Τρόποι πληρωμής» (U-290, U-289; D-W62-13 … 18; `sale.js` `payMethodsBody`, `pmAct`): the menu of
 * ONE office and what the page does with it.
 * - 🔴 D-W62-1G: the office is 102's choice — every office of the doctor's («χωρίς ταμείο» under one without a till), the
 *   one its address names when it is the doctor's, else 102's first (`tillSeriesOfficeOf`); another is picked by the
 *   address (`?office=<id>`). An office without a till has no «Πληρωμή»: 102's note, no menu read.
 * - Two reads: the tills of the offices and, for an office with a till, its menu with `configured` (its bundle); the page
 *   shows one row per way (U-290, D-W62-17). 🔴 D-W62-2D: and the office's devices (screen 121's read) for the line of
 *   «Κάρτα» — each device whose card works by its name; without an answer the providers alone (nothing waits for it).
 * - What is changed is the page's own until «Αποθήκευση» (the order of «Στην πληρωμή», for this office): a switch, «Πιο
 *   πάνω» / «Πιο κάτω»; the last way never goes («Χρειάζεται τουλάχιστον ένας τρόπος πληρωμής.»); «Άκυρο» puts the saved
 *   menu back; another office drops what was changed.
 * - «Αποθήκευση» sends the WHOLE menu (`PUT`), then the menus, the bundle and the readiness are read again (96 / 98 dots)
 *   and `onWrite` (the screen: the doctor's readiness). Every refusal in the page's words, never the server's.
 * - 🔴 D-W62-01: an ended licence reads and writes nothing.
 */
export function useTillPayMethods(options: {
	locale: () => SupportedLocale;
	officeId: () => string | null;
	places: () => readonly TillOfficePlace[] | null;
	placesFailed: () => boolean;
	readOnly: () => boolean;
	links: () => TillPayMethodsLinks;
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
	// 🔴 D-W62-1G: the office whose «Πληρωμή» there is — one with a till; its menu is read only then.
	const tillOffice = $derived(office?.branch ? office : null);

	const menuRead = createQuery(() => ({
		...tillOfficeMenuQuery(tillOffice?.id ?? ''),
		enabled: browser && tillOffice !== null
	}));
	const menu = $derived({
		data: menuRead.data,
		isError: menuRead.isError,
		error: menuRead.error
	});
	const devicesRead = createQuery(() => ({
		...tillCardTerminalsQuery(tillOffice?.id ?? ''),
		enabled: browser && tillOffice !== null
	}));
	const devices = $derived(devicesRead.data ? tillPayDevices(devicesRead.data) : null);
	const lines = $derived(menu.data ? tillPayMethodLines(menu.data.rows) : []);
	const saved = $derived(tillPayMethodsShown(lines));

	// What was changed, for the office it was changed in (another office never shows it).
	let draft = $state<{ officeId: string; shown: TillPayMethodKind[] } | null>(null);
	let sorting = $state(false);
	let refused = $state(false);
	let saving = $state(false);

	// «Στην πληρωμή»: the changed order of this office, else the saved one — only ways that are set up.
	const shown = $derived.by(() => {
		const own = draft && office && draft.officeId === office.id ? draft.shown : saved;
		return own.filter((kind) => lines.some((line) => line.kind === kind && line.ready));
	});
	const hidden = $derived(tillPayMethodsHidden(lines, shown));
	const changed = $derived(!isSameTillPayOrder(shown, saved));

	const view = $derived.by((): TillPayMethodsView => {
		if (options.placesFailed() || (branches.data === undefined && branches.isError)) {
			return 'failed';
		}
		if (!offices) return 'loading';
		if (!office) return 'failed';
		if (!office.branch) return 'no-till';
		if (menu.data === undefined) return menu.isError ? 'failed' : 'loading';
		return 'ready';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [branches.error, menu.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const writer = createMutation<
		TillPaymentMethodRow[],
		unknown,
		{ officeId: string; rows: TillPaymentMethodRow[] }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ officeId, rows }) => setTillPaymentMethods(officeId, rows)
	}));

	const opts = () => ({ locale: options.locale() });

	/** What a write changed: every menu (the bundle's included) and the till's readiness (read now), then the screen's. */
	async function afterWrite() {
		await Promise.all([
			client.invalidateQueries({ queryKey: tillQueryKeys.paymentMethods() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.readiness() })
		]);
		options.onWrite?.();
	}

	/**
	 * A refused «Αποθήκευση» — the session's ends it; a menu that works for nothing says the last way's words under the list
	 * (the menu read again: a terminal may have gone); too many says its bound; anything else reads the page again and says
	 * the change was not saved. What was changed stays.
	 */
	async function refuse(reason: TillPaymentMethodsFailure) {
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'rate-limited') {
			toasts?.show({ message: tillWriteFailureText('rate-limited', options.locale()) });
			return;
		}
		await afterWrite();
		if (reason === 'gone') await client.invalidateQueries({ queryKey: tillQueryKeys.branches() });
		if (reason === 'none-offered') {
			refused = true;
			return;
		}
		toasts?.show({ message: tillWriteFailureText('unknown', options.locale()) });
	}

	function change(next: TillPayMethodKind[]) {
		if (tillOffice) draft = { officeId: tillOffice.id, shown: next };
	}

	return {
		get view() {
			return view;
		},
		/** The office the page shows (`null` while read). */
		get office() {
			return office;
		},
		/** 🔴 D-W62-14 · D-W62-1G: the box «Ιατρείο» only with two offices or more (102's). */
		get many() {
			return (offices?.length ?? 0) > 1;
		},
		/** 🔴 D-W62-1G: every office of «Ιατρείο» — «έδρα» for the seat, «χωρίς ταμείο» (102's choice). */
		get officeChoices() {
			return offices ? tillSeriesOfficeChoices(offices, options.locale()) : [];
		},
		/** Each way of the page as the menu holds it (D-W62-17). */
		get lines() {
			return lines;
		},
		/** 🔴 D-W62-2D: the office's devices whose card works, by name (the line under «Κάρτα»; `null` not read). */
		get devices() {
			return devices;
		},
		/** WebECR terminals of the office that work, by name and TID (the line under «Κάρτα», D-W62-3C). */
		get webEcrTerminals() {
			return menu.data?.webEcrTerminals ?? [];
		},
		/** «Στην πληρωμή», in its order. */
		get shown() {
			return shown;
		},
		/** «Δεν φαίνονται», in the page's order. */
		get hidden() {
			return hidden;
		},
		get changed() {
			return changed;
		},
		/** «Αλλαγή σειράς» pressed (arrows in the switches' place) — while two ways or more are shown. */
		get sorting() {
			return sorting && shown.length > 1;
		},
		/** «Χρειάζεται τουλάχιστον ένας τρόπος πληρωμής.» (the last way pressed, or the server's same refusal). */
		get refused() {
			return refused;
		},
		get saving() {
			return saving;
		},
		retry() {
			if (options.placesFailed()) options.onRetryPlaces();
			if (branches.isError) void branchesRead.refetch();
			if (menu.isError) void menuRead.refetch();
		},
		/** 🔴 D-W62-14: another office — its address (`?office=<id>`); what was changed here is dropped (`pmAct` `q-pmof`). */
		pickOffice(officeId: string) {
			draft = null;
			sorting = false;
			refused = false;
			// The section's address with the office, already resolved by the screen in the page's language.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(options.links().office(officeId), { replaceState: true, keepFocus: true });
		},
		/** 🔴 D-W62-14 (`pmAct` `q-pmsw`): a switch — on last, off unless the last one. */
		toggle(kind: TillPayMethodKind) {
			if (options.readOnly() || saving) return;
			const next = tillPayMethodsToggle(shown, kind, lines);
			refused = next.refused;
			if (!next.refused) change(next.shown);
		},
		/** 🔴 D-W62-14 (`pmAct` `q-pmmv`): «Πιο πάνω» (`-1`) / «Πιο κάτω» (`1`). */
		move(kind: TillPayMethodKind, by: -1 | 1) {
			if (options.readOnly() || saving) return;
			change(tillPayMethodsMove(shown, kind, by));
		},
		/** «Αλλαγή σειράς» ⇄ «Τέλος». */
		toggleSorting() {
			if (options.readOnly()) return;
			sorting = !sorting;
		},
		/** «Άκυρο»: the saved menu back. */
		cancel() {
			if (saving) return;
			draft = null;
			refused = false;
			sorting = false;
		},
		/** «Αποθήκευση»: the WHOLE menu of the office (`PUT`, D-W62-17) ⇒ «Αποθηκεύτηκε. Η «Πληρωμή» δείχνει …». */
		async save() {
			const at = tillOffice;
			const facts = menu.data;
			if (options.readOnly() || saving || !changed || !at || !facts) return;
			saving = true;
			refused = false;
			try {
				await writer.mutateAsync({
					officeId: at.id,
					rows: tillPayMethodsBody(facts.rows, shown)
				});
			} catch (error) {
				await refuse(readTillPaymentMethodsFailure(error));
				saving = false;
				return;
			}
			await afterWrite();
			draft = null;
			sorting = false;
			saving = false;
			toasts?.show({ message: m.till_pay_methods_saved({}, opts()) });
		}
	};
}

export type TillPayMethods = ReturnType<typeof useTillPayMethods>;
