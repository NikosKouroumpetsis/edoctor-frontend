<script lang="ts">
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import Card from '../components/card.svelte';
	import Choose from '../components/choose.svelte';
	import New from '../components/new.svelte';
	import Step from '../components/step.svelte';
	import type { TillCustomerProps } from '../types';

	let {
		locale,
		page,
		links,
		patients = null,
		linked = null,
		prefill = '',
		memory
	}: TillCustomerProps = $props();

	// 🔴 U-245.7 · D-W62-01: an ended licence of the till reads its businesses and changes nothing.
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);
</script>

<!-- 🔴 Wave 6.2 · screen 119 «Ο πελάτης» (U-288; D-W62-55 … 5F): what the address of a business names — its card, one of its
     two pages of change, «Νέος πελάτης», or (from 1128, nothing chosen) «Διαλέξτε μια επιχείρηση από τη λίστα.». Composed
     by the screen of «Πελατολόγιο» beside the list of 118 (from 1128) or in its place. -->
{#if page.kind === 'card'}
	<Card {locale} traderId={page.traderId} {readOnly} {links} {patients} {linked} {memory} />
{:else if page.kind === 'contact' || page.kind === 'edit'}
	<Step {locale} traderId={page.traderId} step={page.kind} {readOnly} {links} {memory} />
{:else if page.kind === 'new'}
	<New {locale} {readOnly} {links} {prefill} />
{:else}
	<Choose {locale} />
{/if}
