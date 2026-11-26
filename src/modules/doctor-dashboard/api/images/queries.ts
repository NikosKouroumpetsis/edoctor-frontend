import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	deleteDoctorProfileImage,
	getDoctorProfileImages,
	reorderDoctorProfileImages,
	replaceDoctorProfileImage,
	uploadDoctorProfileImage
} from './endpoints';
import type { DoctorPhotoSource, DoctorProfileImageFacts } from './types';

/** 🔴 U-206 · D-W52-29: a doctor holds at most 20 photos (the server's own limit; the 21st is refused there too). */
export const DOCTOR_PROFILE_PHOTO_LIMIT = 20;

/** A refusal (`401` the session, `403` no licence, `404` no doctor) is an answer: asking again changes nothing. */
const retry = (failures: number, error: unknown) =>
	!(error instanceof ApiError && [401, 403, 404].includes(error.status)) && failures < 1;

/**
 * 🔴 D-W52-36 · U-65.6: the photos of the session's own doctor, in the browser only (the cookies live on the API),
 * personal (`personalQueryMeta`: gone at a sign-out), under the profile's root — so every write of a section reads them
 * again with «Το προφίλ μου». Never asked again by itself while the page is worked on (a drag is not undone by a read
 * that happened to come back); a write reads it. An answer that is no list is a failed read.
 */
export function doctorProfileImagesQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.profileImages(),
		queryFn: ({ signal }) => listImages(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry,
		meta: personalQueryMeta
	});
}

/** The list's one read: an answer that is no list is a failed read. */
async function listImages(signal?: AbortSignal): Promise<DoctorProfileImageFacts[]> {
	const images = await getDoctorProfileImages(signal);
	if (!images) throw new ApiError('Not a list of images', 0, '/doctor/profile/images');
	return images;
}

/**
 * 🔴 D-W53-39 (card w53-w2): the doctor's own photos as ONE source of screen 78's flow — the list above, the four
 * writes of `/doctor/profile/images`, up to 20, and «Το προφίλ μου» (the profile's root) read again after each.
 */
export function doctorProfilePhotoSource(): DoctorPhotoSource {
	return {
		key: doctorDashboardQueryKeys.profileImages(),
		limit: DOCTOR_PROFILE_PHOTO_LIMIT,
		// The same read as `doctorProfileImagesQuery`, typed as the source's (its key is any of the flow's).
		query: () => ({
			queryKey: doctorDashboardQueryKeys.profileImages(),
			queryFn: ({ signal }) => listImages(signal),
			staleTime: 0,
			refetchOnWindowFocus: false,
			refetchOnReconnect: false,
			retry,
			meta: personalQueryMeta
		}),
		upload: uploadDoctorProfileImage,
		replace: replaceDoctorProfileImage,
		remove: deleteDoctorProfileImage,
		reorder: reorderDoctorProfileImages,
		written: [doctorDashboardQueryKeys.profile()]
	};
}
