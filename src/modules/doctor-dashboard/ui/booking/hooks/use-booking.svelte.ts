import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	doctorBookingReadinessQuery,
	doctorBookingRulesQuery,
	doctorOfficeRulesQuery,
	readDoctorBookingFailure,
	updateDoctorBookingRules,
	updateDoctorOfficeRules
} from '$modules/doctor-dashboard/api/booking';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { doctorOfficeCardsQuery } from '$modules/doctor-dashboard/api/offices';
import {
	buildDoctorBookingOffices,
	doctorBookingFailureText,
	doctorBookingMissing,
	doctorBookingOnline,
	type DoctorBookingSave
} from '$modules/doctor-dashboard/lib/booking';
import type { DoctorBookingState } from '../types';

/** One press: the switch to the value asked, or a rule page's writes (only what changed). */
type DoctorBookingWrite =
	| { kind: 'switch'; next: boolean }
	| { kind: 'save'; save: DoctorBookingSave };

/**
 * Wave 5.3 · screen 91 «Ρυθμίσεις κρατήσεων» (U-237, D-W53-90 … 92): the page's reads and its writes.
 * - Reads: the doctor's own rules (`GET /doctor/profile/base`: the switch and the four), the rules of each schedule (one
 *   per office, `null` «Όπως παραπάνω»), what is missing (the readiness: the login mobile, the hours) and the offices (their
 *   streets, their order). The mobile itself is the session's, as the server hides it (U-169).
 * - Writes, nothing before «Αποθήκευση» (D-W53-87): the switch (`appointmentsEnabled`), and a rule page's save — the
 *   doctor's rule only if it changed, then each office whose choice changed (`null` «Όπως παραπάνω»).
 * - Done ⇒ every reader they make old is read again (the rules, the hours' root, «Σήμερα», the free hours of 70 / 72, the
 *   public page: `onWrite`) with the toast, and a save leads back to the hub (`onDone`). A refusal says why in the page's
 *   words, reads again what the server knows, and keeps the choice; a `401` ends the session.
 */
