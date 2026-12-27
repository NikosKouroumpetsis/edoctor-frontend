<script lang="ts">
	import CircleXIcon from '~icons/lucide/circle-x';
	import { Ionicon } from '$shared/ui/icons/ionicon';

	let {
		glyph,
		label,
		lines,
		missing = null,
		href,
		testId
	}: {
		/** The row's 24 glyph (`sw.js` `bkHub`): the shield, the circle with a cross, the clock, the calendar, the mobile. */
		glyph: 'mode' | 'cancellation' | 'notice' | 'horizon' | 'phone';
		label: string;
		/** What the row holds now, each on its own muted line (the value, the offices that differ, the mobile). */
		lines: string[];
		/** What it lacks (14 / 500, pink), with the 8 dot on the glyph; `null` nothing. */
		missing?: string | null;
		/** The row's page, already resolved in the page's language (a module knows no route); `null` only says what it holds. */
		href: string | null;
		testId: string;
	} = $props();
</script>

<!-- 🔴 D-W53-90 (`64-switch/sw.js` `bkHub`, `sw.css` `.w-pfrows`, `91-booking/shots/m-hub.png`, `w-hub-1440.png`): one row of
     «Ρυθμίσεις κρατήσεων» — the 24 glyph (with the 8 dot when something is missing), its name 16, under it what it holds
     (14, muted, a line each) and what it lacks (14 / 500, pink); a link with «›» at every width (U-102: its page). No
     colour under the pointer (U-100). Every word a text node (U-65.6). -->
<li data-testid={testId} data-missing={missing ? '' : undefined}>
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<svelte:element
		this={href ? 'a' : 'div'}
		href={href ?? undefined}
		data-slot="doctor-booking-row"
		class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
	>
		<span class="relative grid size-6 shrink-0 place-items-center">
			{#if glyph === 'cancellation'}
				<CircleXIcon aria-hidden="true" class="icon-lg" />
			{:else}
				<Ionicon
					name={glyph === 'mode'
						? 'shield-checkmark-outline'
						: glyph === 'notice'
							? 'time-outline'
							: glyph === 'horizon'
								? 'calendar-outline'
								: 'phone-portrait-outline'}
					class="icon-lg"
				/>
			{/if}
			{#if missing}
				<span
					aria-hidden="true"
					data-slot="doctor-booking-row-dot"
					class="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-accent"
				></span>
			{/if}
		</span>
		<span class="flex min-w-0 flex-1 flex-col">
			<span data-slot="doctor-booking-row-label" class="text-body-lg text-foreground">{label}</span>
			{#each lines as line, index (index)}
				<span data-slot="doctor-booking-row-line" class="text-body-sm text-muted-foreground"
					>{line}</span
				>
			{/each}
			{#if missing}
				<span data-slot="doctor-booking-row-missing" class="text-body-sm font-medium text-accent"
					>{missing}</span
				>
			{/if}
		</span>
		{#if href}
			<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
		{/if}
	</svelte:element>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</li>
