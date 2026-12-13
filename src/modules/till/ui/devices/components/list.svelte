<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { TillDevicesModel } from '$modules/till/lib/devices';
	import Row from './row.svelte';

	let {
		locale,
		meTitle,
		model,
		meHref,
		hrefOf
	}: {
		locale: SupportedLocale;
		/** «Αυτός ο υπολογιστής», or «Αυτός ο browser» on a phone or a tablet (U-301.1). */
		meTitle: string;
		model: TillDevicesModel;
		/** 🔴 D-W63-25: this browser's page (125, here or where it issues receipts); none before it joins. */
		meHref?: string;
		/** 🔴 D-W63-25: another device's page (125). */
		hrefOf: (stationId: string | null) => string | undefined;
	} = $props();

	const options = $derived({ locale });
	const headingClass = 'text-body-lg font-semibold text-foreground';
</script>

<!-- 🔴 D-W63-13 (`print.js` `devicesBody` `mine`, `othersHtml`, `.w-sechead .a-h3`, `.k-icnt`): the two sections of the page —
     this computer first, alone; then «Άλλες συσκευές {ν}» in the server's order (the most recent use first), or the words of
     none. -->
<section data-testid="till-devices-me" data-elsewhere={model.elsewhere || undefined} class="mt-5">
	<h3 class={headingClass}>{meTitle}</h3>
	<ul data-testid="till-devices-me-list" class="mt-1">
		<Row row={model.me} href={meHref} testId="till-devices-me-row" />
	</ul>
</section>

<section data-testid="till-devices-others" class="mt-6">
	<h3 class={headingClass}>
		{m.till_devices_others({}, options)}
		<span data-slot="till-devices-count" class="ms-1 font-normal text-muted-foreground"
			>{model.others.length}</span
		>
	</h3>
	{#if model.others.length > 0}
		<ul data-testid="till-devices-others-list" class="mt-1">
			{#each model.others as row (row.id)}
				<Row {row} href={hrefOf(row.id)} testId="till-devices-row" />
			{/each}
		</ul>
	{:else}
		<p data-testid="till-devices-none" class="mt-2 text-body-md text-muted-foreground">
			{model.empty}
		</p>
	{/if}
</section>
