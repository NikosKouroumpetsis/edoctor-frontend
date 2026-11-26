import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	doctorCalendarStateQuery,
	readDoctorCalendarFailure,
	runDoctorCalendarCommand,
	startDoctorCalendarConnection,
	type DoctorCalendarActionCode,
	type DoctorCalendarCommand,
	type DoctorCalendarSyncProvider
} from '$modules/doctor-dashboard/api/calendar-sync';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { DOCTOR_CALENDAR_SYNC_READ_AGAIN_MS } from '$modules/doctor-dashboard/config';
import {
	doctorCalendarCardState,
	doctorCalendarCompanyName,
	doctorCalendarFailureText,
	doctorCalendarProductName
} from '$modules/doctor-dashboard/lib/calendar-sync';
import type {
	DoctorCalendarSyncChoice,
	DoctorCalendarSyncOutcome
} from '$modules/doctor-dashboard/lib/paths';
import type { DoctorCalendarSyncState } from '../types';

/** What a press of the hub is doing now, and for whose card: one press, one run. */
type DoctorCalendarPress = {
	provider: DoctorCalendarSyncProvider;
	kind: 'connect' | DoctorCalendarCommand;
};

/**
 * Wave 5.3 · screen 92 «Σύνδεση ημερολογίου» (U-238, D-W53-100.3 … 100.7): the hub's read and its presses.
 * - Read: the doctor's connections (`GET /calendar-sync/connection`), masked by the server (U-169).
 * - «Σύνδεση» / «Σύνδεση ξανά»: the server starts the connection with the hub's own absolute address on the web's origin
 *   (`redirectUrl`), and the whole page leaves for the provider's consent page (`leave`); a start refused — the message
 *   over the cards. Nothing turns on by itself here: the server does it after the consent (D-W53-98.2 / 98.2α).
 * - The switch (`enable` / `disable`), «Συγχρονισμός τώρα» (`sync`: queued, the state read again a few seconds later),
 *   «Αποσύνδεση» (`DELETE`, from its window): each with the prototype's toast (`sw.js:2438-2447`).
 * - Done or refused, every reader a connection makes old is read again (the state, screen 90's busy times, the readiness
 *   of «Σήμερα» and 91, the free hours of 70 / 72); a `401` ends the session; a `429` the shared words of a bound.
 */
