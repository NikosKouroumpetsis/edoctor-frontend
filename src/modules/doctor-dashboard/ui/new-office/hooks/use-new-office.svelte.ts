import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import {
	ADDRESS_MAP,
	addressDraftOfDetails,
	addressDraftOfDevice,
	addressDraftOfManual,
	isCompleteAddress,
	toAddressBody,
	townPointQuery,
	useAddressSearch,
	type AddressDraft,
	type AddressLineParts,
	type AddressSuggestion
} from '$shared/lib/address-search';
import { ApiError } from '$shared/lib/http';
import { resolveDeviceLocation } from '$shared/lib/location';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import type { MapViewCenter, MapViewMove } from '$shared/ui/organisms/map-view';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	changeDoctorOffice,
	createDoctorOffice,
	doctorOfficeCardsQuery,
	doctorOfficeQuery,
	readDoctorNewOfficeFailure,
	readDoctorOfficeChangeFailure,
	type DoctorNewOfficeAddress
} from '$modules/doctor-dashboard/api/offices';
import { DOCTOR_OFFICE_LIMIT } from '$modules/doctor-dashboard/config';
import {
	doctorNewOfficeFailureText,
	doctorOfficeAddressDraft,
	doctorOfficeChangeFailureText,
	doctorOfficeMoveText,
	doctorOfficeTitle,
	isDoctorOfficeAddressTaken
} from '$modules/doctor-dashboard/lib/offices';
import type { DoctorNewOfficeStep } from '$modules/doctor-dashboard/lib/paths';
import type { DoctorOfficeAddressEdit } from '../types';

/**
 * Wave 5.3 · screen 86 «Νέο ιατρείο» (U-231, D-W53-03, D-W53-22): the flow of the three steps, with the registration's
 * own pieces (U-109 / U-110).
 * - 🔴 The address lives in THIS memory alone while the steps change (no storage, no address of the page); «Άκυρο»
 *   leaves it with the page.
 * - The search is the shared one (the token, the debounce, Google's list never kept); a suggestion's details, the
 *   device's point or nothing (typed by hand) fill the confirmation.
 * - 🔴 D-W53-13: an address of an office the doctor already has is said at the confirmation, from the list (the server's
 *   rule); the server refuses it too.
 * - «Προσθήκη ιατρείου» is ONE write; done ⇒ both reads of the offices and the readiness again, «Το ιατρείο προστέθηκε…»,
 *   the list. A refusal says why on the pin's step and nothing is lost; a `401` ends the session.
 * - 🔴 D-W53-40 (screen 87, U-232): with `edit` the same steps change ONE office's address — the memory starts with its
 *   own address (its point, its Google place), the same-address rule leaves the office itself out, and «Αποθήκευση» is
 *   ONE `PATCH` of the `address` group; with appointments booked there from now on it first asks «Αλλαγή διεύθυνσης;»
 *   (they stay where they were booked). Done ⇒ every read of the office again, «Η διεύθυνση άλλαξε…», the office.
 * - 🔴 D-W53-42: a write that is done keeps the address and leaves for the office alone, however the steps were opened
 *   (a link, a reload): the steps never give their place to another and never stand empty.
 */
