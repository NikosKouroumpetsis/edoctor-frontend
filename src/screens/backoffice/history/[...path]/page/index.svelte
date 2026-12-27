<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import History from '$modules/backoffice/ui/history';
	import { useBackofficeHistoryScreen } from '../hooks';
	import type { BackofficeHistoryScreenProps } from '../types';

	let { data }: BackofficeHistoryScreenProps = $props();

	const screen = useBackofficeHistoryScreen(() => data);
	const options = $derived({ locale: screen.locale });
</script>

<svelte:head>
	<title>{m.backoffice_history_title({}, options)} | {m.brand_name({}, options)}</title>
</svelte:head>

<!-- Wave 7.1 · screen 143 «Ιστορικό» inside the backoffice's frame: the list, and the action the address names beside it
     from 950 (below, in its place). -->
<History locale={screen.locale} address={screen.address} links={screen.links} />
