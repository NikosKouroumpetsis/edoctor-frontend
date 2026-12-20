import { untrack } from 'svelte';
import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { msUntilNextPlatformDay } from '$shared/lib/format-day-time';
import { readServerNow } from '$shared/lib/server-clock';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { tillUnbilledQuery } from '$modules/till/api/documents';
import { tillReadinessOfficesQuery } from '$modules/till/api/readiness';
import { tillReportQuery } from '$modules/till/api/reports';
import { tillHomeDay, tillHomeOffice, tillHomeOffices } from '$modules/till/lib/home';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import {
	tillReportEarliestDay,
	tillReportIsEmpty,
	tillReportMonthsSpan,
	tillReportOfficeOf,
	tillReportQueryOf,
	tillReportRangeSpan,
	tillReportShowsUnbilled,
	tillReportSpanOf,
	tillReportStart,
	tillReportStep,
	tillReportSteps,
	type TillReportAddress,
	type TillReportPeriod,
	type TillReportSpan
} from '$modules/till/lib/reports';

/** What 137 draws: its wait (no amount), a read that got no answer, «Καμία είσπραξη», or the report. */
export type TillReportsView = 'loading' | 'failed' | 'empty' | 'report';

/** 🔴 D-W64-87: the window of «Αλλαγή» that is open (`null` none) — the days of «Από-έως», the months of «Μήνα-μήνα». */
export type TillReportsSheet = 'range' | 'months' | null;

/**
 * Wave 6.4 · screen 137 «Αναφορές» (D-W64-81 … 89): READS ONLY —
 * - the period the address names (the weekly summary's, 130's), else «Μήνας» (D-W64-86); then the page's memory alone;
 * - ONE read of the period (the server's sums, its comparison, D-W64-81), again for each period, office and choice;
 * - the doctor's offices with a till (96's rule): «Ιατρείο» and «Ιατρεία» with more than one; an office of the address
 *   that is not one of them asks nothing (U-65.6);
 * - 🔴 D-W64-88: «Ραντεβού χωρίς απόδειξη: {ν}» — 96's own read of today (its key: the office of this device), with both
 *   licences only, never with an ended one (D-W64-89).
 */
