<script lang="ts">
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { cn } from '$shared/lib/utils';

	let {
		label,
		onclick,
		href,
		must = false,
		testId,
		...rest
	}: {
		label: string;
		onclick?: () => void;
		href?: string;
		must?: boolean;
		testId: string;
	} & Omit<HTMLButtonAttributes, 'onclick' | 'children' | 'class'> = $props();

	const pill = $derived(
		cn(
			'inline-flex h-control-xs items-center rounded-sm px-3 text-label-md font-medium whitespace-nowrap group-focus-visible:ring-3 group-focus-visible:ring-ring/50',
			must ? 'bg-foreground text-background' : 'bg-chip text-foreground'
		)
	);
	const box =
		'group -my-2 inline-flex min-h-touch min-w-touch shrink-0 items-center justify-end outline-none';
</script>

{#if href}
	<!-- The screen's address, already resolved (a module knows no route). -->
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a
		{href}
		aria-label={rest['aria-label']}
		data-testid={testId}
		data-must={must || undefined}
		class={box}><span class={pill}>{label}</span></a
	>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<button type="button" {...rest} {onclick} data-testid={testId} class={box}>
		<span class={pill}>{label}</span>
	</button>
{/if}
