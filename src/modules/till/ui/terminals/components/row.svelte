<script lang="ts">
	import { Ionicon } from '$shared/ui/icons/ionicon';

	let {
		label,
		line,
		warned = false,
		onPress,
		href,
		disabled = false,
		testId,
		station,
		state
	}: {
		/** The row's name (16): a device's, a terminal's, the IRIS's, «Worldline · για όλα τα ιατρεία». */
		label: string;
		/** What it holds (14, muted). */
		line: string;
		/** What it lacks (`sale.css` `.q-req`): the line in the error's colour. */
		warned?: boolean;
		/** The press that opens its window — the whole row a button with «›»; none: a row that only reads (no «›»). */
		onPress?: () => void;
		/** 🔴 D-W62-38: the page it opens (a WebECR terminal's, screen 122) — the whole row its link, «›» at its end. */
		href?: string;
		/** The window it opens is not there now (the IRIS with nothing to go through, an ended licence). */
		disabled?: boolean;
		testId: string;
		/** A device's server id, for the page's tests and the live check. */
		station?: string;
		/** A WebECR terminal's state (`active` · `waiting` · `off`). */
		state?: string;
	} = $props();
</script>

{#snippet words()}
	<span class="flex min-w-0 flex-1 flex-col">
		<span data-slot="till-terminals-row-label" class="text-body-lg break-words text-foreground"
			>{label}</span
		>
		<span
			data-slot="till-terminals-row-line"
			class={[
				'text-body-sm break-words',
				warned ? 'font-medium text-danger-text' : 'text-muted-foreground'
			]}>{line}</span
		>
	</span>
{/snippet}

<!-- 🔴 D-W62-28 · D-W62-2C (`sale.js` `terminalsBody` `go`, `.p-rows.w-pfrows`, `.k-irow`, `sale.css` `.q-tm .k-irow
     small.q-req`; `121-terminals/shots/w-tm-1440.png`, `w-wl-1440.png`): one row of «Τερματικά καρτών» — its name 16 over
     its line 14 (muted; in the error's colour when something is missing), «›» at its end when it opens a window (the whole
     row its button); 🔴 D-W62-38: a WebECR terminal is the link of its page (screen 122), «›» at its end (the end of
     D-W62-2C). No colour under the pointer (U-100); every word a text node (U-65.6): a device's name, a masked account are
     text. -->
<li
	data-testid={testId}
	data-station={station}
	data-state={state}
	data-warned={warned || undefined}
>
	{#if href}
		<!-- The page's address, already resolved by the screen in the page's language. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			{href}
			data-slot="till-terminals-row"
			class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
		>
			{@render words()}
			<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{:else if onPress}
		<button
			type="button"
			aria-haspopup="dialog"
			{disabled}
			onclick={() => onPress()}
			data-slot="till-terminals-row"
			class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70 disabled:active:opacity-100"
		>
			{@render words()}
			<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
		</button>
	{:else}
		<div
			data-slot="till-terminals-row"
			class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start"
		>
			{@render words()}
		</div>
	{/if}
</li>
