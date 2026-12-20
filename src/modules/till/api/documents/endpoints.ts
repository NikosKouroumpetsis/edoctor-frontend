import { httpSessionEnvelope, httpSessionGet } from '$shared/lib/http';
import {
	TILL_ATTENTION_ROWS,
	TILL_HOME_APPOINTMENTS_LIMIT,
	TILL_HOME_LATEST_ROWS,
	TILL_HOME_UNBILLED_STATUSES
} from '$modules/till/config';
import {
	mapTillAttention,
	mapTillDayTakings,
	mapTillDocumentsPage,
	mapTillReceipts,
	mapTillTransmitOutcome,
	mapTillUnbilledAppointments
} from './map';
import type {
	TillAppointmentsView,
	TillAttention,
	TillDailyPaymentsView,
	TillDayTakings,
	TillDocumentKind,
	TillDocumentsPage,
	TillDocumentsPerson,
	TillDocumentsQuery,
	TillDocumentsView,
	TillPendingDocumentsView,
	TillReceiptFacts,
	TillTransmitOutcome,
	TillTransmitView,
	TillUnbilledFacts
} from './types';

export const TILL_DAILY_PAYMENTS_PATH = '/erp-financial-document/reports/daily-payments';
export const TILL_PENDING_DOCUMENTS_PATH = '/erp-financial-document/documents/pending';
export const TILL_DOCUMENTS_PATH = '/erp-financial-document/documents';
export const TILL_APPOINTMENTS_PATH = '/appointment/appointments';
// 🔴 D-W64-65 (screen 135): the module of the transmission, where a document is sent to the provider now.
export const TILL_TRANSMISSION_DOCUMENTS_PATH = '/erp-transmission-financial-documents/documents';

// 🔴 D-W61-B1: a window around a day wide enough for every zone (±14 hours), the day itself decided on the platform's
// calendar by the mapper — so no read depends on the device's clock or zone.
const HOUR_IN_MS = 3_600_000;
const WINDOW_BEFORE_HOURS = 14;
const WINDOW_AFTER_HOURS = 38;

/**
 * 🔴 D-W61-B6 · D-W61-B2 (screen 96 «Εισπράξεις σήμερα»): the day's takings of one office of the session's own doctor — the
 * server's daily report for `day` (`YYYY-MM-DD`, the issuer's calendar), with the cookies.
 */
export async function getTillDayTakings(
	officeId: string,
	day: string,
	signal?: AbortSignal
): Promise<TillDayTakings> {
	return mapTillDayTakings(
		await httpSessionGet<TillDailyPaymentsView>(TILL_DAILY_PAYMENTS_PATH, {
			params: { officeId, from: day, to: day },
			signal
		})
	);
}

/**
 * 🔴 D-W61-B6 · rewritten by D-W64-62 (screens 96 and 135; before: of one office): «Θέλουν προσοχή» of EVERY office of the
 * session's own doctor — no office named, the backend's largest page, with the cookies.
 */
export async function getTillAttention(signal?: AbortSignal): Promise<TillAttention> {
	return mapTillAttention(
		await httpSessionGet<TillPendingDocumentsView>(TILL_PENDING_DOCUMENTS_PATH, {
			params: { limit: TILL_ATTENTION_ROWS },
			signal
		})
	);
}

/**
 * 🔴 D-W64-65 · U-65.6 (screen 135 «Αποστολή τώρα»): ONE document of the session's own doctor sent to the provider now —
 * its server id escaped in the address, an empty body (the server's provider), with the cookies. The answer's word alone
 * is read (`sent` / `refused`); a refusal of HTTP (401, 403, 404, 429) is the caller's.
 */
export async function transmitTillDocument(documentId: string): Promise<TillTransmitOutcome> {
	return mapTillTransmitOutcome(
		await httpSessionEnvelope<TillTransmitView>(
			'POST',
			`${TILL_TRANSMISSION_DOCUMENTS_PATH}/${encodeURIComponent(documentId)}/actions/transmit`,
			{ body: {} }
		)
	);
}

/**
 * 🔴 D-W61-B6 · D-W61-B8 (screen 96 «Τελευταίες αποδείξεις»): the latest documents of one office, the newest first — of
 * `day` (`YYYY-MM-DD`), or (`null`, an ended licence: U-245.7) of any day.
 */
export async function getTillReceipts(
	officeId: string,
	day: string | null,
	signal?: AbortSignal
): Promise<TillReceiptFacts[]> {
	return mapTillReceipts(
		await httpSessionGet<TillDocumentsView>(TILL_DOCUMENTS_PATH, {
			params: {
				officeId,
				...(day ? { issueDateFrom: day, issueDateTo: day } : {}),
				limit: TILL_HOME_LATEST_ROWS
			},
			signal
		})
	);
}

