import { httpSessionGet } from '$shared/lib/http';
import { mapDoctorBusyWindows, mapDoctorCalendarDays } from './map';
import type {
	DoctorBusyFacts,
	DoctorBusyRequest,
	DoctorBusyWindowsView,
	DoctorCalendarDayFacts,
	DoctorCalendarDaysRequest,
	DoctorCalendarDaysView
} from './types';

/**
 * 🔴 D-W53-76 (screen 90): the days of a range in ONE read (`GET /availability/calendar-days`, the session's own doctor,
 * with the cookies) — both days inside, 62 at most (the server's), for every office or one of the doctor's; as FACTS.
 */
export async function listDoctorCalendarDays(
	request: DoctorCalendarDaysRequest,
	signal?: AbortSignal
): Promise<DoctorCalendarDayFacts[]> {
	const params = {
		firstDay: request.firstDay,
		lastDay: request.lastDay,
		...(request.officeId ? { officeId: request.officeId } : {})
	};
	return mapDoctorCalendarDays(
		await httpSessionGet<DoctorCalendarDaysView>('/availability/calendar-days', { params, signal })
	);
}

/**
 * 🔴 D-W53-75 (screen 90): the busy times of the doctor's connected calendar between two instants
 * (`GET /calendar-sync/busy-windows`, the session's own doctor) — none without a connection; as FACTS.
 */
export async function listDoctorBusyWindows(
	request: DoctorBusyRequest,
	signal?: AbortSignal
): Promise<DoctorBusyFacts[]> {
	return mapDoctorBusyWindows(
		await httpSessionGet<DoctorBusyWindowsView>('/calendar-sync/busy-windows', {
			params: { from: request.from, to: request.to },
			signal
		})
	);
}