export function useDoctorNewOffice(options: {
	locale: () => SupportedLocale;
	onAdded: (officeId: string | null) => void;
	edit?: () => DoctorOfficeAddressEdit | null | undefined;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const messages = () => ({ locale: options.locale() });
	const search = useAddressSearch(
		() => session?.isMember ?? false,
		() => session?.expire({})
	);
	const offices = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	const editing = $derived(options.edit?.() ?? null);
	// 🔴 D-W53-40: the office whose address changes (its own read, the hub's cache).
	const stored = createQuery(() => ({
		...doctorOfficeQuery(editing?.officeId ?? ''),
		enabled: browser && editing !== null
	}));
	// 🔴 Every field the flow needs is READ every time (the library tells a result only what it saw read, 66's gotcha):
	// the effect below reads both from the first step on, so the list is here when the confirmation asks.
	const answer = $derived({ data: offices.data, error: offices.error });
	const office = $derived(editing ? (stored.data ?? null) : null);
	const officeFailed = $derived(editing !== null && stored.isError);
	// 🔴 D-W53-13: an address of ANOTHER office of the doctor's (the office itself keeps its own).
	const known = $derived(
		(answer.data ?? []).filter((card) => !editing || card.id !== editing.officeId)
	);

	let draft = $state<AddressDraft | null>(null);
	let notice = $state<string | null>(null);
	let locating = $state(false);
	let looking = $state(false);
	let failure = $state<string | null>(null);
	// The person's first move of the map hides «Σύρετε τον χάρτη…» (the registration's own rule).
	let moved = $state(false);

	const complete = $derived(draft !== null && isCompleteAddress(draft));
	const taken = $derived(
		draft !== null &&
			isDoctorOfficeAddressTaken(
				{ streetLine: draft.streetLine, city: draft.city, placeId: draft.placeId },
				known
			)
	);
	const pinned = $derived(complete && draft?.latitude != null && draft?.longitude != null);

	const writer = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: (address: DoctorNewOfficeAddress) => createDoctorOffice(address)
	}));
	const changer = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: (input: { officeId: string; address: DoctorNewOfficeAddress }) =>
			changeDoctorOffice(input.officeId, { address: input.address })
	}));
	// The write's own gate: the library tells of a write that began only a timer later.
	let adding = $state(false);
	// 🔴 U-232.3: «Αλλαγή διεύθυνσης;» is open over the pin.
	let moving = $state(false);
	// 🔴 D-W53-42: the write is done and the page is on its way to the office (86: the new one) — the steps keep their
	// address and their place until it is there, and write nothing twice.
	let leaving = $state(false);

	// 🔴 D-W53-40: the change of an address starts with the office's own once its read is here — never over the person's
	// own (the office read again after a write, «Άκυρο» of the search: `restore`).
	$effect(() => {
		const current = office;
		if (!current) return;
		untrack(() => {
			if (draft === null && !leaving) start(doctorOfficeAddressDraft(current));
		});
	});

	function start(next: AddressDraft) {
		draft = next;
		moved = false;
		failure = null;
	}

	/** A suggestion chosen: its details, or the reason it has none (the registration's words). */
	async function choose(suggestion: AddressSuggestion): Promise<boolean> {
		if (search.picking) return false;
		notice = null;
		const answer = await search.pick(suggestion);
		if ('details' in answer) {
			start(addressDraftOfDetails(answer.details));
			return true;
		}
		if (answer.failure !== 'session') {
			notice =
				answer.failure === 'outside-greece'
					? m.doctor_onboarding_address_no_results({}, messages())
					: m.doctor_onboarding_address_search_error({}, messages());
		}
		return false;
	}

	/** D-W3-12: the browser's point for the pin alone; the street and the town are typed next. */
	async function locate(): Promise<boolean> {
		if (locating) return false;
		notice = null;
		locating = true;
		const result = await resolveDeviceLocation({ highAccuracy: true });
		locating = false;
		if (result.status === 'granted') {
			start(addressDraftOfDevice(result.coords));
			return true;
		}
		notice =
			result.status === 'denied'
				? m.criteria_location_denied({}, messages())
				: m.criteria_location_unavailable({}, messages());
		return false;
	}

	/**
	 * «Συνέχεια» of the confirmation: a typed address, which has no point, first asks our own catalogue for its town's
	 * centre (B-8: no Google), Athens when it knows none — the pin starts there.
	 */
	async function confirm(): Promise<boolean> {
		if (!draft || !complete || taken || looking) return false;
		if (draft.latitude === null || draft.longitude === null) {
			looking = true;
			const town = await client
				.fetchQuery(townPointQuery(draft.city, options.locale()))
				.catch(() => null);
			looking = false;
			if (!draft) return false;
			draft = { ...draft, ...(town ?? ADDRESS_MAP.athens) };
		}
		return true;
	}

	/** «Προσθήκη ιατρείου»: ONE write of the address under the pin. */
	async function add() {
		const address = draft && pinned ? toAddressBody(draft) : null;
		if (!address || adding || leaving) return;
		adding = true;
		failure = null;
		try {
			const office = await writer.mutateAsync(address);
			// 🔴 D-W53-21: both reads of the offices (67 / 72's and the cards) and the readiness.
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.offices() });
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.officeCards() });
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.readiness() });
			toasts?.show({ message: m.doctor_offices_added({}, messages()) });
			leaving = true;
			options.onAdded(office?.id ?? null);
		} catch (error) {
			const reason = readDoctorNewOfficeFailure(error);
			if (reason === 'session') {
				untrack(() => session?.expire({}));
				return;
			}
			failure = doctorNewOfficeFailureText(reason, DOCTOR_OFFICE_LIMIT, options.locale());
		} finally {
			adding = false;
		}
	}

	/**
	 * 🔴 D-W53-40 «Αποθήκευση» of a new address: ONE `PATCH` of the `address` group (D-W53-30); done ⇒ the office, both
	 * lists, the readiness and the profile's preview again, «Η διεύθυνση άλλαξε.» (with booked appointments «… Ισχύει για
	 * τα νέα ραντεβού.», U-232), the office. A refusal says why on the pin's step; a `401` ends the session.
	 */
	async function change() {
		const address = draft && pinned ? toAddressBody(draft) : null;
		const edit = editing;
		if (!address || !edit || adding || leaving) return;
		const booked = (office?.upcomingAppointments ?? 0) > 0;
		adding = true;
		failure = null;
		try {
			await changer.mutateAsync({ officeId: edit.officeId, address });
			moving = false;
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.office(edit.officeId) });
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.offices() });
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.officeCards() });
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.readiness() });
			void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.profile() });
			edit.onWrite?.();
			toasts?.show({
				message: booked
					? m.doctor_office_moved({}, messages())
					: m.doctor_office_address_changed({}, messages())
			});
			leaving = true;
			edit.onSaved();
		} catch (error) {
			moving = false;
			const reason = readDoctorOfficeChangeFailure(error);
			if (reason === 'session') {
				untrack(() => session?.expire({}));
				return;
			}
			failure = doctorOfficeChangeFailureText(reason, options.locale());
		} finally {
			adding = false;
		}
	}

	/** The pin's «Αποθήκευση» (D-W53-40): with appointments booked there from now on, the sheet asks first (U-232.3). */
	function save() {
		if (!editing) {
			void add();
			return;
		}
		if ((office?.upcomingAppointments ?? 0) > 0) {
			failure = null;
			moving = true;
			return;
		}
		void change();
	}

	// A read of the list the server refused for the session ends it once.
	let ended: unknown = null;
	$effect(() => {
		const { error } = answer;
		if (error === ended || !(error instanceof ApiError) || error.status !== 401) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	return {
		search,
		get draft() {
			return draft;
		},
		get notice() {
			return notice;
		},
		get locating() {
			return locating;
		},
		get looking() {
			return looking;
		},
		/** The write is on its way, or done with the page leaving (🔴 D-W53-42: the button stays busy until then). */
		get adding() {
			return adding || leaving;
		},
		/** 🔴 D-W53-42: the write is done and the page is on its way to the office — nothing else navigates. */
		get leaving() {
			return leaving;
		},
		get failure() {
			return failure;
		},
		get complete() {
			return complete;
		},
		get taken() {
			return taken;
		},
		get moved() {
			return moved;
		},
		/** Whether a step has the address it needs (a reload finds none: the first step takes its place). */
		ready(step: DoctorNewOfficeStep): boolean {
			if (step === 'find') return true;
			return step === 'confirm' ? draft !== null : pinned;
		},
		/** 🔴 D-W53-40: the change of an office's address (`null` a new office). */
		get editing() {
			return editing !== null;
		},
		/** The office's own read is on its way (the steps wait for it), or it failed (the office takes their place). */
		get waiting() {
			return editing !== null && office === null && !officeFailed;
		},
		get officeFailed() {
			return officeFailed;
		},
		/** 🔴 U-232.3: «Αλλαγή διεύθυνσης;» is open, and its words (the appointments stay at the old street). */
		get moving() {
			return moving;
		},
		get moveText() {
			if (!office) return '';
			return doctorOfficeMoveText(
				doctorOfficeTitle(office.card),
				office.upcomingAppointments,
				options.locale()
			);
		},
		/** «Αναζήτηση άλλης διεύθυνσης»'s «Άκυρο» (D-W53-40): the office's own address back. */
		restore() {
			if (office) start(doctorOfficeAddressDraft(office));
		},
		save,
		/** «Αλλαγή διεύθυνσης» of the sheet: the write. */
		confirmMove() {
			void change();
		},
		/** «Άκυρο» of the sheet: the pin stays as it was. */
		cancelMove() {
			if (!adding) moving = false;
		},
		choose,
		locate,
		/** «Μη αυτόματη εισαγωγή διεύθυνσης»: every field to type, no point yet. */
		manual() {
			notice = null;
			start(addressDraftOfManual());
		},
		/** One field of the confirmation changed (the postal code already kept to digits and a space). */
		edit(edits: Partial<AddressLineParts>) {
			if (draft) draft = { ...draft, ...edits };
		},
		confirm,
		/** The person moved the map: its centre is the office's point, the pin moved (U-109.4). */
		moveStart(move: MapViewMove) {
			if (move.byUser) moved = true;
		},
		moveEnd(center: MapViewCenter, move: MapViewMove) {
			if (!move.byUser || !draft) return;
			draft = { ...draft, latitude: center.latitude, longitude: center.longitude, pinMoved: true };
		},
		add
	};
}

export type DoctorNewOfficeFlow = ReturnType<typeof useDoctorNewOffice>;
