import { onDestroy, untrack } from 'svelte';
import { useQueryClient } from '@tanstack/svelte-query';
import { createQueryClient } from '$shared/query';
import { setOnBehalf } from '$shared/state/on-behalf';
import { getSessionOptional, Session, setSession } from '$shared/state/session';
import {
	getToastsOptional,
	setToasts,
	ToastState,
	type ToastOptions
} from '$shared/ui/molecules/toast';
import { refreshStaffDoctor } from '$modules/backoffice/api/doctors';
import { openDoctorAccount } from '$modules/backoffice/api/on-behalf';
import { canRevoke } from '$modules/backoffice/lib/rights';

/** The frame's one toast, for as long as the pages that ask for it are open: a late answer of a page left says nothing. */
class VisitToasts extends ToastState {
	#frame: ToastState;
	#open: () => boolean;

	constructor(frame: ToastState, open: () => boolean) {
		super();
		this.#frame = frame;
		this.#open = open;
	}

	override show(options: ToastOptions): number {
		return this.#open() ? this.#frame.show(options) : -1;
	}

	override dismiss(id?: number) {
		this.#frame.dismiss(id);
	}
}

/**
 * Screens 150, 151 (`api-contract.md` §Η.4): everything a doctor's own pages read from the site, given to them for ANOTHER
 * account while they live, and taken back when they close.
 * - The calls: each carries the account (`openDoctorAccount`); the pages are drawn only once those of the doctor before
 *   have ended (`ready`).
 * - The reads: a client of their own. 🔴 Their keys name no doctor, so two doctors never share one; it is emptied at the end.
 * - The session: a member is who these pages are for. Its end is the team's to say (the frame hears of the `401`), so a
 *   page that ends it here changes nothing and keeps what was typed.
 * - After every write the team's own card, list and history are read again.
 */
export function useVisit(options: {
	doctorId: string;
	tenantUserId: string;
	pathOf: (path: string) => string;
}) {
	const { doctorId, tenantUserId } = options;
	const outer = useQueryClient();
	const client = createQueryClient();
	const staff = getSessionOptional();
	const frameToasts = getToastsOptional();
	let live = true;
	let ready = $state(false);

	setSession(
		new Session({
			status: () => (staff?.isStaff ? 'member' : 'unknown'),
			member: () => null,
			signOut: async () => false
		})
	);
	setOnBehalf({
		get mayDelete() {
			return canRevoke(staff?.staff?.role);
		},
		pathOf: options.pathOf
	});
	if (frameToasts) setToasts(new VisitToasts(frameToasts, () => live));

	$effect(() =>
		untrack(() =>
			openDoctorAccount({
				tenantUserId,
				busy: () => client.isMutating() > 0,
				onOpen: () => (ready = true),
				onWritten: () => void refreshStaffDoctor(outer, doctorId)
			})
		)
	);

	onDestroy(() => {
		live = false;
		// What is being written goes on to its end; everything that was read is forgotten now.
		void client.cancelQueries();
		client.getQueryCache().clear();
	});

	return {
		client,
		get ready() {
			return ready;
		}
	};
}
