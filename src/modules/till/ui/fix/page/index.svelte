<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { breakpoints } from '$shared/design/tokens';
	import { SplitView } from '$shared/ui/templates/split-view';
	import { TillDocumentFrame, TillDocumentList } from '$modules/till/ui/document';
	import NewCustomer from '../components/new.svelte';
	import Other from '../components/other.svelte';
	import View from '../components/view.svelte';
	import { useTillFix } from '../hooks';
	import type { TillFixProps } from '../types';

	let { locale, documentId, step, links, offices }: TillFixProps = $props();

	// 🔴 D-W64-5A: from 1128 the list of 130 beside 134 — never read below it (the page alone).
	const wide = new MediaQuery(`(min-width: ${breakpoints.laptop}px)`, false);
	const fix = useTillFix({
		locale: () => locale,
		documentId: () => documentId,
		step: () => step,
		links: () => links
	});

	// What opens on the right starts at its top (from 1128 the column scrolls on its own).
	let paneBox = $state<HTMLDivElement | null>(null);
	$effect(() => {
		void step;
		paneBox?.scrollTo?.({ top: 0 });
	});
</script>

<!-- 🔴 Wave 6.4 · screen 134 «Διόρθωση απορριφθέντος» (D-W64-5A; `134-fix/shots/w-1440.png`, `w-1920.png`, `w-768.png`,
     `w-mweb.png`): from 1128 96's pills in the middle under the bar (`TillDocumentFrame`, as 131 / 132 / 133), under them the
     list of 130 at the left — the refused document's row ringed — and 134 in the middle of the rest, each scrolling on its
     own; below 1128 the page alone with «‹», the capsule kept. «Άλλος πελάτης» and «Νέος πελάτης με ΑΦΜ» in the same place
     (U-102: pages, never windows). The address says which document and which page. -->
<TillDocumentFrame {locale} till={links.till}>
	<SplitView
		list={column}
		widths="wide"
		from="laptop"
		centred
		open
		bind:paneRef={paneBox}
		data-testid="till-fix-split"
		class="laptop:min-h-0 laptop:flex-1"
	>
		{#if step === 'customer'}
			<Other {locale} {fix} />
		{:else if step === 'new'}
			<NewCustomer {locale} {fix} backHref={links.fix(documentId, 'customer')} />
		{:else}
			<View {locale} {fix} />
		{/if}
	</SplitView>
</TillDocumentFrame>

{#snippet column()}
	{#if wide.current}
		<TillDocumentList
			{locale}
			{offices}
			documentHref={links.document}
			selected={documentId}
			reportsHref={links.reportsOf}
		/>
	{/if}
{/snippet}
