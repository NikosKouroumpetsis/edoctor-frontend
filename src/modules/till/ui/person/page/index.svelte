<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { breakpoints } from '$shared/design/tokens';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { SplitView } from '$shared/ui/templates/split-view';
	import { TillDocumentFrame, TillDocumentPane } from '$modules/till/ui/document';
	import List from '../components/list.svelte';
	import { useTillPerson } from '../hooks';
	import type { TillPersonProps } from '../types';

	let { locale, person, name, documentId, card, links, documentLinks, offices }: TillPersonProps =
		$props();

	// 🔴 D-W64-A8: from 1128 the list beside the document (the first one when the address names none, `docs.js` `toDocs`);
	// below it the list alone, or the document alone with «‹» — then the list is not read.
	const wide = new MediaQuery(`(min-width: ${breakpoints.laptop}px)`, false);
	const read = useTillPerson(
		() => person,
		() => wide.current || documentId === null
	);
	const shownId = $derived(documentId ?? (wide.current ? (read.documents[0]?.id ?? null) : null));

	// 🔴 D-W64-A8: the document's «‹» (below 1128) goes back the step it came from — the list for one, or the card that opened
	// it (73 / 119) — else to the list in place; a document not the doctor's leaves the same way.
	const steps = useHistorySteps('tillPerson');
	function onBack(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(links.list, 1);
	}
	const back = $derived({ href: links.list, onPress: onBack });
	function onGone() {
		if (documentId) steps.leave(links.list, 1);
	}

	// What opens on the right starts at its top (from 1128 the column scrolls on its own).
	let paneBox = $state<HTMLDivElement | null>(null);
	$effect(() => {
		void shownId;
		paneBox?.scrollTo?.({ top: 0 });
	});
</script>

<!-- 🔴 Wave 6.4 · screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση» (D-W64-A8; `docs.js` `docsTab` with `V.who`;
     `139-person/shots/w-1440-who-pt.png`, `w-1440-who-cu.png`, `m-who-pt.png`, `w-768.png`): 96's pills over the page («Παραστατικά»
     chosen; below 1128 too, the list alone under them), the list of 130 for ONE person at the left and its document in the
     middle of the rest from 1128 (U-215, 131's `SplitView`), each scrolling on its own; below 1128 the list alone, or the
     document alone with «‹». The address says who and which document (ids alone), so a reload, «back» and a copied link
     agree. Reads only. -->
<TillDocumentFrame {locale} till={documentLinks.till} pillsBelow={documentId === null}>
	<SplitView
		list={column}
		widths="wide"
		from="laptop"
		centred
		open={documentId !== null}
		solo={shownId === null}
		bind:paneRef={paneBox}
		data-testid="till-person-split"
		class="laptop:min-h-0 laptop:flex-1"
	>
		{#if shownId}
			<TillDocumentPane
				{locale}
				documentId={shownId}
				links={documentLinks}
				{offices}
				{back}
				{onGone}
			/>
		{/if}
	</SplitView>
</TillDocumentFrame>

{#snippet column()}
	<List
		{locale}
		{person}
		{name}
		{card}
		{links}
		{offices}
		{read}
		selected={wide.current ? shownId : null}
		inPlace={wide.current}
	/>
{/snippet}
