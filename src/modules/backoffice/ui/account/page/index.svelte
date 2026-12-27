<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import Hub from '../components/hub.svelte';
	import Password from '../components/password.svelte';
	import SecondStep from '../components/second-step.svelte';
	import type { StaffAccountProps } from '../types';

	let { locale, address, links, parts }: StaffAccountProps = $props();

	const options = $derived({ locale });
</script>

<svelte:head>
	{#if address.view === 'account'}
		<title>{m.backoffice_account_title({}, options)} | {m.brand_name({}, options)}</title>
	{/if}
</svelte:head>

<!-- Wave 7.1 · screen 144 «Ο λογαριασμός μου»: the page itself, or the one the address names — each starts empty, so what
     was typed in one (a password, a code) is never in another. -->
{#if address.view === 'account'}
	<Hub {locale} {links} />
{:else if address.view === 'password'}
	<Password {locale} backHref={links.account} />
{:else}
	{#key address.view}
		<SecondStep {locale} purpose={address.view} backHref={links.account} {parts} />
	{/key}
{/if}
