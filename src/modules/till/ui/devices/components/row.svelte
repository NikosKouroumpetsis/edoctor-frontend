<script lang="ts">
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import type { TillDeviceRow } from '$modules/till/lib/devices';

	let {
		row,
		href,
		testId
	}: {
		/** The device: its name, where it prints (or the office it issues receipts in) and its second line. */
		row: TillDeviceRow;
		/** 🔴 D-W63-25: its page (screen 125) — the whole row its link, «›» at its end; none: a row that only reads. */
		href?: string;
		testId: string;
	} = $props();
</script>

{#snippet words()}
	<span class="flex min-w-0 flex-1 flex-col">
		<span data-slot="till-devices-row-name" class="text-body-lg break-words text-foreground"
			>{row.name}</span
		>
		<span data-slot="till-devices-row-line" class="text-body-sm break-words text-muted-foreground"
			>{row.line}</span
		>
		{#if row.detail}
			<span
				data-slot="till-devices-row-detail"
				class={[
					'text-label-lg break-words',
					row.detail.danger ? 'font-medium text-danger-text' : 'font-normal text-muted-foreground'
				]}>{row.detail.text}</span
			>
		{/if}
	</span>
{/snippet}

<!-- 🔴 D-W63-12 · D-W63-25 (`print.js` `row`, `.p-rows.w-pfrows .k-irow`, `print.css` `.y-dv .k-irow .lb small.y-seen`,
     `sale.css` `.q-req`; `124-devices/shots/w-*.png`): one device of «Συσκευές και εκτυπωτές» — its name 16, where it prints
     14 (muted), and its second line 13: when it was last used (muted), this browser's name, or a printer that needs a look in
     the error's colour (500). A registered device is the link of its page (125), «›» at its end (121's row); this browser
     before it joins only reads. No colour under the pointer (U-100); every word a text node (U-65.6): a device's and a
     printer's name are text. -->
<li
	data-testid={testId}
	data-station={row.id ?? undefined}
	data-danger={row.detail?.danger || undefined}
>
	{#if href}
		<!-- The page's address, already resolved by the screen in the page's language. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			{href}
			data-slot="till-devices-row"
			class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
		>
			{@render words()}
			<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{:else}
		<div
			data-slot="till-devices-row"
			class="flex min-h-row w-full flex-row items-center gap-3.5 py-2"
		>
			{@render words()}
		</div>
	{/if}
</li>
