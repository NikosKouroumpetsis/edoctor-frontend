import { untrack } from 'svelte';
import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { doctorOfficeCardsQuery } from '$modules/doctor-dashboard/api/offices';
import { DOCTOR_OFFICE_LIMIT } from '$modules/doctor-dashboard/config';
import { buildDoctorOfficeCard } from '$modules/doctor-dashboard/lib/offices';
import type { DoctorOfficesView } from '../types';

/**
 * Wave 5.3 · screen 86 «Ιατρεία» (U-231, D-W53-22): the page's ONE read — `GET /doctor/profile/offices` of the session's
 * own doctor, as cards — and what it draws of it: each card, and whether the ten are reached (U-231.1: «Νέο ιατρείο»
 * then out). A session the server no longer knows (`401`) ends here (`expire`); any other failed read offers «Δοκιμάστε
 * ξανά».
 */
export function useDoctorOffices(options: { locale: () => SupportedLocale }) {
	const session = getSessionOptional();
	const read = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const answer = $derived({ data: read.data, isError: read.isError, error: read.error });

	const view = $derived.by((): DoctorOfficesView => {
		if (answer.data !== undefined) return 'ready';
		return answer.isError ? 'failed' : 'loading';
	});
	const cards = $derived(
		(answer.data ?? []).map((office) => buildDoctorOfficeCard(office, options.locale()))
	);
	const full = $derived((answer.data?.length ?? 0) >= DOCTOR_OFFICE_LIMIT);

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = answer.error;
		if (error === ended || !(error instanceof ApiError) || error.status !== 401) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	return {
		get view() {
			return view;
		},
		get cards() {
			return cards;
		},
		get full() {
			return full;
		},
		retry() {
			void read.refetch();
		}
	};
}
