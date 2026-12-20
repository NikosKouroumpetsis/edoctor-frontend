<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { TILL_HOME_ATTENTION_CARDS } from '$modules/till/config';
	import {
		tillAttentionAllText,
		tillAttentionEntries,
		tillAttentionHomeEntries
	} from '$modules/till/lib/attention';
	import Entry from '../components/entry.svelte';
	import { useTillAttentionActions } from '../hooks';
	import type { TillAttentionSectionProps } from '../types';

	let { locale, links, attention, readOnly, many, now }: TillAttentionSectionProps = $props();

	const options = $derived({ locale });
	const entries = $derived(tillAttentionHomeEntries(tillAttentionEntries(attention, readOnly)));
	// 🔴 D-W64-68: the number beside the title is the server's count of everything that waits.
	const total = $derived(attention?.total ?? 0);
	const context = $derived({ now, many, locale });
	const actions = useTillAttentionActions({ locale: () => locale, links: () => links });

	// 🔴 D-W64-6A: «Όλα τα «Θέλουν προσοχή»» opens 135 one step on — its «‹» comes back here (a new tab keeps the link).
	const steps = useHistorySteps('tillAttention');
	function openAll(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.open(links.attention, 1);
	}
</script>

<!-- 🔴 D-W61-B6 · D-W64-68 (`till.js` `sec('Θέλουν προσοχή')`, `135-attention/shots/w-1440-96.png`): 96's section «Θέλουν
     προσοχή» — its title with the server's count in a chip, the first two cards of 135 (the provider's block first, D-W64-63;
     a refused one's reason in plain words), and «Όλα τα «Θέλουν προσοχή» ({ν})» under them when more wait (`till.js`
     `.t-all`, underlined). Every office (D-W64-62); an ended licence sees it too, with D-W64-67's buttons. -->
{#if entries.length > 0}
	<section
		aria-labelledby="till-home-attention-title"
		data-testid="till-home-attention"
		class="mt-6"
	>
		<div class="flex flex-row items-center gap-2">
			<h2 id="till-home-attention-title" class="text-title-sm font-semibold text-foreground">
				{m.till_home_attention({}, options)}
			</h2>
			<span
				data-testid="till-home-attention-count"
				class="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-chip px-2 text-label-lg text-foreground"
				>{total}</span
			>
		</div>
		<ul class="mt-3 grid grid-cols-1 gap-3">
			{#each entries as entry (entry.key)}
				<Entry
					{entry}
					provider={attention?.provider ?? null}
					{context}
					place="home"
					{links}
					{actions}
					{locale}
					testIdPrefix="till-home-attention"
				/>
			{/each}
		</ul>
		{#if total > TILL_HOME_ATTENTION_CARDS}
			<div class="mt-2 flex flex-row justify-center">
				<!-- The screen's address, already resolved (a module knows no route). -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href={links.attention}
					data-testid="till-home-attention-all"
					class="inline-flex min-h-touch min-w-touch items-center justify-center rounded-md px-4.5 text-body-md font-semibold text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
					onclick={openAll}
				>
					{tillAttentionAllText(total, locale)}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
		{/if}
	</section>
{/if}
