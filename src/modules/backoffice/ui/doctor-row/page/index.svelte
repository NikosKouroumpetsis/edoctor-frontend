<script lang="ts">
	import { cn } from '$shared/lib/utils';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { visitInitials } from '$shared/ui/molecules/visit-card';
	import { Avatar, AvatarFallback, AvatarImage } from '$shared/ui/primitives/avatar';
	import type { DoctorRowProps } from '../types';

	let { row, href, selected = false, look = 'list', onOpen }: DoctorRowProps = $props();
</script>

<!-- One doctor (`prototype/7.1/src/bo.css` `.side .row`, `shots/d-team.png`): the photo or the first letters, the name, the
     specialty and the city, and in the text's own colour the one thing that matters now — the list of the doctors and the
     cards of «Αρχική» draw the same row. It is ONE press, a link a new tab keeps. Every word a text node (U-65.6). -->
<li class={cn(look === 'card' && 'border-t border-border first:border-t-0')}>
	<!-- The screen's address, already resolved (a module knows no route). -->
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a
		{href}
		data-testid="doctors-row"
		data-id={row.id}
		data-selected={selected || undefined}
		aria-current={selected ? 'page' : undefined}
		class={cn(
			'group flex min-h-row-lg w-full flex-row items-center gap-3 py-3 outline-none',
			look === 'card' && 'py-2.5',
			selected && 'split:-mx-3 split:w-auto split:rounded-md split:bg-chip split:px-3'
		)}
		onclick={onOpen}
	>
		<Avatar size={look === 'card' ? 'md' : 'lg'} class="shrink-0" aria-hidden="true">
			{#if row.photo}
				<AvatarImage src={row.photo} alt="" loading="lazy" />
			{/if}
			<AvatarFallback
				class={cn('text-body-md text-foreground', look === 'card' && 'text-body-sm font-semibold')}
				>{row.named ? visitInitials(row.name) : '–'}</AvatarFallback
			>
		</Avatar>
		<span
			class="flex min-w-0 flex-1 flex-col gap-0.5 rounded-xs group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
		>
			<span class="text-body-md font-medium wrap-anywhere text-foreground">{row.name}</span>
			{#each row.lines as line, index (index)}
				<span class="text-label-lg font-normal wrap-anywhere text-muted-foreground">{line}</span>
			{/each}
			{#if row.note}
				<span
					data-testid="doctors-row-note"
					class="text-label-lg font-normal wrap-anywhere text-foreground">{row.note}</span
				>
			{/if}
		</span>
		<Ionicon
			name="chevron-forward"
			class="icon-md shrink-0 text-muted-foreground"
			aria-hidden="true"
		/>
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</li>
