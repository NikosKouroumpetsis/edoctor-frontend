import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	relocateTillHeadquarters,
	tillBranchesQuery,
	tillHeadquartersQuery
} from '$modules/till/api/branches';
import { readTillBranchFailure } from '$modules/till/api/failure';
import { tillIssuerQuery } from '$modules/till/api/issuer';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	joinTillOffices,
	tillBranchFailureText,
	tillNextBranchNumber,
	type TillOffice,
	type TillOfficePlace
} from '$modules/till/lib/offices';
import type { TillOfficesLinks, TillOfficesView } from '../types';

/**
 * Wave 6.1 · screen 100 «Έδρα και ιατρεία» (D-W61-38 … 3F): the section's reads and what stands over its offices.
 * - Three reads of the till (the tills of the offices, the seat with what waits for it, «Στοιχεία επιχείρησης») joined with
 *   the doctor's offices the screen hands in (D-W61-38): one picture, an office without a till «Χωρίς ταμείο».
 * - One office ⇒ its form at once (D-W61-39): the section's address gives its place to the office's own (so the frame
 *   pushes the form over the tabs below 744); an office that is not the doctor's goes back to the section (D-W53-32's way).
 * - 🔴 D-W61-3D: a seat that waits for an office — the choice of the office and «Ορισμός έδρας» (`relocate`).
 * - What a write makes old: the tills, the seat, the till's readiness, and `onWrite` (the screen: the doctor's).
 */
