<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { ChipGroup } from '$shared/ui/molecules/chip-group';
	import { Button } from '$shared/ui/primitives/button';
	import { Chip } from '$shared/ui/primitives/chip';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { tillExportAddressOfReport } from '$modules/till/lib/export';
	import { tillLicenceNote } from '$modules/till/lib/licence';
	import {
		TILL_REPORT_PERIODS,
		tillReportAppointments,
		tillReportBars,
		tillReportBest,
		tillReportItems,
		tillReportLabel,
		tillReportOffices,
		tillReportPeriodLabel,
		tillReportSteps,
		tillReportTotal,
		tillReportVat,
		tillReportWays
	} from '$modules/till/lib/reports';
	import Chart from '../components/chart.svelte';
	import Meter from '../components/meter.svelte';
	import Office from '../components/office.svelte';
	import Print from '../components/print.svelte';
	import Sheets from '../components/sheets.svelte';
	import { useTillReports } from '../hooks';
	import type { TillReportsProps } from '../types';

	let { locale, links, address, places, office }: TillReportsProps = $props();

	const options = $derived({ locale });
	const reports = useTillReports({
		address: () => address,
		places: () => places,
		office: () => office
	});
	const label = $derived(tillReportLabel(reports.span, reports.today, locale));
	// 🔴 D-W64-88 · D-W64-89 (`docs.js` `repPage` `ro`): an ended licence — the report to read and print, the note on top.
	const expired = $derived(
		reports.readOnly ? tillLicenceNote(reports.endsAt, locale, 'reports') : null
	);
	const report = $derived(reports.report);
	const total = $derived(
		report ? tillReportTotal(report, reports.span, reports.today, locale) : null
	);
	const bars = $derived(report ? tillReportBars(report, reports.span, reports.today, locale) : []);
	// 🔴 D-W64-87: no chart for one day («Σήμερα»): the breakdowns stay.
	const charted = $derived(bars.length > 1);
	const unitTitle = $derived(
		report && charted
			? report.unit === 'day'
				? m.till_reports_by_day({}, options)
				: m.till_reports_by_month({}, options)
			: null
	);
	const best = $derived(report && charted ? tillReportBest(bars, report.unit, locale) : null);
	const ways = $derived(report ? tillReportWays(report, locale) : []);
	const vat = $derived(report ? tillReportVat(report, locale) : []);
	const items = $derived(
		report ? tillReportItems(report, reports.allItems, locale) : { rows: [], more: null, total: 0 }
	);
	const printItems = $derived(
		report ? tillReportItems(report, true, locale) : { rows: [], more: null, total: 0 }
	);
	// 🔴 D-W64-88: «Ιατρεία» only with more than one office and «Όλα τα ιατρεία».
	const officeRows = $derived(
		report && reports.many && reports.office === null && reports.offices
			? tillReportOffices(report, reports.offices, locale)
			: null
	);
	// 🔴 D-W64-89: «Από ραντεβού» only when the server gives it (both licences, D-W64-K1).
	const appointments = $derived(report ? tillReportAppointments(report, locale) : null);
	const officeName = $derived(
		reports.office
			? (reports.offices?.find((entry) => entry.id === reports.office)?.title ?? null)
			: null
	);
	const steppable = $derived(tillReportSteps(reports.span.period));

	// 🔴 D-W64-86 (D-W64-6A's way): «‹» goes back the step it came from (96, or 96's «Παραστατικά»), else to 96 in place.
	const steps = useHistorySteps('tillReports');
	function onBack(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(links.till);
	}
	// 🔴 D-W64-88 · D-W64-96: «Εξαγωγή για τον λογιστή» opens 138 one step on (its «‹» comes back here) — on the month 137
	// shows, else on the previous whole month, with the office 137 keeps.
	const exportSteps = useHistorySteps('tillExport');
	const exportHref = $derived(
		links.export(tillExportAddressOfReport(reports.span, reports.today, reports.office))
	);
	function onExport(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		exportSteps.open(exportHref, 1);
	}
	const allClass =
		'inline-flex min-h-touch min-w-touch items-center justify-center rounded-md px-4.5 text-body-md font-semibold text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50';