export function useDoctorCalendarSync(options: {
	locale: () => SupportedLocale;
	/** The hub's own address, already resolved in the page's language (the provider returns there). */
	hubHref: () => string;
	leave?: (url: string) => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const messages = () => ({ locale: options.locale() });
	const leave = options.leave ?? ((url: string) => window.location.assign(url));

	const stateRead = createQuery(() => ({ ...doctorCalendarStateQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const read = $derived({
		data: stateRead.data,
		isError: stateRead.isError,
		error: stateRead.error
	});
	const state = $derived.by((): DoctorCalendarSyncState => {
		if (read.data !== undefined) return 'ready';
		return read.isError ? 'failed' : 'loading';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = read.error;
		if (!(error instanceof ApiError) || error.status !== 401 || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let pressing = $state<DoctorCalendarPress | null>(null);
	// A start the server refused: the message over the cards, as a return that says so (D-W53-100.3).
	let refusedStart = $state<DoctorCalendarSyncOutcome | null>(null);
	// The card whose «Αποσύνδεση» window is open: a word of the page's address (its choice's provider), no answer.
	let disconnectAsked = $state<DoctorCalendarSyncChoice['provider'] | null>(null);
	let disconnectFailure = $state<string | null>(null);
	let whatOpen = $state(false);

	// 🔴 D-W53-100.4: «Συγχρονισμός τώρα» is queued, not done — the state is read again a few seconds later, once.
	let readLater: ReturnType<typeof setTimeout> | null = null;
	$effect(() => () => {
		if (readLater) clearTimeout(readLater);
	});

	// «Σύνδεση» holds its press while the whole page leaves; a page the browser brings back as it was left (its «Πίσω» from
	// the provider, `pageshow` `persisted`: the `auth/ui/host` way) frees it and reads the connections again.
	$effect(() => {
		const shown = (event: PageTransitionEvent) => {
			if (!event.persisted) return;
			pressing = null;
			void stateRead.refetch();
		};
		window.addEventListener('pageshow', shown);
		return () => window.removeEventListener('pageshow', shown);
	});

	/** Every reader a write of a connection makes old. */
	function readAgain() {
		const keys = doctorDashboardQueryKeys;
		void client.invalidateQueries({ queryKey: keys.calendarSync() });
		void client.invalidateQueries({ queryKey: keys.calendarBusyAll() });
		void client.invalidateQueries({ queryKey: keys.readiness() });
		for (const queryKey of keys.slots()) void client.invalidateQueries({ queryKey });
	}

	const commander = createMutation<
		DoctorCalendarActionCode | null,
		unknown,
		{ provider: DoctorCalendarSyncProvider; command: DoctorCalendarCommand }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ provider, command }) => runDoctorCalendarCommand(provider, command)
	}));

	const starter = createMutation<
		{ url: string | null },
		unknown,
		{ provider: DoctorCalendarSyncProvider; redirectUrl: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ provider, redirectUrl }) => startDoctorCalendarConnection(provider, redirectUrl)
	}));

	const toast = (message: string) => toasts?.show({ message });

	/** A failure of a call outside the module's answers: the session ends, else its words in a toast (or the window's). */
	function failed(error: unknown, inWindow = false): void {
		const reason = readDoctorCalendarFailure(error);
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		const words = doctorCalendarFailureText(reason, options.locale());
		if (inWindow) disconnectFailure = words;
		else toast(words);
	}

	/** The words of a code that is not the press's own (the provider not set up here, else «not saved»). */
	function refusedWords(
		provider: DoctorCalendarSyncProvider,
		code: DoctorCalendarActionCode | null
	): string {
		return code === 'CALENDAR_PROVIDER_NOT_CONFIGURED'
			? m.doctor_calendar_sync_unavailable_text(
					{ provider: doctorCalendarCompanyName(provider) },
					messages()
				)
			: doctorCalendarFailureText('unknown', options.locale());
	}

	async function connect(provider: DoctorCalendarSyncProvider) {
		if (pressing) return;
		pressing = { provider, kind: 'connect' };
		refusedStart = null;
		try {
			// The hub's own address is already a resolved path of the site: on the page's origin it is absolute.
			const redirectUrl = `${window.location.origin}${options.hubHref()}`;
			const { url } = await starter.mutateAsync({ provider, redirectUrl });
			if (url) {
				// The whole page leaves; the press stays held until it does.
				leave(url);
				return;
			}
			refusedStart = { code: 'CALENDAR_PROVIDER_NOT_CONFIGURED', provider };
		} catch (error) {
			const reason = readDoctorCalendarFailure(error);
			if (reason === 'session' || reason === 'rate-limited') failed(error);
			else refusedStart = { code: 'CALENDAR_PROVIDER_NOT_CONFIGURED', provider };
		}
		pressing = null;
	}

	async function command(provider: DoctorCalendarSyncProvider, kind: DoctorCalendarCommand) {
		if (pressing || state !== 'ready') return;
		pressing = { provider, kind };
		if (kind === 'disconnect') disconnectFailure = null;
		try {
			const code = await commander.mutateAsync({ provider, command: kind });
			readAgain();
			answered(provider, kind, code);
		} catch (error) {
			readAgain();
			failed(error, kind === 'disconnect');
		} finally {
			pressing = null;
		}
	}

	/** What each answer of the server says to the doctor (`sw.js:2438-2447`, D-W53-100.4 / 100.7). */
	function answered(
		provider: DoctorCalendarSyncProvider,
		kind: DoctorCalendarCommand,
		code: DoctorCalendarActionCode | null
	) {
		const said = messages();
		if (code === 'ENABLED') return void toast(m.doctor_calendar_sync_started({}, said));
		if (code === 'DISABLED') return void toast(m.doctor_calendar_sync_switched_off({}, said));
		if (code === 'CALENDARS_SELECTION_REQUIRED')
			return void toast(m.doctor_calendar_sync_choose_write_first({}, said));
		if (code === 'SYNC_ENQUEUED') {
			toast(m.doctor_calendar_sync_started({}, said));
			if (readLater) clearTimeout(readLater);
			readLater = setTimeout(() => {
				readLater = null;
				void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.calendarSyncState() });
			}, DOCTOR_CALENDAR_SYNC_READ_AGAIN_MS);
			return;
		}
		if (code === 'DISCONNECTED' || (kind === 'disconnect' && code === 'CONNECT_REQUIRED')) {
			disconnectAsked = null;
			if (code === 'DISCONNECTED')
				toast(
					m.doctor_calendar_sync_disconnected({ name: doctorCalendarProductName(provider) }, said)
				);
			return;
		}
		// The grant ended or the connection is gone: the card, read again, says it itself.
		if (
			code === 'REAUTH_REQUIRED' ||
			code === 'CONNECT_REQUIRED' ||
			code === 'ACTIVE_CONNECTION_NOT_FOUND'
		)
			return;
		if (kind === 'disconnect') disconnectFailure = refusedWords(provider, code);
		else toast(refusedWords(provider, code));
	}

	return {
		get state() {
			return state;
		},
		/** The doctor's connections, one per provider; `undefined` until read. */
		get connections() {
			return read.data;
		},
		/** The press under way (its card's provider and what it does), `null` none. */
		get pressing() {
			return pressing;
		},
		/** A start the server refused, as the message over the cards. */
		get refusedStart() {
			return refusedStart;
		},
		/** The connection whose «Αποσύνδεση» window is open, `null` none. */
		get disconnectAsked() {
			return disconnectAsked;
		},
		get disconnectFailure() {
			return disconnectFailure;
		},
		get whatOpen() {
			return whatOpen;
		},
		/** «Σύνδεση» / «Σύνδεση ξανά»: the provider's consent page, the whole page (D-W53-100.3). */
		connect(provider: DoctorCalendarSyncProvider) {
			void connect(provider);
		},
		/** The switch: the other value, written at once — held while the grant ended (`sw.js:789`). */
		switchSync(provider: DoctorCalendarSyncProvider) {
			const connection = read.data?.[provider];
			if (!connection) return;
			const now = doctorCalendarCardState(connection);
			if (now === 'stopped') return;
			void command(provider, now === 'on' ? 'disable' : 'enable');
		},
		/** «Συγχρονισμός τώρα»: only while it syncs (`sw.js:792`). */
		syncNow(provider: DoctorCalendarSyncProvider) {
			const connection = read.data?.[provider];
			if (!connection || doctorCalendarCardState(connection) !== 'on') return;
			void command(provider, 'sync');
		},
		askDisconnect(provider: DoctorCalendarSyncProvider) {
			disconnectFailure = null;
			disconnectAsked = provider;
		},
		closeDisconnect() {
			if (pressing?.kind === 'disconnect') return;
			disconnectAsked = null;
			disconnectFailure = null;
		},
		confirmDisconnect() {
			if (disconnectAsked) void command(disconnectAsked, 'disconnect');
		},
		openWhat() {
			whatOpen = true;
		},
		closeWhat() {
			whatOpen = false;
		},
		retry() {
			void stateRead.refetch();
		}
	};
}

export type DoctorCalendarSync = ReturnType<typeof useDoctorCalendarSync>;
