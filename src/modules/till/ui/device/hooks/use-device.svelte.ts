import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import { readServerNow } from '$shared/lib/server-clock';
import { readThisUserAgent, userAgentLabel } from '$shared/lib/user-agent';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { readTillOffice, writeTillOffice } from '$shared/storage/till-office-storage';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { tillBranchesQuery } from '$modules/till/api/branches';
import {
	moveTillDevice,
	removeTillDevice,
	tillDevicePrintersQuery,
	tillDevicesQuery,
	updateTillDevice,
	type TillDeviceChange
} from '$modules/till/api/devices';
import {
	readTillDeviceFailure,
	readTillDeviceHeld,
	type TillDeviceFailure
} from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	moveTillBrowserStation,
	readTillBrowserKey,
	readTillBrowserStation
} from '$modules/till/api/stations';
import { tillCardTerminalsQuery, tillWebEcrTerminalsQuery } from '$modules/till/api/terminals';
import { setTillWebEcrShownOnDevice } from '$modules/till/api/webecr';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	tillBrowserDeviceOf,
	tillDeviceCardLine,
	tillDeviceEyebrow,
	tillDeviceFailedLine,
	tillDeviceLead,
	tillDeviceNameLine,
	tillDeviceNameProblem,
	tillDeviceNameProblemText,
	tillDeviceNameTyped,
	tillDeviceOfficeChoices,
	tillDevicePrintRows,
	tillDevicePrintsLine,
	tillDevicePrintsShown,
	tillDeviceRemoveWords,
	tillDeviceWebEcrChoices,
	tillDeviceWebEcrFoot,
	tillDeviceWebEcrShown
} from '$modules/till/lib/device';
import { tillDevicesOfficeOf } from '$modules/till/lib/devices';
import { joinTillOffices, type TillOfficePlace } from '$modules/till/lib/offices';
import type { TillDeviceLinks, TillDeviceSheet, TillDeviceView } from '../types';

/** The card payment that holds a device (its 114), or a hold the server named without both ids (no way to it). */
type Held = { cartId: string; attemptId: string } | 'unnamed';

/**
 * Wave 6.3 · screen 125 «Η συσκευή» (U-301; D-W63-0A, 20 … 27; `review/wave6/print.js` `devicePage`, `sheet`): ONE device of
 * an office — this browser's own station or another device / computer.
 * - Reads (nothing written on opening, D-W63-10): the office's devices (124's list: the device, «αυτός ο υπολογιστής» by
 *   its memory or its device key), its printers (another device's, read only), the office's cards (another device's card)
 *   and WebECR terminals (the boxes), and — for «Ιατρείο» — the other tills' devices (never an office where the same device
 *   has a station already).
 * - Each control saves by itself (no bar): the name in its window (`PATCH`, «Αποθηκεύτηκε.»; 409 `…_NAME_TAKEN` in the
 *   window), «Ιατρείο» (`POST …/move`; this browser's own station moves its memory and its till's office with it; on the
 *   server's 409 of a waiting payment its window gives way to «Δεν αλλάζει ιατρείο ακόμη»), «Τυπώνει αποδείξεις» (`PATCH`),
 *   a WebECR box (`PUT` / `DELETE …/hidden`, one write a press), «Αφαίρεση συσκευής» (U-255: another device only, the
 *   question first; «Δεν αφαιρείται ακόμη» with «Η πληρωμή που περιμένει» on the server's 409).
 * - After each write the office's devices, the terminals' lists and the readiness are read again. Every refusal in the
 *   page's words, never the server's. 🔴 D-W63-26: an ended licence writes nothing. A device not in the office ⇒ 124.
 */
