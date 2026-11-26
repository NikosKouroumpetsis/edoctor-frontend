import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import {
	NO_OFFICE_AMENITIES,
	isValidOfficePhone,
	keepGettingThere,
	officeFloorOf,
	officePaymentOptionsOf,
	type OfficeAmenities,
	type OfficePaymentOption
} from '$shared/lib/office-form';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	changeDoctorOffice,
	doctorOfficeQuery,
	readDoctorOfficeChangeFailure,
	type DoctorOfficeChange
} from '$modules/doctor-dashboard/api/offices';
import {
	doctorOfficeChangeFailureText,
	doctorOfficeTitle,
	toDoctorOfficeAmenitiesChange,
	toDoctorOfficeDetailsChange,
	type DoctorOfficeReachValues
} from '$modules/doctor-dashboard/lib/offices';
import type { DoctorOfficeEditPage, DoctorOfficePhoneRule } from '../types';

/**
 * Wave 5.3 · screen 87, the pages of «Το ιατρείο» with «Άκυρο · Αποθήκευση» (U-233.1, D-W53-39 / 40): the office's read
 * and the page's memory — a copy of its values, so «Άκυρο» leaves the office as it was — and its ONE write.
 * - «Πώς θα σας βρουν»: the phone by the sign-in's rule (W8-Σ1), the floor, the directions (1000); a phone is needed —
 *   «Συμπληρώστε το τηλέφωνο του ιατρείου.», or, while the office has hours or appointments, «Το ιατρείο έχει ώρες και
 *   ραντεβού: το τηλέφωνο δεν αφαιρείται.» (the server's `DOCTOR_OFFICE_PHONE_REQUIRED` says the same); a wrong one «Συμπληρώστε
 *   έγκυρο τηλέφωνο.» once left. Brought down to the ground floor, the elevator goes in the same write.
 * - «Παροχές»: the registration's cards, every detail with its parent (Ε6); «Πληρωμές»: the five, at least one.
 * - Done ⇒ every read of the office again (its page, both lists, the readiness, the profile's preview), «Αποθηκεύτηκε.
 *   Φαίνεται αμέσως στη σελίδα σας.», the office. A refusal says why and keeps every word; a `401` ends the session; an
 *   office the server says is not the doctor's leaves for the list.
 */
