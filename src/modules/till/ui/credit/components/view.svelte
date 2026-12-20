<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import {
		TILL_SALE_PAY_EMAIL_MAX_LENGTH,
		TILL_SALE_PAY_MOBILE_MAX_LENGTH
	} from '$modules/till/config';
	import { TillSaleChoiceRows } from '$modules/till/ui/sale';
	import { useTillCredit } from '../hooks';
	import type { TillCreditLinks } from '../types';
	import Bar from './bar.svelte';

	let {
		locale,
		documentId,
		links
	}: { locale: SupportedLocale; documentId: string; links: TillCreditLinks } = $props();

	const options = $derived({ locale });
	const credit = useTillCredit({
		locale: () => locale,
		documentId: () => documentId,
		links: () => links
	});
	const page = $derived(credit.page);
	const back = $derived(credit.back);
	const h2 = 'text-body-lg font-semibold text-foreground';
</script>

<svelte:head>
	<title
		>{`${page?.title ?? m.till_credit_title({}, options)} | ${m.brand_name({}, options)}`}</title
	>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet busyAction()}
	{#if page?.notice?.action}
		{@const refund = page.notice.action}
		<!-- 🔴 D-W64-47 (`docs.js` `notice`): «Δείτε την επιστροφή» ⇒ 133 of the payment that holds the series. -->
		<Button
			label={refund.label}
			tone="outline"
			radius="full"
			hover={false}
			href={credit.refundHref(refund.attemptId)}
			data-testid="till-credit-busy-open"
		/>
	{/if}
{/snippet}

<!-- 🔴 Wave 6.4 · screen 132 «Πιστωτικό» (D-W64-38 · D-W64-39; `review/wave6/docs.js` `crBody`, `132-credit/shots/w-1440*.png`,
     `w-1920.png`, `w-768.png`, `w-mweb.png`): 112's page turned around — «‹» below 1128, «Πιστωτικά λιανικής · ΠΣΛ-Α 4»,
     «Πιστωτικό»; below 744 the amount below 0 with «Ακυρώνει ολόκληρη την …» and 112's bar; ONE notice; «Τι ακυρώνει»;
     «Επιστροφή χρημάτων» (🔴 D-W64-47: «Στην κάρτα» / «Με IRIS» by default, «Μετρητά» one below); «Το πιστωτικό στον
     ασθενή» (112's ways); the number it takes; beside them «Επιστροφή» with «Επιστροφή {ποσό} στην κάρτα» / «Έκδοση
     πιστωτικού» — two columns from 950 alone and from 1440 beside the list, one column in the room between. No second
     confirmation: the page is it (D-W64-39). Every word a text node (U-65.6). -->
<main
	data-testid="till-credit"
	data-view={credit.view}
	data-notice={page?.notice?.id}
	class="px-gutter-sm pt-3 pb-page-bar tablet:pt-section tablet:pb-section-lg laptop:px-pane-inset laptop:pt-reading-gap laptop:pb-pane-inset-lg"
>
	<div
		class="mx-auto w-full tablet:max-w-form split:w-fit split:max-w-none laptop:w-full laptop:max-w-form desktop:max-w-none"
	>
		<IconButton
			icon="chevron-back"
			appearance="tint"
			surface="soft"
			size="sm"
			iconSize="md"
			aria-label={m.till_credit_back({}, options)}
			href={back.href}
			onclick={(event: MouseEvent) => back.onPress(event)}
			data-testid="till-credit-back"
			class="mb-2 laptop:hidden"
		/>
		{#if credit.view === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => credit.retry()}
				testId="till-credit-error"
			/>
		{:else if credit.view === 'loading' || !page}
			<div data-testid="till-credit-loading" aria-busy="true" class="mt-5 grid gap-4">
				<Skeleton class="h-placeholder-xl w-full rounded-lg" />
				<Skeleton class="h-control-md w-1/2 rounded-md" />
			</div>
		{:else}
			<p
				data-testid="till-credit-eyebrow"
				class="text-label-lg font-semibold text-muted-foreground"
			>
				{page.eyebrow}
				<b data-testid="till-credit-number" class="font-bold text-foreground tabular-nums"
					>{page.number}</b
				>
			</p>
			<h1 data-testid="till-credit-title" class="mt-1 text-heading-lg text-foreground">
				{page.title}
			</h1>
			<p data-testid="till-credit-amount" class="mt-2 grid gap-0.5 tablet:hidden">
				<b class="text-display-xs font-semibold text-foreground tabular-nums">{page.amount}</b>
				<span data-testid="till-credit-lead" class="text-body-sm text-muted-foreground"
					>{page.lead}</span
				>
			</p>
			<div
				data-testid="till-credit-columns"
				class="mt-6 flex flex-col gap-6 split:grid split:grid-cols-[var(--spacing-checkout-main)_var(--spacing-checkout-aside)] split:items-start split:gap-x-checkout-gap laptop:flex desktop:grid desktop:grid-cols-[minmax(0,var(--spacing-checkout-main-xl))_var(--spacing-checkout-aside-xl)] desktop:justify-center desktop:gap-x-checkout-gap-lg"
			>
				<div class="min-w-0 split:col-start-1 split:row-start-1">
					{#if page.notice}
						<NoticeCard
							tone={page.notice.tone}
							title={page.notice.title}
							lines={[page.notice.body]}
							action={page.notice.action ? busyAction : undefined}
							testId="till-credit-notice"
							class="mb-5"
						/>
					{/if}
					<section data-testid="till-credit-lines">
						<h2 class={h2}>{m.till_credit_lines({}, options)}</h2>
						<ul class="mt-3 border-t border-line">
							{#each page.lines as line, index (index)}
								<li
									data-testid="till-credit-line"
									class="flex flex-row items-start justify-between gap-3 border-b border-line py-3"
								>
									<span class="flex min-w-0 flex-col gap-0.5">
										<span class="text-body-md wrap-anywhere text-foreground"
											>{line.description}</span
										>
										<span class="text-body-sm text-muted-foreground">{line.line}</span>
									</span>
									<span class="shrink-0 text-body-md font-semibold text-foreground tabular-nums"
										>{line.amount}</span
									>
								</li>
							{/each}
						</ul>
						<p data-testid="till-credit-lines-foot" class="mt-3 text-body-sm text-muted-foreground">
							{page.linesFoot}
						</p>
					</section>
					<section data-testid="till-credit-money" class="mt-6">
						<h2 class={h2}>{m.till_credit_money({}, options)}</h2>
						<div class="mt-3">
							<TillSaleChoiceRows
								label={m.till_credit_money({}, options)}
								rows={page.ways}
								dense
								onChoose={(id) => credit.chooseMoney(id)}
								testId="till-credit-ways"
								rowTestIdPrefix="till-credit-way"
							/>
						</div>
						{#if page.waysFoot}
							<p
								data-testid="till-credit-ways-foot"
								class="mt-3 text-body-sm text-muted-foreground"
							>
								{page.waysFoot}
							</p>
						{/if}
					</section>
					<section data-testid="till-credit-delivery" class="mt-6">
						<h2 class={h2}>{m.till_credit_delivery({}, options)}</h2>
						<div class="mt-3">
							<TillSaleChoiceRows
								label={m.till_credit_delivery({}, options)}
								rows={page.deliveries}
								dense
								onChoose={(id) => credit.chooseDelivery(id)}
								testId="till-credit-deliveries"
								rowTestIdPrefix="till-credit-delivery"
							/>
						</div>
						{#if page.field?.kind === 'sms'}
							<div class="mt-4">
								<TextField
									label={m.payments_sale_pay_delivery_mobile({}, options)}
									size="lg"
									inputmode="tel"
									autocomplete="off"
									maxlength={TILL_SALE_PAY_MOBILE_MAX_LENGTH}
									error={page.field.error ?? undefined}
									bind:value={() => credit.draft.sms, (next: string) => credit.typeSms(next)}
									data-testid="till-credit-sms-field"
								/>
							</div>
						{:else if page.field?.kind === 'email'}
							<div class="mt-4">
								<TextField
									label={m.payments_delivery_method_email({}, options)}
									size="lg"
									inputmode="email"
									autocomplete="off"
									maxlength={TILL_SALE_PAY_EMAIL_MAX_LENGTH}
									error={page.field.error ?? undefined}
									bind:value={() => credit.draft.email, (next: string) => credit.typeEmail(next)}
									data-testid="till-credit-email-field"
								/>
							</div>
						{/if}
					</section>
					{#if page.foot}
						<p data-testid="till-credit-foot" class="mt-5 text-body-sm text-muted-foreground">
							{page.foot}
						</p>
					{/if}
				</div>
				<div
					class="hidden tablet:block split:sticky split:top-card-sticky-top split:col-start-2 split:row-start-1 laptop:static desktop:sticky desktop:top-reading-gap"
				>
					<section
						data-testid="till-credit-side"
						class="rounded-xl border border-line p-6 shadow-overlay"
					>
						<h2 class="text-title-sm text-foreground">{m.till_credit_side({}, options)}</h2>
						<p
							data-testid="till-credit-side-amount"
							class="mt-1 text-heading-lg text-foreground tabular-nums"
						>
							{page.total}
						</p>
						<p data-testid="till-credit-side-way" class="text-body-sm text-muted-foreground">
							{page.way}
						</p>
						<Button
							tone="accent"
							radius="full"
							hover={false}
							label={page.action.label}
							disabled={page.action.disabled}
							loading={credit.busy}
							onclick={() => void credit.press()}
							textClass="text-body-lg"
							class="mt-5 w-full"
							data-testid="till-credit-action"
						/>
						{#if page.reason}
							<p
								data-testid="till-credit-why"
								class="mt-2 text-label-lg font-normal text-muted-foreground"
							>
								{page.reason}
							</p>
						{/if}
					</section>
				</div>
			</div>
			<Bar {credit} {page} />
		{/if}
	</div>
</main>
