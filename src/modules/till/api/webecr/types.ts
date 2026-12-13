import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';
import type { TillWebEcrAcquirer, TillWebEcrState } from '$modules/till/api/terminals';

/** `GET …/doctor/webecr-terminals/routes` as the contract writes it; it stays in `api/`. */
export type TillWebEcrRoutesView = ApiResponseData<'listErpWebEcrTerminalRoutes', 200>;

/** `GET …/doctor/webecr-terminals/{id}` (and every write's answer) as the contract writes it; it stays in `api/`. */
export type TillWebEcrDetailView = ApiResponseData<'getErpWebEcrTerminalById', 200>;

/** `GET …/doctor/webecr-terminals` without an office: the doctor's every terminal; it stays in `api/`. */
export type TillWebEcrListView = ApiResponseData<'listErpWebEcrTerminals', 200>;

/** The bodies of the writes, the contract's own (never a `tenantUserId`). */
export type TillWebEcrCreateBody = ApiRequestBody<'createErpWebEcrTerminal'>;
export type TillWebEcrUpdateBody = ApiRequestBody<'updateErpWebEcrTerminal'>;
export type TillWebEcrProvisionBody = ApiRequestBody<'provisionErpWebEcrTerminal'>;
export type TillWebEcrLinkBody = ApiRequestBody<'linkErpWebEcrTerminal'>;

/** 🔴 D-W63-09 (screen 125): the body of a terminal hidden from / shown again to one device — the office alone. */
export type TillWebEcrHiddenBody = ApiRequestBody<'hideErpWebEcrTerminalFromStation'>;

/** The answers of the writes (`DetailView`; the removal and the unlink with `irisStoppedOfficeIds`). */
export type TillWebEcrCreatedView = ApiResponseData<'createErpWebEcrTerminal', 201>;
export type TillWebEcrRemovalView = ApiResponseData<'archiveErpWebEcrTerminal', 200>;

/** The two networks a bank's terminal answers through (`WebEcrNspType`): sent with the bank, never shown (D-W62-3A). */
export type TillWebEcrNsp = 'mellon' | 'euronet';

/**
 * 🔴 D-W62-3A (screen 122): one bank the environment routes — the network it goes through (never shown) and the bank
 * (`acquirer`); the pair is what a registration and a correction send.
 */
export type TillWebEcrRoute = { nsp: TillWebEcrNsp; acquirer: TillWebEcrAcquirer };

/**
 * 🔴 D-W62-38 · D-W62-3C · U-169 (screen 122): one WebECR terminal as its page reads it — its id, its name (the doctor's
 * own; `null` none: «Τερματικό {TID}»), its bank and network, the bank's TID, its state (`waiting` for its code, `active`, `off`), the day it was
 * activated (`null` while it waits), the merchant the bank names (`null` none), the offices it shows in (its links to an
 * office as a whole, never a station's), whether a payment on it waits for a decision (D-W62-34) and the offices whose IRIS
 * a removal would stop (D-W62-35). Nothing of the key, the batch, the terms or the internal id is kept.
 */
export type TillWebEcrTerminalFacts = {
	id: string;
	name: string | null;
	nsp: TillWebEcrNsp | null;
	acquirer: TillWebEcrAcquirer | null;
	tid: string;
	state: TillWebEcrState;
	activatedAt: string | null;
	merchant: string | null;
	officeIds: string[];
	hasUndecidedPayment: boolean;
	stopsIrisOfficeIds: string[];
};

/** 🔴 D-W62-30 / 32: a new terminal — its office, its bank's pair, the TID as written and its name (`null` none). */
export type TillWebEcrRegistration = {
	officeId: string;
	route: TillWebEcrRoute;
	tid: string;
	name: string | null;
};

/**
 * 🔴 D-W62-31 / 32 / 35: a change of a terminal — ONLY what changed: its name (`null`: none), «Ανοιχτό για πληρωμές», and
 * before its activation its bank's pair and its TID.
 */
export type TillWebEcrChange = {
	name?: string | null;
	isEnabled?: boolean;
	route?: TillWebEcrRoute;
	tid?: string;
};