export function useTillReports(options: {
	address: () => TillReportAddress;
	places: () => readonly TillOfficePlace[] | null;
	office: () => string | null;
}) {
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	const bothLicences = $derived(!(standing?.tillOnly ?? false));

	let now = $state(readServerNow());
	// S-34.1: the day turns at the platform's midnight (what «current» means with it); the chosen period stays.
	$effect(() => {
		const timer = setTimeout(() => (now = readServerNow()), msUntilNextPlatformDay(now));
		return () => clearTimeout(timer);
	});
	const today = $derived(tillHomeDay(now));

	// The address is read once, as the page opens (D-W64-86); the choices after it are the page's memory alone.
	const opened = untrack(() => ({
		span: tillReportStart(options.address(), tillHomeDay(now)),
		office: tillReportOfficeOf(options.address().officeId)
	}));
	let span = $state<TillReportSpan>(opened.span);
	let officeId = $state<string | null>(opened.office);
	let table = $state(false);
	let allItems = $state(false);
	let sheet = $state<TillReportsSheet>(null);
	let draft = $state({ from: '', to: '' });
	let draftFailed = $state(false);

	const readiness = createQuery(() => ({ ...tillReadinessOfficesQuery(), enabled: browser }));
	const facts = $derived({ data: readiness.data, isError: readiness.isError });
	const offices = $derived.by(() => {
		const places = options.places();
		return places && facts.data ? tillHomeOffices(places, facts.data.offices) : null;
	});
	const many = $derived((offices?.length ?? 0) > 1);
	// An office of the address that is none of the doctor's offices with a till counts for nothing.
	const chosen = $derived.by(() => {
		if (officeId === null) return null;
		if (offices === null) return officeId;
		return offices.some((office) => office.id === officeId) ? officeId : null;
	});
	const ready = $derived(officeId === null || offices !== null || facts.isError);

	const query = $derived(tillReportQueryOf(span, today, chosen));
	const report = createQuery(() => ({ ...tillReportQuery(query), enabled: browser && ready }));
	// 🔴 Every read's `data` and `isError` are READ every time, never behind a `&&` (the `use-today` way).
	const read = $derived({ data: report.data, isError: report.isError });

	const view = $derived.by((): TillReportsView => {
		if (read.isError && read.data === undefined) return 'failed';
		if (read.data === undefined) return 'loading';
		return tillReportIsEmpty(read.data) ? 'empty' : 'report';
	});

	// 🔴 D-W64-88: 96's «Ραντεβού χωρίς απόδειξη» of today — the same read (the office of this device), only when it shows.
	const deviceOffice = $derived(offices ? tillHomeOffice(options.office(), offices) : null);
	const unbilledAsked = $derived(
		browser &&
			bothLicences &&
			!readOnly &&
			deviceOffice !== null &&
			tillReportShowsUnbilled(span, today, false, 1)
	);
	const unbilled = createQuery(() => ({
		...tillUnbilledQuery(deviceOffice?.id ?? '', today),
		enabled: unbilledAsked
	}));
	const unbilledRead = $derived({ data: unbilled.data });
	const unbilledCount = $derived(
		unbilledAsked && tillReportShowsUnbilled(span, today, readOnly, unbilledRead.data?.length ?? 0)
			? (unbilledRead.data?.length ?? 0)
			: 0
	);

	const previous = $derived(tillReportSteps(span.period) ? tillReportStep(span, -1, today) : null);
	const next = $derived(tillReportSteps(span.period) ? tillReportStep(span, 1, today) : null);

	return {
		get view() {
			return view;
		},
		/** The server's period (`null` until it is read). */
		get report() {
			return read.data ?? null;
		},
		get span() {
			return span;
		},
		get today() {
			return today;
		},
		get readOnly() {
			return readOnly;
		},
		/** The ended licence's last day (`null` none). */
		get endsAt() {
			return standing?.till.endsAt ?? null;
		},
		/** The doctor's offices with a till (`null` on their way); «Ιατρείο» and «Ιατρεία» with more than one. */
		get offices() {
			return offices;
		},
		get many() {
			return many;
		},
		/** The office the report keeps (`null` every office). */
		get office() {
			return chosen;
		},
		get table() {
			return table;
		},
		get allItems() {
			return allItems;
		},
		get unbilled() {
			return unbilledCount;
		},
		/** The period before / after (`null` none: no arrows, or the one of today). */
		get previous() {
			return previous;
		},
		get next() {
			return next;
		},
		get sheet() {
			return sheet;
		},
		get draft() {
			return draft;
		},
		get draftFailed() {
			return draftFailed;
		},
		/** 🔴 D-W64-87 (`docs.js` `z-rp`): a ready period from today's; the table and «Όλα τα είδη» close. */
		choose(period: TillReportPeriod) {
			if (period === span.period) return;
			span = tillReportSpanOf(period, today);
			table = false;
			allItems = false;
		},
		/** «‹ ›» (`docs.js` `z-roff`). */
		step(direction: -1 | 1) {
			const target = direction < 0 ? previous : next;
			if (target) span = target;
		},
		/** 🔴 D-W64-88: «Ιατρείο» — one office, or every office (`null`). */
		pickOffice(id: string | null) {
			officeId = id;
		},
		toggleTable() {
			table = !table;
		},
		toggleItems() {
			allItems = !allItems;
		},
		/** «Αλλαγή» (`docs.js` `z-rsheet`): the window of the period, its fields from what shows. */
		openSheet() {
			if (span.period === 'months') {
				sheet = 'months';
				draft = { from: span.from.slice(0, 7), to: span.to.slice(0, 7) };
			} else if (span.period === 'range') {
				sheet = 'range';
				draft = { from: span.from, to: span.to };
			} else return;
			draftFailed = false;
		},
		setDraft(field: 'from' | 'to', value: string) {
			draft = { ...draft, [field]: value };
			draftFailed = false;
		},
		closeSheet() {
			sheet = null;
			draftFailed = false;
		},
		/**
		 * «Εφαρμογή» (`docs.js` `z-rsgo`): «έως» before «από» says so and stays open; the days never past today nor before
		 * the server's ten years (D-W64-82).
		 */
		applySheet() {
			const earliest = tillReportEarliestDay(today);
			const from = sheet === 'range' && draft.from && draft.from < earliest ? earliest : draft.from;
			const to = sheet === 'range' && draft.to > today ? today : draft.to;
			const picked =
				sheet === 'months'
					? tillReportMonthsSpan(draft.from, draft.to)
					: sheet === 'range'
						? tillReportRangeSpan(from, to)
						: null;
			if (!picked) {
				draftFailed = true;
				return;
			}
			span = picked;
			sheet = null;
			draftFailed = false;
		},
		/** A read that got no answer, asked again (the page's «Δοκιμάστε ξανά»). */
		retry() {
			void report.refetch();
		},
		/** 🔴 D-W64-88: «Εκτύπωση» — the browser's own print; the paper is the page's print sheet (`layout.css`). */
		print() {
			window.print();
		}
	};
}

export type TillReports = ReturnType<typeof useTillReports>;
