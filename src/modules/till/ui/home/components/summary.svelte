<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import type { TillDayTakings } from '$modules/till/api/documents';
	import { tillHomeReceiptsText, tillHomeWayLabel } from '$modules/till/lib/home';
	import { tillAmountText } from '$modules/till/lib/items';

	let {
		takings,
		locale,
		reports
	}: {
		takings: TillDayTakings | null;
		locale: SupportedLocale;
		/** 🔴 D-W64-86: «Αναφορές» under the day's takings — 137's address and how it opens (one step on). */
		reports?: { href: string; onOpen: (event: MouseEvent) => void };
	} = $props();

	const options = $derived({ locale });
	const none = $derived(takings !== null && takings.receipts === 0);
</script>

<!-- 🔴 D-W61-B6 · U-183.1 (`till.js` `summary`, `till.css` `.k-sum`): «Εισπράξεις σήμερα» — the server's daily report, not
     statistics: the day's total with its two decimals (D-W61-0A), how many receipts, and each way under a line (the way
     15, its count 13 muted, its amount 600). None today: «0,00 €» and «Δεν έχετε κόψει απόδειξη σήμερα.». Rewritten by
     D-W64-86 (card w64-w8, screen 137; before, D-W61-B9: no «Αναφορές» on the web): «Αναφορές» under the takings, underlined
     (`till.js` `summary` `.more`) — 137 on its month, one step on; with no receipt today too (the month may have some).
     Every word a text node (U-65.6). -->
<div
	data-testid="till-home-takings"
	data-none={none || undefined}
	class="mt-4 rounded-lg border border-line-2 bg-card p-5"
>
	<p class="text-body-sm text-muted-foreground">{m.till_home_collected_today({}, options)}</p>
	{#if takings}
		<p
			data-testid="till-home-takings-total"
			class="mt-0.5 text-display-sm font-semibold text-foreground tabular-nums"
		>
			{tillAmountText(none ? 0 : takings.totalInCents, locale)}
		</p>
		<p data-testid="till-home-takings-count" class="text-body-sm text-muted-foreground">
			{none ? m.till_home_none_today({}, options) : tillHomeReceiptsText(takings.receipts, locale)}
		</p>
		{#if !none && takings.ways.length > 0}
			<ul class="mt-4 grid gap-2.5 border-t border-line pt-3">
				{#each takings.ways as way (way.method)}
					<li
						data-testid={`till-home-way-${way.method}`}
						class="flex flex-row items-baseline justify-between gap-3 text-body-md text-foreground"
					>
						<span class="min-w-0">
							{tillHomeWayLabel(way.method, locale)}
							<span class="ml-1.5 text-label-lg font-normal text-muted-foreground"
								>{way.receipts}</span
							>
						</span>
						<span class="font-semibold whitespace-nowrap tabular-nums"
							>{tillAmountText(way.totalInCents, locale)}</span
						>
					</li>
				{/each}
			</ul>
		{/if}
		{#if reports}
			<!-- The screen's address, already resolved (a module knows no route). -->
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				href={reports.href}
				onclick={reports.onOpen}
				data-testid="till-home-reports"
				class="mt-3 -mb-2 inline-flex min-h-touch min-w-touch items-center rounded-md text-body-sm font-semibold text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				>{m.till_reports_title({}, options)}</a
			>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
	{:else}
		<div aria-hidden="true" class="mt-2 grid gap-2">
			<Skeleton class="h-control-sm w-1/2 rounded-md" />
			<Skeleton class="h-4 w-1/3 rounded-md" />
		</div>
	{/if}
</div>
