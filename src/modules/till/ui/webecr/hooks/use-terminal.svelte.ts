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
import { readTillWebEcrFailure, type TillWebEcrFailure } from '$modules/till/api/failure';
import {
	linkTillWebEcrOffice,
	removeTillWebEcrTerminal,
	tillWebEcrTerminalQuery,
	unlinkTillWebEcrOffice,
	updateTillWebEcrTerminal,
	type TillWebEcrChange
} from '$modules/till/api/webecr';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { joinTillOffices, type TillOfficePlace } from '$modules/till/lib/offices';
import {
	tillWebEcrNameOf,
	tillWebEcrNameTyped,
	tillWebEcrOfficeChoices,
	tillWebEcrOfficeToggle,
	tillWebEcrRemoveWords,
	tillWebEcrTitle
} from '$modules/till/lib/webecr';
import type { TillWebEcrLinks } from '../types';
import { refreshAfterWebEcrWrite } from './refresh';

/** Where the terminal's page stands: its reads on their way, one without an answer, or the terminal. */
export type TillWebEcrTerminalView = 'loading' | 'failed' | 'ready';

/** The window over the page: the name's, the removal's question; `null` none. */
export type TillWebEcrTerminalSheet = 'name' | 'remove' | null;

/**
 * Wave 6.2 · screen 122, the terminal's page (U-292, U-255; D-W62-32 … 35, 38; `sale.js` `tmEcrPage`, `tmSheet` `ename` /
 * `erm`, `q-tmecron`, `q-tmename*`, `q-tmecroff`, `q-tmerm*`): ONE terminal of the doctor's.
 * - Reads: the terminal; the offices' tills (the rows of «Ιατρεία»: every office with a till, and those it shows in).
 * - Every control saves by itself (no bar): «Ανοιχτό για πληρωμές» (`PATCH`, its toast), the name in its window (`PATCH`,
 *   «Αποθηκεύτηκε.»; empty is none), an office's box (`POST` / `DELETE …/links`; its last office never leaves: «Χρειάζεται
 *   τουλάχιστον ένα ιατρείο. …», at once and as the server's 409), «Αφαίρεση τερματικού» (U-255: the question first, with
 *   «σταματά κι αυτό» for each office whose IRIS it alone carries; «Δεν αφαιρείται ακόμη» while a payment on it waits —
 *   before the question, and as the server's 409) ⇒ «Το τερματικό «…» αφαιρέθηκε.» ⇒ 121.
 * - After each write 121's lists, the page, 120's menus and the readiness are read again. Every refusal in the page's
 *   words, never the server's. 🔴 D-W62-01: an ended licence writes nothing. A terminal that is gone ⇒ 121.
 */
