<script lang="ts">
	import { useId } from '$shared/lib/headless';
	import type { BackofficeHomeCard } from '$modules/backoffice/lib/home';
	import DoctorRow from '$modules/backoffice/ui/doctor-row';

	let {
		card,
		allHref,
		hrefOf
	}: {
		card: BackofficeHomeCard;
		/** The doctors' list on the tab this card stands for. */
		allHref: string;
		hrefOf: (doctorId: string) => string;
	} = $props();

	const titleId = useId(undefined, 'backoffice-home-card');
</script>

<!-- One card of «Αρχική» (`prototype/7.1/src/bo.css` `.card`): the 16 corner on a line, what it is with how many wait, the
     first three between thin lines, and the way to the rest only when there are more. -->
<section
	aria-labelledby={titleId}
	data-testid={`backoffice-home-${card.key}`}
	class="rounded-lg border border-line-2 px-5 pt-5 pb-2"
>
	<div class="flex flex-row items-center gap-2.5">
		<h2 id={titleId} class="text-title-sm font-semibold text-foreground">{card.title}</h2>
		<span
			data-testid={`backoffice-home-${card.key}-count`}
			class="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-chip px-2 text-label-lg text-foreground"
			>{card.count}</span
		>
	</div>
	{#if card.rows.length > 0}
		<ul aria-labelledby={titleId} class="mt-1 flex flex-col">
			{#each card.rows as row (row.id)}
				<DoctorRow {row} look="card" href={hrefOf(row.id)} />
			{/each}
		</ul>
	{/if}
	{#if card.all}
		<!-- The address, already resolved in the page's language by the screen. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={allHref}
			data-testid={`backoffice-home-${card.key}-all`}
			class="flex min-h-touch w-full items-center border-t border-border text-body-sm font-semibold text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			{card.all}
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}
</section>