export function useDoctorOfficeEdit(options: {
	officeId: () => string;
	page: () => DoctorOfficeEditPage;
	locale: () => SupportedLocale;
	phone: () => DoctorOfficePhoneRule;
	onSaved: () => void;
	onGone: () => void;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const messages = () => ({ locale: options.locale() });

	const read = createQuery(() => ({ ...doctorOfficeQuery(options.officeId()), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const answer = $derived({ data: read.data, isError: read.isError, error: read.error });
	const office = $derived(answer.data ?? null);

	// The page's own copy of the office's values (never the answer itself, U-29.3): made once, when the office is here.
	let reach = $state<DoctorOfficeReachValues>({ phone: '', floor: 0, directions: '' });
	let amenities = $state<OfficeAmenities>(NO_OFFICE_AMENITIES);
	let payments = $state<OfficePaymentOption[]>([]);
	let seeded = $state(false);
	$effect(() => {
		const current = office;
		if (!current || untrack(() => seeded)) return;
		untrack(() => {
			reach = {
				phone: current.phone ? options.phone().show(current.phone) : '',
				floor: officeFloorOf(current.card.floor),
				directions: current.gettingThere ?? ''
			};
			amenities = { ...current.amenities, parkingKinds: [...current.amenities.parkingKinds] };
			payments = [...current.paymentOptions];
			seeded = true;
		});
	});

	let phoneLeft = $state(false);
	// A press of «Αποθήκευση» that stopped on the page's own check: its words show from then on.
	let tried = $state(false);
	// The server refused the phone: `phone` a number it does not take, `kept` one that cannot go (D-W53-30).
	let phoneRefusal = $state<'phone' | 'kept' | null>(null);
	let failure = $state<string | null>(null);
	// The write's own gate: the library tells of a write that began only a timer later.
	let saving = $state(false);

	const composed = $derived(reach.phone.trim() ? options.phone().compose(reach.phone) : null);
	const phoneValid = $derived(isValidOfficePhone(reach.phone) && composed !== null);
	// 🔴 D-W53-40: an office with hours or appointments that are not over keeps its phone.
	const keepsPhone = $derived(
		office !== null && (office.card.weeklyHours.length > 0 || office.activeAppointments > 0)
	);
	const phoneError = $derived.by((): string | undefined => {
		const words = messages();
		if (phoneRefusal === 'kept') return m.doctor_office_phone_kept({}, words);
		if (phoneRefusal === 'phone') return m.doctor_onboarding_office_phone_error({}, words);
		if (reach.phone.trim() === '') {
			if (!tried) return undefined;
			return keepsPhone
				? m.doctor_office_phone_kept({}, words)
				: m.doctor_office_phone_required({}, words);
		}
		return (phoneLeft || tried) && !phoneValid
			? m.doctor_onboarding_office_phone_error({}, words)
			: undefined;
	});
	const paymentsError = $derived(
		tried && payments.length === 0 ? m.doctor_office_payments_error({}, messages()) : null
	);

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

	const writer = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: (change: DoctorOfficeChange) => changeDoctorOffice(options.officeId(), change)
	}));

	/** The page's group, once its own check passes; `null` while it does not. */
	function changeOf(): DoctorOfficeChange | null {
		if (!office) return null;
		switch (options.page()) {
			case 'reach':
				if (!phoneValid || composed === null) return null;
				return toDoctorOfficeDetailsChange(reach, composed, office.amenities);
			case 'amenities':
				return toDoctorOfficeAmenitiesChange(amenities, officeFloorOf(office.card.floor));
			case 'payments':
				return payments.length > 0 ? { paymentOptions: officePaymentOptionsOf(payments) } : null;
		}
	}

	/** «Αποθήκευση»: ONE write of the page's group (D-W53-30). */
	async function save() {
		if (saving || !office) return;
		tried = true;
		failure = null;
		const change = changeOf();
		if (!change) return;
		saving = true;
		const officeId = options.officeId();
		try {
			await writer.mutateAsync(change);
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.office(officeId) });
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.offices() });
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.officeCards() });
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.readiness() });
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.profile() });
			options.onWrite?.();
			toasts?.show({ message: m.doctor_office_saved({}, messages()) });
			options.onSaved();
		} catch (error) {
			const reason = readDoctorOfficeChangeFailure(error);
			if (reason === 'session') {
				session?.expire({});
			} else if (reason === 'phone-required') {
				phoneRefusal = 'kept';
			} else if (reason === 'phone') {
				phoneRefusal = 'phone';
			} else {
				failure = doctorOfficeChangeFailureText(reason, options.locale());
			}
		} finally {
			saving = false;
		}
	}

	return {
		/** The office's own read is on its way (or failed): the page waits. */
		get ready() {
			return office !== null && seeded;
		},
		get failed() {
			return answer.isError;
		},
		/** «Λεωφ. Κηφισίας 120», over the page's title (`sw.js` `ooHead`). */
		get street() {
			return office ? doctorOfficeTitle(office.card) : '';
		},
		get reach() {
			return reach;
		},
		get amenities() {
			return amenities;
		},
		get payments() {
			return payments;
		},
		/** The floor the amenities read (the elevator only off the ground floor): the office's own. */
		get floor() {
			return office ? officeFloorOf(office.card.floor) : 0;
		},
		get phoneError() {
			return phoneError;
		},
		get paymentsError() {
			return paymentsError;
		},
		get failure() {
			return failure;
		},
		get saving() {
			return saving;
		},
		setPhone(phone: string) {
			phoneRefusal = null;
			reach = { ...reach, phone };
		},
		leavePhone() {
			phoneLeft = true;
		},
		setFloor(floor: number) {
			reach = { ...reach, floor };
		},
		setDirections(directions: string) {
			reach = { ...reach, directions: keepGettingThere(directions) };
		},
		setAmenities(next: OfficeAmenities) {
			amenities = next;
		},
		setPayments(next: OfficePaymentOption[]) {
			payments = next;
		},
		save,
		retry() {
			void read.refetch();
		}
	};
}

export type DoctorOfficeEditFlow = ReturnType<typeof useDoctorOfficeEdit>;
