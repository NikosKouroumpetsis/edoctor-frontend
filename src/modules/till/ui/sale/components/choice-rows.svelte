<script lang="ts">
	import { handleRovingKeydown } from '$shared/lib/headless';
	import { cn } from '$shared/lib/utils';
	import type { TillSaleChoiceRow } from '$modules/till/lib/sale-customer';

	let {
		label,
		rows,
		disabled = false,
		dense = false,
		onChoose,
		testId,
		rowTestIdPrefix
	}: {
		label: string;
		rows: readonly (TillSaleChoiceRow & { off?: boolean })[];
		disabled?: boolean;
		dense?: boolean;
		onChoose: (id: string) => void;
		testId: string;
		rowTestIdPrefix: string;
	} = $props();

	const tabStop = $derived((rows.find((row) => row.chosen) ?? rows[0])?.id);

	/** 🔴 D-W62-9D (110's precedent): the arrows only move between the rows; a press, Enter or Space chooses — one write. */
	function onkeydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		handleRovingKeydown(event, event.currentTarget, { orientation: 'vertical' });
	}
</script>

<div
	role="radiogroup"
	aria-label={label}
	tabindex={-1}
	{onkeydown}
	data-testid={testId}
	class="flex flex-col rounded-md border border-line-2 px-4"
>
	{#each rows as row, index (row.id)}
		{@const off = disabled || row.off === true}
		<button
			type="button"
			role="radio"
			aria-checked={row.chosen}
			disabled={off}
			data-roving-item={off ? undefined : true}
			tabindex={tabStop === row.id ? 0 : -1}
			data-testid={`${rowTestIdPrefix}-${row.id}`}
			onclick={() => {
				if (!off) onChoose(row.id);
			}}
			class={cn(
				'group flex w-full flex-row items-center gap-3 py-2.5 text-start outline-none disabled:cursor-default',
				dense ? 'min-h-row' : 'min-h-control-xl',
				index > 0 && 'border-t border-border'
			)}
		>
			<span class={cn('flex min-w-0 flex-1 flex-col', disabled && 'opacity-45')}>
				<span
					data-slot="choice-name"
					class={cn(
						'text-body-md font-medium break-words',
						row.off ? 'text-muted-foreground' : 'text-foreground'
					)}>{row.name}</span
				>
				{#if row.line}
					<small
						data-slot="choice-line"
						class="mt-0.5 text-label-lg font-normal break-words text-muted-foreground"
						>{row.line}</small
					>
				{/if}
			</span>
			<span
				aria-hidden="true"
				class={cn(
					'flex size-6 shrink-0 items-center justify-center rounded-full group-focus-visible:ring-3 group-focus-visible:ring-ring/50',
					row.chosen ? 'border-2 border-foreground' : 'border border-muted-foreground',
					off && 'opacity-45'
				)}
			>
				{#if row.chosen}<span class="size-3 rounded-full bg-foreground"></span>{/if}
			</span>
		</button>
	{/each}
</div>