export function useTillWebEcrTerminal(options: {
	locale: () => SupportedLocale;
	terminalId: () => string;
	officeId: () => string | null;
	places: () => readonly TillOfficePlace[] | null;
	readOnly: () => boolean;
	links: () => TillWebEcrLinks;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const terminalRead = createQuery(() => ({
		...tillWebEcrTerminalQuery(options.terminalId()),
		enabled: browser
	}));
	const branchesRead = createQuery(() => ({ ...tillBranchesQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const terminal = $derived({
		data: terminalRead.data,
		error: terminalRead.error,
		isSuccess: terminalRead.isSuccess
	});
	const branches = $derived({ data: branchesRead.data, error: branchesRead.error });
	const view = $derived.by((): TillWebEcrTerminalView => {
		if (terminal.data) return 'ready';
		return terminal.data === undefined && terminal.error ? 'failed' : 'loading';
	});
	const offices = $derived.by(() => {
		const places = options.places();
		return places && branches.data ? joinTillOffices(places, branches.data) : null;
	});
	/** «‹» and every way out: 121 of the office it was opened from, else of one it shows in. */
	const back = $derived(options.officeId() ?? terminal.data?.officeIds[0] ?? null);

	let leaving = false;
	function toList() {
		if (leaving) return;
		leaving = true;
		// The section's address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().terminals(back), { replaceState: true });
	}
	// A terminal that is not there (another doctor's, removed meanwhile, a broken answer): 121, in its place.
	$effect(() => {
		const gone =
			(terminal.error instanceof ApiError && terminal.error.status === 404) ||
			(terminal.isSuccess && terminal.data === null);
		if (gone) untrack(() => toList());
	});
	let ended: unknown = null;
	$effect(() => {
		const error = [terminal.error, branches.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let sheet = $state<TillWebEcrTerminalSheet>(null);
	let typedName = $state('');
	let nameFailure = $state<string | null>(null);
	let lastOffice = $state(false);
	// The office whose box was pressed, while its write is on its way (the box shows what was asked).
	let officeAsked = $state<{ id: string; on: boolean } | null>(null);

	const updater = createMutation<unknown, unknown, TillWebEcrChange>(() => ({
		networkMode: 'always' as const,
		mutationFn: (change) => updateTillWebEcrTerminal(options.terminalId(), change)
	}));
	const linker = createMutation<void, unknown, { officeId: string; on: boolean }>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ officeId, on }) =>
			on
				? linkTillWebEcrOffice(options.terminalId(), officeId)
				: unlinkTillWebEcrOffice(options.terminalId(), officeId)
	}));
	const remover = createMutation<void, unknown, void>(() => ({
		networkMode: 'always' as const,
		mutationFn: () => removeTillWebEcrTerminal(options.terminalId())
	}));

	const linked = $derived(terminal.data?.officeIds ?? []);

	/**
	 * A refused write — the session's ends it; too many says its bound; anything else reads the page again (a terminal
	 * gone leaves for 121) and says the change was not saved, unless `own` says it in the page's place.
	 */
	async function refuse(error: unknown, own?: (reason: TillWebEcrFailure) => boolean) {
		const reason = readTillWebEcrFailure(error);
		const locale = options.locale();
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'rate-limited') {
			toasts?.show({ message: tillWriteFailureText('rate-limited', locale) });
			return;
		}
		await refreshAfterWebEcrWrite(client, options.onWrite);
		if (own?.(reason)) return;
		toasts?.show({ message: tillWriteFailureText('unknown', locale) });
		if (reason === 'gone') toList();
	}

	const busy = $derived(
		updater.isPending || linker.isPending || remover.isPending || options.readOnly()
	);

	return {
		get view() {
			return view;
		},
		get terminal() {
			return terminal.data ?? null;
		},
		/** The terminal's name — its own, else «Τερματικό {TID}». */
		get title() {
			return terminal.data ? tillWebEcrTitle(terminal.data, options.locale()) : '';
		},
		/** «‹»: 121 of the office it was opened from. */
		get backHref() {
			return options.links().terminals(back);
		},
		/** 🔴 D-W62-3A: the rows of «Ιατρεία» (shown with two or more), the offices it shows in. */
		get officeChoices() {
			return offices ? tillWebEcrOfficeChoices(offices, linked) : [];
		},
		get linked() {
			if (!officeAsked) return linked;
			const { id, on } = officeAsked;
			return on ? [...linked, id] : linked.filter((entry) => entry !== id);
		},
		/** «Χρειάζεται τουλάχιστον ένα ιατρείο. …» under the boxes. */
		get lastOffice() {
			return lastOffice;
		},
		get sheet() {
			return sheet;
		},
		get typedName() {
			return typedName;
		},
		get nameFailure() {
			return nameFailure;
		},
		get savingName() {
			return updater.isPending && sheet === 'name';
		},
		get switching() {
			return updater.isPending && sheet === null;
		},
		get removing() {
			return remover.isPending;
		},
		/** The removal's window: «Δεν αφαιρείται ακόμη», or the question with what stops and what stays. */
		get removeWords() {
			return terminal.data
				? tillWebEcrRemoveWords(terminal.data, offices ?? [], options.locale())
				: null;
		},
		retry() {
			if (terminalRead.isError) void terminalRead.refetch();
			if (branchesRead.isError) void branchesRead.refetch();
		},
		/** 🔴 D-W62-38 «Ανοιχτό για πληρωμές» (`q-tmecron`): stored at once, then its toast. */
		async toggleOpen(next: boolean) {
			if (busy || terminal.data?.state === 'waiting') return;
			try {
				await updater.mutateAsync({ isEnabled: next });
			} catch (error) {
				await refuse(error);
				return;
			}
			await refreshAfterWebEcrWrite(client, options.onWrite);
			const locale = { locale: options.locale() };
			toasts?.show({
				message: next ? m.till_webecr_opened({}, locale) : m.till_webecr_closed_now({}, locale)
			});
		},
		/** 🔴 D-W62-32 «Αλλαγή» (`q-tmename`): the name's window, the field with the name it has (none: empty). */
		openName() {
			if (options.readOnly() || !terminal.data) return;
			typedName = terminal.data.name ?? '';
			nameFailure = null;
			sheet = 'name';
		},
		typeName(raw: string) {
			if (updater.isPending) return;
			typedName = tillWebEcrNameTyped(raw);
			nameFailure = null;
		},
		/** 🔴 D-W62-32 «Αποθήκευση» of the name (`q-tmenamesave`): empty is none («Τερματικό {TID}»), «Αποθηκεύτηκε.». */
		async saveName() {
			if (busy) return;
			try {
				await updater.mutateAsync({ name: tillWebEcrNameOf(typedName) });
			} catch (error) {
				const reason = readTillWebEcrFailure(error);
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				if (reason !== 'rate-limited') await refreshAfterWebEcrWrite(client, options.onWrite);
				nameFailure = tillWriteFailureText(
					reason === 'rate-limited' ? 'rate-limited' : 'unknown',
					options.locale()
				);
				if (reason === 'gone') toList();
				return;
			}
			await refreshAfterWebEcrWrite(client, options.onWrite);
			sheet = null;
			typedName = '';
			toasts?.show({ message: m.doctor_photos_saved({}, { locale: options.locale() }) });
		},
		/**
		 * 🔴 D-W62-33 (`q-tmecroff`): an office's box — shows the terminal there or takes it away; its last office never
		 * leaves (the line under the boxes, nothing sent).
		 */
		async toggleOffice(officeId: string) {
			if (busy || !terminal.data) return;
			const action = tillWebEcrOfficeToggle(linked, officeId);
			if (action === 'last') {
				lastOffice = true;
				return;
			}
			lastOffice = false;
			const on = action === 'link';
			officeAsked = { id: officeId, on };
			try {
				await linker.mutateAsync({ officeId, on });
			} catch (error) {
				officeAsked = null;
				await refuse(error, (reason) => {
					if (reason !== 'last-office') return false;
					lastOffice = true;
					return true;
				});
				return;
			}
			await refreshAfterWebEcrWrite(client, options.onWrite);
			officeAsked = null;
		},
		/** 🔴 U-255 «Αφαίρεση τερματικού» (`q-tmerm`): the window first; nothing changes before its first button. */
		askRemove() {
			if (options.readOnly() || !terminal.data) return;
			sheet = 'remove';
		},
		/** The window closes (never while its write is on its way). */
		close() {
			if (updater.isPending || remover.isPending) return;
			sheet = null;
			typedName = '';
			nameFailure = null;
		},
		/** 🔴 D-W62-34 / 35 (`q-tmermgo`): `DELETE` ⇒ «Το τερματικό «{όνομα}» αφαιρέθηκε.» ⇒ 121. */
		async remove() {
			const facts = terminal.data;
			if (busy || !facts || facts.hasUndecidedPayment) return;
			const name = tillWebEcrTitle(facts, options.locale());
			try {
				await remover.mutateAsync();
			} catch (error) {
				// 🔴 D-W62-34: a payment that waits — read again, the window says «Δεν αφαιρείται ακόμη» in its place.
				await refuse(error, (reason) => reason === 'undecided');
				return;
			}
			leaving = true;
			await refreshAfterWebEcrWrite(client, options.onWrite);
			sheet = null;
			toasts?.show({ message: m.till_webecr_removed({ name }, { locale: options.locale() }) });
			// The section's address, already resolved by the screen in the page's language.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(options.links().terminals(back), { replaceState: true });
		}
	};
}

export type TillWebEcrTerminal = ReturnType<typeof useTillWebEcrTerminal>;
