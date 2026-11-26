<script lang="ts">
	import HouseIcon from '~icons/lucide/house';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import type { DoctorOfficeRow } from '$modules/doctor-dashboard/lib/offices';

	let {
		row,
		href = null
	}: {
		row: DoctorOfficeRow;
		/** The row's own page, resolved in the page's language (🔴 D-W53-69: «Ώρες» too, screen 89). */
		href?: string | null;
	} = $props();

	const rowClass = 'flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start';
</script>

<!-- 🔴 D-W53-40 (`64-switch/sw.js` `ooRows`, `87-office/shots/m-hub.png`, `w-hub-1440.png`): one row of «Το ιατρείο» — the
     24 glyph (with the 8 dot when something is missing), its name 16, under it what it holds now (14, muted) and what it
     lacks (14 / 500, pink). A row with a page is a link with «›» at every width (the office stands in the right column
     from 950: its rows open pages, as the prototype's); 🔴 D-W53-69: «Ώρες» opens screen 89, this office's hours. A row
     without a page is words alone. No colour under the pointer (U-100). Every word a text node. -->
{#snippet content()}
	<span class="relative grid size-6 shrink-0 place-items-center">
		{#if row.icon === 'house'}
			<HouseIcon aria-hidden="true" class="icon-lg" />
		{:else}
			<Ionicon name={row.icon} class="icon-lg" />
		{/if}
		{#if row.missing}
			<span
				aria-hidden="true"
				data-slot="doctor-office-row-dot"
				class="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-accent"
			></span>
		{/if}
	</span>
	<span class="flex min-w-0 flex-1 flex-col">
		<span data-slot="doctor-office-row-label" class="text-body-lg text-foreground">{row.label}</span
		>
		{#if row.has}
			<span data-slot="doctor-office-row-has" class="text-body-sm text-muted-foreground"
				>{row.has}</span
			>
		{/if}
		{#if row.missing}
			<span data-slot="doctor-office-row-missing" class="text-body-sm font-medium text-accent"
				>{row.missing}</span
			>
		{/if}
	</span>
	{#if href}
		<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
	{/if}
{/snippet}

<li data-testid={`doctor-office-row-${row.id}`} data-missing={row.missing ? '' : undefined}>
	{#if href}
		<!-- The page's address, already resolved in the page's language (a module knows no route). -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			{href}
			data-slot="doctor-office-row"
			class={[
				rowClass,
				'transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70'
			]}
		>
			{@render content()}
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{:else}
		<div data-slot="doctor-office-row" class={rowClass}>{@render content()}</div>
	{/if}
</li>
