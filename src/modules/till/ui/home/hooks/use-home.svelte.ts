import { createQuery } from '@tanstack/svelte-query';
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
import { tillPaymentMethodsQuery } from '$modules/till/api/payment-methods';
import { tillAccountBlockedQuery } from '$modules/till/api/provider';
import { tillReadinessOfficesQuery } from '$modules/till/api/readiness';
import {
	tillHomeDay,
	tillHomeNeedsSetup,
	tillHomeOffice,
	tillHomeOffices,
	tillHomeProviderNeedsCheck,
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
 * - the first set-up: its six rows, the office's menu of payment read only then (97's rule);
 * - the day: takings, «Θέλουν προσοχή», the open receipt, the latest receipts, the appointments without a receipt (both
 *   licences only) and whether the provider's account is blocked — each again every 60″ while the page shows.
 */
export function useTillHome(options: {
	places: () => readonly TillOfficePlace[] | null;
	placesFailed: () => boolean;
	office: () => string | null;
}) {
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

	const firstRows = $derived(
		tillHomeSetupRows({ blockers, office, tills, items: setupReads.items.data ?? 0 })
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

	// 🔴 D-W61-B7: «Τρόποι πληρωμής» of the first set-up — the office's menu, read only while the set-up shows; the rows wait
	// for it (no ✓ that turns into «Λείπει»), a read that got no answer leaves the readiness' blocker.
	const payments = createQuery(() => ({
		...tillPaymentMethodsQuery(officeId ? [officeId] : []),
		enabled: browser && page === 'setup' && officeId !== null
	}));
	const payRead = $derived({ data: payments.data, isError: payments.isError });
	const payRows = $derived(officeId ? payRead.data?.[officeId]?.rows : undefined);
	const rows = $derived(
		payRows
			? tillHomeSetupRows({
					blockers,
					office,
					tills,
					items: setupReads.items.data ?? 0,
					payments: payRows
				})
			: firstRows
	);
	const view = $derived<TillHomeView>(
		page === 'setup' && officeId !== null && payRead.data === undefined && !payRead.isError
			? 'loading'
			: page
	);

	const onDay = $derived(browser && view === 'day' && officeId !== null);
	const takings = createQuery(() => ({
		...tillDayTakingsQuery(officeId ?? '', day),
		enabled: onDay
	}));
	const attention = createQuery(() => ({ ...tillAttentionQuery(officeId ?? ''), enabled: onDay }));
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
		/** 🔴 D-W61-B7: the six rows of the first set-up. */
		get rows() {
			return rows;
		},
		/** 🔴 D-W61-B7 · D-W61-4C: a set-up till whose provider needs a check (state 5). */
		get providerNeedsCheck() {
			return tillHomeProviderNeedsCheck(blockers, dayReads.blocked.data === true);
		},
		get takings() {
			return dayReads.takings.data ?? null;
		},
		get attention() {
			return dayReads.attention.data ?? [];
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
