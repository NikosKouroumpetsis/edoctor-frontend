import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { ApiError } from '$shared/lib/http';
import { staffDoctorQuery } from '$modules/backoffice/api/doctors';
import type { BackofficeDoctorState } from '../types';

/**
 * Screen 146: one doctor's card (`GET /doctor/backoffice/doctors/:id`). A card already read stays while it is read again; an
 * answer that names no doctor is a failure, never «does not exist»; a session that ended waits for the frame, which takes
 * the page to the sign-in.
 */
export function useDoctor(input: { doctorId: () => string }) {
	const card = createQuery(() => ({
		...staffDoctorQuery(input.doctorId()),
		enabled: browser
	}));
	// Every field the page needs is READ every time (the library tells a result only what it saw read).
	const read = $derived({ data: card.data, error: card.error, isSuccess: card.isSuccess });
	const state = $derived.by((): BackofficeDoctorState => {
		const status = read.error instanceof ApiError ? read.error.status : null;
		if (status === 404) return 'missing';
		if (status === 403) return 'denied';
		if (read.data) return 'ready';
		if (status === 401) return 'loading';
		return read.error || read.isSuccess ? 'failed' : 'loading';
	});

	return {
		get state() {
			return state;
		},
		get card() {
			return read.data ?? null;
		},
		retry() {
			void card.refetch();
		}
	};
}

export type DoctorRead = ReturnType<typeof useDoctor>;
