import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	deleteDoctorOffice,
	doctorOfficeCardsQuery,
	doctorOfficeQuery,
	readDoctorOfficeDeleteFailure
} from '$modules/doctor-dashboard/api/offices';
import {
	buildDoctorOfficeRows,
	buildDoctorOfficeStatus,
	doctorOfficeActiveText,
	doctorOfficeDeleteText,
	doctorOfficePlaceLine,
	doctorOfficeTitle
} from '$modules/doctor-dashboard/lib/offices';
import type { DoctorOfficeAsked, DoctorOfficeView } from '../types';

/**
 * Wave 5.3 · screen 87 «Το ιατρείο» (U-232, U-233, D-W53-40): the page's reads — the office (`GET …/offices/:id`) and
 * the list of 86 (how many there are, which becomes the main one) — what it draws of them, and its one write.
 * - The title, the town with «Κύριο ιατρείο», the status box (`bookable` and the hours), the six rows with what each
 *   holds and lacks.
 * - 🔴 U-233.2 · D-W53-32 **Διαγραφή**: the only office is never offered for deletion (its words say why); one with
 *   appointments that are not over says «Δεν διαγράφεται ακόμη» first, with the way to them; otherwise «Διαγραφή
 *   ιατρείου;» (on the main one, which becomes the main one). The server's own refusals open the same states.
 * - Done ⇒ both lists, the readiness and the profile's preview are read again, «Το «…» διαγράφηκε.», the list.
 * A session the server no longer knows (`401`) ends here; an office the server says is not the doctor's (`403`) leaves
 * for the list.
 */
export function useDoctorOffice(options: {
	officeId: () => string;
	locale: () => SupportedLocale;
	onDeleted: () => void;
	onGone: () => void;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const messages = () => ({ locale: options.locale() });

	const read = createQuery(() => ({ ...doctorOfficeQuery(options.officeId()), enabled: browser }));
	const list = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const answer = $derived({ data: read.data, isError: read.isError, error: read.error });
	const cards = $derived(list.data);

	const view = $derived.by((): DoctorOfficeView => {
		if (answer.data !== undefined) return 'ready';
		return answer.isError ? 'failed' : 'loading';
	});
	const office = $derived(answer.data ?? null);
	const title = $derived(office ? doctorOfficeTitle(office.card) : '');
	const place = $derived(office ? doctorOfficePlaceLine(office.card, options.locale()) : '');
	const status = $derived(office ? buildDoctorOfficeStatus(office, options.locale()) : null);
	const rows = $derived(office ? buildDoctorOfficeRows(office, options.locale()) : []);
	// 🔴 U-233.2: the only office stays; while the list is on its way nothing about the deletion shows.
	const only = $derived(cards === undefined ? null : cards.length <= 1);
	// The office that becomes the main one when the main one goes (U-231.2: the next in the server's order).
	const nextMain = $derived.by(() => {
		if (!office?.card.isPrimary || !cards) return null;
		const next = cards.find((card) => card.id !== office.card.id);
		return next ? doctorOfficeTitle(next) : null;
	});

	// One refusal ends the session once, or leaves for the list once, however often the page draws itself again.
	let handled: unknown = null;
	$effect(() => {
		const error = answer.error;
		if (error === handled || !(error instanceof ApiError)) return;
		if (error.status === 401) {
			handled = error;
			untrack(() => session?.expire({}));
		} else if (error.status === 403 || error.status === 404) {
			handled = error;
			untrack(() => options.onGone());
		}
	});

	let asked = $state<DoctorOfficeAsked>(null);
	// The server's own count, when its refusal named one (it may have changed since the page was read).
	let activeCount = $state<number | null>(null);
	// The server refused the deletion of the only office: the page says why instead of offering it.
	let lastRefused = $state(false);
	let failure = $state<string | null>(null);
	// The write's own gate: the library tells of a write that began only a timer later.
	let deleting = $state(false);

	const removal = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: (officeId: string) => deleteDoctorOffice(officeId)
	}));

	/** 🔴 D-W53-32: every read the office was in — both lists, the readiness, the profile's preview, the public page. */
	function refresh() {
		void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.offices() });
		void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.officeCards() });
		void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.readiness() });
		void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.profile() });
		options.onWrite?.();
	}

	async function confirm() {
		if (deleting || !office) return;
		const street = title;
		deleting = true;
		failure = null;
		try {
			await removal.mutateAsync(options.officeId());
			asked = null;
			client.removeQueries({ queryKey: doctorDashboardQueryKeys.office(options.officeId()) });
			refresh();
			toasts?.show({ message: m.doctor_office_deleted({ street }, messages()) });
			options.onDeleted();
		} catch (error) {
			const refusal = readDoctorOfficeDeleteFailure(error);
			if (refusal.reason === 'session') {
				session?.expire({});
			} else if (refusal.reason === 'last') {
				asked = null;
				lastRefused = true;
				refresh();
			} else if (refusal.reason === 'active') {
				activeCount = refusal.count;
				asked = 'active';
				void client.invalidateQueries({
					queryKey: doctorDashboardQueryKeys.office(options.officeId())
				});
			} else {
				failure =
					refusal.reason === 'rate-limited'
						? m.doctor_reason_rate_limited({}, messages())
						: m.doctor_my_specializations_error_failed({}, messages());
			}
		} finally {
			deleting = false;
		}
	}

	return {
		get view() {
			return view;
		},
		get office() {
			return office;
		},
		get title() {
			return title;
		},
		get place() {
			return place;
		},
		get status() {
			return status;
		},
		get rows() {
			return rows;
		},
		/** The only office (U-233.2), `null` while the list is on its way. */
		get only() {
			return lastRefused ? true : only;
		},
		get asked() {
			return asked;
		},
		/** The words of the open window. */
		get question() {
			if (!office) return '';
			if (asked === 'active') {
				const count = Math.max(1, activeCount ?? office.activeAppointments);
				return doctorOfficeActiveText(title, count, options.locale());
			}
			return doctorOfficeDeleteText(title, nextMain, options.locale());
		},
		get failure() {
			return failure;
		},
		get deleting() {
			return deleting;
		},
		/** «Διαγραφή ιατρείου»: with appointments not over «Δεν διαγράφεται ακόμη», else the question. */
		ask() {
			if (!office) return;
			failure = null;
			activeCount = null;
			asked = office.activeAppointments > 0 ? 'active' : 'delete';
		},
		/** The window goes, unless the deletion is on its way. */
		close() {
			if (deleting) return;
			failure = null;
			asked = null;
		},
		confirm,
		retry() {
			void read.refetch();
		}
	};
}

export type DoctorOfficeFlow = ReturnType<typeof useDoctorOffice>;
