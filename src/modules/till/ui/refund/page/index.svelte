<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { breakpoints } from '$shared/design/tokens';
	import { SplitView } from '$shared/ui/templates/split-view';
	import { TillDocumentFrame, TillDocumentList } from '$modules/till/ui/document';
	import View from '../components/view.svelte';
	import type { TillRefundProps } from '../types';

	let { locale, documentId, attemptId, links, offices }: TillRefundProps = $props();

	// 🔴 D-W64-4C: from 1128 the list of 130 beside 133 — never read below it (the page alone).
	const wide = new MediaQuery(`(min-width: ${breakpoints.laptop}px)`, false);
</script>

<!-- 🔴 Wave 6.4 · screen 133 «Επιστροφή σε εξέλιξη» (D-W64-4C · D-W64-48; `133-refund/shots/w-1440.png`, `w-1920.png`,
     `w-768.png`, `w-mweb.png`): from 1128 96's pills in the middle under the bar (`TillDocumentFrame`, as 131 / 132), under
     them the list of 130 at the left — the original's row ringed — and 133 in the middle of the rest, each scrolling on its
     own; below 1128 the page alone, the capsule kept. The address says which refund: another one starts over. -->
<TillDocumentFrame {locale} till={links.till}>
	<SplitView
		list={column}
		widths="wide"
		from="laptop"
		centred
		open
		data-testid="till-refund-split"
		class="laptop:min-h-0 laptop:flex-1"
	>
		{#key attemptId}
			<View {locale} {documentId} {attemptId} {links} />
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
