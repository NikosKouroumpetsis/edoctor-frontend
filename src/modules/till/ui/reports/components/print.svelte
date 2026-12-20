<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { portal } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type {
		TillReportBar,
		TillReportItems,
		TillReportRow,
		TillReportTotal,
		TillReportVatRow
	} from '$modules/till/lib/reports';
	import Meter from './meter.svelte';

	let {
		locale,
		period,
		office,
		total,
		bars,
		unitTitle,
		ways,
		vat,
		items,
		offices,
		appointments
	}: {
		locale: SupportedLocale;
		period: string;
		/** The office the report keeps (its street), `null` every office. */
		office: string | null;
		total: TillReportTotal;
		bars: readonly TillReportBar[];
		/** «Ανά ημέρα» / «Ανά μήνα» (`null`: one day, no table). */
		unitTitle: string | null;
		ways: readonly TillReportRow[];
		vat: readonly TillReportVatRow[];
		items: TillReportItems;
		offices: readonly TillReportRow[] | null;
		appointments: readonly TillReportRow[] | null;
	} = $props();

	const options = $derived({ locale });
	const rows = $derived(bars.filter((bar) => bar.amountInCents !== null));
</script>

<!-- 🔴 D-W64-88 · D-W62-E9 (`layout.css` `[data-print-sheet]`): the report for the printer ALONE — moved to the page's body,
     never seen on the screen (`hidden print:block`), there while the report shows, so «Εκτύπωση» and the browser's own
     print both give it: no frame, no menu, no button, no window. The total, the units as a TABLE (a chart prints badly)
     and every breakdown, «Όλα τα είδη» whole. Every word a text node (U-65.6). -->
<div
	use:portal
	data-print-sheet=""
	data-testid="till-reports-print-sheet"
	class="hidden text-foreground print:block"
>
	<h1 class="text-heading-lg">{m.till_reports_title({}, options)}</h1>
	<p data-testid="till-reports-print-period" class="mt-1 text-body-md font-semibold">
		{office ? `${period} · ${office}` : period}
	</p>
	<section class="mt-6">
		<p class="text-body-sm text-muted-foreground">{m.till_reports_collected({}, options)}</p>
		<p class="text-display-xs font-semibold tabular-nums">{total.amount}</p>
		<p class="text-body-sm">{total.line}</p>
		{#if total.compare}
			<p class="text-label-lg font-normal text-muted-foreground">{total.compare}</p>
		{/if}
	</section>
	{#if unitTitle}
		<section class="mt-6 break-inside-avoid">
			<h2 class="text-title-sm font-semibold">{unitTitle}</h2>
			<ul data-testid="till-reports-print-table" class="mt-2">
				{#each rows as bar (bar.key)}
					<li
						class="flex flex-row justify-between gap-3 border-t border-line py-1.5 first:border-t-0"
					>
						<span class="text-body-sm"
							>{bar.title}<small class="ml-2 text-label-md font-normal text-muted-foreground"
								>{bar.receipts}</small
							></span
						>
						<b class="text-body-sm font-semibold tabular-nums">{bar.value}</b>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	<section class="mt-6 break-inside-avoid">
		<h2 class="text-title-sm font-semibold">{m.till_reports_ways({}, options)}</h2>
		<Meter rows={ways} testId="till-reports-print-ways" />
	</section>
	<section class="mt-6 break-inside-avoid">
		<h2 class="text-title-sm font-semibold">{m.till_reports_vat({}, options)}</h2>
		<ul class="mt-2">
			{#each vat as row (row.key)}
				<li
					class="flex flex-row justify-between gap-3 border-t border-line py-1.5 first:border-t-0"
				>
					<span class="text-body-sm"
						>{row.title}<small class="block text-label-md font-normal text-muted-foreground"
							>{row.detail}</small
						></span
					>
					<span class="text-right"
						><small class="block text-label-md font-normal text-muted-foreground"
							>{row.numbers}</small
						><b class="text-body-sm font-semibold tabular-nums">{row.total}</b></span
					>
				</li>
			{/each}
		</ul>
		<p class="mt-2 text-label-lg font-normal text-muted-foreground">
			{m.till_reports_vat_note({}, options)}
		</p>
	</section>
	<section class="mt-6">
		<h2 class="text-title-sm font-semibold">{m.till_reports_items({}, options)}</h2>
		<Meter rows={items.rows} testId="till-reports-print-items" />
	</section>
	{#if offices}
		<section class="mt-6 break-inside-avoid">
			<h2 class="text-title-sm font-semibold">{m.till_reports_offices({}, options)}</h2>
			<Meter rows={offices} testId="till-reports-print-offices" />
		</section>
	{/if}
	{#if appointments}
		<section class="mt-6 break-inside-avoid">
			<h2 class="text-title-sm font-semibold">{m.till_reports_appointments({}, options)}</h2>
			<Meter rows={appointments} testId="till-reports-print-appointments" />
		</section>
	{/if}
</div>
