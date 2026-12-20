<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Tick } from '$shared/ui/icons/tick';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { RunningLine } from '$shared/ui/primitives/running-line';
	import type { TillSaleRunAction, TillSaleRunPage } from '$modules/till/lib/sale-run';
	import type { TillSaleRunView } from '../hooks';
	import type { TillSaleRunLinks } from '../types';

	let {
		locale,
		view,
		page,
		offline = null,
		busy = false,
		links,
		onCancel,
		onKeepWaiting,
		onRetry,
		onCash
	}: {
		locale: SupportedLocale;
		view: TillSaleRunView;
		page: TillSaleRunPage | null;
		/** «Χωρίς σύνδεση…» after three misses in a row (D-W62-C8), else none. */
		offline?: string | null;
		/** A cancel on its way: its button busy, presses refused. */
		busy?: boolean;
		/** «Πίσω στο ταμείο», «Πίσω στην απόδειξη» (🔴 D-W64-48: the original's 131 for a card refund). */
		links: Pick<TillSaleRunLinks, 'till' | 'cart'>;
		onCancel?: () => void;
		onKeepWaiting?: () => void;
		onRetry?: () => void;
		/** 🔴 D-W64-44 (screen 133): «Μετρητά αντί για κάρτα · {ποσό}». */
		onCash?: () => void;
	} = $props();

	const options = $derived({ locale });

	type RunButton = {
		label: string;
		tone: 'contrast' | 'outline';
		href?: string;
		onPress?: () => void;
		loading?: boolean;
		testId: string;
	};

	/** 🔴 D-W62-C9 · CA (`sale.js` `runPage` `acts`): each button of the page, in the prototype's order. */
	function buttonOf(action: TillSaleRunAction): RunButton {
		switch (action) {
			case 'cancel':
				return {
					label: m.payments_sale_run_cancel({}, options),
					tone: 'outline',
					onPress: onCancel,
					loading: busy,
					testId: 'till-sale-run-cancel'
				};
			case 'other':
				return {
					label: m.payments_sale_run_other_method({}, options),
					tone: 'contrast',
					onPress: onCancel,
					loading: busy,
					testId: 'till-sale-run-other'
				};
			case 'keep-waiting':
				return {
					label: m.payments_sale_run_keep_waiting({}, options),
					tone: 'outline',
					onPress: onKeepWaiting,
					testId: 'till-sale-run-keep-waiting'
				};
			case 'cash':
				return {
					label: m.till_refund_cash({ amount: page?.amount ?? '' }, options),
					tone: 'contrast',
					onPress: onCash,
					loading: busy,
					testId: 'till-sale-run-cash'
				};
			case 'to-till':
				return {
					label: m.payments_sale_run_back_to_till({}, options),
					tone: 'outline',
					href: links.till,
					testId: 'till-sale-run-to-till'
				};
			default:
				return {
					label: m.payments_sale_add_back({}, options),
					tone: 'outline',
					href: links.cart,
					testId: 'till-sale-run-to-cart'
				};
		}
	}

	const buttons = $derived((page?.actions ?? []).map(buttonOf));
</script>

