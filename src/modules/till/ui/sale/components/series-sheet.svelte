<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { handleRovingKeydown } from '$shared/lib/headless';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Button } from '$shared/ui/primitives/button';
	import { CodeChip } from '$shared/ui/primitives/code-chip';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { tillSaleSeriesMarkText } from '$modules/till/lib/sale-series';
	import type { TillSaleSeriesSheet } from '../hooks';

	let { sheet, locale }: { sheet: TillSaleSeriesSheet; locale: SupportedLocale } = $props();

	const options = $derived({ locale });

	/** The arrows move between the series that can be chosen; a closed one is passed over. */
	function onkeydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		handleRovingKeydown(event, event.currentTarget, { orientation: 'vertical' });
	}
</script>

{#snippet footer()}
	<Button
		tone="outline"
		hover={false}
		label={m.common_close({}, options)}
		textClass="text-body-lg"
		class="w-full"
		onclick={() => sheet.close()}
		data-testid="till-sale-series-sheet-close-button"
	/>
{/snippet}

<ActionDialog
	bind:open={() => sheet.open, (next) => !next && sheet.close()}
	title={m.payments_sale_series_title({}, options)}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => sheet.close()}
	{footer}
	testId="till-sale-series-sheet"
>
	{#if sheet.view === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => sheet.retry()}
			testId="till-sale-series-sheet-error"
		/>
	{:else if sheet.view === 'loading'}
		<div data-testid="till-sale-series-sheet-loading" aria-busy="true" class="grid gap-3">
			<Skeleton class="h-control-md w-full rounded-md" />
			<Skeleton class="h-placeholder-xl w-full rounded-md" />
		</div>
	{:else}
		<div data-testid="till-sale-series-sheet-body">
			{#if sheet.body}
				<p class="text-body-md text-muted-foreground">{sheet.body}</p>
			{/if}
			{#each sheet.groups as group (group.id)}
				{@const headingId = `till-sale-series-${group.id}`}
				{@const tabStop = (
					group.rows.find((row) => row.chosen && !row.closed) ??
					group.rows.find((row) => !row.closed)
				)?.id}
				<section data-testid={`till-sale-series-sheet-group-${group.id}`} class="mt-5">
					<h3 id={headingId} class="text-body-lg font-semibold text-foreground">{group.title}</h3>
					{#if group.hint}
						<p
							data-testid="till-sale-series-sheet-group-hint"
							class="mt-0.5 text-label-lg font-normal text-muted-foreground"
						>
							{group.hint}
						</p>
					{/if}
					<div
						role="radiogroup"
						aria-labelledby={headingId}
						tabindex={-1}
						{onkeydown}
						class="mt-2 flex flex-col rounded-md border border-line-2 px-4"
					>
						{#each group.rows as row, index (row.id)}
							<button
								type="button"
								role="radio"
								aria-checked={row.chosen}
								disabled={row.closed}
								data-roving-item={row.closed ? undefined : true}
								tabindex={tabStop === row.id ? 0 : -1}
								data-testid={`till-sale-series-sheet-row-${row.id}`}
								data-closed={row.closed || undefined}
								onclick={() => {
									if (!row.closed) void sheet.choose(row.id);
								}}
								class={cn(
									'group flex min-h-control-xl w-full flex-row items-center gap-3 py-2.5 text-start outline-none disabled:cursor-default',
									index > 0 && 'border-t border-border'
								)}
							>
								<CodeChip code={row.code} muted={row.closed} />
								<span class="flex min-w-0 flex-1 flex-col">
									<span
										class={cn(
											'text-body-md break-words',
											row.closed ? 'text-muted-foreground' : 'text-foreground'
										)}>{row.name}</span
									>
									<small
										data-testid={`till-sale-series-sheet-row-${row.id}-line`}
										class="mt-0.5 text-label-lg font-normal text-muted-foreground"
									>
										{#if row.closed}
											{m.payments_sale_series_services_only({}, options)}
										{:else}
											{m.payments_sale_series_will({}, options)}
											<b
												data-testid={`till-sale-series-sheet-row-${row.id}-number`}
												class="text-body-md font-semibold text-foreground tabular-nums"
												>{row.number}</b
											>{tillSaleSeriesMarkText(row.mark, locale)}
										{/if}
									</small>
								</span>
								<span
									aria-hidden="true"
									class={cn(
										'flex size-6 shrink-0 items-center justify-center rounded-full group-focus-visible:ring-3 group-focus-visible:ring-ring/50',
										row.chosen ? 'border-2 border-foreground' : 'border border-muted-foreground',
										row.closed && 'opacity-40'
									)}
								>
									{#if row.chosen}<span class="size-3 rounded-full bg-foreground"></span>{/if}
								</span>
							</button>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{/if}
</ActionDialog>
