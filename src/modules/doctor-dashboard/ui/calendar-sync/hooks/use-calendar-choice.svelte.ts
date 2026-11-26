import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	doctorProviderCalendarsQuery,
	readDoctorCalendarFailure,
	saveDoctorCalendarSelection,
	type DoctorCalendarActionCode,
	type DoctorCalendarSelection,
	type DoctorCalendarSyncProvider
} from '$modules/doctor-dashboard/api/calendar-sync';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	doctorCalendarCompanyName,
	doctorCalendarFailureText
} from '$modules/doctor-dashboard/lib/calendar-sync';

/** Where a page of the choice stands: its read on its way, failed, the provider unavailable, or the calendars there. */
export type DoctorCalendarChoiceState = 'loading' | 'failed' | 'unavailable' | 'ready';

/**
 * Wave 5.3 · screen 92 (D-W53-100.6): a page of the choice of ONE connection — its read and its save.
 * - Read: the calendars the provider offers (`GET …/{provider}/calendars`, each time the page opens). The provider not
 *   set up here, no answer — the page says it cannot fetch them now; the grant ended or no connection
 *   (`REAUTH_REQUIRED`, `CONNECT_REQUIRED`) — back to the hub, which shows how the connection stands (`onHub`).
 * - Save (`PATCH …/{provider}/calendars`, only refs): «Αποθηκεύτηκε.» and the hub (`onDone`); refused — its words, the
 *   choice kept; every reader a connection makes old read again either way. Nothing is written before «Αποθήκευση».
 */
export function useDoctorCalendarChoice(options: {
	provider: () => DoctorCalendarSyncProvider;
	locale: () => SupportedLocale;
	onDone: () => void;
	onHub: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const listRead = createQuery(() => ({
		...doctorProviderCalendarsQuery(options.provider()),
		enabled: browser
	}));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const read = $derived({
		data: listRead.data,
		isError: listRead.isError,
		error: listRead.error
	});
	const state = $derived.by((): DoctorCalendarChoiceState => {
		if (read.data?.calendars) return 'ready';
		if (read.data?.refused === 'unavailable') return 'unavailable';
		if (read.data === undefined && read.isError) {
			// No answer at all (no network, a broken one) reads as «cannot fetch them now», with its retry.
			return read.error instanceof ApiError && read.error.status === 401 ? 'failed' : 'unavailable';
		}
		return 'loading';
	});

	// The grant ended or the connection is gone: the hub says how it stands (once, however often the page draws itself).
	let leftFor: unknown = null;
	$effect(() => {
		const answer = read.data;
		if (!answer || (answer.refused !== 'reauth' && answer.refused !== 'connect')) return;
		if (answer === leftFor) return;
		leftFor = answer;
		untrack(() => options.onHub());
	});
	// One refusal of the session ends it once.
	let ended: unknown = null;
	$effect(() => {
		const error = read.error;
		if (!(error instanceof ApiError) || error.status !== 401 || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let saving = $state(false);
	let failure = $state<string | null>(null);

	const saver = createMutation<DoctorCalendarActionCode | null, unknown, DoctorCalendarSelection>(
		() => ({
			networkMode: 'always' as const,
			mutationFn: (selection) => saveDoctorCalendarSelection(options.provider(), selection)
		})
	);

	/** Every reader a write of a connection makes old: the connections, the calendars, the busy times, the readiness. */
	function readAgain() {
		const keys = doctorDashboardQueryKeys;
		void client.invalidateQueries({ queryKey: keys.calendarSync() });
		void client.invalidateQueries({ queryKey: keys.calendarBusyAll() });
		void client.invalidateQueries({ queryKey: keys.readiness() });
		for (const queryKey of keys.slots()) void client.invalidateQueries({ queryKey });
	}

	async function save(selection: DoctorCalendarSelection) {
		if (saving || state !== 'ready') return;
		saving = true;
		failure = null;
		const locale = options.locale();
		try {
			const code = await saver.mutateAsync(selection);
			readAgain();
			if (code === 'UPDATED') {
				toasts?.show({ message: m.doctor_photos_saved({}, { locale }) });
				options.onDone();
				return;
			}
			if (code === 'REAUTH_REQUIRED' || code === 'CONNECT_REQUIRED') {
				options.onHub();
				return;
			}
			failure =
				code === 'CALENDAR_PROVIDER_NOT_CONFIGURED'
					? m.doctor_calendar_sync_unavailable_text(
							{ provider: doctorCalendarCompanyName(options.provider()) },
							{ locale }
						)
					: doctorCalendarFailureText('unknown', locale);
		} catch (error) {
			const reason = readDoctorCalendarFailure(error);
			if (reason === 'session') {
				session?.expire({});
				return;
			}
			readAgain();
			failure = doctorCalendarFailureText(reason, locale);
		} finally {
			saving = false;
		}
	}

	return {
		get state() {
			return state;
		},
		/** The calendars the provider offers, in its order; `[]` until read. */
		get calendars() {
			return read.data?.calendars ?? [];
		},
		get saving() {
			return saving;
		},
		get failure() {
			return failure;
		},
		/** «Αποθήκευση»: the refs read and the one written to. */
		save(selection: DoctorCalendarSelection) {
			void save(selection);
		},
		/** A refusal's words leave when the doctor chooses again. */
		clearFailure() {
			failure = null;
		},
		retry() {
			void listRead.refetch();
		}
	};
}

export type DoctorCalendarChoice = ReturnType<typeof useDoctorCalendarChoice>;
