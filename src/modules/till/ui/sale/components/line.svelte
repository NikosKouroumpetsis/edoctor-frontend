<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { TILL_SALE_AMOUNT_LENGTH } from '$modules/till/config';
	import { tillSaleAmountTyped } from '$modules/till/lib/sale';
	import { TillItemForm } from '$modules/till/ui/items';
	import { useTillSaleLine, type TillSale } from '../hooks';
	import type { TillSaleLinks } from '../types';
	import Quantity from './quantity.svelte';

	let {
		sale,
		locale,
		lineNumber,
		links
	}: { sale: TillSale; locale: SupportedLocale; lineNumber: number; links: TillSaleLinks } =
		$props();

	const options = $derived({ locale });
	const form = useTillSaleLine({
		sale: () => sale,
		locale: () => locale,
		lineNumber: () => lineNumber,
		links: () => links
	});
	const view = $derived(form.view);
	const draft = $derived(form.draft);
	const embed = $derived({
		backHref: links.line(lineNumber),
		onLeave: () => form.leaveLimits(),
		onCreated: () => form.leaveLimits()
	});
	const eyebrow = $derived(m.payments_sale_line_eyebrow({}, options));
	const helpClass = 'text-body-sm text-muted-foreground';
	const rowClass = 'flex flex-row flex-wrap items-center gap-x-1 px-0.5';
	const WAIT_ROWS = [0, 1, 2];

	/** The price field keeps only what the rules take (a letter typed or pasted leaves nothing behind). */
	function keepTyped(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillSaleAmountTyped(event.currentTarget.value, locale);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}
</script>

{#if form.limitsOf}
	<TillItemForm {locale} itemId={form.limitsOf} readOnly={false} tillOnly={form.tillOnly} {embed} />
{:else}
	<StepScreen
		eyebrow={view ? eyebrow : undefined}
		title={form.title ?? eyebrow}
		titleClamp
		subtitle={view?.lead}
		backHref={links.cart}
		onBack={(event) => {
			event.preventDefault();
			form.cancel();
		}}
		backLabel={m.payments_sale_add_back({}, options)}
		backIcon="chevron-back"
		backNarrow
		cancelLabel={m.doctor_photos_cancel({}, options)}
		saveLabel={m.doctor_photos_save({}, options)}
		saveLoading={form.busy}
		bar={form.page === 'ready'}
		onCancel={() => form.cancel()}
		onSave={() => void form.save()}
		testId="till-line"
		backTestId="till-line-back"
		cancelTestId="till-line-cancel"
		saveTestId="till-line-save"
	>
		{#if form.page === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => form.retry()}
				testId="till-line-load-error"
			/>
		{:else if !view || !draft}
			<div data-testid="till-line-loading" aria-busy="true" class="grid gap-3">
				{#each WAIT_ROWS as wait (wait)}
					<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
				{/each}
			</div>
		{:else}
			<div data-testid="till-line-form" data-line={lineNumber}>
				<div
					data-testid="till-line-quantity"
					class="flex flex-row items-center justify-between gap-4 border-y border-line py-4"
				>
					<div class="min-w-0">
						<p class="text-body-lg font-semibold text-foreground">
							{m.till_sale_quantity({}, options)}
						</p>
						{#if view.quantity.hint}
							<p data-testid="till-line-quantity-hint" class="mt-0.5 {helpClass}">
								{view.quantity.hint}
							</p>
						{/if}
					</div>
					<Quantity
						quantity={draft.quantity}
						{locale}
						size="lg"
						floor
						canDecrease={view.quantity.canDecrease && !form.busy}
						canIncrease={view.quantity.canIncrease && !form.busy}
						unit={view.quantity.unit}
						onPress={(delta) => form.step(delta)}
						testId="till-line-step"
					/>
				</div>
				{#if view.quantity.error}
					<p
						role="alert"
						data-testid="till-line-quantity-error"
						class="mt-2 text-label-lg font-medium text-danger-text"
					>
						{view.quantity.error}
					</p>
				{/if}

				<div class="mt-5 flex flex-col gap-1.5">
					<TextField
						label={view.price.label}
						size="lg"
						inputmode="decimal"
						autocomplete="off"
						maxlength={TILL_SALE_AMOUNT_LENGTH}
						error={view.price.error ?? undefined}
						bind:value={() => draft.price, (next: string) => form.typePrice(next)}
						oninput={keepTyped}
						data-testid="till-line-price"
					/>
					<p data-testid="till-line-price-help" class="{rowClass} {helpClass}">
						{view.price.help}
						{#if view.price.reset}
							<TextButton
								label={m.payments_sale_line_reset({}, options)}
								tone="foreground"
								underline
								textClass="text-body-sm underline-offset-3"
								onclick={() => form.reset()}
								data-testid="till-line-reset"
							/>
						{/if}
					</p>
					{#if view.price.limits}
						<p data-testid="till-line-limits" class="{rowClass} {helpClass}">
							{view.price.limits}
							<TextButton
								label={m.payments_sale_line_limits_change({}, options)}
								tone="foreground"
								underline
								textClass="text-body-sm underline-offset-3"
								disabled={form.busy}
								onclick={() => form.openLimits()}
								data-testid="till-line-limits-change"
							/>
						</p>
					{/if}
				</div>

				<div data-testid="till-line-total" class="mt-6 border-t border-line pt-4">
					<div class="flex flex-row items-baseline justify-between gap-3">
						<span class="text-body-lg font-semibold text-foreground">
							{m.payments_sale_line_total({}, options)}
						</span>
						<b
							data-testid="till-line-total-amount"
							class="text-heading-sm font-semibold whitespace-nowrap text-foreground tabular-nums"
							>{view.total.amount}</b
						>
					</div>
					<p data-testid="till-line-total-line" class="mt-0.5 {helpClass} tabular-nums">
						{view.total.line}
					</p>
				</div>

				<p data-testid="till-line-foot" class="mt-4 border-t border-line pt-4 {helpClass}">
					{m.payments_sale_line_footnote({}, options)}
				</p>
				<div class="mt-4">
					<TextButton
						label={m.payments_sale_line_remove({}, options)}
						tone="accent"
						underline
						textClass="text-body-md underline-offset-3"
						disabled={form.busy}
						onclick={() => void form.remove()}
						data-testid="till-line-remove"
					/>
				</div>
			</div>
		{/if}
	</StepScreen>
{/if}
