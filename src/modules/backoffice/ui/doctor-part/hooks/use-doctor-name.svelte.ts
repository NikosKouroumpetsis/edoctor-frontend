import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { staffDoctorQuery } from '$modules/backoffice/api/doctors';

/** The name changes rarely: the card that led here has already read it, and a page under it asks for no second one. */
const NAME_STALE_MS = 5 * 60_000;

/**
 * Whose page this is, over its title: a licence, a package or a ban is never given to the wrong doctor because the page did
 * not say the name. `undefined` until it is known, and for a doctor without one.
 */
export function useDoctorName(doctorId: () => string) {
	const query = createQuery(() => ({
		...staffDoctorQuery(doctorId()),
		enabled: browser,
		staleTime: NAME_STALE_MS,
		refetchOnWindowFocus: false
	}));
	return {
		get name() {
			return query.data?.name ?? undefined;
		}
	};
}
