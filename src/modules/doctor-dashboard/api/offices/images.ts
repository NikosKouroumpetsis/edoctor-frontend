import type { ApiResponseData } from '$shared/lib/api-client';
import { ApiError, httpSessionDelete, httpSessionPut, httpSessionUpload } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import {
	mapDoctorProfileImage,
	mapDoctorProfileImages,
	photoFileNameOf,
	type DoctorPhotoSendOptions,
	type DoctorPhotoSource,
	type DoctorProfileImageFacts
} from '$modules/doctor-dashboard/api/images';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { getDoctorOffice } from './office';

type ImageView = ApiResponseData<'createDoctorProfileOfficeImage', 201>;
type ImagesView = ApiResponseData<'reorderDoctorProfileOfficeImages', 200>;

/** 🔴 D-W53-33: an office holds at most 12 photos — the public page shows 12 (the server's `OFFICE_IMAGE_LIMIT`). */
export const DOCTOR_OFFICE_PHOTO_LIMIT = 12;

const imagesPath = (officeId: string) =>
	`/doctor/profile/offices/${encodeURIComponent(officeId)}/images`;
const imagePath = (officeId: string, imageId: string) =>
	`${imagesPath(officeId)}/${encodeURIComponent(imageId)}`;

/**
 * 🔴 D-W53-33 · D-W53-39 (screen 87, «Φωτογραφίες» of an office): screen 78's ONE flow of photos with the office's own
 * addresses — its photos as `GET /doctor/profile/offices/:id` reads them, a new one (`POST …/images`, the file as a
 * base64 `data:` text, its type's own name), «Προσαρμογή» (`PATCH …/images/:imageId`: the same id and place), a deletion
 * (`DELETE …/images/:imageId` with the empty body) and the whole order in ONE call (`PUT …/images/order`). Up to 12. The
 * server writes the words of each photo itself. Every write reads the office again (its page, its card, the lists).
 */
export function doctorOfficePhotoSource(officeId: string): DoctorPhotoSource {
	const key = doctorDashboardQueryKeys.officeImages(officeId);
	return {
		key,
		limit: DOCTOR_OFFICE_PHOTO_LIMIT,
		query: () => ({
			queryKey: key,
			queryFn: async ({ signal }): Promise<DoctorProfileImageFacts[]> => {
				const office = await getDoctorOffice(officeId, signal);
				if (!office) throw new ApiError('Not an office', 0, imagesPath(officeId));
				return office.images;
			},
			staleTime: 0,
			refetchOnWindowFocus: false,
			refetchOnReconnect: false,
			retry: (failures: number, error: unknown) =>
				!(error instanceof ApiError && [401, 403, 404].includes(error.status)) && failures < 1,
			meta: personalQueryMeta
		}),
		upload: async (file: string, options: DoctorPhotoSendOptions = {}) =>
			mapDoctorProfileImage(
				await httpSessionUpload<ImageView>('POST', imagesPath(officeId), {
					body: { image: { file, fileName: photoFileNameOf(file) } },
					...options
				})
			),
		replace: async (imageId: string, file: string, options: DoctorPhotoSendOptions = {}) =>
			mapDoctorProfileImage(
				await httpSessionUpload<ImageView>('PATCH', imagePath(officeId, imageId), {
					body: { image: { file, fileName: photoFileNameOf(file) } },
					...options
				})
			),
		remove: async (imageId: string) => {
			await httpSessionDelete<unknown>(imagePath(officeId, imageId), { body: {} });
		},
		reorder: async (imageIds: readonly string[]) =>
			mapDoctorProfileImages(
				await httpSessionPut<ImagesView>(`${imagesPath(officeId)}/order`, {
					body: { imageIds: [...imageIds] }
				})
			),
		written: [
			doctorDashboardQueryKeys.office(officeId),
			doctorDashboardQueryKeys.officeCards(),
			doctorDashboardQueryKeys.profile()
		]
	};
}
