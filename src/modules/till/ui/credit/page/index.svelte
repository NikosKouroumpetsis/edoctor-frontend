<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { breakpoints } from '$shared/design/tokens';
	import { SplitView } from '$shared/ui/templates/split-view';
	import { TillDocumentFrame, TillDocumentList } from '$modules/till/ui/document';
	import View from '../components/view.svelte';
	import type { TillCreditProps } from '../types';

	let { locale, documentId, links, offices }: TillCreditProps = $props();

	// 🔴 D-W64-38: from 1128 the list of 130 beside 132 — never read below it (the page alone).
	const wide = new MediaQuery(`(min-width: ${breakpoints.laptop}px)`, false);
</script>

<!-- 🔴 Wave 6.4 · screen 132 «Πιστωτικό» (D-W64-38; `132-credit/shots/w-1440.png`, `w-1920.png`, `w-768.png`): from 1128
     96's pills in the middle under the bar (w64-w3e F6, where 130 has them), under them the list of 130 at the left — the
     credited document's row ringed — and 132 at the right with «Επιστροφή» beside it, each scrolling on its own (131's
     `SplitView`); below 1128 the page alone with «‹» and, below 744, 112's bar. The address says which document: another
     one starts over (its own reads, its own way). -->
<TillDocumentFrame {locale} till={links.till}>
	<SplitView
		list={column}
		widths="wide"
		from="laptop"
		open
		data-testid="till-credit-split"
		class="laptop:min-h-0 laptop:flex-1"
	>
		{#key documentId}
			<View {locale} {documentId} {links} />
		{/key}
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
