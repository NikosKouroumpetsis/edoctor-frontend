<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { breakpoints } from '$shared/design/tokens';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { SplitView } from '$shared/ui/templates/split-view';
	import { returnToTillDocuments } from '$modules/till/ui/documents';
	import Frame from '../components/frame.svelte';
	import List from '../components/list.svelte';
	import Pane from '../components/pane.svelte';
	import type { TillDocumentProps } from '../types';

	let { locale, documentId, links, offices }: TillDocumentProps = $props();

	const client = useQueryClient();
	// 🔴 D-W64-2E: from 1128 the list of 130 beside the document — never read below it (the page alone).
	const wide = new MediaQuery(`(min-width: ${breakpoints.laptop}px)`, false);

	// 🔴 D-W64-2E (73's way, D-W51-73): «‹» goes back the step it came from (the list, 96's latest receipts), else to the
	// list in place; 96 opens «Παραστατικά» with the list as it was. A document not the doctor's leaves the same way.
	const steps = useHistorySteps('tillDocument');
	function toList() {
		returnToTillDocuments(client);
		steps.leave(links.till);
	}
	function onBack(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		toList();
	}
	const back = $derived({ href: links.till, onPress: onBack });

	// What opens on the right starts at its top (from 1128 the column scrolls on its own).
	let paneBox = $state<HTMLDivElement | null>(null);
	$effect(() => {
		void documentId;
		paneBox?.scrollTo?.({ top: 0 });
	});
</script>

<!-- 🔴 Wave 6.4 · screen 131 «Το παραστατικό» (D-W64-2E; `docs.js` `docsTab` / `pane`, `131-doc/shots/w-1440-full.png`,
     `w-768.png`): from 1128 96's pills in the middle under the bar (w64-w3e F6, where 130 has them), under them the list
     of 130 at the left — its search, period and filters as they were, the open row ringed — and the document in the middle
     of the rest, each scrolling on its own (U-215, 67's `SplitView` from 1128); below 1128 the document alone with «‹».
     The address says which document, so a reload, «back» and a copied link agree. -->
<Frame {locale} till={links.till}>
	<SplitView
		list={column}
		widths="wide"
		from="laptop"
		centred
		open
		bind:paneRef={paneBox}
		data-testid="till-document-split"
		class="laptop:min-h-0 laptop:flex-1"
	>
		<Pane {locale} {documentId} {links} {offices} {back} onGone={toList} />
	</SplitView>
</Frame>

{#snippet column()}
	{#if wide.current}
		<List
			{locale}
			{offices}
			documentHref={links.document}
			selected={documentId}
			reportsHref={links.reportsOf}
		/>
	{/if}
{/snippet}
