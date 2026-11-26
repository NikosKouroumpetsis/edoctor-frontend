<script lang="ts">
	import { Ionicon, type IoniconName } from '$shared/ui/icons/ionicon';

	let {
		glyph,
		label,
		has = null,
		missing = null,
		note = null,
		href,
		testId
	}: {
		/** The row's 24 glyph (`sw.js:925-927`): the shield, the envelope, the document. */
		glyph: IoniconName;
		label: string;
		/** What it holds now (14, muted); `null` nothing. */
		has?: string | null;
		/** What it lacks (14 / 500, the strong colour), with the 8 dot on the glyph; `null` nothing. */
		missing?: string | null;
		/** One more small line of its own, without a dot (14, muted: a new version announced); `null` none. */
		note?: string | null;
		/** The row's page, already resolved in the page's language (a module knows no route). */
		href: string;
		testId: string;
	} = $props();
</script>

<!-- 🔴 D-W53-108 (`64-switch/sw.js:921` `row`, `sw.css` `.w-pfrows`, `94-account/shots/m-hub.png`, `w-hub-1440.png`): one row
     of «Λογαριασμός γιατρού» — the 24 glyph (with the 8 dot when something is missing, `.w-miss`), its name 16, under it
     what it holds (14, muted) and what it lacks (14 / 500, the strong colour); a link with «›» at every width (U-102: its
     page). No colour under the pointer (U-100). Every word a text node (U-65.6). -->
<li data-testid={testId} data-missing={missing ? '' : undefined}>
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a
		{href}
		data-slot="doctor-account-row"
		class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
	>
		<span class="relative grid size-6 shrink-0 place-items-center">
			<Ionicon name={glyph} class="icon-lg" />
			{#if missing}
				<span
					aria-hidden="true"
					data-slot="doctor-account-row-dot"
					class="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-accent"
				></span>
			{/if}
		</span>
		<span class="flex min-w-0 flex-1 flex-col">
			<span data-slot="doctor-account-row-label" class="text-body-lg text-foreground">{label}</span>
			{#if has}
				<span data-slot="doctor-account-row-has" class="text-body-sm text-muted-foreground"
					>{has}</span
				>
			{/if}
			{#if missing}
				<span data-slot="doctor-account-row-missing" class="text-body-sm font-medium text-accent"
					>{missing}</span
				>
			{/if}
			{#if note}
				<span data-slot="doctor-account-row-note" class="text-body-sm text-muted-foreground"
					>{note}</span
				>
			{/if}
		</span>
		<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</li>