{#snippet noConnection(text: string)}
	<NoticeCard
		tone="neutral"
		role="status"
		title={text}
		testId="till-sale-run-offline"
		class="mt-5"
	/>
{/snippet}

<!-- Screen 113 «Κάρτα σε εξέλιξη» (D-W62-C5 … CC, `sale.js` `runPage`, `sale.css` `.q-run`): ONE column of 560 in the
     middle at every width, no «‹» and no «×» — while it runs the only way out is «Ακύρωση» before anything opened. The
     series and its number, the title and one sentence of the phase, the card (the amount, where, «{ν} είδη · {πελάτης}»,
     the line of the wait, the steps), where «Άκυρο» is, the receipt's line and the buttons; every word a text node. -->
<main
	data-testid="till-sale-run"
	data-view={view}
	data-state={page?.state}
	class="px-gutter-sm pt-5 pb-section tablet:pt-section tablet:pb-section-lg"
>
	<div class="mx-auto w-full max-w-form">
		{#if view === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => onRetry?.()}
				testId="till-sale-run-error"
			/>
		{:else if view === 'loading' || !page}
			{#if offline}{@render noConnection(offline)}{/if}
			<div data-testid="till-sale-run-loading" aria-busy="true" class="mt-5 grid gap-4">
				<Skeleton class="h-placeholder-xl w-full rounded-lg" />
				<Skeleton class="h-control-md w-1/2 rounded-md" />
			</div>
		{:else}
			<p
				data-testid="till-sale-run-eyebrow"
				class="text-label-lg font-semibold text-muted-foreground"
			>
				{page.eyebrow}
				<b data-testid="till-sale-run-number" class="font-bold text-foreground tabular-nums"
					>{page.number}</b
				>
			</p>
			<h1 data-testid="till-sale-run-title" class="mt-1 text-heading-lg text-foreground">
				{page.title}
			</h1>
			{#if page.lead}
				<p data-testid="till-sale-run-lead" class="mt-1 text-body-md text-muted-foreground">
					{page.lead}
				</p>
			{/if}
			<!-- 🔴 D-W62-C6: the phase said politely when it changes — never the count, every second. -->
			<p data-testid="till-sale-run-announce" aria-live="polite" class="sr-only">{page.title}</p>
			{#if offline}{@render noConnection(offline)}{/if}

			<section
				data-testid="till-sale-run-card"
				aria-busy={page.busy}
				class="mt-6 overflow-hidden rounded-xl border border-line"
			>
				<div class="grid gap-0.5 px-5 pt-5 pb-4">
					<b
						data-testid="till-sale-run-amount"
						class="text-display-xs font-semibold text-foreground tabular-nums">{page.amount}</b
					>
					<span data-testid="till-sale-run-where" class="text-body-sm font-medium text-foreground"
						>{page.where}</span
					>
					<span data-testid="till-sale-run-summary" class="text-body-sm text-muted-foreground"
						>{page.summary}</span
					>
				</div>
				<RunningLine state={page.line} class="w-full" testId="till-sale-run-line" />
				{#if page.steps.length > 0}
					<ol
						data-testid="till-sale-run-steps"
						aria-label={page.stepsLabel ?? m.payments_sale_run_steps({}, options)}
						class="px-5 pt-2 pb-3"
					>
						{#each page.steps as step (step.id)}
							<li
								data-testid="till-sale-run-step-{step.id}"
								data-status={step.status}
								aria-current={step.status === 'current' ? 'step' : undefined}
								class={cn(
									'flex min-h-control-md flex-row items-center gap-3 text-body-md',
									step.status === 'next' ? 'text-muted-foreground' : 'text-foreground',
									step.status === 'current' && 'font-semibold'
								)}
							>
								<span
									aria-hidden="true"
									class={cn(
										'grid size-5 shrink-0 place-items-center rounded-full border-2',
										step.status === 'done'
											? 'border-foreground bg-foreground text-background'
											: step.status === 'current'
												? 'border-foreground'
												: 'border-line'
									)}
								>
									{#if step.status === 'done'}
										<Tick strokeWidth={3} class="icon-xs" />
									{:else if step.status === 'current'}
										<span class="size-2 rounded-full bg-foreground"></span>
									{/if}
								</span>
								<span class="min-w-0 flex-1">{step.label}</span>
								{#if step.aside}
									<span
										data-testid="till-sale-run-left"
										class="shrink-0 text-body-sm font-medium text-muted-foreground tabular-nums"
										>{step.aside}</span
									>
								{/if}
							</li>
						{/each}
					</ol>
				{/if}
			</section>

			{#if page.stop}
				<NoticeCard
					tone="neutral"
					title={page.stop.title}
					lines={[page.stop.after]}
					testId="till-sale-run-stop"
					class="mt-4"
				/>
			{/if}
			{#if page.delivery}
				<p data-testid="till-sale-run-delivery" class="mt-4 text-body-sm text-muted-foreground">
					{page.delivery}
				</p>
			{/if}
			{#if buttons.length > 0}
				<div data-testid="till-sale-run-actions" class="mt-6 grid grid-cols-1 gap-3">
					{#each buttons as button (button.testId)}
						<Button
							label={button.label}
							tone={button.tone}
							radius="full"
							hover={false}
							textClass="text-body-lg"
							href={button.href}
							loading={button.loading}
							onclick={() => button.onPress?.()}
							data-testid={button.testId}
							class="w-full"
						/>
					{/each}
				</div>
			{/if}
		{/if}
	</div>
</main>
