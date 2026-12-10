import type { Snippet } from 'svelte';
import type {
	DoctorAppointmentStep,
	DoctorAppointmentsTab
} from '$modules/doctor-dashboard/lib/paths';
import type { DoctorAppointmentReceiptSlot } from '$modules/doctor-dashboard/lib/receipt';

/**
 * «Σήμερα»'s page: its language, the address of «Όλα τα ραντεβού» (screen 67, D-W51-31), of one appointment (screen
 * 68, D-W51-36: with the pill of 67 it lives in) and of what it opens (screen 69, D-W51-49: a request's «Απόρριψη»;
 * screen 70, D-W51-51: its «Αλλαγή»),
 * the screen's to give (a module knows no route).
 */
export type DoctorTodayProps = {
	locale: 'el' | 'en';
	appointmentsHref: string;
	/** 🔴 D-W51-69: «+», screen 72 alone in the middle (`/doctor/appointments/new?from=today`). */
	newAppointmentHref: string;
	/** 🔴 D-W53-69: «Ορίστε τις ώρες σας» of «Δεν δέχεστε ακόμη ραντεβού», screen 89. */
	hoursHref: string;
	/** 🔴 D-W53-108.8: «Λογαριασμός γιατρού» of the licence's notice, screen 94. */
	accountHref: string;
	appointmentHref: (appointmentId: string, tab: DoctorAppointmentsTab) => string;
	appointmentStepHref: (
		appointmentId: string,
		step: DoctorAppointmentStep,
		tab: DoctorAppointmentsTab
	) => string;
	/**
	 * 🔴 D-W62-G7 (screen 117): the screen's «Απόδειξη» of a card of «Ολοκληρώθηκαν σήμερα» (the till draws it, D-W61-03) —
	 * «Απόδειξη», «Συνέχεια απόδειξης» or the number in the place of its answers.
	 */
	receipt?: Snippet<[DoctorAppointmentReceiptSlot]>;
};

/** What the page draws: its wait, a read that failed, the groups, or «Δεν δέχεστε ακόμη ραντεβού» (D-W51-22 (4)). */
export type DoctorTodayView = 'loading' | 'failed' | 'ready' | 'notready';

/** The two pills (Airbnb's «Today · Upcoming»). */
export type DoctorTodayPill = 'today' | 'upcoming';
