<script lang="ts">
	import Activate from '../components/activate.svelte';
	import Details from '../components/details.svelte';
	import Terminal from '../components/terminal.svelte';
	import type { TillWebEcrProps } from '../types';

	let {
		locale,
		page,
		officeId,
		places,
		placesFailed,
		onRetryPlaces,
		readOnly,
		links,
		note,
		onWrite
	}: TillWebEcrProps = $props();

	// 🔴 D-W62-38 (`sale.js` `E.step2`): the terminal Step 1 just made — its Step 2 says «Βήμα 2 από 2 · …»; in this page's
	// memory only (a reload, «Αργότερα» or the activation forgets it), never in an address or a storage.
	let made = $state<string | null>(null);
</script>

<!-- 🔴 Wave 6.2 · screen 122 «Τερματικό WebECR» (U-292; D-W62-30 … 3A) under «Τερματικά καρτών»: Step 1 «Νέο τερματικό
     WebECR», one terminal's page, its Step 2 «Ενεργοποίηση» and its «Διόρθωση στοιχείων». Each page is keyed by what it
     shows: what is typed in one never shows in another (the code above all, D-W62-39), and leaving it takes what was
     typed with it. -->
{#if page.kind === 'new'}
	{#key `new/${officeId ?? ''}`}
		<Details
			{locale}
			terminalId={null}
			{officeId}
			{places}
			{placesFailed}
			{onRetryPlaces}
			{readOnly}
			{links}
			onMade={(id) => (made = id)}
			{onWrite}
		/>
	{/key}
{:else if page.kind === 'activate'}
	{#key `activate/${page.terminalId}`}
		<Activate
			{locale}
			terminalId={page.terminalId}
			{officeId}
			stepTwo={made === page.terminalId}
			{readOnly}
			{links}
			onLeave={() => (made = null)}
			{onWrite}
		/>
	{/key}
{:else if page.kind === 'correct'}
	{#key `correct/${page.terminalId}`}
		<Details
			{locale}
			terminalId={page.terminalId}
			{officeId}
			{places}
			{placesFailed}
			{onRetryPlaces}
			{readOnly}
			{links}
			{onWrite}
		/>
	{/key}
{:else}
	{#key `terminal/${page.terminalId}`}
		<Terminal
			{locale}
			terminalId={page.terminalId}
			{officeId}
			{places}
			{readOnly}
			{links}
			{note}
			{onWrite}
		/>
	{/key}
{/if}
