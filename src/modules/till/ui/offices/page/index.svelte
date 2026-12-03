<script lang="ts">
	import List from '../components/list.svelte';
	import Office from '../components/office.svelte';
	import { useTillOffices } from '../hooks';
	import type { TillOfficesProps } from '../types';

	let {
		locale,
		officeId,
		places,
		placesFailed,
		onRetryPlaces,
		phone,
		tillOnly,
		readOnly,
		links,
		card,
		note,
		onWrite
	}: TillOfficesProps = $props();

	const offices = useTillOffices({
		locale: () => locale,
		officeId: () => officeId,
		places: () => places,
		placesFailed: () => placesFailed,
		readOnly: () => readOnly,
		links: () => links,
		onRetryPlaces: () => onRetryPlaces(),
		onWrite: () => onWrite?.()
	});
</script>

<!-- 🔴 Wave 6.1 · screen 100 «Έδρα και ιατρεία» (U-248.3, U-250, U-255; D-W61-38 … 3F; `review/wave6/till.js` `ofcBody`): the
     second section of «Ρυθμίσεις ταμείου». Two offices or more ⇒ the list of screen 86's cards, each opening its office's
     page; ONE office ⇒ its page at once, no list (D-W61-39). Every office's page is keyed by its office: what is typed in
     one never shows in another. -->
{#if offices.view === 'office' && offices.office}
	{#key offices.office.id}
		<Office
			{locale}
			{offices}
			office={offices.office}
			{phone}
			{tillOnly}
			{readOnly}
			{links}
			{note}
		/>
	{/key}
{:else}
	<List {locale} {offices} {tillOnly} {readOnly} {links} {card} {note} />
{/if}
