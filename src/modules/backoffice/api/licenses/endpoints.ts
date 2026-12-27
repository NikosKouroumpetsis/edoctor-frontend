import { staffGet, staffPost } from '$modules/backoffice/api/client';
import { mapStaffLicenseQuote, mapStaffLicenses, toStaffLicenseItemBody } from './map';
import type { StaffLicenseItem, StaffLicenseQuoteFacts, StaffLicensesFacts } from './types';

const doctorPath = (doctorId: string) =>
	`/license/doctors/${encodeURIComponent(doctorId)}/licenses`;
const licensePath = (licenseId: string) => `/license/licenses/${encodeURIComponent(licenseId)}`;

/** Screen 147: both categories of one doctor, with their history; `null` for an answer that is not that. */
export async function getStaffLicenses(
	doctorId: string,
	signal?: AbortSignal
): Promise<StaffLicensesFacts | null> {
	return mapStaffLicenses(await staffGet<unknown>(doctorPath(doctorId), { signal }));
}

/** 🔴 The days a new licence would have, as the SERVER counts them: nothing is written, the page counts nothing. */
export async function quoteStaffLicenses(
	doctorId: string,
	items: readonly StaffLicenseItem[],
	signal?: AbortSignal
): Promise<StaffLicenseQuoteFacts | null> {
	return mapStaffLicenseQuote(
		await staffPost<unknown>(`${doctorPath(doctorId)}/quote`, {
			body: { items: items.map(toStaffLicenseItemBody) },
			signal
		}),
		items.map((item) => item.category)
	);
}

/** One or both licences in ONE write: both or none. The licences as they now stand. */
export async function grantStaffLicenses(
	doctorId: string,
	items: readonly StaffLicenseItem[],
	comment: string | null
): Promise<StaffLicensesFacts | null> {
	return mapStaffLicenses(
		await staffPost<unknown>(doctorPath(doctorId), {
			body: { items: items.map(toStaffLicenseItemBody), ...(comment ? { comment } : {}) }
		})
	);
}

/** Another last day for the licence in force, in one write and with a reason. The licences as they now stand. */
export async function changeStaffLicense(
	licenseId: string,
	change: { until: string; cost: number | null; reason: string }
): Promise<StaffLicensesFacts | null> {
	return mapStaffLicenses(
		await staffPost<unknown>(`${licensePath(licenseId)}/change`, {
			body: {
				until: change.until,
				...(change.cost === null ? {} : { cost: change.cost }),
				reason: change.reason
			}
		})
	);
}

/** The licence is taken back at once, with a reason. The licences as they now stand. */
export async function revokeStaffLicense(
	licenseId: string,
	reason: string
): Promise<StaffLicensesFacts | null> {
	return mapStaffLicenses(
		await staffPost<unknown>(`${licensePath(licenseId)}/revoke`, { body: { reason } })
	);
}
