import { ApiError, httpSessionEnvelope, httpSessionGet } from '$shared/lib/http';
import {
	mapDoctorCalendarAction,
	mapDoctorCalendarStart,
	mapDoctorCalendarState,
	mapDoctorProviderCalendars,
	toDoctorCalendarSelectionBody
} from './map';
import type {
	DoctorCalendarActionCode,
	DoctorCalendarActionView,
	DoctorCalendarInitView,
	DoctorCalendarSelection,
	DoctorCalendarStart,
	DoctorCalendarStateFacts,
	DoctorCalendarStateView,
	DoctorCalendarSyncProvider,
	DoctorProviderCalendarsAnswer,
	DoctorProviderCalendarsView
} from './types';

const BASE = '/calendar-sync/connection';
const connectionOf = (provider: DoctorCalendarSyncProvider) => `${BASE}/${provider}`;

/**
 * 🔴 D-W53-100.9 (`w53-b7` §Β.7): the session doctor's connections (`GET /calendar-sync/connection`, with the cookies,
 * `no-store`), masked by the server (U-169). Nothing in the request names a doctor. `undefined` for an answer that is no
 * state of connections.
 */
export async function getDoctorCalendarState(
	signal?: AbortSignal
): Promise<DoctorCalendarStateFacts | undefined> {
	return mapDoctorCalendarState(await httpSessionGet<DoctorCalendarStateView>(BASE, { signal }));
}

/** 🔴 D-W53-100.6: the calendars ONE provider offers (`GET …/{provider}/calendars`), or the module's refusal of them. */
export async function listDoctorProviderCalendars(
	provider: DoctorCalendarSyncProvider,
	signal?: AbortSignal
): Promise<DoctorProviderCalendarsAnswer | undefined> {
	return mapDoctorProviderCalendars(
		await httpSessionEnvelope<DoctorProviderCalendarsView>(
			'GET',
			`${connectionOf(provider)}/calendars`,
			{ signal }
		)
	);
}

/**
 * 🔴 D-W53-100.3: the start of a connection (`POST …/connect/{provider}/init`) — `redirectUrl` the page's own absolute
 * address on the web's origin (the server refuses any other with 422, D-W53-98.5); the provider's consent page to leave
 * for, `null` none.
 */
export async function startDoctorCalendarConnection(
	provider: DoctorCalendarSyncProvider,
	redirectUrl: string
): Promise<DoctorCalendarStart> {
	return mapDoctorCalendarStart(
		await httpSessionEnvelope<DoctorCalendarInitView>('POST', `${BASE}/connect/${provider}/init`, {
			body: { redirectUrl }
		}),
		provider
	);
}

/** 🔴 D-W53-98.1: the calendars read and the one written to (`PATCH …/{provider}/calendars`), ONLY as refs. */
export async function saveDoctorCalendarSelection(
	provider: DoctorCalendarSyncProvider,
	selection: DoctorCalendarSelection
): Promise<DoctorCalendarActionCode | null> {
	const body = toDoctorCalendarSelectionBody(selection);
	// The page never sends what the server would refuse; a selection that is none never travels.
	if (!body)
		throw new ApiError('Not a selection of calendars', 422, `${connectionOf(provider)}/calendars`);
	return mapDoctorCalendarAction(
		await httpSessionEnvelope<DoctorCalendarActionView>(
			'PATCH',
			`${connectionOf(provider)}/calendars`,
			{ body }
		)
	);
}

/** The writes of a connection that name everything in their address: the switch, «Συγχρονισμός τώρα», «Αποσύνδεση». */
export type DoctorCalendarCommand = 'enable' | 'disable' | 'sync' | 'disconnect';

/**
 * 🔴 D-W53-100.4 / 100.7: one write of ONE connection — `POST …/{provider}/enable|disable|sync` or `DELETE …/{provider}`,
 * no body of the page's; what the server answered, as its code.
 */
export async function runDoctorCalendarCommand(
	provider: DoctorCalendarSyncProvider,
	command: DoctorCalendarCommand
): Promise<DoctorCalendarActionCode | null> {
	const answer =
		command === 'disconnect'
			? await httpSessionEnvelope<DoctorCalendarActionView>('DELETE', connectionOf(provider))
			: await httpSessionEnvelope<DoctorCalendarActionView>(
					'POST',
					`${connectionOf(provider)}/${command}`
				);
	return mapDoctorCalendarAction(answer);
}
