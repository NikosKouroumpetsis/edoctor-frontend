import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { msUntilNextPlatformDay } from '$shared/lib/format-day-time';
import { readServerNow } from '$shared/lib/server-clock';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { tillOpenCartQuery } from '$modules/till/api/cart';
import {
	tillAttentionQuery,
	tillDayTakingsQuery,
	tillReceiptsQuery,
	tillUnbilledQuery
} from '$modules/till/api/documents';
import { tillItemsCountQuery } from '$modules/till/api/items';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillOfficeMenuQuery } from '$modules/till/api/payment-methods';
import { tillAccountBlockedQuery } from '$modules/till/api/provider';
import { tillReadinessOfficesQuery } from '$modules/till/api/readiness';
import {
	tillHomeDay,
	tillHomeNeedsSetup,
	tillHomeOffice,
	tillHomeOffices,
	tillHomePayOffice,
	tillHomeProviderNeedsCheck,
	tillHomeProviderNotice,
	tillHomeSetupRows,
	type TillHomePage
} from '$modules/till/lib/home';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/** What the tab draws: its wait, a read that got no answer, or one of its three pages (D-W61-B6 / B7 / B8). */
export type TillHomeView = 'loading' | 'failed' | TillHomePage;

/**
 * Wave 6.1 · screen 96 «Ταμείο» (D-W61-B5 … B8): the module's ONE home of the tab's reads — READS ONLY, nothing is written
 * on opening (D-W61-B5: no station, no cart, no memory of the server's; the office of this device is the screen's).
 * - «now» is the server's (D-118), drawn again at the platform's midnight: the day of every read;
 * - the readiness with each office's till (D-W61-B0), the doctor's offices (the screen's), how many items (B7): which page;
 * - an ended licence (U-245.7): the latest receipts of any day and nothing of the day's sale (B8);
 * - the first set-up: its six rows; 🔴 D-W62-1E «Τρόποι πληρωμής» done when an office with a till takes payment (the
 *   readiness), its ways from THAT office's menu (screen 120's read, only then), its link to that office;
 * - the day: takings, «Θέλουν προσοχή», the open receipt, the latest receipts, the appointments without a receipt (both
 *   licences only) and whether the provider's account is blocked — each again every 60″ while the page shows;
 * - rewritten by D-W64-62 · D-W64-68 (screen 135): «Θέλουν προσοχή» of EVERY office (135's read, the same key), with an
 *   ended licence too; its buttons are `ui/attention`'s (before: «Δείτε την πληρωμή» of the office of this device here).
 */
