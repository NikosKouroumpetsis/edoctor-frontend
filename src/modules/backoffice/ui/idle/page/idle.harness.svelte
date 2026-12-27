<script lang="ts">
	import IdleGuard from './index.svelte';
	import type { IdleGuardProps } from '../types';

	let { tabs = 1, ...props }: IdleGuardProps & { tabs?: number } = $props();
</script>

<!-- Tests only: the idle guard of one tab, or of more than one over the same storage. -->
{#each Array.from({ length: tabs }, (_, index) => index) as tab (tab)}
	<IdleGuard {...props} />
{/each}
