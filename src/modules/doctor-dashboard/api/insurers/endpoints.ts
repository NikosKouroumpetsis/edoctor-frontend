import { httpSessionGet, httpSessionPut } from '$shared/lib/http';
import { mapDoctorInsurerOptions, mapDoctorInsurers } from './map';
import type {
	DoctorInsurerFacts,
	DoctorInsurerOptionFacts,
	DoctorInsurerOptionsView,
	DoctorInsurersView
} from './types';

const OPTIONS_PATH = '/doctor/profile/insurers/options';
const INSURERS_PATH = '/doctor/profile/insurers';

/**
 * D-W53-53: the whole catalogue of insurers, named in `lang` (`no-store`, with the cookies: a doctor's read). Nothing in
 * the request names a doctor (the backoffice's `tenantUserId` is never sent). `null` for an answer that is no list.
 */
export async function getDoctorInsurerOptions(
	lang: string,
	signal?: AbortSignal
): Promise<DoctorInsurerOptionFacts[] | null> {
	return mapDoctorInsurerOptions(
		await httpSessionGet<DoctorInsurerOptionsView>(OPTIONS_PATH, { params: { lang }, signal })
	);
}

/**
 * D-W53-53: the insurers of the session's own doctor and the offices each holds at — ids only, whatever the language
 * (the names are the catalogue's). `null` for an answer that is no list of insurers.
 */
export async function getDoctorInsurers(
	signal?: AbortSignal
): Promise<DoctorInsurerFacts[] | null> {
	return mapDoctorInsurers(await httpSessionGet<DoctorInsurersView>(INSURERS_PATH, { signal }));
}

/**
 * 🔴 D-W53-54: the WHOLE of the doctor's insurers in ONE call — `{ insurers: [{ id, officeIds? }] }`, nothing else (the
 * server refuses any other field): every insurer that stays, with its offices, or without them for every office; `[]`
 * takes them all away. The insurers as the server now keeps them; `null` for an answer that is no list.
 */
export async function replaceDoctorInsurers(
	insurers: readonly DoctorInsurerFacts[]
): Promise<DoctorInsurerFacts[] | null> {
	return mapDoctorInsurers(
		await httpSessionPut<DoctorInsurersView>(INSURERS_PATH, {
			body: {
				insurers: insurers.map(({ id, officeIds }) =>
					officeIds.length > 0 ? { id, officeIds: [...officeIds] } : { id }
				)
			}
		})
	);
}
