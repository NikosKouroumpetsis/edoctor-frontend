import {
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost,
	httpSessionPut
} from '$shared/lib/http';
import {
	mapTillWebEcrRoutes,
	mapTillWebEcrTerminal,
	mapTillWebEcrTerminalList,
	toTillWebEcrCreateBody,
	toTillWebEcrUpdateBody
} from './map';
import type {
	TillWebEcrChange,
	TillWebEcrCreatedView,
	TillWebEcrDetailView,
	TillWebEcrHiddenBody,
	TillWebEcrLinkBody,
	TillWebEcrListView,
	TillWebEcrProvisionBody,
	TillWebEcrRegistration,
	TillWebEcrRemovalView,
	TillWebEcrRoute,
	TillWebEcrRoutesView,
	TillWebEcrTerminalFacts
} from './types';

export const TILL_WEBECR_PATH = '/erp-financial-settings/doctor/webecr-terminals';
export const TILL_WEBECR_ROUTES_PATH = `${TILL_WEBECR_PATH}/routes`;

/** `/erp-financial-settings/doctor/webecr-terminals/<id>` — one terminal (its server id, escaped). */
const terminalPath = (terminalId: string) =>
	`${TILL_WEBECR_PATH}/${encodeURIComponent(terminalId)}`;

/** 🔴 D-W62-3A (screen 122): the banks the environment routes, with the cookies; nothing in the request names a doctor. */
export async function getTillWebEcrRoutes(signal?: AbortSignal): Promise<TillWebEcrRoute[]> {
	return mapTillWebEcrRoutes(
		await httpSessionGet<TillWebEcrRoutesView>(TILL_WEBECR_ROUTES_PATH, { signal })
	);
}

/** 🔴 D-W62-38 (screen 122): ONE terminal of the session's doctor; a broken answer is none. */
export async function getTillWebEcrTerminal(
	terminalId: string,
	signal?: AbortSignal
): Promise<TillWebEcrTerminalFacts | null> {
	return mapTillWebEcrTerminal(
		await httpSessionGet<TillWebEcrDetailView>(terminalPath(terminalId), { signal })
	);
}

/** 🔴 D-W62-30 (screen 122): the doctor's every terminal (the list without an office) — «… υπάρχει ήδη: «{όνομα}»». */
export async function getTillWebEcrDoctorTerminals(
	signal?: AbortSignal
): Promise<TillWebEcrTerminalFacts[]> {
	return mapTillWebEcrTerminalList(
		await httpSessionGet<TillWebEcrListView>(TILL_WEBECR_PATH, { signal })
	);
}

/** 🔴 D-W62-30 / 32 «Συνέχεια» of Step 1: a new terminal in one office (`POST`) — the terminal as its page reads it. */
export async function registerTillWebEcrTerminal(
	registration: TillWebEcrRegistration
): Promise<TillWebEcrTerminalFacts | null> {
	return mapTillWebEcrTerminal(
		await httpSessionPost<TillWebEcrCreatedView>(TILL_WEBECR_PATH, {
			body: toTillWebEcrCreateBody(registration)
		})
	);
}

/**
 * 🔴 D-W62-31 / 32: a change of one terminal (`PATCH`, only what changed) — its name, «Ανοιχτό για πληρωμές», and before
 * its activation its bank and TID.
 */
export async function updateTillWebEcrTerminal(
	terminalId: string,
	change: TillWebEcrChange
): Promise<TillWebEcrTerminalFacts | null> {
	return mapTillWebEcrTerminal(
		await httpSessionPatch<TillWebEcrDetailView>(terminalPath(terminalId), {
			body: toTillWebEcrUpdateBody(change)
		})
	);
}

/**
 * 🔴 D-W62-39 «Ενεργοποίηση»: the code the terminal printed, in this request's body ONLY — a plain call (a mutation would
 * keep it in its cache), never a key, an address, a log or a message. The terminal as its page reads it.
 */
export async function activateTillWebEcrTerminal(
	terminalId: string,
	code: string
): Promise<TillWebEcrTerminalFacts | null> {
	const body: TillWebEcrProvisionBody = { authCode: code };
	return mapTillWebEcrTerminal(
		await httpSessionPost<TillWebEcrDetailView>(`${terminalPath(terminalId)}/provision`, { body })
	);
}

/** 🔴 D-W62-38 «Ιατρεία»: the terminal shows in one more office (`POST …/links`, the office as a whole). */
export async function linkTillWebEcrOffice(terminalId: string, officeId: string): Promise<void> {
	const body: TillWebEcrLinkBody = { officeId };
	await httpSessionPost<TillWebEcrDetailView>(`${terminalPath(terminalId)}/links`, { body });
}

/**
 * 🔴 D-W62-33 / 35 «Ιατρεία»: the terminal leaves one office (`DELETE …/links`; its last office is refused, 409); an IRIS
 * of that office through WebECR stops with it when it was its last active one (the page reads 121 again).
 */
export async function unlinkTillWebEcrOffice(terminalId: string, officeId: string): Promise<void> {
	const body: TillWebEcrLinkBody = { officeId };
	await httpSessionDelete<TillWebEcrRemovalView>(`${terminalPath(terminalId)}/links`, { body });
}

/**
 * 🔴 D-W62-34 / 35 · U-255 «Αφαίρεση τερματικού»: `DELETE` (an archive) — refused while a payment on it waits for a decision
 * (409); every IRIS it alone carried stops with it (the page reads 121 again).
 */
export async function removeTillWebEcrTerminal(terminalId: string): Promise<void> {
	await httpSessionDelete<TillWebEcrRemovalView>(terminalPath(terminalId), { body: {} });
}

/**
 * 🔴 D-W63-09 · U-292.1 (screen 125 «Τερματικά WebECR»): one box of a device — the terminal hidden from its «Πληρωμή»
 * (`PUT …/stations/<id>/hidden`) or shown again (`DELETE`); one write a press, the office in the body (idempotent).
 */
export async function setTillWebEcrShownOnDevice(
	terminalId: string,
	stationId: string,
	officeId: string,
	shown: boolean
): Promise<void> {
	const body: TillWebEcrHiddenBody = { officeId };
	const path = `${terminalPath(terminalId)}/stations/${encodeURIComponent(stationId)}/hidden`;
	if (shown) await httpSessionDelete<TillWebEcrDetailView>(path, { body });
	else await httpSessionPut<TillWebEcrDetailView>(path, { body });
}
