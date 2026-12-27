import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { m } from '$paraglide/messages.js';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	endMyOtherStaffSessions,
	endMyStaffSession,
	readStaffAccountFailure,
	staffAccountQuery,
	staffSessionsQuery
} from '$modules/backoffice/api/account';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { buildStaffDeviceRows, staffAccountFailureWords } from '$modules/backoffice/lib/account';
import type { StaffAccountView } from '../types';

const MINUTE_MS = 60_000;

/**
 * Screen 144 «Ο λογαριασμός μου»: its two reads — who I am with my second step, and the devices I am signed in from —
 * each with its own wait and failure; one device signed out, or every other one; and the sign-out. ONE press, ONE
 * request. THIS device is never ended from the list: it has «Αποσύνδεση» of its own.
 */
export function useStaffAccount(options: { locale: () => SupportedLocale }) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const words = () => ({ locale: options.locale() });
	let now = $state(readServerNow());
	$effect(() => {
		const tick = setInterval(() => (now = readServerNow()), MINUTE_MS);
		return () => clearInterval(tick);
	});

	const account = createQuery(() => ({ ...staffAccountQuery(), enabled: browser }));
	const sessions = createQuery(() => ({ ...staffSessionsQuery(), enabled: browser }));
	const read = $derived({
		account: { data: account.data, error: account.error, isError: account.isError },
		sessions: { data: sessions.data, error: sessions.error, isError: sessions.isError }
	});
	const viewOf = (part: { data: unknown; error: unknown; isError: boolean }): StaffAccountView => {
		const failure = part.isError ? readStaffAccountFailure(part.error) : null;
		if (failure === 'forbidden') return 'denied';
		if (part.data !== undefined) return 'ready';
		return failure !== null && failure !== 'session' ? 'failed' : 'loading';
	};
	const view = $derived(viewOf(read.account));
	const devicesView = $derived(viewOf(read.sessions));
	const devices = $derived(buildStaffDeviceRows(read.sessions.data ?? [], now, options.locale()));
	/** What is on its way: one device's id, `others`, or the sign-out. */
	let pending = $state<string | null>(null);

	const readDevices = () => client.invalidateQueries({ queryKey: backofficeQueryKeys.sessions() });

	async function end(kind: string, write: () => Promise<void>, done: string) {
		if (pending !== null) return;
		pending = kind;
		try {
			await write();
			await readDevices();
			toasts?.show({ message: done });
		} catch (error) {
			const failure = readStaffAccountFailure(error);
			// Signed in no more (ended elsewhere, expired): the list is stale, and what was asked for is already so.
			if (failure === 'gone') void readDevices();
			else {
				const message = staffAccountFailureWords(failure, { minutes: null }, options.locale());
				if (message) toasts?.show({ message, tone: 'danger' });
			}
		} finally {
			pending = null;
		}
	}

	return {
		get view() {
			return view;
		},
		get account() {
			return read.account.data ?? null;
		},
		get devicesView() {
			return devicesView;
		},
		get devices() {
			return devices;
		},
		get others() {
			return devices.filter((device) => !device.current).length;
		},
		get now() {
			return now;
		},
		get pending() {
			return pending;
		},
		retry() {
			void account.refetch();
		},
		retryDevices() {
			void sessions.refetch();
		},
		endDevice: (sessionId: string) =>
			end(
				sessionId,
				() => endMyStaffSession(sessionId),
				m.backoffice_account_device_ended({}, words())
			),
		endOthers: () =>
			end('others', endMyOtherStaffSessions, m.backoffice_account_devices_ended({}, words())),
		async signOut() {
			if (pending !== null) return;
			pending = 'sign-out';
			try {
				await session?.signOut();
			} finally {
				pending = null;
			}
		}
	};
}

export type StaffAccountRead = ReturnType<typeof useStaffAccount>;
