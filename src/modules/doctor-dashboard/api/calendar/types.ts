import type { ApiResponseData } from '$shared/lib/api-client';
import type { DoctorHoursRange } from '$modules/doctor-dashboard/api/availability';

/** The contract's answers of screen 90's two reads (`GET /availability/calendar-days`, `GET /calendar-sync/busy-windows`). */
export type DoctorCalendarDaysView = ApiResponseData<'listAvailabilityCalendarDays', 200>;
export type DoctorBusyWindowsView = ApiResponseData<'listCalendarBusyWindows', 200>;

/** 🔴 D-W53-76: the state an appointment is drawn in — kept (dark), a request (the accent), done (grey). */
export type DoctorCalendarVisitState = 'confirmed' | 'request' | 'completed';

/** 🔴 D-W53-76: one office on one day — its hours (`OPEN`), closed (an office without a schedule too) or a vacation. */
export type DoctorCalendarOfficeState = 'OPEN' | 'CLOSED' | 'VACATION';

/**
 * One day of the doctor's calendar as the server sums it (D-W53-76), FACTS only: the appointments by state, the first
 * three not canceled — the hour, the surname alone (`null` without one) and the state — and every office of the read
 * (all of them, or the one asked) with its hours of the day. No contact, no patient id (U-65.6).
 */
export type DoctorCalendarDayFacts = {
	date: string;
	counts: { confirmed: number; request: number; completed: number; canceled: number };
	first: { startTime: string; lastName: string | null; state: DoctorCalendarVisitState }[];
	offices: { officeId: string; state: DoctorCalendarOfficeState; ranges: DoctorHoursRange[] }[];
};

/** 🔴 D-W53-75: the connected calendar that a busy time comes from (the contract's providers). */
export type DoctorCalendarProvider = 'GOOGLE' | 'MICROSOFT';

/**
 * One busy time of the doctor's connected calendar (D-W53-75): when, whether the whole day, and the provider — no title,
 * no event, no account (the server keeps none to give).
 */
export type DoctorBusyFacts = {
	startTime: string;
	endTime: string;
	allDay: boolean;
	provider: DoctorCalendarProvider;
};

/** The days of a range, both inside, for every office (`officeId` none) or one of the doctor's. */
export type DoctorCalendarDaysRequest = {
	firstDay: string;
	lastDay: string;
	officeId: string | null;
};

/** The busy times that touch `from` … `to` (instants, `to` outside). */
export type DoctorBusyRequest = { from: string; to: string };