export function useTillOffices(options: {
	locale: () => SupportedLocale;
	officeId: () => string | null;
	places: () => readonly TillOfficePlace[] | null;
	placesFailed: () => boolean;
	readOnly: () => boolean;
	links: () => TillOfficesLinks;
	onRetryPlaces: () => void;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const branchesRead = createQuery(() => ({ ...tillBranchesQuery(), enabled: browser }));
	const seatRead = createQuery(() => ({ ...tillHeadquartersQuery(), enabled: browser }));
	const issuerRead = createQuery(() => ({ ...tillIssuerQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const branches = $derived({
		data: branchesRead.data,
		isError: branchesRead.isError,
		error: branchesRead.error
	});
	const seat = $derived({ data: seatRead.data, isError: seatRead.isError, error: seatRead.error });
	const issuer = $derived({
		data: issuerRead.data,
		isError: issuerRead.isError,
		error: issuerRead.error
	});

	const ready = $derived(
		options.places() !== null && [branches, seat, issuer].every((read) => read.data !== undefined)
	);
	const failed = $derived(
		!ready &&
			(options.placesFailed() ||
				[branches, seat, issuer].some((read) => read.data === undefined && read.isError))
	);

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [branches.error, seat.error, issuer.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const offices = $derived<TillOffice[]>(
		ready ? joinTillOffices(options.places() ?? [], branches.data ?? []) : []
	);
	const single = $derived(offices.length === 1);
	const office = $derived(
		offices.find((entry) => entry.id === (options.officeId() ?? (single ? offices[0].id : ''))) ??
			null
	);
	const view = $derived.by((): TillOfficesView => {
		if (failed) return 'failed';
		if (!ready) return 'loading';
		if (options.officeId() === null && !single) return 'list';
		return office ? 'office' : 'loading';
	});

	// 🔴 D-W61-39: one office — the section's address gives its place to the office's own; an office that is not the
	// doctor's (deleted meanwhile, a copied link) — the section. Each once per address, the history left as it was.
	$effect(() => {
		if (!ready) return;
		const id = options.officeId();
		// D-W61-3H: no form to save yet (no business details, or the seat waits) — the section keeps its own address, so
		// the tabs stay under it; the office's address, over the tabs, is for the form with «Άκυρο · Αποθήκευση».
		const formless = issuer.data === null || (seat.data?.waiting ?? false);
		const only = single && !formless ? offices[0].id : null;
		untrack(() => {
			const links = options.links();
			// The addresses are resolved by the screen in the page's language (a module knows no route).
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			if (id === null && only) void goto(links.office(only), { replaceState: true });
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			else if (id !== null && !office) void goto(links.offices, { replaceState: true });
		});
	});

	// 🔴 D-W61-3D: the seat waits for an office — the offices that can take it (the server's), the first one chosen.
	const waiting = $derived(seat.data?.waiting ?? false);
	const candidates = $derived(
		waiting ? offices.filter((entry) => seat.data?.candidates.includes(entry.id)) : []
	);
	let pick = $state<string | null>(null);
	const picked = $derived(
		candidates.some((entry) => entry.id === pick) ? pick : (candidates[0]?.id ?? null)
	);
	let failure = $state<string | null>(null);

	/** What a write changed: the tills, the seat and the till's readiness again, then the screen's (the doctor's). */
	async function afterWrite() {
		await Promise.all([
			client.invalidateQueries({ queryKey: tillQueryKeys.branches() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.headquarters() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.readiness() })
		]);
		options.onWrite?.();
	}

	const placer = createMutation<unknown, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (officeId) => relocateTillHeadquarters(officeId)
	}));

	return {
		get view() {
			return view;
		},
		/** Every office of the doctor's with its till, in their order (screen 86's). */
		get offices() {
			return offices;
		},
		/** One office: its form, no list (D-W61-39). */
		get single() {
			return single;
		},
		/** The office the page shows (the address's, or the only one). */
		get office() {
			return office;
		},
		/** 🔴 D-W61-3A: no «Στοιχεία επιχείρησης» yet — no till can be added. */
		get issuerMissing() {
			return issuer.data === null;
		},
		/** The office whose till is the seat (`null`: none yet, or one that waits). */
		get seatOffice() {
			return offices.find((entry) => entry.branch?.seat) ?? null;
		},
		/**
		 * 🔴 D-W61-3B: «Δ.Ο.Υ.» of the seat, what a new till starts from (the seat that waits keeps its own). 🔴 D-W61-4L: no
		 * seat yet — the first till starts from the tax office the AADE registry gave «Στοιχεία επιχείρησης» (D-W61-47).
		 */
		get seatTaxOffice() {
			if (seat.data?.seat) return seat.data.seat.taxOffice || null;
			return issuer.data?.registryTaxOffice ?? null;
		},
		/** 🔴 D-W61-3B: the number a new till starts from. */
		get nextNumber() {
			return tillNextBranchNumber(offices);
		},
		/** How many offices have a till (D-W61-3C: «Αφαίρεση ταμείου» only from two). */
		get tills() {
			return offices.filter((entry) => entry.branch).length;
		},
		get waiting() {
			return waiting;
		},
		get candidates() {
			return candidates;
		},
		get picked() {
			return picked;
		},
		get placing() {
			return placer.isPending;
		},
		/** A refused «Ορισμός έδρας», in the page's words. */
		get failure() {
			return failure;
		},
		afterWrite,
		choose(officeId: string) {
			if (options.readOnly()) return;
			pick = officeId;
			failure = null;
		},
		/** 🔴 D-W61-3D «Ορισμός έδρας»: the waiting seat on the chosen office — its tax office and number 0 kept. */
		async placeSeat() {
			const officeId = picked;
			if (!officeId || placer.isPending || options.readOnly()) return;
			failure = null;
			try {
				await placer.mutateAsync(officeId);
			} catch (error) {
				await afterWrite();
				const reason = readTillBranchFailure(error);
				if (reason === 'session') {
					session?.expire({});
					return;
				}
				failure = tillBranchFailureText(
					reason === 'code-taken' || reason === 'no-issuer' ? 'unknown' : reason,
					options.locale()
				);
				return;
			}
			await afterWrite();
			toasts?.show({ message: m.doctor_photos_saved({}, { locale: options.locale() }) });
		},
		retry() {
			if (options.placesFailed()) options.onRetryPlaces();
			if (branches.isError) void branchesRead.refetch();
			if (seat.isError) void seatRead.refetch();
			if (issuer.isError) void issuerRead.refetch();
		}
	};
}

export type TillOffices = ReturnType<typeof useTillOffices>;