export function useTillDevice(options: {
	locale: () => SupportedLocale;
	stationId: () => string;
	officeId: () => string | null;
	places: () => readonly TillOfficePlace[] | null;
	placesFailed: () => boolean;
	readOnly: () => boolean;
	links: () => TillDeviceLinks;
	onRetryPlaces: () => void;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	// This browser: what its user agent says, and the office its till works in (96's) — each read once, in the browser.
	const agent = readThisUserAgent();
	const deviceOffice = readTillOffice();

	const branchesRead = createQuery(() => ({ ...tillBranchesQuery(), enabled: browser }));
	const branches = $derived({
		data: branchesRead.data,
		isError: branchesRead.isError,
		error: branchesRead.error
	});
	const offices = $derived.by(() => {
		const places = options.places();
		return places && branches.data ? joinTillOffices(places, branches.data) : null;
	});
	const office = $derived(
		offices ? tillDevicesOfficeOf(options.officeId(), deviceOffice, offices) : null
	);
	const tillOffice = $derived(office?.branch ? office : null);
	const officeId = $derived(tillOffice?.id ?? '');

	const devicesRead = createQuery(() => ({
		...tillDevicesQuery(officeId),
		enabled: browser && tillOffice !== null
	}));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const devices = $derived({
		data: devicesRead.data,
		isError: devicesRead.isError,
		isSuccess: devicesRead.isSuccess,
		error: devicesRead.error
	});
	const device = $derived(devices.data?.find((entry) => entry.id === options.stationId()) ?? null);
	const own = $derived.by(() => {
		if (!devices.data || !tillOffice) return null;
		return tillBrowserDeviceOf(
			devices.data,
			readTillBrowserStation(tillOffice.id),
			readTillBrowserKey()
		);
	});
	const me = $derived(device !== null && own?.id === device.id);

	const printersRead = createQuery(() => ({
		...tillDevicePrintersQuery(device?.id ?? '', officeId),
		enabled: browser && device !== null && !device.browser && device.printers > 0
	}));
	const cardsRead = createQuery(() => ({
		...tillCardTerminalsQuery(officeId),
		enabled: browser && device !== null && !device.browser
	}));
	const terminalsRead = createQuery(() => ({
		...tillWebEcrTerminalsQuery(officeId),
		enabled: browser && device !== null
	}));
	const reads = $derived({
		printers: { data: printersRead.data, isError: printersRead.isError },
		cards: { data: cardsRead.data, isError: cardsRead.isError },
		terminals: { data: terminalsRead.data, isError: terminalsRead.isError }
	});

	// 🔴 D-W63-26: «Ιατρείο» never offers an office where the same device has a station already — the other tills' devices
	// (by the device's key), and this browser's own memory.
	const tillOffices = $derived((offices ?? []).filter((entry) => entry.branch !== null));
	const otherTills = $derived(
		tillOffices.filter((entry) => entry.id !== tillOffice?.id).map((entry) => entry.id)
	);
	const askOthers = $derived(
		device !== null &&
			!options.readOnly() &&
			otherTills.length > 0 &&
			(device.deviceKey !== null || me)
	);
	// The other tills whose list holds a station with the device's key — their lists read (the cache's own keys, 124's), the
	// offices kept; a read without an answer keeps none (the server refuses such a move anyway).
	let keyed = $state<string[]>([]);
	$effect(() => {
		const key = device?.deviceKey ?? null;
		const ids = otherTills;
		if (!browser || !askOthers || !key) {
			keyed = [];
			return;
		}
		let live = true;
		void Promise.all(
			ids.map((id) =>
				client
					.fetchQuery(tillDevicesQuery(id))
					.then((list) => (list.some((entry) => entry.deviceKey === key) ? id : null))
					.catch(() => null)
			)
		).then((found) => {
			if (live) keyed = found.filter((id): id is string => id !== null);
		});
		return () => {
			live = false;
		};
	});
	const taken = $derived.by(() => {
		if (!device) return [];
		const remembered = me ? otherTills.filter((id) => readTillBrowserStation(id) !== null) : [];
		return [...remembered, ...keyed.filter((id) => !remembered.includes(id))].filter(
			(id) => id !== tillOffice?.id
		);
	});

	const officeChoices = $derived(
		tillOffice ? tillDeviceOfficeChoices(tillOffices, tillOffice.id, taken, options.locale()) : []
	);

	const view = $derived.by((): TillDeviceView => {
		if (options.placesFailed() || (branches.data === undefined && branches.isError)) {
			return 'failed';
		}
		if (!offices) return 'loading';
		if (!tillOffice) return 'failed';
		if (devices.data === undefined) return devices.isError ? 'failed' : 'loading';
		if (!device) return 'loading';
		const wanted = [
			!device.browser && device.printers > 0 ? reads.printers : null,
			!device.browser ? reads.cards : null,
			reads.terminals
		].filter((read) => read !== null);
		if (wanted.some((read) => read.isError && read.data === undefined)) return 'failed';
		return wanted.every((read) => read.data !== undefined) ? 'ready' : 'loading';
	});

	let leaving = false;
	/** 124 of the office, in place of this page (a device not there, removed, or gone meanwhile). */
	function toList(office: string | null = tillOffice?.id ?? null) {
		if (leaving || !office) return;
		leaving = true;
		// The section's address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().office(office), { replaceState: true });
	}
	// A device that is not in the office (another doctor's, removed or moved meanwhile, a broken id): 124, in its place.
	$effect(() => {
		const gone = devices.isSuccess && devices.data !== undefined && device === null;
		if (gone) untrack(() => toList());
	});
	let ended: unknown = null;
	$effect(() => {
		const error = [branches.error, devices.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let sheet = $state<TillDeviceSheet>(null);
	let typedName = $state('');
	let nameFailure = $state<string | null>(null);
	let officeFailure = $state<string | null>(null);
	let held = $state<Held | null>(null);
	// What a press asked while its write is on its way (the switch and the boxes show it at once).
	let printsAsked = $state<boolean | null>(null);
	let boxAsked = $state<{ id: string; shown: boolean } | null>(null);

	const updater = createMutation<void, unknown, TillDeviceChange>(() => ({
		networkMode: 'always' as const,
		mutationFn: (change) => updateTillDevice(options.stationId(), officeId, change)
	}));
	const mover = createMutation<void, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (toOfficeId) => moveTillDevice(options.stationId(), officeId, toOfficeId)
	}));
	const remover = createMutation<void, unknown, void>(() => ({
		networkMode: 'always' as const,
		mutationFn: () => removeTillDevice(options.stationId(), officeId)
	}));
	const boxer = createMutation<void, unknown, { terminalId: string; shown: boolean }>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ terminalId, shown }) =>
			setTillWebEcrShownOnDevice(terminalId, options.stationId(), officeId, shown)
	}));

	const busy = $derived(
		updater.isPending ||
			mover.isPending ||
			remover.isPending ||
			boxer.isPending ||
			options.readOnly() ||
			device === null
	);

	/** What a write of a device makes old: every office's devices, the terminals' lists (121, 112), the readiness. */
	async function refresh() {
		await Promise.all([
			client.invalidateQueries({ queryKey: tillQueryKeys.devices() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.terminals() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.readiness() })
		]);
		options.onWrite?.();
	}

	/**
	 * A refused write — the session's ends it; too many says its bound; anything else reads the page again (a device gone
	 * leaves for 124) and says the change was not saved, unless `own` says it in the page's place.
	 */
	async function refuse(error: unknown, own?: (reason: TillDeviceFailure) => boolean) {
		const reason = readTillDeviceFailure(error);
		const locale = options.locale();
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'rate-limited') {
			toasts?.show({ message: tillWriteFailureText('rate-limited', locale) });
			return;
		}
		await refresh();
		if (own?.(reason)) return;
		toasts?.show({ message: tillWriteFailureText('unknown', locale) });
	}

	const printers = $derived(reads.printers.data ?? []);
	const card = $derived(
		device
			? (reads.cards.data?.stations.find((entry) => entry.id === device.id)?.card ?? null)
			: null
	);
	const terminals = $derived(reads.terminals.data ?? []);
	const shownTerminals = $derived(device ? tillDeviceWebEcrShown(terminals, device.id) : []);

	return {
		get view() {
			return view;
		},
		get device() {
			return device;
		},
		/** This browser's own station (no removal; «Αυτός ο υπολογιστής»). */
		get me() {
			return me;
		},
		get eyebrow() {
			return tillDeviceEyebrow(me, agent.handheld, options.locale());
		},
		get lead() {
			if (!device) return '';
			const locale = options.locale();
			return tillDeviceLead(device, me, userAgentLabel(agent, locale), readServerNow(), locale);
		},
		/** «Ο εκτυπωτής δεν απάντησε»'s line (`null` none). */
		get failedLine() {
			if (!device) return null;
			return tillDeviceFailedLine(
				device,
				reads.printers.data ?? null,
				readServerNow(),
				options.locale()
			);
		},
		get nameLine() {
			return device ? tillDeviceNameLine(device, options.locale()) : '';
		},
		/** The office it cuts receipts in, and whether «Ιατρείο» shows (two tills or more). */
		get office() {
			return tillOffice;
		},
		get officeShown() {
			return tillOffices.length > 1;
		},
		/** 🔴 D-W63-26: the offices «Κόβει αποδείξεις στο» offers (the one it is in, chosen). */
		get officeChoices() {
			return officeChoices;
		},
		/** «Αλλαγή» of «Ιατρείο»: only with another office to go to. */
		get officeChangeable() {
			return officeChoices.length > 1;
		},
		get printRows() {
			return device ? tillDevicePrintRows(device, printers, options.locale()) : [];
		},
		get printsShown() {
			return device ? tillDevicePrintsShown(device) : false;
		},
		get printsOn() {
			return printsAsked ?? device?.printsReceipts ?? false;
		},
		get printsLine() {
			if (!device) return '';
			return tillDevicePrintsLine(
				device,
				printsAsked ?? device.printsReceipts,
				me,
				agent.handheld,
				options.locale()
			);
		},
		get switching() {
			return updater.isPending && sheet === null;
		},
		/** Another device's card, read only (`null`: a browser, which has none). */
		get cardLine() {
			return device ? tillDeviceCardLine(device, card, options.locale()) : null;
		},
		get webEcrChoices() {
			return tillDeviceWebEcrChoices(terminals, options.locale());
		},
		get webEcrShown() {
			if (!boxAsked) return shownTerminals;
			const { id, shown } = boxAsked;
			return shown ? [...shownTerminals, id] : shownTerminals.filter((entry) => entry !== id);
		},
		get webEcrFoot() {
			return device ? tillDeviceWebEcrFoot(device, me, agent.handheld, options.locale()) : '';
		},
		/** 🔴 U-255: «Αφαίρεση συσκευής» — another device only (this one would come back by itself). */
		get removable() {
			return device !== null && !me && !options.readOnly();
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
		get officeFailure() {
			return officeFailure;
		},
		/**
		 * 🔴 D-W63-26: the address of the card payment that holds the device (114) — «Η πληρωμή που περιμένει» of the removal's
		 * window and of «Δεν αλλάζει ιατρείο ακόμη»; `null` none or unnamed.
		 */
		get heldHref() {
			return held && held !== 'unnamed'
				? options.links().saleRun(held.cartId, held.attemptId)
				: null;
		},
		get moving() {
			return mover.isPending;
		},
		get removing() {
			return remover.isPending;
		},
		/** The removal's window: the question, or «Δεν αφαιρείται ακόμη». */
		get removeWords() {
			return device
				? tillDeviceRemoveWords(device, card !== null, held !== null, options.locale())
				: null;
		},
		retry() {
			if (options.placesFailed()) options.onRetryPlaces();
			if (branchesRead.isError) void branchesRead.refetch();
			if (devicesRead.isError) void devicesRead.refetch();
			if (printersRead.isError) void printersRead.refetch();
			if (cardsRead.isError) void cardsRead.refetch();
			if (terminalsRead.isError) void terminalsRead.refetch();
		},
		/** 🔴 D-W63-26 «Αλλαγή» of «Όνομα»: its window, the field with the name it has. */
		openName() {
			if (busy || !device) return;
			typedName = device.name;
			nameFailure = null;
			sheet = 'name';
		},
		typeName(raw: string) {
			if (updater.isPending) return;
			typedName = tillDeviceNameTyped(raw);
			nameFailure = null;
		},
		/**
		 * 🔴 D-W63-20 · D-W63-26 «Αποθήκευση» of the name: none typed «Γράψτε ένα όνομα.», another device's of the office «Υπάρχει
		 * ήδη …» (before it is sent, and as the server's 409); the same name changes nothing; else «Αποθηκεύτηκε.».
		 */
		async saveName() {
			if (busy || !device) return;
			const locale = options.locale();
			const problem = tillDeviceNameProblem(typedName, device, devices.data ?? []);
			if (problem) {
				nameFailure = tillDeviceNameProblemText(problem, locale);
				return;
			}
			const name = tillDeviceNameTyped(typedName).trim();
			if (name === device.name) {
				sheet = null;
				return;
			}
			try {
				await updater.mutateAsync({ kind: 'name', name });
			} catch (error) {
				await refuse(error, (reason) => {
					if (reason === 'name-taken') {
						nameFailure = tillDeviceNameProblemText('taken', locale);
						return true;
					}
					if (reason === 'gone') toList();
					return false;
				});
				return;
			}
			await refresh();
			sheet = null;
			typedName = '';
			toasts?.show({ message: m.doctor_photos_saved({}, { locale }) });
		},
		/** 🔴 D-W63-26 «Αλλαγή» of «Ιατρείο»: «Κόβει αποδείξεις στο». */
		openOffice() {
			if (busy || officeChoices.length < 2) return;
			officeFailure = null;
			held = null;
			sheet = 'office';
		},
		/**
		 * 🔴 D-W63-0A · D-W63-26: another office — `POST …/move`; this browser's own station moves its memory and its till's
		 * office (96's) with it; «Η συσκευή κόβει πια αποδείξεις στο ιατρείο {ιατρείο}.» ⇒ its page in the new office.
		 * Refused: its name is taken there (the window says so); a card payment on it waits ⇒ the window closes and «Δεν
		 * αλλάζει ιατρείο ακόμη» opens with «Η πληρωμή που περιμένει» (the application's way, card w63-w2b); else read again
		 * and «not saved».
		 */
		async pickOffice(toOfficeId: string) {
			const from = tillOffice;
			if (busy || !device || !from || toOfficeId === from.id) return;
			const target = tillOffices.find((entry) => entry.id === toOfficeId);
			if (!target) return;
			const locale = options.locale();
			officeFailure = null;
			held = null;
			try {
				await mover.mutateAsync(toOfficeId);
			} catch (error) {
				await refuse(error, (reason) => {
					if (reason === 'name-taken') {
						officeFailure = tillDeviceNameProblemText('taken', locale);
						return true;
					}
					if (reason === 'awaits-payment') {
						held = readTillDeviceHeld(error) ?? 'unnamed';
						sheet = 'moveblock';
						return true;
					}
					return false;
				});
				return;
			}
			if (me) {
				moveTillBrowserStation(from.id, toOfficeId, device.id);
				if (deviceOffice === from.id || deviceOffice === null) writeTillOffice(toOfficeId);
			}
			leaving = true;
			await refresh();
			sheet = null;
			toasts?.show({ message: m.till_device_office_moved({ office: target.title }, { locale }) });
			// The device's address in its new office, already resolved by the screen in the page's language.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(options.links().device(device.id, toOfficeId), { replaceState: true });
		},
		/** 🔴 D-W63-26 · D-W62-B1 «Τυπώνει αποδείξεις»: the device's ONE switch of its kind, stored at once. */
		async togglePrints(next: boolean) {
			if (busy || !device) return;
			printsAsked = next;
			try {
				await updater.mutateAsync({ kind: 'prints', browser: device.browser, on: next });
			} catch (error) {
				printsAsked = null;
				await refuse(error, (reason) => {
					if (reason === 'gone') toList();
					return false;
				});
				return;
			}
			await refresh();
			printsAsked = null;
		},
		/** 🔴 D-W63-09 · U-292.1: a WebECR box — the terminal shown in, or hidden from, this device's «Πληρωμή»; one write. */
		async toggleTerminal(terminalId: string) {
			if (busy || !device) return;
			const shown = !shownTerminals.includes(terminalId);
			boxAsked = { id: terminalId, shown };
			try {
				await boxer.mutateAsync({ terminalId, shown });
			} catch (error) {
				boxAsked = null;
				await refuse(error);
				return;
			}
			await client.invalidateQueries({ queryKey: tillQueryKeys.terminals() });
			boxAsked = null;
		},
		/** 🔴 U-255 «Αφαίρεση συσκευής»: the window first; nothing changes before its first button. */
		askRemove() {
			if (busy || me) return;
			held = null;
			sheet = 'remove';
		},
		/** The window closes (never while its write is on its way). */
		close() {
			if (updater.isPending || remover.isPending || mover.isPending) return;
			sheet = null;
			typedName = '';
			nameFailure = null;
			officeFailure = null;
			held = null;
		},
		/**
		 * 🔴 U-255 · D-W63-26 (`print.js` `y-rmgo`): `DELETE` ⇒ «Το «{όνομα}» αφαιρέθηκε.» ⇒ 124; a card payment on it that
		 * waits (409) ⇒ the window says «Δεν αφαιρείται ακόμη» with «Η πληρωμή που περιμένει».
		 */
		async remove() {
			if (busy || !device || me || held !== null) return;
			const name = device.name;
			const back = tillOffice?.id ?? null;
			try {
				await remover.mutateAsync();
			} catch (error) {
				await refuse(error, (reason) => {
					if (reason === 'awaits-payment') {
						held = readTillDeviceHeld(error) ?? 'unnamed';
						return true;
					}
					if (reason === 'gone') toList(back);
					return false;
				});
				return;
			}
			leaving = true;
			await refresh();
			sheet = null;
			toasts?.show({ message: m.till_device_removed({ name }, { locale: options.locale() }) });
			if (back) {
				// The section's address, already resolved by the screen in the page's language.
				// eslint-disable-next-line svelte/no-navigation-without-resolve
				void goto(options.links().office(back), { replaceState: true });
			}
		}
	};
}

export type TillDevicePage = ReturnType<typeof useTillDevice>;
