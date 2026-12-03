import { httpSessionGet } from '$shared/lib/http';
import {
	TILL_DOCUMENTS_APPOINTMENT_IDS_MAX,
	TILL_DOCUMENTS_LIST_MAX,
	TILL_HOME_APPOINTMENTS_LIMIT,
	TILL_HOME_ATTENTION_ROWS,
	TILL_HOME_LATEST_ROWS
} from '$modules/till/config';
import {
	mapTillAttention,
	mapTillBilledAppointments,
	mapTillCompletedAppointments,
	mapTillDayTakings,
	mapTillReceipts
} from './map';
import type {
	TillAppointmentsView,
	TillAttentionFacts,
	TillDailyPaymentsView,
	TillDayTakings,
	TillDocumentsView,
	TillPendingDocumentsView,
	TillReceiptFacts,
	TillUnbilledFacts
} from './types';

export const TILL_DAILY_PAYMENTS_PATH = '/erp-financial-document/reports/daily-payments';
export const TILL_PENDING_DOCUMENTS_PATH = '/erp-financial-document/documents/pending';
export const TILL_DOCUMENTS_PATH = '/erp-financial-document/documents';
export const TILL_APPOINTMENTS_PATH = '/appointment/appointments';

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

/** 🔴 D-W61-B6 (screen 96 «Θέλουν προσοχή»): the pending documents of one office, with the cookies. */
export async function getTillAttention(
	officeId: string,
	signal?: AbortSignal
): Promise<TillAttentionFacts[]> {
	return mapTillAttention(
		await httpSessionGet<TillPendingDocumentsView>(TILL_PENDING_DOCUMENTS_PATH, {
			params: { officeId, limit: TILL_HOME_ATTENTION_ROWS },
			signal
		})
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
 * 🔴 D-W61-B1 (screen 96 «Ραντεβού χωρίς απόδειξη», `w61-b11` §2): the doctor's side's completed appointments of one office
 * on `day` (one page of 100, the server's largest), then their documents — 50 ids a read, the contract's most — and those
 * with none. «Έχει απόδειξη» is any document of it that is not canceled (the list hides those; a rejected one waits in
 * «Θέλουν προσοχή»). Only server ids ever go into an address.
 */
export async function getTillUnbilled(
	officeId: string,
	day: string,
	signal?: AbortSignal
): Promise<TillUnbilledFacts[]> {
	const midnight = Date.parse(`${day}T00:00:00Z`);
	const appointments = mapTillCompletedAppointments(
		await httpSessionGet<TillAppointmentsView>(TILL_APPOINTMENTS_PATH, {
			params: {
				as: 'doctor',
				status: 'completed',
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
	const billed = new Set<string>();
	for (let start = 0; start < appointments.length; start += TILL_DOCUMENTS_APPOINTMENT_IDS_MAX) {
		const ids = appointments.slice(start, start + TILL_DOCUMENTS_APPOINTMENT_IDS_MAX);
		const page = await httpSessionGet<TillDocumentsView>(TILL_DOCUMENTS_PATH, {
			params: {
				appointmentIds: ids.map((appointment) => appointment.id).join(','),
				limit: TILL_DOCUMENTS_LIST_MAX
			},
			signal
		});
		for (const id of mapTillBilledAppointments(page)) billed.add(id);
	}
	return appointments.filter((appointment) => !billed.has(appointment.id));
}
