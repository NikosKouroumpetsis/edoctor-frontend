import { untrack } from 'svelte';
import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { personalQueryMeta } from '$shared/query';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	doctorSmsAccountQuery,
	doctorSmsSwitchesQuery,
	readDoctorSmsFailure,
	updateDoctorSmsSwitches,
	type DoctorSmsSwitch,
	type DoctorSmsSwitchesChange
} from '$modules/doctor-dashboard/api/sms';
import {
	applyDoctorSmsChanges,
	buildDoctorSmsBalance,
	doctorSmsReminderRows,
	nextDoctorSmsReminder
} from '$modules/doctor-dashboard/lib/sms';
import type { DoctorSmsField, DoctorSmsPendingPress, DoctorSmsState } from '../types';

/**
 * Wave 5.3 · screen 93 «SMS προς τους ασθενείς σας» (U-239, D-W53-104.3 / 104.6): the page's two reads — the four switches
 * and the reminder (`GET /notification/settings/me`), the account (`GET /notification/sms-packages/me`) — and its writes.
 * 🔴 Every press is written AT ONCE, ONE field (screen 59's way, D-W45-24): it moves at the press and holds its new place
 * while its writes are out, then the server's answer takes over («Αποθηκεύτηκε.», and screen 72's «SMS επιβεβαίωσης» is
 * read again); a refused write puts it back with the page's words (429 the shared ones) and reads again what the server
 * keeps; a `401` ends the session. 🔴 D-W64-77: `enabled` false (the till's licence alone) reads nothing.
 */
export function useDoctorSms(options: { locale: () => SupportedLocale; enabled?: () => boolean }) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const messages = () => ({ locale: options.locale() });

	const on = () => browser && (options.enabled?.() ?? true);
	const switchesRead = createQuery(() => ({ ...doctorSmsSwitchesQuery(), enabled: on() }));
	const accountRead = createQuery(() => ({ ...doctorSmsAccountQuery(), enabled: on() }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const switchesFacts = $derived({
		data: switchesRead.data,
		isError: switchesRead.isError,
		error: switchesRead.error
	});
	const account = $derived({
		data: accountRead.data,
		isError: accountRead.isError,
		error: accountRead.error
	});

	const state = $derived.by((): DoctorSmsState => {
		const reads = [switchesFacts, account];
		if (reads.every((read) => read.data !== undefined)) return 'ready';
		return reads.some((read) => read.data === undefined && read.isError) ? 'failed' : 'loading';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [switchesFacts.error, account.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let pending = $state<Partial<Record<DoctorSmsField, DoctorSmsPendingPress>>>({});
	const switches = $derived(
		switchesFacts.data
			? applyDoctorSmsChanges(
					switchesFacts.data,
					Object.values(pending).map((entry) => entry.change)
				)
			: undefined
	);
	const balance = $derived(
		account.data ? buildDoctorSmsBalance(account.data, options.locale()) : null
	);
	const reminder = $derived(
		switches ? doctorSmsReminderRows(switches, options.locale()) : { options: [], values: [] }
	);

	/** One write of a field came back: the field is the server's again once none of its writes is still out. */
	function settle(field: DoctorSmsField) {
		const entry = pending[field];
		if (!entry) return;
		pending =
			entry.writes > 1
				? { ...pending, [field]: { ...entry, writes: entry.writes - 1 } }
				: Object.fromEntries(Object.entries(pending).filter(([key]) => key !== field));
	}

	function write(change: DoctorSmsSwitchesChange) {
		const keys = doctorDashboardQueryKeys;
		pending = {
			...pending,
			[change.field]: { change, writes: (pending[change.field]?.writes ?? 0) + 1 }
		};
		updateDoctorSmsSwitches(change)
			.then((answer) => {
				if (answer) {
					client.setQueryDefaults(keys.smsSwitches(), { meta: personalQueryMeta });
					client.setQueryData(keys.smsSwitches(), answer);
				} else {
					void client.invalidateQueries({ queryKey: keys.smsSwitches() });
				}
				// Screen 72's «Ενημέρωση» reads «SMS επιβεβαίωσης» of the same settings.
				void client.invalidateQueries({ queryKey: keys.smsSettings() });
				toasts?.show({ message: m.doctor_photos_saved({}, messages()) });
			})
			.catch((error: unknown) => {
				const reason = readDoctorSmsFailure(error);
				toasts?.show({
					tone: 'danger',
					message:
						reason === 'rate-limited'
							? m.doctor_reason_rate_limited({}, messages())
							: m.notifications_settings_save_failed({}, messages())
				});
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				// What the server keeps may differ from what the page thought: read it again.
				void client.invalidateQueries({ queryKey: keys.smsSwitches() });
			})
			.finally(() => settle(change.field));
	}

	return {
		get state() {
			return state;
		},
		/** The four switches and the reminder with the presses still out in their place; `undefined` until read. */
		get switches() {
			return switches;
		},
		/** «Υπόλοιπο: N SMS» and its line; `null` with no unit left (or not read yet: see `zero`). */
		get balance() {
			return balance;
		},
		/** No unit left: «Χωρίς υπόλοιπο SMS». */
		get zero() {
			return account.data?.remaining === 0;
		},
		/** The reminder's rows: the hours the server offers, the longest first, and the chosen ones. */
		get reminder() {
			return reminder;
		},
		/** A switch's press: the value asked, written at once. */
		toggle(field: DoctorSmsSwitch, on: boolean) {
			if (state !== 'ready' || !switches || switches[field] === on) return;
			write({ field, on });
		},
		/** A press on a reminder's row: that hour out, or in; an hour the server does not offer writes nothing. */
		remind(value: string) {
			if (state !== 'ready' || !switches) return;
			const hours = nextDoctorSmsReminder(switches, value);
			if (hours) write({ field: 'reminderHours', hours });
		},
		retry() {
			if (switchesFacts.data === undefined) void switchesRead.refetch();
			if (account.data === undefined) void accountRead.refetch();
		}
	};
}

export type DoctorSms = ReturnType<typeof useDoctorSms>;
