import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	changeDoctorAvailability,
	createDoctorAvailability,
	createDoctorVacation,
	deleteDoctorDay,
	deleteDoctorVacation,
	doctorAvailabilitiesQuery,
	doctorVacationsQuery,
	listDoctorOutsideDay,
	listDoctorOutsideVacation,
	listDoctorOutsideWeek,
	readDoctorAvailabilityFailure,
	replaceDoctorDay,
	replaceDoctorWeek
} from '$modules/doctor-dashboard/api/availability';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	doctorOfficeCardsQuery,
	doctorOfficeQuery,
	doctorOfficesQuery
} from '$modules/doctor-dashboard/api/offices';
import {
	buildDoctorHoursChangeRows,
	buildDoctorOutsideRows,
	doctorHoursDayStart,
	doctorHoursFailureText,
	doctorHoursToday,
	doctorWeekHasHours,
	type DoctorOutsideKind,
	type DoctorOutsideRow
} from '$modules/doctor-dashboard/lib/hours';
import type { DoctorHoursState, DoctorHoursWrite } from '../types';

/** What a press of «Αποθήκευση» ended in: appointments left out to show first, or the write done. */
type Outcome =
	| { kind: 'outside'; outside: DoctorOutsideKind; rows: DoctorOutsideRow[] }
	| { kind: 'done'; message: string; stay: boolean };

/**
 * Wave 5.3 · screen 89 «Ώρες διαθεσιμότητας» (U-235, D-W53-67 … 70): the page's reads and its writes.
 * - Reads: the doctor's offices (the box «Ιατρείο», «Σε ποια ιατρεία»), the schedules (one per office: the switch, the
 *   week, the step, the period and the server's own «Αλλαγές σε ημερομηνίες», D-W53-70.6), the vacations, and the open
 *   office (its phone: without one the hours do not open). No hour is worked out here: the dates are the server's.
 * - The office the address names, or the main one; one that is not the doctor's is `gone`.
 * - 🔴 U-235.2 · D-W53-62: before a week, a day or a vacation is saved, «τι μένει απέξω» is read with the same body; when
 *   it finds booked appointments the page lists them (the window over it) and saves only on «Αποθήκευση» there — the
 *   save never refuses them. An office with no schedule yet gets one (empty, off, from today, no end: D-W53-70.2) on its
 *   first write; its first hours turn it on (D-W53-64, «Δέχεστε πλέον ραντεβού εδώ.»).
 * - Done ⇒ every reader of the hours, of the offices (86, 87), «Σήμερα» (66) and the free hours (70, 72) is read again,
 *   the public page too (`onWrite`), the toast, and the office's hours (`onDone`) — the switch stays where it is.
 * - A refusal says why in the page's words and the page keeps what was typed; a `401` ends the session.
 */