</script>

<svelte:head>
	<title>{m.till_reports_title({}, options)} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet section(title: string, testId: string, body: Snippet)}
	<section data-testid={testId} class="mt-section">
		<h2 class="text-title-sm font-semibold text-foreground">{title}</h2>
		{@render body()}
	</section>
{/snippet}

<!-- 🔴 Wave 6.4 · screen 137 «Αναφορές» (D-W64-81 … 89; `review/wave6/docs.js` `repPage`, `docs.css` `.z-r*` / `.z-m*`,
     `137-reports/shots/w-1440-full.png`, `w-768.png`, `w-1920.png`, `w-mweb.png`, `m-*.png`): «‹», «Αναφορές», an ended
     licence's note, the six periods as chips, «Ιατρείο» with more than one office, «‹ {περίοδος} ›» (or the period with
     «Αλλαγή»), then «Εισπράξεις» with its line and its comparison, ONE chart (or its table) and the breakdowns: payment
     methods, VAT, items, offices, appointments; «Εκτύπωση» at the end (the web's alone). 96's one column (720 from 744;
     below it the application's, the capsule under it, U-81.2); from 1128 the total on the left and the chart on the right,
     the breakdowns in two columns (1120). Reads only. -->
<main
	data-testid="till-reports"
	data-view={reports.view}
	data-period={reports.span.period}
	aria-busy={reports.view === 'loading' || undefined}
	class="mx-auto flex w-full max-w-content flex-col px-gutter-sm pt-2 pb-section tablet:max-w-document-wide laptop:max-w-listing"
>
	<IconButton
		icon="chevron-back"
		appearance="tint"
		surface="soft"
		size="sm"
		iconSize="md"
		aria-label={m.payments_sale_run_back_to_till({}, options)}
		href={links.till}
		onclick={onBack}
		data-testid="till-reports-back"
		class="self-start"
	/>
	<h1 data-testid="till-reports-title" class="mt-3 text-heading-lg text-foreground">
		{m.till_reports_title({}, options)}
	</h1>
	{#if expired}
		<NoticeCard
			tone="warm"
			title={expired.title}
			lines={expired.lines}
			testId="till-reports-expired"
			class="mt-4"
		/>
	{/if}

	<!-- 🔴 D-W64-87 (`docs.js` `.z-rchips`): the six periods, ONE chosen (filled dark, screen 50's chip), wrapping. -->
	<ChipGroup type="single" aria-label={m.till_reports_period({}, options)} class="mt-4">
		{#each TILL_REPORT_PERIODS as period (period)}
			<Chip
				label={tillReportPeriodLabel(period, locale)}
				selected={reports.span.period === period}
				variant="contrast"
				size="tab"
				hover={false}
				onclick={() => reports.choose(period)}
				data-testid={`till-reports-period-${period}`}
			/>
		{/each}
	</ChipGroup>
	{#if reports.many && reports.offices}
		<Office
			offices={reports.offices}
			chosen={reports.office}
			{locale}
			onPick={(id) => reports.pickOffice(id)}
		/>
	{/if}

	<!-- 🔴 D-W64-87 (`docs.js` `.z-rnav`): «‹ ›» around the period's name, «›» off on today's; «Αλλαγή» for the two others. -->
	<div data-testid="till-reports-nav" class="mt-3 flex flex-row items-center justify-between gap-2">
		{#if steppable}
			<IconButton
				icon="chevron-back"
				appearance="outline"
				size="sm"
				iconSize="md"
				aria-label={m.till_reports_previous({}, options)}
				disabled={reports.previous === null}
				onclick={() => reports.step(-1)}
				data-testid="till-reports-prev"
			/>
		{/if}
		<p
			data-testid="till-reports-label"
			class="min-w-0 flex-1 text-center text-body-md font-semibold text-foreground"
		>
			{label.text}
		</p>
		{#if steppable}
			<IconButton
				icon="chevron-forward"
				appearance="outline"
				size="sm"
				iconSize="md"
				aria-label={m.till_reports_next({}, options)}
				disabled={reports.next === null}
				onclick={() => reports.step(1)}
				data-testid="till-reports-next"
			/>
		{:else}
			<Button
				tone="outline"
				hover={false}
				label={m.till_reports_change({}, options)}
				textClass="text-body-md"
				aria-haspopup="dialog"
				onclick={() => reports.openSheet()}
				data-testid="till-reports-change"
			/>
		{/if}
	</div>

	{#if reports.view === 'failed'}
		<!-- 🔴 D-W64-88: never «0,00 €» for what we do not know. -->
		<EmptyState
			titleAs="h2"
			title={m.till_reports_error_title({}, options)}
			description={m.till_reports_error_body({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onActionPress={() => reports.retry()}
			testId="till-reports-error"
			actionTestId="till-reports-retry"
			class="pt-section"
		/>
	{:else if reports.view === 'loading'}
		<!-- The wait has no amount (D-W64-88): the shapes of the total and of the chart. -->
		<div data-testid="till-reports-loading" aria-hidden="true" class="mt-5 grid gap-4">
			<Skeleton class="h-4 w-1/4 rounded-md" />
			<Skeleton class="h-control-md w-1/2 rounded-md" />
			<Skeleton class="h-placeholder-xl w-full rounded-lg" />
		</div>
	{:else if reports.view === 'empty'}
		<EmptyState
			titleAs="h2"
			title={m.till_reports_empty_title({}, options)}
			description={m.till_reports_empty_body({ period: label.span }, options)}
			testId="till-reports-empty"
			class="pt-section"
		/>
	{:else if report && total}
		<div class="laptop:grid laptop:grid-cols-[2fr_5fr] laptop:items-start laptop:gap-x-section-lg">
			<!-- 🔴 D-W64-88 (`docs.js` `.z-rtot`): «Εισπράξεις», the figure (40/600), its line and the comparison. -->
			<section data-testid="till-reports-total" class="mt-5">
				<p class="text-body-sm text-muted-foreground">{m.till_reports_collected({}, options)}</p>
				<p
					data-testid="till-reports-total-amount"
					class="text-display-md font-semibold text-foreground tabular-nums"
				>
					{total.amount}
				</p>
				<p data-testid="till-reports-total-line" class="mt-0.5 text-body-sm text-foreground">
					{total.line}
				</p>
				{#if total.compare}
					<p
						data-testid="till-reports-compare"
						class="mt-1 text-label-lg font-normal text-muted-foreground"
					>
						{total.compare}
					</p>
				{/if}
			</section>
			{#if charted && unitTitle}
				<section data-testid="till-reports-chart-card" class="mt-section laptop:mt-5">
					<div class="flex flex-row items-center justify-between gap-3">
						<h2 class="text-title-sm font-semibold text-foreground">{unitTitle}</h2>
						<button
							type="button"
							data-testid="till-reports-table-toggle"
							aria-pressed={reports.table}
							class="inline-flex min-h-touch min-w-touch items-center justify-end rounded-md text-body-sm font-medium text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
							onclick={() => reports.toggleTable()}
						>
							{reports.table
								? m.till_reports_as_chart({}, options)
								: m.till_reports_as_table({}, options)}
						</button>
					</div>
					{#if reports.table}
						<!-- «Ως πίνακας»: the same units in rows — its name, its receipts, its amount (after today none). -->
						<ul data-testid="till-reports-table" class="mt-2">
							{#each bars.filter((bar) => bar.amountInCents !== null) as bar (bar.key)}
								<li
									data-testid="till-reports-table-row"
									data-key={bar.key}
									class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-t border-line py-2.5 first:border-t-0"
								>
									<span class="min-w-0 text-body-md text-foreground"
										>{bar.title}<small class="block text-label-md font-normal text-muted-foreground"
											>{bar.receipts}</small
										></span
									>
									<b class="text-right text-body-md font-semibold text-foreground tabular-nums"
										>{bar.value}</b
									>
								</li>
							{/each}
						</ul>
					{:else}
						<Chart {bars} unit={report.unit} {locale} />
						{#if best}
							<p
								data-testid="till-reports-best"
								class="mt-2 text-label-lg font-normal text-muted-foreground"
							>
								{best}
							</p>
						{/if}
					{/if}
				</section>
			{/if}
		</div>

		<div class="laptop:grid laptop:grid-cols-2 laptop:gap-x-section-lg">
			{#snippet waysBody()}
				<Meter rows={ways} testId="till-reports-ways-rows" />
			{/snippet}
			{@render section(m.till_reports_ways({}, options), 'till-reports-ways', waysBody)}

			{#snippet vatBody()}
				<ul data-testid="till-reports-vat-rows" class="mt-2">
					{#each vat as row (row.key)}
						<li
							data-testid="till-reports-vat-row"
							data-key={row.key}
							class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-t border-line py-2.5 first:border-t-0"
						>
							<span class="min-w-0 text-body-md text-foreground"
								>{row.title}<small class="block text-label-md font-normal text-muted-foreground"
									>{row.detail}</small
								></span
							>
							<span class="text-right"
								><small class="block text-label-md font-normal text-muted-foreground"
									>{row.numbers}</small
								><b class="block text-body-md font-semibold text-foreground tabular-nums"
									>{row.total}</b
								></span
							>
						</li>
					{/each}
				</ul>
				<p class="mt-2 text-label-lg font-normal text-muted-foreground">
					{m.till_reports_vat_note({}, options)}
				</p>
			{/snippet}
			{@render section(m.till_reports_vat({}, options), 'till-reports-vat', vatBody)}

			{#snippet itemsBody()}
				<Meter rows={items.rows} testId="till-reports-items-rows" />
				{#if items.more}
					<div class="mt-1 flex flex-row justify-center">
						<button
							type="button"
							aria-expanded={reports.allItems}
							data-testid="till-reports-items-all"
							class={allClass}
							onclick={() => reports.toggleItems()}
						>
							{items.more}
						</button>
					</div>
				{/if}
			{/snippet}
			{@render section(m.till_reports_items({}, options), 'till-reports-items', itemsBody)}

			{#if officeRows}
				{#snippet officesBody()}
					<Meter rows={officeRows ?? []} testId="till-reports-offices-rows" />
				{/snippet}
				{@render section(m.till_reports_offices({}, options), 'till-reports-offices', officesBody)}
			{/if}

			{#if appointments}
				{#snippet appointmentsBody()}
					<Meter rows={appointments ?? []} testId="till-reports-appointments-rows" />
					{#if reports.unbilled > 0}
						<!-- 🔴 D-W64-88: 96's number of today, its section of 96 one step on. -->
						<div class="mt-1 flex flex-row justify-center">
							<!-- The screen's address, already resolved (a module knows no route). -->
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a href={links.unbilled} data-testid="till-reports-unbilled" class={allClass}>
								{m.till_reports_unbilled({ count: reports.unbilled }, options)}
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						</div>
					{/if}
				{/snippet}
				{@render section(
					m.till_reports_appointments({}, options),
					'till-reports-appointments',
					appointmentsBody
				)}
			{/if}
		</div>

		<!-- 🔴 D-W64-88 (`docs.js` `repPage` `.z-rfoot`): «Εξαγωγή για τον λογιστή» (rewritten by D-W64-96 with 138: before, it
		     waited for its page, D-W61-08), then «Εκτύπωση» (the web's alone, the browser's print of the sheet below). -->
		<div class="mt-section grid grid-cols-1 gap-3 tablet:grid-cols-2 laptop:max-w-form">
			<Button
				tone="outline"
				hover={false}
				label={m.till_reports_export({}, options)}
				textClass="text-body-md"
				class="w-full"
				href={exportHref}
				onclick={onExport}
				data-testid="till-reports-export"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.till_reports_print({}, options)}
				textClass="text-body-md"
				class="w-full"
				onclick={() => reports.print()}
				data-testid="till-reports-print"
			/>
		</div>

		<Print
			{locale}
			period={label.text}
			office={officeName}
			{total}
			{bars}
			{unitTitle}
			{ways}
			{vat}
			items={printItems}
			offices={officeRows}
			{appointments}
		/>
	{/if}
</main>

<Sheets {reports} {locale} />
