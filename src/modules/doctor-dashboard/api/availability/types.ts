import type { ApiResponseData } from '$shared/lib/api-client';

/** `GET /availability/availabilities` as the contract writes it (D-W53-70.2: `AvailabilityPageView`); it stays in `api/`. */
export type DoctorAvailabilityListView = ApiResponseData<'listAvailabilities', 200>;

/** One schedule as every write of it answers (D-W53-70.2 / 70.6). */
export type DoctorAvailabilityView = ApiResponseData<'createAvailability', 201>;

/** `PUT …/schedule` (D-W53-64): the schedule and whether the save turned online bookings on. */
export type DoctorAvailabilityWeekView = ApiResponseData<'replaceAvailabilitySchedule', 200>;

/** `GET /availability/vacations` (D-W53-60). */
export type DoctorVacationListView = ApiResponseData<'listAvailabilityVacations', 200>;

/** «Τι μένει απέξω» (D-W53-62): the three reads answer the same list. */
export type DoctorOutsideListView = ApiResponseData<'listAvailabilityOutsideSchedule', 200>;

/** A day of the week as the server names it. */
export type DoctorWeekday =
	| 'monday'
	| 'tuesday'
	| 'wednesday'
	| 'thursday'
	| 'friday'
	| 'saturday'
	| 'sunday';

/** A range of one day: minutes from Athens' midnight, `start` < `end`, 0 … 1440. */
export type DoctorHoursRange = { start: number; end: number };

/** The usual week: each day its ranges in order (none ⇒ «Κλειστά»). */
export type DoctorWeek = Record<DoctorWeekday, DoctorHoursRange[]>;

/**
 * D-W53-70.6: one date of the schedule with exceptions of its own, as the server already resolved it — `CLOSED` (no
 * hour that day) or `HOURS` (the hours it really has); never a day of a vacation (those come from the vacations).
 */
export type DoctorDateChangeFacts = {
	/** `YYYY-MM-DD` of Athens' calendar. */
	date: string;
	kind: 'CLOSED' | 'HOURS';
	ranges: DoctorHoursRange[];
};

/**
 * FACTS of one schedule of the doctor's (screen 89, one per office): the server's id and office, whether patients book
 * online there, the step, the period as days of Athens' calendar (`until` `null` and `openEnded` when it has no end —
 * D-W53-70.2: never a date of the client's), the week and the server's «Αλλαγές σε ημερομηνίες». Nothing else is kept.
 */
export type DoctorAvailabilityFacts = {
	id: string;
	officeId: string;
	doctorId: string;
	isEnabled: boolean;
	slotStepMinutes: number;
	/** `YYYY-MM-DD` of Athens. */
	from: string;
	/** `YYYY-MM-DD` of Athens, `null` with `openEnded`. */
	until: string | null;
	openEnded: boolean;
	week: DoctorWeek;
	dateChanges: DoctorDateChangeFacts[];
};

/** FACTS of one vacation (D-W53-60): one group — its first and last day, both inside, and the offices it closes. */
export type DoctorVacationFacts = {
	id: string;
	firstDay: string;
	lastDay: string;
	officeIds: string[];
};

/**
 * FACTS of one booked appointment a proposal leaves out (D-W53-62): its id (screen 68), when it starts, its office, the
 * name the doctor's list shows and its services. No contact of the patient ever comes (the server sends none).
 */
export type DoctorOutsideAppointmentFacts = {
	id: string;
	startTime: string;
	officeId: string;
	patientName: string;
	serviceTitles: string[];
};

/** A day's proposal (D-W53-61): «Κλειστά όλη την ημέρα», or «Άλλες ώρες» with 1 … 6 ranges. */
export type DoctorDayProposal = { kind: 'CLOSED' } | { kind: 'HOURS'; ranges: DoctorHoursRange[] };

/** A vacation's proposal (D-W53-60): its days and the offices it closes (`[]` every office with hours). */
export type DoctorVacationProposal = { firstDay: string; lastDay: string; officeIds: string[] };

/**
 * What a write of the schedule changes (`PATCH`, D-W53-64 / 65 / 70.2): the switch, the step, the period — `until: null`
 * «Από σήμερα, χωρίς λήξη». Each field only when it changes.
 */
export type DoctorAvailabilityChange = {
	isEnabled?: boolean;
	slotStepMinutes?: number;
	/** The first day's start in Athens, as an instant. */
	from?: string;
	/** The last day's start in Athens, as an instant; `null` «χωρίς λήξη». */
	until?: string | null;
};

/**
 * Why the server refused a write of the hours (`w53-b4` §8.5): the session; no right (an office or a schedule that is
 * not the doctor's, no licence); a day inside a vacation (D-W53-70.5); no hours to turn on (`AVAILABILITY_HOURS_REQUIRED`);
 * no phone (`OFFICE_PHONE_REQUIRED`); a day in the past; a vacation too long or turned round; an office without a
 * schedule; the limit of 400; nothing to delete; a set out of shape; too many writes; else nobody decided.
 */
export type DoctorAvailabilityFailure =
	| 'session'
	| 'forbidden'
	| 'day-in-vacation'
	| 'hours-required'
	| 'phone-required'
	| 'date-in-past'
	| 'too-long'
	| 'last-before-first'
	| 'schedule-required'
	| 'limit'
	| 'not-found'
	| 'invalid'
	| 'rate-limited'
	| 'unknown';
