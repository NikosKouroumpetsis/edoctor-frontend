<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import type { DoctorWorkArea } from '../types';

	let {
		locale,
		name,
		cardHref,
		areas = []
	}: {
		locale: SupportedLocale;
		/** The doctor's, as the card says it; `null` while it is read. */
		name: string | null;
		cardHref: string;
		areas?: readonly DoctorWorkArea[];
	} = $props();

	const options = $derived({ locale });
	// The team's tabs in the frame's bar, one step under them (`ui/frame/components/nav.svelte`).
	const areaClass =
		'relative inline-flex min-h-touch min-w-touch items-center justify-center rounded-md px-2 text-body-sm font-medium text-foreground/80 outline-none focus-visible:ring-3 focus-visible:ring-ring/50';
	const currentClass =
		'font-semibold text-foreground after:absolute after:inset-x-2 after:bottom-1.5 after:h-0.5 after:rounded-full after:bg-foreground';
</script>

<!-- Wave 7.2 · screens 150, 151 (`api-contract.md` §Η.4): the bar that stays over a doctor's own pages while the team works on
     them — whose they are, and the way back to the card. From 744 one line of the site bar's height, right under it. -->
<div
	role="region"
	aria-label={m.backoffice_setup_bar_label({}, options)}
	data-testid="doctor-work-bar"
	class="sticky top-0 z-40 border-b border-line bg-muted tablet:top-bar-top"
>
	<div
		class="mx-auto flex w-full max-w-wide flex-row flex-wrap items-center gap-x-4 px-gutter-sm py-1 tablet:h-bar-top tablet:flex-nowrap tablet:px-6 tablet:py-0 laptop:px-pane-inset"
	>
		<p
			data-testid="doctor-work-name"
			class="min-w-0 flex-1 truncate text-body-md font-semibold text-foreground"
		>
			{#if name}
				{m.backoffice_setup_bar({ name }, options)}
			{:else}
				<Skeleton class="h-control-xs w-2/3 rounded-sm" />
			{/if}
		</p>
		{#if areas.length > 0}
			<nav
				aria-label={m.backoffice_setup_areas({}, options)}
				class="order-last flex w-full flex-row items-center gap-2 tablet:order-none tablet:w-auto"
			>
				{#each areas as area (area.key)}
					<!-- The address, already resolved in the page's language. -->
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						href={area.href}
						aria-current={area.current ? 'page' : undefined}
						data-testid={`doctor-work-area-${area.key}`}
						class={cn(areaClass, area.current && currentClass)}
					>
						{area.label}
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{/each}
			</nav>
		{/if}
		<TextButton
			label={m.backoffice_setup_back({}, options)}
			tone="foreground"
			underline
			textClass="text-body-sm underline-offset-3"
			href={cardHref}
			data-testid="doctor-work-back"
			class="shrink-0"
		/>
	</div>
</div>
