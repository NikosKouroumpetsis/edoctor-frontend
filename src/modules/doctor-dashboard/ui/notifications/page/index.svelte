<script lang="ts">
	import History from '../components/history.svelte';
	import Hub from '../components/hub.svelte';
	import type { DoctorNotificationsProps } from '../types';

	let { locale, page, links, yours, tillOnly = false }: DoctorNotificationsProps = $props();
</script>

<!-- 🔴 Wave 5.3 · screen 93 «Ειδοποιήσεις και SMS» (U-239, D-W53-104): the page, or «Ιστορικό SMS» its address names, each
     with its own reads — the page the switches and the account, the history its pages and the packages. 🔴 D-W64-77: the
     till's licence alone has the page without its SMS. -->
{#if page === 'history'}
	<History {locale} {links} />
{:else}
	<Hub {locale} {links} {yours} {tillOnly} />
{/if}
