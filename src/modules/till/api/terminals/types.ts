import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-financial-settings/office/card-terminals?officeId` as the contract writes it; it stays in `api/`. */
export type TillCardTerminalsView = ApiResponseData<'getErpOfficeCardTerminals', 200>;

/** What the `DELETE` of a station's card answers (its card gone, and whether the IRIS stopped with it). */
export type TillStationCardWriteView = ApiResponseData<'deleteErpStationCard', 200>;

/** The body of that `DELETE`, the contract's own (the office only; never a `tenantUserId`). */
export type TillStationCardDeleteBody = ApiRequestBody<'deleteErpStationCard'>;

/** `GET /erp-financial-settings/doctor/webecr-terminals?officeId` as the contract writes it; it stays in `api/`. */
export type TillWebEcrTerminalsView = ApiResponseData<'listErpWebEcrTerminals', 200>;

/** The body of the IRIS's `PATCH` / `POST` — the same fields, the contract's own. */
export type TillIrisBody = ApiRequestBody<'updateErpIrisSettings'>;

/** What the IRIS's writes answer; nothing of it is kept (the page reads 121 again). */
export type TillIrisView = ApiResponseData<'updateErpIrisSettings', 200>;

/** The bodies of the Worldline account's `POST` (the name required) and `PATCH` (only what changes). */
export type TillWorldlineCreateBody = ApiRequestBody<'createErpWorldlineDoctorSettings'>;
export type TillWorldlineUpdateBody = ApiRequestBody<'updateErpWorldlineDoctorSettings'>;

/** What the Worldline account's writes answer; nothing of it is kept (its name comes back masked anyway). */
export type TillWorldlineView = ApiResponseData<'updateErpWorldlineDoctorSettings', 200>;

/** 🔴 U-291 · D-W62-20: the five providers whose app takes a card on a device (`ErpStationCardProvider`). */
export type TillCardProvider = 'viva' | 'worldline' | 'nexi' | 'nbg' | 'epay';

/** 🔴 D-W62-28: who the IRIS of an office goes through — a device's app, or the bank's WebECR terminals. */
export type TillIrisProvider = TillCardProvider | 'webecr';

/** A device's system as the page names it («Λειτουργικό»): `null` one the page does not name. */
export type TillStationPlatform = 'android' | 'ios' | null;

/**
 * 🔴 D-W62-28 (screen 121): one device of the office — its id, its name, its system, its card (`null` none: the provider
 * and its TID), whether that card takes payment (`false`: a Worldline card without the doctor's account, or one its system
 * does not run), whether removing it stops the office's IRIS (the last device of the IRIS's provider) and 🔴 D-W62-B1
 * whether it prints (its printer and option on: 112's «Στη {συσκευή}, μόλις πληρωθεί.»). Nothing else is kept.
 */
export type TillCardStation = {
	id: string;
	name: string;
	platform: TillStationPlatform;
	card: { provider: TillCardProvider; tid: string } | null;
	cardWorks: boolean;
	stopsIris: boolean;
	prints: boolean;
};

/**
 * 🔴 D-W62-28 (screen 121): where the card and the IRIS of one office go through — its devices in the server's order (the
 * order they were registered, D-W62-2H); the IRIS's stored provider, whether it works and the providers it may go
 * through; the doctor's ONE Worldline account (U-169: its name masked by the server) — needed once a device of this office
 * holds a Worldline card, missing when needed and absent.
 */
export type TillCardTerminalsFacts = {
	stations: TillCardStation[];
	iris: {
		provider: TillIrisProvider | null;
		configured: boolean;
		options: TillIrisProvider[];
	};
	worldline: {
		required: boolean;
		missing: boolean;
		account: { login: string; dcc: boolean } | null;
	};
};

/** The banks of a WebECR terminal (`WebEcrAcquirerType`). */
export type TillWebEcrAcquirer =
	| 'mellon'
	| 'euronet'
	| 'nexi'
	| 'worldline'
	| 'nbg'
	| 'cosmote'
	| 'jcc'
	| 'attica'
	| 'pancreta'
	| 'tora'
	| 'pbt'
	| 'mypos'
	| 'procredit';

/**
 * 🔴 D-W62-2C: a WebECR terminal's state as the page writes it — `active` (switched on and activated, the server's own
 * «usable»), `waiting` for its activation code, `off` (activated, switched off).
 */
export type TillWebEcrState = 'active' | 'waiting' | 'off';

/**
 * 🔴 D-W62-2C (screen 121): one WebECR terminal of the office — its id, its name (`null` none: «Τερματικό {TID}»), its
 * bank, the bank's TID and its state; 🔴 D-W63-09 (screens 125, 112) the stations that do not show it in «Πληρωμή» (a
 * station absent shows it; none given: every station). Nothing else is kept (U-169: no key's mask, no merchant, no
 * internal id).
 */
export type TillWebEcrTerminal = {
	id: string;
	name: string | null;
	acquirer: TillWebEcrAcquirer | null;
	tid: string;
	state: TillWebEcrState;
	hiddenStations?: readonly string[];
};

/**
 * 🔴 D-W62-28 · U-169: «Λογαριασμός Worldline» as it is written — the first time the name with the switch (`POST`); a change
 * the switch and the name only when a new one was typed (`PATCH`). The name lives in the form's runes and this one call.
 */
export type TillWorldlinePlan =
	| { kind: 'create'; login: string; dcc: boolean }
	| { kind: 'update'; login: string | null; dcc: boolean };
