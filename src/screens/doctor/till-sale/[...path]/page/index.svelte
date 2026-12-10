<script lang="ts">
	import { online } from 'svelte/reactivity/window';
	import TillSaleDone from '$modules/till/ui/done';
	import TillSaleRun from '$modules/till/ui/run';
	import TillSale from '$modules/till/ui/sale';
	import { useDoctorTillSaleScreen } from '../hooks';
	import type { DoctorTillSaleScreenProps } from '../types';

	let { data }: DoctorTillSaleScreenProps = $props();

	const screen = useDoctorTillSaleScreen(() => data);
	const offline = $derived(online.current === false);
</script>

<!-- 🔴 D-W62-E4: 115 reads its issued document alone — no receipt of a sale, no payment. 🔴 D-W62-C5 · D4: 113 / 114
     read their payment alone — never the receipt's sale (which leaves a receipt no longer open). -->
{#if screen.documentId}
	{#key screen.documentId}
		<TillSaleDone locale={screen.locale} documentId={screen.documentId} links={screen.doneLinks} />
	{/key}
{:else if screen.attemptId}
	{#key screen.attemptId}
		<TillSaleRun
			locale={screen.locale}
			cartId={screen.cartId}
			attemptId={screen.attemptId}
			from={screen.from}
			links={screen.runLinks}
		/>
	{/key}
{:else}
	{#key screen.cartId}
		<TillSale
			locale={screen.locale}
			cartId={screen.cartId}
			links={screen.links}
			places={screen.places}
			{offline}
			page={screen.page === 'run' || screen.page === 'done' ? 'cart' : screen.page}
			tab={screen.tab}
			lineNumber={screen.lineNumber}
			customerTab={screen.customerTab}
			patients={screen.patients}
		/>
	{/key}
{/if}
