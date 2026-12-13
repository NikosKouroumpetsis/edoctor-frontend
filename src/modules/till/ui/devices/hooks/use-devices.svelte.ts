import { untrack } from 'svelte';
import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { ApiError } from '$shared/lib/http';
import { readServerNow } from '$shared/lib/server-clock';
import { readThisUserAgent, userAgentLabel } from '$shared/lib/user-agent';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { readTillOffice } from '$shared/storage/till-office-storage';
import { tillBranchesQuery } from '$modules/till/api/branches';
import { tillDevicesQuery } from '$modules/till/api/devices';
import { readTillBrowserKey, readTillBrowserStation } from '$modules/till/api/stations';
import { tillBrowserDeviceOf } from '$modules/till/lib/device';
import {
	tillDevicesElsewhere,
	tillDevicesMeTitle,
	tillDevicesModel,
	tillDevicesOfficeOf
} from '$modules/till/lib/devices';
import { joinTillOffices, type TillOfficePlace } from '$modules/till/lib/offices';
import { tillSeriesOfficeChoices } from '$modules/till/lib/series';
import type { TillDevicesLinks, TillDevicesView } from '../types';

/**
 * Wave 6.3 · screen 124 «Συσκευές και εκτυπωτές» (U-300; D-W63-11 … 15; `review/wave6/print.js` `devicesBody`): ONE office's
 * devices and where each one prints — a page that only reads.
 * - The office is 102's choice (121's way): every office of the doctor's, the one its address names when it is his, else
 *   the office this browser's till works in (96's memory), else 102's first; another is picked by the address
 *   (`?office=<id>`). An office without a till: 102's note, nothing read.
 * - «Αυτός ο υπολογιστής» / «Αυτός ο browser» (U-301.1: on a phone or a tablet) is this browser: its station in the office
 *   as its memory names it (READ only), the office of 96 when it is another one, the browser's own name («Chrome σε Mac»)
 *   from its user agent — none of it is sent anywhere (U-65.6). 🔴 D-W63-10 · D-W61-B5: nothing is written on opening.
 * - 🔴 D-W63-25: a registered device's row opens its page (125, «›»); this browser before it joins opens nothing.
 * - Every refusal in the page's words, never the server's; a refusal of the session ends it.
 */
export function useTillDevices(options: {
	locale: () => SupportedLocale;
	officeId: () => string | null;
	places: () => readonly TillOfficePlace[] | null;
	placesFailed: () => boolean;
	links: () => TillDevicesLinks;
	onRetryPlaces: () => void;
}) {
	const session = getSessionOptional();
	// This browser: what its user agent says, and the office its till works in (96's) — each read once, in the browser.
	const agent = readThisUserAgent();
	const deviceOffice = readTillOffice();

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
	const office = $derived(
		offices ? tillDevicesOfficeOf(options.officeId(), deviceOffice, offices) : null
	);
	// The office whose devices there are — one with a till; they are read only then.
	const tillOffice = $derived(office?.branch ? office : null);

	const devicesRead = createQuery(() => ({
		...tillDevicesQuery(tillOffice?.id ?? ''),
		enabled: browser && tillOffice !== null
	}));
	const devices = $derived({
		data: devicesRead.data,
		isError: devicesRead.isError,
		error: devicesRead.error
	});

	const view = $derived.by((): TillDevicesView => {
		if (options.placesFailed() || (branches.data === undefined && branches.isError)) {
			return 'failed';
		}
		if (!offices) return 'loading';
		if (!office) return 'failed';
		if (!office.branch) return 'no-till';
		if (devices.data !== undefined) return 'ready';
		return devices.isError ? 'failed' : 'loading';
	});

	const many = $derived((offices?.length ?? 0) > 1);
	const model = $derived.by(() => {
		const list = devices.data;
		if (!list || !tillOffice || !offices) return null;
		const locale = options.locale();
		// 🔴 D-W63-0A: «αυτός ο υπολογιστής» is the station its memory names in the office, else the one with its device key.
		const own = tillBrowserDeviceOf(
			list,
			readTillBrowserStation(tillOffice.id),
			readTillBrowserKey()
		);
		return tillDevicesModel({
			devices: list,
			stationId: own?.id ?? null,
			elsewhere: tillDevicesElsewhere(tillOffice, deviceOffice, offices),
			browserLabel: userAgentLabel(agent, locale),
			many,
			now: readServerNow(),
			locale
		});
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [branches.error, devices.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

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
			return many;
		},
		/** 🔴 D-W62-1G: every office of «Ιατρείο» — «έδρα» for the seat, «χωρίς ταμείο» (102's choice). */
		get officeChoices() {
			return offices ? tillSeriesOfficeChoices(offices, options.locale()) : [];
		},
		/** «Αυτός ο υπολογιστής» / «Αυτός ο browser» (U-301.1). */
		get meTitle() {
			return tillDevicesMeTitle(agent.handheld, options.locale());
		},
		/** The rows of the office (`null` while read). */
		get model() {
			return model;
		},
		retry() {
			if (options.placesFailed()) options.onRetryPlaces();
			if (branches.isError) void branchesRead.refetch();
			if (devices.isError) void devicesRead.refetch();
		},
		/** 🔴 D-W63-25: a registered device's page (125) with the office shown; none before it joins (no «›»). */
		deviceHref(stationId: string | null): string | undefined {
			return stationId && tillOffice ? options.links().device(stationId, tillOffice.id) : undefined;
		},
		/**
		 * 🔴 D-W63-25 (`print.js` `mine`, «its page (125) moves it»): «Αυτός ο υπολογιστής» — its page in this office, else,
		 * while it issues receipts in another office (96's), its station's page there; none before it joins.
		 */
		get meHref(): string | undefined {
			const own = model?.me.id ?? null;
			if (own && tillOffice) return options.links().device(own, tillOffice.id);
			if (!model?.elsewhere || !deviceOffice) return undefined;
			const there = readTillBrowserStation(deviceOffice);
			return there ? options.links().device(there, deviceOffice) : undefined;
		},
		/** 🔴 D-W62-1G: another office — its address (`?office=<id>`), in place of this one. */
		pickOffice(officeId: string) {
			// The section's address with the office, already resolved by the screen in the page's language.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(options.links().office(officeId), { replaceState: true, keepFocus: true });
		}
	};
}

export type TillDevices = ReturnType<typeof useTillDevices>;
