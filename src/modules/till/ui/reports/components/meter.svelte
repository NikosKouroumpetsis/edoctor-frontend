<script lang="ts">
	import type { TillReportRow } from '$modules/till/lib/reports';

	let { rows, testId }: { rows: readonly TillReportRow[]; testId: string } = $props();
</script>

<!-- 🔴 D-W64-88 (`docs.js` `meter`, `docs.css` `.z-mlist`): a breakdown in rows between lines — its name (15) with its line
     under it (12, muted), its amount (600) at the end, a thin bar (8) of its share in the words' colour under both. Every
     word a text node (U-65.6). -->
<ul data-testid={testId} class="mt-2">
	{#each rows as row (row.key)}
		<li
			data-testid={`${testId}-row`}
			data-key={row.key}
			class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-t border-line py-2.5 first:border-t-0"
		>
			<span class="min-w-0 text-body-md text-foreground">
				<span data-slot="till-reports-row-label" class="block">{row.label}</span>
				<small
					data-slot="till-reports-row-detail"
					class="block text-label-md font-normal text-muted-foreground">{row.detail}</small
				>
			</span>
			<span
				data-slot="till-reports-row-amount"
				class="text-right text-body-md font-semibold whitespace-nowrap text-foreground tabular-nums"
				>{row.amount}</span
			>
			<span aria-hidden="true" class="col-span-2 block h-2">
				<span
					class="block h-2 rounded-full bg-foreground"
					style:width={`${Math.max(2, Math.round(row.share * 100))}%`}
				></span>
			</span>
		</li>
	{/each}
</ul>