export function useDoctorHours(options: {
	officeId: () => string | null;
	locale: () => SupportedLocale;
	onDone: (officeId: string) => void;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const messages = () => ({ locale: options.locale() });

	const officeList = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	const scheduleList = createQuery(() => ({ ...doctorAvailabilitiesQuery(), enabled: browser }));
	const vacationList = createQuery(() => ({ ...doctorVacationsQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const offices = $derived({
		data: officeList.data,
		isError: officeList.isError,
		error: officeList.error
	});
	const schedules = $derived({
		data: scheduleList.data,
		isError: scheduleList.isError,
		error: scheduleList.error
	});
	const vacations = $derived({
		data: vacationList.data,
		isError: vacationList.isError,
		error: vacationList.error
	});

	const cards = $derived(offices.data ?? []);
	const office = $derived.by(() => {
		const named = options.officeId();
		if (named) return cards.find((card) => card.id === named) ?? null;
		return cards.find((card) => card.isPrimary) ?? cards[0] ?? null;
	});
	const detail = createQuery(() => ({
		...doctorOfficeQuery(office?.id ?? ''),
		enabled: browser && office !== null
	}));
	const officeDetail = $derived({ data: detail.data, isError: detail.isError });

	const state = $derived.by((): DoctorHoursState => {
		const reads = [offices, schedules, vacations];
		if (reads.every((read) => read.data !== undefined)) {
			return office === null && options.officeId() !== null ? 'gone' : 'ready';
		}
		return reads.some((read) => read.data === undefined && read.isError) ? 'failed' : 'loading';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [offices.error, schedules.error, vacations.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const today = $derived(doctorHoursToday(Date.now()));
	const schedule = $derived(
		office ? ((schedules.data ?? []).find((entry) => entry.officeId === office.id) ?? null) : null
	);
	const hasHours = $derived(schedule ? doctorWeekHasHours(schedule.week) : false);
	// The office's phone: `undefined` while its read is on its way (nothing is said yet), `null` none.
	const phone = $derived(
		officeDetail.data ? officeDetail.data.phone : officeDetail.isError ? null : undefined
	);
	const many = $derived(cards.length > 1);
	const changes = $derived(
		office
			? buildDoctorHoursChangeRows({
					dateChanges: schedule?.dateChanges ?? [],
					vacations: vacations.data ?? [],
					officeId: office.id,
					officeCount: cards.length,
					today,
					locale: options.locale()
				})
			: []
	);

	let saving = $state(false);
	let failure = $state<string | null>(null);
	let outside = $state<{
		kind: DoctorOutsideKind;
		rows: DoctorOutsideRow[];
		run: DoctorHoursWrite;
	} | null>(null);

	/** The office's schedule, made (empty, off, from today, no end) when it has none yet. */
	async function ensureSchedule(officeId: string) {
		const known = (schedules.data ?? []).find((entry) => entry.officeId === officeId);
		if (known) return known;
		const doctorId =
			(schedules.data ?? [])[0]?.doctorId ??
			(await client.fetchQuery(doctorOfficesQuery())).find((entry) => entry.id === officeId)
				?.doctorId;
		if (!doctorId) throw new ApiError('No doctor for the office', 0, '/availability');
		const made = await createDoctorAvailability({
			doctorId,
			officeId,
			from: doctorHoursDayStart(today)
		});
		if (!made) throw new ApiError('Not a schedule', 0, '/availability');
		return made;
	}

	/** The list of what a proposal leaves out, as the page's rows; none ⇒ `null`. */
	function leftOut(
		list: Parameters<typeof buildDoctorOutsideRows>[0]['list'] | null,
		kind: DoctorOutsideKind
	): Outcome | null {
		if (!list || list.length === 0) return null;
		return {
			kind: 'outside',
			outside: kind,
			rows: buildDoctorOutsideRows({ list, kind, offices: cards, locale: options.locale() })
		};
	}

	async function perform(run: DoctorHoursWrite, checked: boolean): Promise<Outcome> {
		const here = office;
		if (!here) throw new ApiError('No office', 0, '/availability');
		const saved = m.doctor_photos_saved({}, messages());
		switch (run.kind) {
			case 'week': {
				if (!checked && schedule) {
					const left = leftOut(await listDoctorOutsideWeek(schedule.id, run.week), 'hours');
					if (left) return left;
				}
				const target = await ensureSchedule(here.id);
				const answer = await replaceDoctorWeek(target.id, run.week);
				return {
					kind: 'done',
					message: answer.turnedOn ? m.doctor_hours_saved_on({}, messages()) : saved,
					stay: false
				};
			}
			case 'day': {
				if (!checked && schedule) {
					const left = leftOut(
						await listDoctorOutsideDay(schedule.id, run.date, run.proposal),
						'hours'
					);
					if (left) return left;
				}
				const target = await ensureSchedule(here.id);
				await replaceDoctorDay(target.id, run.date, run.proposal);
				if (run.previous && run.previous !== run.date)
					await deleteDoctorDay(target.id, run.previous);
				return { kind: 'done', message: saved, stay: false };
			}
			case 'delete-day': {
				if (schedule) await deleteDoctorDay(schedule.id, run.date);
				return { kind: 'done', message: m.doctor_hours_deleted({}, messages()), stay: false };
			}
			case 'vacation': {
				// 🔴 D-W53-87: nothing is written before the last «Αποθήκευση» — an office without a schedule yet has none to
				// compare (the server reads schedules only), so what is left out is read at the others (none: no read), and
				// its schedule is made only with the vacation itself.
				if (!checked) {
					const known = run.proposal.officeIds.filter((id) =>
						(schedules.data ?? []).some((entry) => entry.officeId === id)
					);
					const left =
						known.length > 0
							? leftOut(
									await listDoctorOutsideVacation({ ...run.proposal, officeIds: known }),
									'vacation'
								)
							: null;
					if (left) return left;
				}
				if (run.proposal.officeIds.includes(here.id)) await ensureSchedule(here.id);
				await createDoctorVacation(run.proposal);
				if (run.previous) await deleteDoctorVacation(run.previous);
				return {
					kind: 'done',
					message: m.doctor_hours_vacation_saved({}, messages()),
					stay: false
				};
			}
			case 'delete-vacation': {
				await deleteDoctorVacation(run.id);
				return { kind: 'done', message: m.doctor_hours_deleted({}, messages()), stay: false };
			}
			case 'change': {
				const target = await ensureSchedule(here.id);
				await changeDoctorAvailability(target.id, run.change);
				const switched = run.change.isEnabled;
				const message =
					switched === undefined
						? saved
						: switched
							? m.doctor_hours_switched_on({}, messages())
							: m.doctor_hours_switched_off({}, messages());
				return { kind: 'done', message, stay: switched !== undefined };
			}
		}
	}

	const writer = createMutation<Outcome, unknown, { run: DoctorHoursWrite; checked: boolean }>(
		() => ({
			networkMode: 'always' as const,
			mutationFn: ({ run, checked }) => perform(run, checked)
		})
	);

	/** Every reader a write of the hours makes old: the hours, the offices (86, 87), «Σήμερα», the free hours. */
	function readAgain() {
		const keys = doctorDashboardQueryKeys;
		void client.invalidateQueries({ queryKey: keys.availability() });
		void client.invalidateQueries({ queryKey: keys.officeCards() });
		void client.invalidateQueries({ queryKey: keys.offices() });
		void client.invalidateQueries({ queryKey: [...keys.all, 'office'] });
		void client.invalidateQueries({ queryKey: keys.readiness() });
		void client.invalidateQueries({ queryKey: keys.profile() });
		for (const queryKey of keys.slots()) void client.invalidateQueries({ queryKey });
		// 🔴 D-W53-83: the calendar's days (their hours, the closed ones) are the hours' too (screen 90).
		void client.invalidateQueries({ queryKey: keys.calendar() });
		options.onWrite?.();
	}

	/** ONE press, ONE run: the proposal, and — unless it was already shown — what it leaves out first. */
	async function run(write: DoctorHoursWrite, checked = false) {
		const here = office;
		if (saving || state !== 'ready' || !here) return;
		saving = true;
		failure = null;
		try {
			const outcome = await writer.mutateAsync({ run: write, checked });
			if (outcome.kind === 'outside') {
				outside = { kind: outcome.outside, rows: outcome.rows, run: write };
				return;
			}
			outside = null;
			readAgain();
			toasts?.show({ message: outcome.message });
			if (!outcome.stay) options.onDone(here.id);
		} catch (error) {
			outside = null;
			const reason = readDoctorAvailabilityFailure(error);
			if (reason === 'session') {
				session?.expire({});
				return;
			}
			// What the server knows changed under the page (a schedule made, another's, a limit): read it again.
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.availability() });
			failure = doctorHoursFailureText(reason, options.locale());
		} finally {
			saving = false;
		}
	}

	return {
		get state() {
			return state;
		},
		/** The doctor's offices in the server's order. */
		get offices() {
			return cards;
		},
		/** The office open, or `null` (none the address names). */
		get office() {
			return office;
		},
		get many() {
			return many;
		},
		/** The office's schedule, `null` while it has none (no hours). */
		get schedule() {
			return schedule;
		},
		get vacations() {
			return vacations.data ?? [];
		},
		/**
		 * «Σε ποια ιατρεία» of a vacation: the offices that have a schedule (the server closes only those) and the open one
		 * (a save gives it one), in the server's order.
		 */
		get vacationOffices() {
			return cards.filter(
				(card) =>
					card.id === office?.id ||
					(schedules.data ?? []).some((entry) => entry.officeId === card.id)
			);
		},
		get hasHours() {
			return hasHours;
		},
		get phone() {
			return phone;
		},
		get today() {
			return today;
		},
		/** «Αλλαγές σε ημερομηνίες» of the office, as the server resolved them. */
		get changes() {
			return changes;
		},
		/** Online bookings on: the switch on, hours and a phone (`sw.js` `hrHub`). */
		get online() {
			return Boolean(schedule?.isEnabled) && hasHours && Boolean(phone);
		},
		get saving() {
			return saving;
		},
		get failure() {
			return failure;
		},
		/** The appointments a proposal leaves out, while their window is open. */
		get outside() {
			return outside;
		},
		save(write: DoctorHoursWrite) {
			void run(write);
		},
		/** «Αποθήκευση» of the window of appointments left out: the proposal as it was, saved now. */
		confirmOutside() {
			if (outside) void run(outside.run, true);
		},
		/** «Πίσω» (or the window left): nothing is saved, the page keeps what was typed. */
		closeOutside() {
			if (!saving) outside = null;
		},
		/** A refusal's words leave when the doctor types again. */
		clearFailure() {
			failure = null;
		},
		retry() {
			if (offices.data === undefined) void officeList.refetch();
			if (schedules.data === undefined) void scheduleList.refetch();
			if (vacations.data === undefined) void vacationList.refetch();
		}
	};
}

export type DoctorHours = ReturnType<typeof useDoctorHours>;
