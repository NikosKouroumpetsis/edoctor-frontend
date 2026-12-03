<script lang="ts">
	import Form from '../components/form.svelte';
	import FromServices from '../components/from-services.svelte';
	import Hub from '../components/hub.svelte';
	import type { TillItemsProps } from '../types';

	let { locale, page = null, readOnly, tillOnly, links, note, onWrite }: TillItemsProps = $props();
</script>

<!-- 🔴 Wave 6.1 · «Είδη και τιμές» (screen 104, D-W61-77 … 7E) and the pages under it (screen 105, D-W61-87 … 8C; screen
     106, D-W61-93 … 95): the section itself, «Νέο είδος» (never with an ended licence: the screen sends it back to the
     section, which stands here meanwhile), one item, or «Από τις υπηρεσίες μου» (never with an ended licence or for the
     till's licence alone: the same). Each page is keyed by what it shows: what is typed in one never shows in another,
     and leaving it takes what was typed with it. -->
{#if page === null || (page.kind === 'new' && readOnly) || (page.kind === 'from-services' && (readOnly || tillOnly))}
	<Hub {locale} {readOnly} {tillOnly} {links} {note} {onWrite} />
{:else if page.kind === 'new'}
	{#key 'new'}
		<Form {locale} itemId={null} {readOnly} {tillOnly} {links} {note} {onWrite} />
	{/key}
{:else if page.kind === 'from-services'}
	{#key 'from-services'}
		<FromServices {locale} {readOnly} {tillOnly} {links} {note} {onWrite} />
	{/key}
{:else}
	{#key page.itemId}
		<Form {locale} itemId={page.itemId} {readOnly} {tillOnly} {links} {note} {onWrite} />
	{/key}
{/if}
