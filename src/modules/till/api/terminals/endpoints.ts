import {
	ApiError,
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost
} from '$shared/lib/http';
import {
	mapTillCardTerminals,
	mapTillStationCardRemoved,
	mapTillWebEcrTerminals,
	toTillIrisBody,
	toTillWorldlineCreateBody,
	toTillWorldlineUpdateBody
} from './map';
import type {
	TillCardTerminalsFacts,
	TillCardTerminalsView,
	TillIrisProvider,
	TillIrisView,
	TillStationCardDeleteBody,
	TillStationCardWriteView,
	TillWebEcrTerminal,
	TillWebEcrTerminalsView,
	TillWorldlinePlan,
	TillWorldlineView
} from './types';

export const TILL_CARD_TERMINALS_PATH = '/erp-financial-settings/office/card-terminals';
export const TILL_WEBECR_TERMINALS_PATH = '/erp-financial-settings/doctor/webecr-terminals';
export const TILL_IRIS_PATH = '/erp-financial-settings/office/iris-settings';
export const TILL_WORLDLINE_PATH = '/erp-financial-settings/doctor/worldline-doctor-settings';

/** 🔴 D-W62-27: `/erp-financial-settings/office/stations/<id>/card` — one station's card (its server id, escaped). */
const stationCardPath = (stationId: string) =>
	`/erp-financial-settings/office/stations/${encodeURIComponent(stationId)}/card`;

/**
 * 🔴 D-W62-28 (screen 121, `w62-b2` §4): where the card and the IRIS of ONE office of the session's own doctor go through —
 * its devices with their cards, the IRIS and the Worldline account (its name masked by the server) — with the cookies;
 * nothing in the request names a doctor.
 */
export async function getTillCardTerminals(
	officeId: string,
	signal?: AbortSignal
): Promise<TillCardTerminalsFacts> {
	return mapTillCardTerminals(
		await httpSessionGet<TillCardTerminalsView>(TILL_CARD_TERMINALS_PATH, {
			params: { officeId },
			signal
		})
	);
}

/** 🔴 D-W62-2C (screen 121): the WebECR terminals of ONE office (the existing list, `w62-b2` §4), with the cookies. */
export async function getTillWebEcrTerminals(
	officeId: string,
	signal?: AbortSignal
): Promise<TillWebEcrTerminal[]> {
	return mapTillWebEcrTerminals(
		await httpSessionGet<TillWebEcrTerminalsView>(TILL_WEBECR_TERMINALS_PATH, {
			params: { officeId },
			signal
		})
	);
}

/**
 * 🔴 D-W62-27 · U-255 «Αφαίρεση κάρτας από τη συσκευή» (screen 121, from another device): `DELETE` of one station's card,
 * its office in the body (the contract's) — whether the office's IRIS stopped with it.
 */
export async function removeTillStationCard(
	officeId: string,
	stationId: string
): Promise<{ irisStopped: boolean }> {
	const body: TillStationCardDeleteBody = { officeId };
	return mapTillStationCardRemoved(
		await httpSessionDelete<TillStationCardWriteView>(stationCardPath(stationId), { body })
	);
}

/**
 * 🔴 D-W62-28 «Το IRIS γίνεται μέσω» (screen 121): the IRIS of one office — a change of what is stored (`PATCH`); an
 * office with nothing stored yet answers 404, and then it is stored the first time (`POST`, the same body). «Κανένας» is
 * `null`. The server takes only a provider the office has (422 `IRIS_PROVIDER_NOT_IN_OFFICE`).
 */
export async function setTillOfficeIris(
	officeId: string,
	provider: TillIrisProvider | null
): Promise<void> {
	const body = toTillIrisBody(officeId, provider);
	try {
		await httpSessionPatch<TillIrisView>(TILL_IRIS_PATH, { body });
	} catch (error) {
		if (!(error instanceof ApiError) || error.status !== 404) throw error;
		await httpSessionPost<TillIrisView>(TILL_IRIS_PATH, { body });
	}
}

/**
 * 🔴 D-W62-28 · U-169 «Λογαριασμός Worldline» (screen 121): the doctor's ONE account — the first time `POST` (the name and
 * the switch), then `PATCH` (the switch, and the name only when a new one was typed). Nothing of the answer is kept: its
 * name comes back masked, and the page reads 121 again.
 */
export async function saveTillWorldline(plan: TillWorldlinePlan): Promise<void> {
	if (plan.kind === 'create') {
		await httpSessionPost<TillWorldlineView>(TILL_WORLDLINE_PATH, {
			body: toTillWorldlineCreateBody(plan)
		});
		return;
	}
	await httpSessionPatch<TillWorldlineView>(TILL_WORLDLINE_PATH, {
		body: toTillWorldlineUpdateBody(plan)
	});
}
