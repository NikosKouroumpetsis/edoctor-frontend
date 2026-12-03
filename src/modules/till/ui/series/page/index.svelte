<script lang="ts">
	import Create from '../components/create.svelte';
	import Detail from '../components/detail.svelte';
	import Hub from '../components/hub.svelte';
	import Tax from '../components/tax.svelte';
	import type { TillSeriesProps } from '../types';

	let {
		locale,
		officeId,
		page = null,
		places,
		placesFailed,
		onRetryPlaces,
		readOnly,
		links,
		note,
		onWrite
	}: TillSeriesProps = $props();
</script>

<!-- 🔴 Wave 6.1 · «Σειρές παραστατικών» (screen 102, D-W61-59 … 5F) and the pages under it (screen 103, D-W61-69 … 6H):
     the section itself (its office in the search), «Νέα σειρά» (never with an ended licence: the screen sends it back to
     the section, which stands here meanwhile), one series, or one of its two taxes. Each page is keyed by what it shows:
     what is typed in one never shows in another, and leaving it takes what was typed with it. -->
{#if page === null || (page.kind === 'new' && readOnly)}
	<Hub
		{locale}
		{officeId}
		{places}
		{placesFailed}
		{onRetryPlaces}
		{readOnly}
		{links}
		{note}
		{onWrite}
	/>
{:else if page.kind === 'new'}
	{#key officeId}
		<Create {locale} {officeId} {places} {placesFailed} {onRetryPlaces} {links} {onWrite} />
	{/key}
{:else if page.tax}
	{#key `${page.seriesId}/${page.tax}`}
		<Tax {locale} seriesId={page.seriesId} page={page.tax} {readOnly} {links} {note} {onWrite} />
	{/key}
{:else}
	{#key page.seriesId}
		<Detail {locale} seriesId={page.seriesId} {places} {readOnly} {links} {note} {onWrite} />
	{/key}
{/if}
