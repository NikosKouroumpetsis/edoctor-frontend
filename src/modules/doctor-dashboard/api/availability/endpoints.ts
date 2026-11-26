import {
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost,
	httpSessionPut
} from '$shared/lib/http';
import {
	DOCTOR_WEEKDAYS,
	mapDoctorAvailabilities,
	mapDoctorAvailability,
	mapDoctorOutsideAppointments,
	mapDoctorVacation,
	mapDoctorVacations,
	readDoctorWeekTurnedOn
} from './map';
import type {
	DoctorAvailabilityChange,
	DoctorAvailabilityFacts,
	DoctorAvailabilityListView,
	DoctorAvailabilityView,
	DoctorAvailabilityWeekView,
	DoctorDayProposal,
	DoctorOutsideAppointmentFacts,
	DoctorOutsideListView,
	DoctorVacationFacts,
	DoctorVacationListView,
	DoctorVacationProposal,
	DoctorWeek
} from './types';

const SCHEDULES = '/availability/availabilities';
const VACATIONS = '/availability/vacations';
const schedulePath = (id: string) => `${SCHEDULES}/${encodeURIComponent(id)}`;
const dayPath = (id: string, date: string) =>
	`${schedulePath(id)}/days/${encodeURIComponent(date)}`;

/** The week as the server reads it: every day, each range `{ startMinute, endMinute }` and nothing else. */
function weekBody(week: DoctorWeek) {
	return Object.fromEntries(
		DOCTOR_WEEKDAYS.map((weekday) => [
			weekday,
			week[weekday].map((range) => ({ startMinute: range.start, endMinute: range.end }))
		])
	);
}

function dayBody(proposal: DoctorDayProposal) {
	return proposal.kind === 'CLOSED'
		? { kind: 'CLOSED' as const }
		: {
				kind: 'HOURS' as const,
				intervals: proposal.ranges.map((range) => ({
					startMinute: range.start,
					endMinute: range.end
				}))
			};
}

function vacationBody(proposal: DoctorVacationProposal) {
	return proposal.officeIds.length > 0
		? { firstDay: proposal.firstDay, lastDay: proposal.lastDay, officeIds: [...proposal.officeIds] }
		: { firstDay: proposal.firstDay, lastDay: proposal.lastDay };
}

/** `GET /availability/availabilities` (the session's own doctor, with the cookies); `null` for no list. */
export async function listDoctorAvailabilities(
	signal?: AbortSignal
): Promise<DoctorAvailabilityFacts[] | null> {
	return mapDoctorAvailabilities(
		await httpSessionGet<DoctorAvailabilityListView>(SCHEDULES, { signal })
	);
}

/**
 * `POST /availability/availabilities` (D-W53-65 / 70.2): the schedule of an office that has none — its doctor and
 * office, from `from` (Athens' midnight of the day), no end («χωρίς λήξη»: the field left out), an empty week and the
 * switch off; the zone is the server's Athens. The first hours then come with `PUT …/schedule`, which turns it on
 * (D-W53-64).
 */
export async function createDoctorAvailability(input: {
	doctorId: string;
	officeId: string;
	from: string;
}): Promise<DoctorAvailabilityFacts | null> {
	const empty = Object.fromEntries(DOCTOR_WEEKDAYS.map((weekday) => [weekday, []]));
	return mapDoctorAvailability(
		await httpSessionPost<DoctorAvailabilityView>(SCHEDULES, {
			body: {
				doctorId: input.doctorId,
				officeId: input.officeId,
				availabilityFrom: input.from,
				scheduleAvailability: empty
			}
		})
	);
}

/** `PATCH /availability/availabilities/:id`: only the fields given (the switch, the step, the period). */
export async function changeDoctorAvailability(
	id: string,
	change: DoctorAvailabilityChange
): Promise<DoctorAvailabilityFacts | null> {
	const body: Record<string, unknown> = {};
	if (change.isEnabled !== undefined) body.isEnabled = change.isEnabled;
	if (change.slotStepMinutes !== undefined) body.slotStepMinutes = change.slotStepMinutes;
	if (change.from !== undefined) body.availabilityFrom = change.from;
	if (change.until !== undefined) body.availabilityUntil = change.until;
	return mapDoctorAvailability(
		await httpSessionPatch<DoctorAvailabilityView>(schedulePath(id), { body })
	);
}