/**
 * 🔴 D-W61-B1 · 🔴 D-W62-G5 · G7 · U-270.1 (screen 96 «Ραντεβού χωρίς απόδειξη», screen 117): ONE read — the doctor's side's
 * appointments of one office on `day` that arrived or were completed (`status=checked_in,completed`, the server's list of
 * values; one page of 100, its largest), each with the server's `receipt`; those with none issued. Only server ids ever go
 * into an address; nothing is written.
 */
export async function getTillUnbilled(
	officeId: string,
	day: string,
	signal?: AbortSignal
): Promise<TillUnbilledFacts[]> {
	const midnight = Date.parse(`${day}T00:00:00Z`);
	return mapTillUnbilledAppointments(
		await httpSessionGet<TillAppointmentsView>(TILL_APPOINTMENTS_PATH, {
			params: {
				as: 'doctor',
				status: TILL_HOME_UNBILLED_STATUSES,
				officeId,
				from: new Date(midnight - WINDOW_BEFORE_HOURS * HOUR_IN_MS).toISOString(),
				to: new Date(midnight + WINDOW_AFTER_HOURS * HOUR_IN_MS).toISOString(),
				limit: String(TILL_HOME_APPOINTMENTS_LIMIT),
				sortDir: 'asc'
			},
			signal
		}),
		day
	);
}

const KIND_WORDS: Record<TillDocumentKind, string> = {
	receipt: 'RECEIPT',
	invoice: 'INVOICE',
	credit: 'CREDIT'
};

/** A list of the filter as ONE comma list (the contract takes one or the parameter repeated); none when empty. */
const commaList = (values: readonly string[]) => (values.length > 0 ? values.join(',') : undefined);

/**
 * 🔴 D-W64-12 … 15 (screen 130 «Παραστατικά»): one page of the doctor's documents for a filter, the newest first, read by the
 * server's cursor (`pageByCursor`, then the `cursor` of the page before) with the money of the whole filter and each day's
 * net beside it (`summary`, `days`) — every office unless the filter names some, with the cookies. The words searched
 * travel only here, never into an address of the page (D-W62-48).
 */
export async function getTillDocuments(
	query: TillDocumentsQuery,
	cursor: string | null,
	limit: number,
	signal?: AbortSignal
): Promise<TillDocumentsPage> {
	return mapTillDocumentsPage(
		await httpSessionGet<TillDocumentsView>(TILL_DOCUMENTS_PATH, {
			params: {
				pageByCursor: 'true',
				limit,
				cursor: cursor ?? undefined,
				search: query.search || undefined,
				issueDateFrom: query.from ?? undefined,
				issueDateTo: query.to ?? undefined,
				kinds: commaList(query.kinds.map((kind) => KIND_WORDS[kind])),
				states: commaList(query.states),
				paymentMethods: commaList(query.methods),
				officeIds: commaList(query.officeIds)
			},
			signal
		})
	);
}

/** 🔴 D-W64-A1: the key of 73's card in the contract's words (`account` ⇒ `ACCOUNT`, `relative`, `record`). */
const PATIENT_KIND_WORDS = { account: 'ACCOUNT', relative: 'RELATIVE', record: 'RECORD' } as const;

/**
 * 🔴 D-W64-A1 · D-W64-A2 · D-W64-A6 · D-W64-A8 (screen 139): one page of the documents of ONE person, newest first, by the
 * server's cursor (`pageByCursor`) with the money of all of them (`summary`: its `count` the list's `total`, its sales and
 * credit notes) and each day's net — a patient by 73's key (`patientId` + `patientKind`), a business by 119's id
 * (`traderId`), never both; every office, with the cookies. Only ids and a kind travel, never a name.
 */
export async function getTillPersonDocuments(
	person: TillDocumentsPerson,
	cursor: string | null,
	limit: number,
	signal?: AbortSignal
): Promise<TillDocumentsPage> {
	const who =
		person.kind === 'business'
			? { traderId: person.id }
			: { patientId: person.id, patientKind: PATIENT_KIND_WORDS[person.kind] };
	return mapTillDocumentsPage(
		await httpSessionGet<TillDocumentsView>(TILL_DOCUMENTS_PATH, {
			params: { pageByCursor: 'true', limit, cursor: cursor ?? undefined, ...who },
			signal
		})
	);
}