export function useTillHome(options: {
	places: () => readonly TillOfficePlace[] | null;
	placesFailed: () => boolean;
	office: () => string | null;
}) {
	const client = useQueryClient();
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	const bothLicences = $derived(!(standing?.tillOnly ?? false));

	let now = $state(readServerNow());
	// S-34.1: the day turns at the platform's midnight, and every read of the day with it.
	$effect(() => {
		const timer = setTimeout(() => (now = readServerNow()), msUntilNextPlatformDay(now));
		return () => clearTimeout(timer);
	});
	const day = $derived(tillHomeDay(now));

	const readiness = createQuery(() => ({ ...tillReadinessOfficesQuery(), enabled: browser }));
	const items = createQuery(() => ({ ...tillItemsCountQuery(), enabled: browser && !readOnly }));
	// 🔴 Every read's `data` and `isError` are READ every time, never behind a `&&` (the `use-today` way): the library tells
	// a result only the properties it saw read.
	const setupReads = $derived({
		readiness: { data: readiness.data, isError: readiness.isError },
		items: { data: items.data, isError: items.isError }
	});

	const offices = $derived.by(() => {
		const places = options.places();
		const facts = setupReads.readiness.data;
		return places && facts ? tillHomeOffices(places, facts.offices) : null;
	});
	const office = $derived(offices ? tillHomeOffice(options.office(), offices) : null);
	const officeId = $derived(office?.id ?? null);
	const blockers = $derived(setupReads.readiness.data?.blockers ?? []);
	// 🔴 D-W61-BA: «{ν} ιατρεία» of a done «Έδρα και ιατρεία» — the offices with a till.
	const tills = $derived(offices ? offices.filter((entry) => entry.till).length : 0);

	// 🔴 D-W62-1E: the office with a till that takes payment (this device's first), else none — «Λείπει».
	const payOffice = $derived(
		offices && setupReads.readiness.data
			? tillHomePayOffice(office, offices, setupReads.readiness.data.offices)
			: null
	);
	const payOfficeId = $derived(payOffice?.id ?? null);
	const payWorks = $derived(payOfficeId !== null);

	const firstRows = $derived(
		tillHomeSetupRows({ blockers, office, tills, items: setupReads.items.data ?? 0, payWorks })
	);

	// Which page the reads say, before the first set-up's own read of the office's menu.
	const page = $derived.by((): TillHomeView => {
		const placesFailed = options.placesFailed();
		const { readiness: ready, items: count } = setupReads;
		if (placesFailed || (ready.isError && ready.data === undefined)) return 'failed';
		if (!readOnly && count.isError && count.data === undefined) return 'failed';
		if (offices === null) return 'loading';
		if (readOnly) return 'expired';
		if (count.data === undefined) return 'loading';
		return tillHomeNeedsSetup(firstRows) ? 'setup' : 'day';
	});

	// 🔴 D-W61-B7 · D-W62-1E: the ways of «Τρόποι πληρωμής» — the menu of the office that takes payment, read only while the
	// set-up shows and only when there is one; the rows wait for it (the line comes with the ✓), a read that got no answer
	// leaves the ✓ without its line. D-W62-15: the menu with `configured` (screen 120's own read of the office's bundle).
	const payments = createQuery(() => ({
		...tillOfficeMenuQuery(payOfficeId ?? ''),
		enabled: browser && page === 'setup' && payOfficeId !== null
	}));
	const payRead = $derived({ data: payments.data, isError: payments.isError });
	const payRows = $derived(payOfficeId ? payRead.data?.rows : undefined);
	const rows = $derived(
		payRows
			? tillHomeSetupRows({
					blockers,
					office,
					tills,
					items: setupReads.items.data ?? 0,
					payWorks,
					payments: payRows
				})
			: firstRows
	);
	const view = $derived<TillHomeView>(
		page === 'setup' && payOfficeId !== null && payRead.data === undefined && !payRead.isError
			? 'loading'
			: page
	);

	const onDay = $derived(browser && view === 'day' && officeId !== null);
	const takings = createQuery(() => ({
		...tillDayTakingsQuery(officeId ?? '', day),
		enabled: onDay
	}));
	// 🔴 D-W64-62 · D-W64-68: every office's, on the day and with an ended licence (Δ sees the section now).
	const attention = createQuery(() => ({
		...tillAttentionQuery(),
		enabled: browser && (view === 'day' || view === 'expired')
	}));
	const cart = createQuery(() => ({ ...tillOpenCartQuery(officeId ?? ''), enabled: onDay }));
	const unbilled = createQuery(() => ({
		...tillUnbilledQuery(officeId ?? '', day),
		enabled: onDay && bothLicences
	}));
	const blocked = createQuery(() => ({
		...tillAccountBlockedQuery(officeId ?? ''),
		enabled: onDay
	}));
	// 🔴 D-W61-B8 (U-245.7): with an ended licence the latest receipts of any day; else today's.
	const receipts = createQuery(() => ({
		...tillReceiptsQuery(officeId ?? '', readOnly ? null : day),
		enabled: browser && (view === 'day' || view === 'expired') && officeId !== null
	}));

	const dayReads = $derived({
		takings: { data: takings.data, isError: takings.isError },
		attention: { data: attention.data, isError: attention.isError },
		cart: { data: cart.data, isError: cart.isError },
		unbilled: { data: unbilled.data, isError: unbilled.isError },
		blocked: { data: blocked.data, isError: blocked.isError },
		receipts: { data: receipts.data, isError: receipts.isError }
	});
	// 🔴 w64-w6b · w64-w6c (D-W64-6G / 6H): the provider blocks the account — the bundle says so, or the pending list does.
	const accountBlocked = $derived(
		dayReads.blocked.data === true || (dayReads.attention.data?.provider ?? null) !== null
	);
	// A read of the day that got no answer: the page says so once, with «Δοκιμάστε ξανά», and shows what it has.
	const dayFailed = $derived(
		Object.values(dayReads).some((read) => read.isError && read.data === undefined)
	);

	return {
		get view() {
			return view;
		},
		/** The platform's today (`YYYY-MM-DD`). */
		get day() {
			return day;
		},
		get readOnly() {
			return readOnly;
		},
		/** «Ραντεβού χωρίς απόδειξη» is the two licences' alone (D-W61-B6). */
		get bothLicences() {
			return bothLicences;
		},
		/** The doctor's offices the till of this device can stand in (`null` on their way). */
		get offices() {
			return offices ?? [];
		},
		/** The office this device's till stands in (U-251.3). */
		get office() {
			return office;
		},
		/** 🔴 D-W62-1E: the office with a till that takes payment — where «Τρόποι πληρωμής» opens 120 (`null` none). */
		get payOffice() {
			return payOffice;
		},
		/** 🔴 D-W61-B7: the six rows of the first set-up. */
		get rows() {
			return rows;
		},
		/** 🔴 D-W61-B7 · D-W61-4C: a set-up till whose provider needs a check (state 5). */
		get providerNeedsCheck() {
			return tillHomeProviderNeedsCheck(blockers, dayReads.blocked.data === true);
		},
		/**
		 * 🔴 w64-w6b · D-W64-6G: whether 96 draws the notice of state 5 — not when the account's block is its cause (the
		 * provider's card of «Θέλουν προσοχή» tells it, with its reason); `ESP_UNVERIFIED` without a block keeps it.
		 */
		/** 🔴 w64-w6c (D-W64-6H): the account is blocked (the bundle's, or the pending list's `provider`). */
		get accountBlocked() {
			return accountBlocked;
		},
		get providerNotice() {
			return tillHomeProviderNotice(blockers, accountBlocked);
		},
		get takings() {
			return dayReads.takings.data ?? null;
		},
		/** 🔴 D-W64-68: «Θέλουν προσοχή» of every office (`null` not read). */
		get attention() {
			return dayReads.attention.data ?? null;
		},
		/** The server's «now» (D-118), drawn again at the platform's midnight. */
		get now() {
			return now;
		},
		get cart() {
			return dayReads.cart.data ?? null;
		},
		get unbilled() {
			return bothLicences ? (dayReads.unbilled.data ?? []) : [];
		},
		get receipts() {
			return dayReads.receipts.data ?? [];
		},
		get dayFailed() {
			return dayFailed;
		},
		/**
		 * 🔴 w64-w8f Ε8: every read that draws ABOVE «Ραντεβού χωρίς απόδειξη» has answered (its data, or a refusal) — the
		 * takings, «Θέλουν προσοχή», the open receipt and the account's block — so the page no longer grows over it.
		 */
		get aboveUnbilledSettled() {
			return [dayReads.takings, dayReads.attention, dayReads.cart, dayReads.blocked].every(
				(read) => read.data !== undefined || read.isError
			);
		},
		/** 🔴 D-W62-G8 (screen 117): the day read again — an appointment's receipt was issued or opened meanwhile. */
		rereadDay() {
			void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
		},
		/** A read that got no answer, asked again (the page's «Δοκιμάστε ξανά»). */
		retry() {
			for (const read of [
				readiness,
				items,
				payments,
				takings,
				attention,
				cart,
				unbilled,
				blocked,
				receipts
			]) {
				if (read.isError) void read.refetch();
			}
		}
	};
}

export type TillHome = ReturnType<typeof useTillHome>;