/** `PUT …/schedule` (D-W53-64): the whole week; with it whether the save turned online bookings on. */
export async function replaceDoctorWeek(
	id: string,
	week: DoctorWeek
): Promise<{ schedule: DoctorAvailabilityFacts | null; turnedOn: boolean }> {
	const view = await httpSessionPut<DoctorAvailabilityWeekView>(`${schedulePath(id)}/schedule`, {
		body: weekBody(week)
	});
	return { schedule: mapDoctorAvailability(view), turnedOn: readDoctorWeekTurnedOn(view) };
}

/** `PUT …/days/:date` (D-W53-61): ONE date replaced — closed all day, or other hours instead of the usual ones. */
export async function replaceDoctorDay(
	id: string,
	date: string,
	proposal: DoctorDayProposal
): Promise<DoctorAvailabilityFacts | null> {
	return mapDoctorAvailability(
		await httpSessionPut<DoctorAvailabilityView>(dayPath(id, date), { body: dayBody(proposal) })
	);
}

/** `DELETE …/days/:date` (D-W53-61): the date's own exceptions go (never a vacation's); the empty body the route reads. */
export async function deleteDoctorDay(id: string, date: string): Promise<void> {
	await httpSessionDelete<unknown>(dayPath(id, date), { body: {} });
}

/** `GET /availability/vacations` (D-W53-60): every vacation of the doctor, one group each; `null` for no list. */
export async function listDoctorVacations(
	signal?: AbortSignal
): Promise<DoctorVacationFacts[] | null> {
	return mapDoctorVacations(await httpSessionGet<DoctorVacationListView>(VACATIONS, { signal }));
}

/** `POST /availability/vacations` (D-W53-60): ONE call for every day and office, `[]` offices = every one with hours. */
export async function createDoctorVacation(
	proposal: DoctorVacationProposal
): Promise<DoctorVacationFacts | null> {
	return mapDoctorVacation(
		await httpSessionPost<unknown>(VACATIONS, { body: vacationBody(proposal) })
	);
}

/** `DELETE /availability/vacations/:id` (D-W53-60): the whole group at once; the empty body the route reads. */
export async function deleteDoctorVacation(id: string): Promise<void> {
	await httpSessionDelete<unknown>(`${VACATIONS}/${encodeURIComponent(id)}`, { body: {} });
}

/**
 * «Τι μένει απέξω» (D-W53-62): a read that writes nothing — the doctor's upcoming active appointments a proposal leaves
 * out, with the body the save would send. A week of one schedule, ONE date of it, or a vacation.
 */
export async function listDoctorOutsideWeek(
	id: string,
	week: DoctorWeek
): Promise<DoctorOutsideAppointmentFacts[] | null> {
	return mapDoctorOutsideAppointments(
		await httpSessionPost<DoctorOutsideListView>(
			`${schedulePath(id)}/schedule/outside-appointments`,
			{ body: weekBody(week) }
		)
	);
}

export async function listDoctorOutsideDay(
	id: string,
	date: string,
	proposal: DoctorDayProposal
): Promise<DoctorOutsideAppointmentFacts[] | null> {
	return mapDoctorOutsideAppointments(
		await httpSessionPost<DoctorOutsideListView>(`${dayPath(id, date)}/outside-appointments`, {
			body: dayBody(proposal)
		})
	);
}

export async function listDoctorOutsideVacation(
	proposal: DoctorVacationProposal
): Promise<DoctorOutsideAppointmentFacts[] | null> {
	return mapDoctorOutsideAppointments(
		await httpSessionPost<DoctorOutsideListView>(`${VACATIONS}/outside-appointments`, {
			body: vacationBody(proposal)
		})
	);
}
