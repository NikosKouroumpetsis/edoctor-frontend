import { staffDelete, staffGet, staffPost, staffPut } from '$modules/backoffice/api/client';
import { mapStaffDoctorCard, mapStaffDoctorsPage } from './map';
import type { StaffDoctorCard, StaffDoctorsPage, StaffDoctorsView } from './types';

const DOCTORS = '/doctor/backoffice/doctors';

/** An id of the server's as one segment of an address, never a path of its own. */
const segment = (id: string) => encodeURIComponent(id);

/**
 * `GET /doctor/backoffice/doctors` (screen 145): one page of the doctors for a choice and the words typed (a name, a tax
 * number, a mobile, an email; the server folds the accents), after `cursor`.
 */
export async function listStaffDoctors(
	request: { view: StaffDoctorsView; q: string; limit: number; cursor?: string },
	signal?: AbortSignal
): Promise<StaffDoctorsPage> {
	const params = {
		view: request.view,
		limit: request.limit,
		...(request.q ? { q: request.q } : {}),
		...(request.cursor ? { cursor: request.cursor } : {})
	};
	return mapStaffDoctorsPage(await staffGet<unknown>(DOCTORS, { params, signal }));
}

/** `GET /doctor/backoffice/doctors/:doctorId` (screen 146); `null` for an answer that names no doctor. */
export async function getStaffDoctor(
	doctorId: string,
	signal?: AbortSignal
): Promise<StaffDoctorCard | null> {
	return mapStaffDoctorCard(await staffGet<unknown>(`${DOCTORS}/${segment(doctorId)}`, { signal }));
}

/** `POST /doctor/activation/:doctorId/verification`: the approval, with a note for the team when one was written. */
export async function approveStaffDoctor(doctorId: string, note: string): Promise<void> {
	await staffPost<unknown>(`/doctor/activation/${segment(doctorId)}/verification`, {
		body: note ? { verificationNote: note } : {}
	});
}

/** `DELETE /doctor/activation/:doctorId/verification`: the approval taken back, always with its reason. */
export async function withdrawStaffDoctorApproval(doctorId: string, reason: string): Promise<void> {
	await staffDelete<unknown>(`/doctor/activation/${segment(doctorId)}/verification`, {
		body: { reason }
	});
}

/** `PUT /auth/bans/user/:tenantUserId` (screen 149): the account closed for good, its connections cut by the server. */
export async function banStaffDoctorAccount(tenantUserId: string, reason: string): Promise<void> {
	await staffPut<unknown>(`/auth/bans/user/${segment(tenantUserId)}`, {
		body: { type: 'PERMANENTLY', reason }
	});
}

/** `DELETE /auth/bans/user/:tenantUserId` (screen 149): the account may sign in again. */
export async function unbanStaffDoctorAccount(tenantUserId: string, reason: string): Promise<void> {
	await staffDelete<unknown>(`/auth/bans/user/${segment(tenantUserId)}`, { body: { reason } });
}