export function useDoctorBooking(options: {
	locale: () => SupportedLocale;
	onDone: () => void;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const messages = () => ({ locale: options.locale() });

	const rulesRead = createQuery(() => ({ ...doctorBookingRulesQuery(), enabled: browser }));
	const officesRead = createQuery(() => ({ ...doctorOfficeRulesQuery(), enabled: browser }));
	const readinessRead = createQuery(() => ({ ...doctorBookingReadinessQuery(), enabled: browser }));
	const cardsRead = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const rules = $derived({
		data: rulesRead.data,
		isError: rulesRead.isError,
		error: rulesRead.error
	});
	const officeRules = $derived({
		data: officesRead.data,
		isError: officesRead.isError,
		error: officesRead.error
	});
	const readiness = $derived({
		data: readinessRead.data,
		isError: readinessRead.isError,
		error: readinessRead.error
	});
	const cards = $derived({
		data: cardsRead.data,
		isError: cardsRead.isError,
		error: cardsRead.error
	});

	const state = $derived.by((): DoctorBookingState => {
		const reads = [rules, officeRules, readiness, cards];
		if (reads.every((read) => read.data !== undefined)) return 'ready';
		return reads.some((read) => read.data === undefined && read.isError) ? 'failed' : 'loading';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [rules.error, officeRules.error, readiness.error, cards.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const offices = $derived(buildDoctorBookingOffices(officeRules.data ?? [], cards.data ?? []));
	const missing = $derived(readiness.data ? doctorBookingMissing(readiness.data) : []);
	const online = $derived(rules.data ? doctorBookingOnline(rules.data, missing) : false);

	let saving = $state(false);
	let failure = $state<string | null>(null);

	async function perform(write: DoctorBookingWrite): Promise<void> {
		if (write.kind === 'switch') {
			// The answer is the rules as the server now keeps them: the switch shows it at once, before the read again.
			const answer = await updateDoctorBookingRules({ online: write.next });
			if (answer) client.setQueryData(doctorDashboardQueryKeys.profileBooking(), answer);
			return;
		}
		if (write.save.doctor) await updateDoctorBookingRules(write.save.doctor);
		for (const office of write.save.offices) {
			await updateDoctorOfficeRules(office.scheduleId, office.change);
		}
	}

	const writer = createMutation<void, unknown, DoctorBookingWrite>(() => ({
		networkMode: 'always' as const,
		mutationFn: (write) => perform(write)
	}));

	/** Every reader a write of the rules makes old: the rules, the hours' root, «Σήμερα», the free hours, the public page. */
	function readAgain() {
		const keys = doctorDashboardQueryKeys;
		void client.invalidateQueries({ queryKey: keys.profileBooking() });
		void client.invalidateQueries({ queryKey: keys.availability() });
		void client.invalidateQueries({ queryKey: keys.readiness() });
		for (const queryKey of keys.slots()) void client.invalidateQueries({ queryKey });
		options.onWrite?.();
	}

	/** ONE press, ONE run. */
	async function run(write: DoctorBookingWrite) {
		if (saving || state !== 'ready') return;
		saving = true;
		failure = null;
		try {
			await writer.mutateAsync(write);
			readAgain();
			if (write.kind === 'switch') {
				toasts?.show({
					message: write.next
						? m.doctor_booking_switched_on({}, messages())
						: m.doctor_booking_switched_off({}, messages())
				});
				return;
			}
			toasts?.show({ message: m.doctor_photos_saved({}, messages()) });
			options.onDone();
		} catch (error) {
			const reason = readDoctorBookingFailure(error);
			if (reason === 'session') {
				session?.expire({});
				return;
			}
			// What the server knows may have changed under the page (a write of several done in part, the mobile): read it again.
			readAgain();
			failure = doctorBookingFailureText(reason, options.locale());
		} finally {
			saving = false;
		}
	}

	return {
		get state() {
			return state;
		},
		/** The doctor's own rules (the switch and the four); `undefined` until read. */
		get rules() {
			return rules.data;
		},
		/** The offices with a schedule, in the doctor's order, with their three rules. */
		get offices() {
			return offices;
		},
		/** What is missing for online bookings: the verified mobile, the hours. */
		get missing() {
			return missing;
		},
		/** Online bookings on: the doctor's switch, and nothing missing (`sw.js` `bkHub`). */
		get online() {
			return online;
		},
		/** The login mobile verified (`null` unknown) — the row «Κινητό». */
		get phoneVerified() {
			return readiness.data?.phoneVerified ?? null;
		},
		/** 🔴 U-169: the login mobile as the SERVER hides it (`+30 69•• ••• 678`), never whole; `null` none. */
		get maskedPhone() {
			return session?.member?.maskedLoginPhone ?? null;
		},
		get saving() {
			return saving;
		},
		get failure() {
			return failure;
		},
		/** «Δέχεστε ραντεβού online»: the other value, written at once (the switch is its own «Αποθήκευση»). */
		switchOnline() {
			if (missing.length > 0 && !online) return;
			void run({ kind: 'switch', next: !online });
		},
		/** A rule page's «Αποθήκευση»: only what changed; nothing ⇒ nothing is written. */
		save(save: DoctorBookingSave) {
			if (!save.doctor && save.offices.length === 0) return;
			void run({ kind: 'save', save });
		},
		/** A refusal's words leave when the doctor chooses again. */
		clearFailure() {
			failure = null;
		},
		retry() {
			if (rules.data === undefined) void rulesRead.refetch();
			if (officeRules.data === undefined) void officesRead.refetch();
			if (readiness.data === undefined) void readinessRead.refetch();
			if (cards.data === undefined) void cardsRead.refetch();
		}
	};
}

export type DoctorBooking = ReturnType<typeof useDoctorBooking>;
